import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError } from './firebase';
import {
  DEFAULT_BRANCHES,
  RANK_TITLES,
  getInitials,
  normalizeEnrollmentKey,
} from './constants';
import type {
  AuditLog,
  BranchItem,
  CertificateItem,
  CertificatePeriodType,
  IdeaCollaborationRequest,
  IdeaComment,
  IdeaItem,
  IdeaStatus,
  IdeaTeamType,
  LeaderboardSnapshot,
  LeaderboardSnapshotEntry,
  StudentStory,
  UserProfile,
  XPTransaction,
} from '../types';

// ---- Audit Logging Helper ----
export async function logAuditEvent(input: {
  action: string;
  entityType: AuditLog['entityType'];
  entityId: string;
  summary: string;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      ...input,
      summary: input.summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log write
  }
}

export async function fetchAuditLogs(max = 60): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'audit_logs');
    return [];
  }
}

// ---- Branches ----
export async function fetchBranches(includeInactive = false): Promise<BranchItem[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'branches'), orderBy('order', 'asc'), limit(100))
      : query(collection(db, 'branches'), where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_BRANCHES.map((b) => ({
        ...b,
        active: true,
      }));
    }
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BranchItem, 'id'>) }));
    return items.sort((a, b) => a.order - b.order);
  } catch {
    return DEFAULT_BRANCHES.map((b) => ({ ...b, active: true }));
  }
}

export async function seedDefaultBranches(actorUid: string, actorName: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    DEFAULT_BRANCHES.forEach((b) => {
      batch.set(
        doc(db, 'branches', b.id),
        { name: b.name, shortCode: b.shortCode, active: true, order: b.order, createdAt: serverTimestamp() },
        { merge: false }
      );
    });
    await batch.commit();
    await logAuditEvent({
      action: 'SEED_BRANCHES',
      entityType: 'branch',
      entityId: 'default-batch',
      summary: `Seeded ${DEFAULT_BRANCHES.length} default academic branches`,
      actorUid,
      actorName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'branches');
    throw err;
  }
}

export async function saveBranch(
  branch: { id?: string; name: string; shortCode: string; active: boolean; order: number },
  actorUid: string,
  actorName: string
): Promise<void> {
  const id = (branch.id || branch.shortCode)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 32);
  try {
    const ref = doc(db, 'branches', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: branch.name.trim().slice(0, 120),
        shortCode: branch.shortCode.trim().toUpperCase().slice(0, 16),
        active: branch.active,
        order: Math.max(0, Math.min(1000, Number(branch.order) || 10)),
      });
    } else {
      await setDoc(ref, {
        name: branch.name.trim().slice(0, 120),
        shortCode: branch.shortCode.trim().toUpperCase().slice(0, 16),
        active: branch.active,
        order: Math.max(0, Math.min(1000, Number(branch.order) || 10)),
        createdAt: serverTimestamp(),
      });
    }
    await logAuditEvent({
      action: existing.exists() ? 'UPDATE_BRANCH' : 'CREATE_BRANCH',
      entityType: 'branch',
      entityId: id,
      summary: `${existing.exists() ? 'Updated' : 'Created'} branch ${branch.name} (${branch.shortCode})`,
      actorUid,
      actorName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `branches/${id}`);
    throw err;
  }
}

export async function deleteBranch(branchId: string, actorUid: string, actorName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'branches', branchId));
    await logAuditEvent({
      action: 'DELETE_BRANCH',
      entityType: 'branch',
      entityId: branchId,
      summary: `Deleted branch ${branchId}`,
      actorUid,
      actorName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `branches/${branchId}`);
    throw err;
  }
}

// ---- Enrollment Registry Duplicate Prevention ----
export async function checkEnrollmentAvailable(enrollmentNumber: string, currentUid?: string): Promise<boolean> {
  const key = normalizeEnrollmentKey(enrollmentNumber);
  if (!key) return true;
  try {
    const snap = await getDoc(doc(db, 'enrollment_registry', key));
    if (!snap.exists()) return true;
    return currentUid ? snap.data()?.uid === currentUid : false;
  } catch {
    return true;
  }
}

export async function claimEnrollmentNumber(enrollmentNumber: string, uid: string): Promise<void> {
  const key = normalizeEnrollmentKey(enrollmentNumber);
  if (!key) return;
  const ref = doc(db, 'enrollment_registry', key);
  const snap = await getDoc(ref);
  if (snap.exists() && snap.data()?.uid !== uid) {
    throw new Error('This enrollment number is already registered with another NAVARAS account.');
  }
  if (!snap.exists()) {
    await setDoc(ref, { uid, createdAt: serverTimestamp() });
  }
}

// ---- Innovation Ideas ----
export async function fetchPublicIdeas(max = 60): Promise<IdeaItem[]> {
  try {
    const q = query(
      collection(db, 'ideas'),
      where('status', 'in', ['approved', 'in_development', 'completed']),
      limit(max)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IdeaItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ideas');
    return [];
  }
}

export async function fetchUserIdeas(ownerId: string): Promise<IdeaItem[]> {
  try {
    const q = query(collection(db, 'ideas'), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IdeaItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ideas');
    return [];
  }
}

export async function fetchAllIdeasAdmin(max = 120): Promise<IdeaItem[]> {
  try {
    const q = query(collection(db, 'ideas'), orderBy('createdAt', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IdeaItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ideas');
    return [];
  }
}

export async function createIdea(
  input: {
    title: string;
    category: string;
    problemStatement: string;
    proposedSolution: string;
    description: string;
    uniqueness: string;
    expectedImpact: string;
    technologies: string[];
    imageDataUrl?: string;
    documentName?: string;
    documentUrl?: string;
    teamType: IdeaTeamType;
    teamMembers: string[];
  },
  owner: { uid: string; name: string; memberId?: string; branch?: string; year?: string },
  isAdmin = false
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'ideas'), {
      title: input.title.trim().slice(0, 160),
      category: input.category.trim().slice(0, 80),
      problemStatement: input.problemStatement.trim().slice(0, 2000),
      proposedSolution: input.proposedSolution.trim().slice(0, 2500),
      description: input.description.trim().slice(0, 3500),
      uniqueness: input.uniqueness.trim().slice(0, 1500),
      expectedImpact: input.expectedImpact.trim().slice(0, 1500),
      technologies: input.technologies.map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 15),
      ...(input.imageDataUrl ? { imageDataUrl: input.imageDataUrl.slice(0, 45000) } : {}),
      ...(input.documentName ? { documentName: input.documentName.trim().slice(0, 160) } : {}),
      ...(input.documentUrl ? { documentUrl: input.documentUrl.trim().slice(0, 300) } : {}),
      teamType: input.teamType,
      teamMembers: input.teamMembers.map((m) => m.trim().slice(0, 80)).filter(Boolean).slice(0, 12),
      ownerId: owner.uid,
      ownerName: owner.name.trim().slice(0, 100),
      ...(owner.memberId ? { ownerMemberId: owner.memberId.slice(0, 32) } : {}),
      ...(owner.branch ? { ownerBranch: owner.branch.slice(0, 120) } : {}),
      ...(owner.year ? { ownerYear: owner.year.slice(0, 40) } : {}),
      status: isAdmin ? 'approved' : 'submitted',
      featured: false,
      mostInnovative: false,
      likesCount: 0,
      commentsCount: 0,
      collaborationsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'ideas');
    throw err;
  }
}

export async function updateIdeaByOwner(
  ideaId: string,
  input: {
    title: string;
    category: string;
    problemStatement: string;
    proposedSolution: string;
    description: string;
    uniqueness: string;
    expectedImpact: string;
    technologies: string[];
    imageDataUrl?: string;
    documentName?: string;
    documentUrl?: string;
    teamType: IdeaTeamType;
    teamMembers: string[];
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'ideas', ideaId), {
      title: input.title.trim().slice(0, 160),
      category: input.category.trim().slice(0, 80),
      problemStatement: input.problemStatement.trim().slice(0, 2000),
      proposedSolution: input.proposedSolution.trim().slice(0, 2500),
      description: input.description.trim().slice(0, 3500),
      uniqueness: input.uniqueness.trim().slice(0, 1500),
      expectedImpact: input.expectedImpact.trim().slice(0, 1500),
      technologies: input.technologies.map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 15),
      ...(input.imageDataUrl !== undefined ? { imageDataUrl: input.imageDataUrl.slice(0, 45000) } : {}),
      ...(input.documentName !== undefined ? { documentName: input.documentName.trim().slice(0, 160) } : {}),
      ...(input.documentUrl !== undefined ? { documentUrl: input.documentUrl.trim().slice(0, 300) } : {}),
      teamType: input.teamType,
      teamMembers: input.teamMembers.map((m) => m.trim().slice(0, 80)).filter(Boolean).slice(0, 12),
      status: 'submitted',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `ideas/${ideaId}`);
    throw err;
  }
}

export async function moderateIdeaAdmin(
  ideaId: string,
  patch: { status?: IdeaStatus; featured?: boolean; mostInnovative?: boolean; adminFeedback?: string },
  actorUid: string,
  actorName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'ideas', ideaId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      action: 'MODERATE_IDEA',
      entityType: 'idea',
      entityId: ideaId,
      summary: `Updated idea moderation: status=${patch.status ?? 'unchanged'}`,
      actorUid,
      actorName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `ideas/${ideaId}`);
    throw err;
  }
}

export async function deleteIdea(ideaId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ideas', ideaId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `ideas/${ideaId}`);
    throw err;
  }
}

export async function checkIdeaLiked(ideaId: string, userId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'ideas', ideaId, 'likes', userId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleIdeaLike(ideaId: string, userId: string, currentlyLiked: boolean): Promise<boolean> {
  const ideaRef = doc(db, 'ideas', ideaId);
  const likeRef = doc(db, 'ideas', ideaId, 'likes', userId);
  try {
    const batch = writeBatch(db);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(ideaRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
    } else {
      batch.set(likeRef, { userId, createdAt: serverTimestamp() });
      batch.update(ideaRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
    }
    await batch.commit();
    return !currentlyLiked;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `ideas/${ideaId}/likes/${userId}`);
    throw err;
  }
}

export async function fetchIdeaComments(ideaId: string): Promise<IdeaComment[]> {
  try {
    const q = query(collection(db, 'ideas', ideaId, 'comments'), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IdeaComment, 'id'>) }));
  } catch {
    return [];
  }
}

export async function addIdeaComment(
  ideaId: string,
  user: { uid: string; name: string; branch?: string },
  text: string
): Promise<void> {
  try {
    await addDoc(collection(db, 'ideas', ideaId, 'comments'), {
      userId: user.uid,
      authorName: user.name.trim().slice(0, 100),
      ...(user.branch ? { authorBranch: user.branch.slice(0, 120) } : {}),
      text: text.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'ideas', ideaId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `ideas/${ideaId}/comments`);
    throw err;
  }
}

export async function requestIdeaCollaboration(
  ideaId: string,
  user: { uid: string; name: string; branch?: string; year?: string },
  payload: { message: string; skillsOffered?: string }
): Promise<void> {
  const reqRef = doc(db, 'ideas', ideaId, 'collaborations', user.uid);
  try {
    const existing = await getDoc(reqRef);
    if (existing.exists()) {
      throw new Error('You have already sent a collaboration request for this idea.');
    }
    await setDoc(reqRef, {
      ideaId,
      userId: user.uid,
      userName: user.name.trim().slice(0, 100),
      ...(user.branch ? { userBranch: user.branch.slice(0, 120) } : {}),
      ...(user.year ? { userYear: user.year.slice(0, 40) } : {}),
      message: payload.message.trim().slice(0, 800),
      ...(payload.skillsOffered ? { skillsOffered: payload.skillsOffered.trim().slice(0, 200) } : {}),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'ideas', ideaId), {
      collaborationsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `ideas/${ideaId}/collaborations/${user.uid}`);
    throw err;
  }
}

export async function fetchIdeaCollaborations(ideaId: string): Promise<IdeaCollaborationRequest[]> {
  try {
    const snap = await getDocs(collection(db, 'ideas', ideaId, 'collaborations'));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<IdeaCollaborationRequest, 'id'>),
    }));
  } catch {
    return [];
  }
}

export async function respondIdeaCollaboration(
  ideaId: string,
  reqId: string,
  status: 'accepted' | 'declined'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'ideas', ideaId, 'collaborations', reqId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `ideas/${ideaId}/collaborations/${reqId}`);
    throw err;
  }
}

// ---- XP Transactions & Period Leaderboard ----
export async function awardVerifiedXP(
  input: {
    userId: string;
    userName: string;
    amount: number;
    reason: string;
    category: XPTransaction['category'];
    periodType: CertificatePeriodType;
  },
  actorUid: string,
  actorName: string
): Promise<void> {
  const cleanUserId = (input.userId || '').trim();
  const cleanReason = (input.reason || '').trim().slice(0, 240);
  const cleanAmount = Math.round(Number(input.amount));
  const cleanUserName = (input.userName || 'Student').trim().slice(0, 100) || 'Student';
  const cleanActorName = (actorName || auth.currentUser?.displayName || 'Administrator')
    .trim()
    .slice(0, 100) || 'Administrator';
  const awardedByUid = auth.currentUser?.uid || actorUid;

  if (!cleanUserId || !awardedByUid) {
    throw new Error('Missing student or administrator account ID.');
  }
  if (!Number.isFinite(cleanAmount) || cleanAmount < -10000 || cleanAmount > 50000) {
    throw new Error('XP amount must be a whole number between -10,000 and 50,000.');
  }
  if (cleanReason.length < 3) {
    throw new Error('Please enter a reason of at least 3 characters.');
  }

  try {
    await addDoc(collection(db, 'xp_transactions'), {
      userId: cleanUserId,
      userName: cleanUserName,
      amount: cleanAmount,
      reason: cleanReason,
      category: input.category,
      periodType: input.periodType,
      awardedByUid,
      awardedByName: cleanActorName,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'xp_transactions');
    throw err;
  }

  const userRef = doc(db, 'users', cleanUserId);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const current = Number(snap.data()?.xpTotal || 0);
      const nextXp = Math.min(1000000, Math.max(0, Math.round(current + cleanAmount)));
      await updateDoc(userRef, {
        xpTotal: nextXp,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${cleanUserId}`);
    throw err;
  }

  await logAuditEvent({
    action: 'AWARD_XP',
    entityType: 'xp',
    entityId: cleanUserId,
    summary: `${cleanAmount >= 0 ? '+' : ''}${cleanAmount} XP to ${cleanUserName}: ${cleanReason}`,
    actorUid: awardedByUid,
    actorName: cleanActorName,
  });
}

export async function fetchXPTransactionsAdmin(max = 80): Promise<XPTransaction[]> {
  try {
    const q = query(collection(db, 'xp_transactions'), orderBy('createdAt', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<XPTransaction, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'xp_transactions');
    return [];
  }
}

export async function fetchUserXPTransactions(userId: string): Promise<XPTransaction[]> {
  try {
    const q = query(collection(db, 'xp_transactions'), where('userId', '==', userId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<XPTransaction, 'id'>) }));
  } catch {
    return [];
  }
}

// ---- Admin Student Verification ----
export async function setStudentVerified(
  uid: string,
  verified: boolean,
  displayName: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      verified,
      ...(verified ? { verifiedAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      action: verified ? 'VERIFY_STUDENT' : 'UNVERIFY_STUDENT',
      entityType: 'user',
      entityId: uid,
      summary: `${verified ? 'Verified' : 'Unverified'} student ${displayName}`,
      actorUid,
      actorName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    throw err;
  }
}

// ---- Leaderboard Snapshots & Top 5 Certificates ----
export async function issueTop5Certificates(
  top5: UserProfile[],
  periodType: CertificatePeriodType,
  periodLabel: string,
  actorUid: string,
  actorName: string
): Promise<{ snapshotId: string; certIds: string[] }> {
  const sliced = top5.slice(0, 5);
  if (sliced.length === 0) throw new Error('No ranked students available to issue certificates.');

  const stamp = Date.now().toString(36).toUpperCase();
  const snapshotId = `SNAP-${periodType.toUpperCase().slice(0, 3)}-${stamp}`;
  const issuedDateLabel = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const entries: LeaderboardSnapshotEntry[] = sliced.map((u, idx) => ({
    uid: u.uid,
    displayName: u.displayName,
    memberId: u.memberId,
    branch: u.branch || u.department,
    college: u.college,
    rank: idx + 1,
    rankTitle: RANK_TITLES[idx + 1] || `Rank ${idx + 1} – Active Innovator`,
    points: Number(u.xpTotal || 0),
  }));

  const certIds: string[] = [];

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'leaderboard_snapshots', snapshotId), {
      snapshotId,
      periodType,
      periodLabel: periodLabel.trim().slice(0, 80),
      entriesJson: JSON.stringify(entries).slice(0, 8000),
      createdByUid: actorUid,
      createdByName: actorName.slice(0, 100),
      createdAt: serverTimestamp(),
    });

    entries.forEach((entry) => {
      const rand = Math.floor(1000 + Math.random() * 9000);
      const certId = `NVR-C-${new Date().getFullYear()}-R${entry.rank}-${rand}`;
      certIds.push(certId);
      batch.set(doc(db, 'certificates', certId), {
        certId,
        snapshotId,
        studentUid: entry.uid,
        studentName: entry.displayName.slice(0, 120),
        ...(entry.memberId ? { memberId: entry.memberId.slice(0, 32) } : {}),
        ...(entry.branch ? { branch: entry.branch.slice(0, 120) } : {}),
        ...(entry.college ? { college: entry.college.slice(0, 150) } : {}),
        rank: entry.rank,
        rankTitle: entry.rankTitle,
        points: entry.points,
        periodType,
        periodLabel: periodLabel.trim().slice(0, 80),
        issuedDateLabel,
        issuedByUid: actorUid,
        issuedByName: actorName.slice(0, 100),
        status: 'issued',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    await logAuditEvent({
      action: 'ISSUE_TOP5_CERTS',
      entityType: 'certificate',
      entityId: snapshotId,
      summary: `Issued ${entries.length} Top-5 certificates for ${periodLabel} (${periodType})`,
      actorUid,
      actorName,
    });
    return { snapshotId, certIds };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'certificates');
    throw err;
  }
}

export async function fetchCertificateById(certId: string): Promise<CertificateItem | null> {
  const clean = certId.trim();
  if (!clean) return null;
  try {
    const snap = await getDoc(doc(db, 'certificates', clean));
    if (!snap.exists()) return null;
    return snap.data() as CertificateItem;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `certificates/${clean}`);
    return null;
  }
}

export async function fetchUserCertificates(uid: string): Promise<CertificateItem[]> {
  try {
    const q = query(collection(db, 'certificates'), where('studentUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CertificateItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certificates');
    return [];
  }
}

export async function fetchAllCertificatesAdmin(max = 100): Promise<CertificateItem[]> {
  try {
    const q = query(collection(db, 'certificates'), orderBy('createdAt', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CertificateItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certificates');
    return [];
  }
}

export async function revokeCertificateAdmin(
  certId: string,
  reason: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'certificates', certId), {
      status: 'revoked',
      revokedReason: reason.trim().slice(0, 300) || 'Revoked by administrator',
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      action: 'REVOKE_CERTIFICATE',
      entityType: 'certificate',
      entityId: certId,
      summary: `Revoked certificate ${certId}: ${reason || 'Admin action'}`,
      actorUid,
      actorName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `certificates/${certId}`);
    throw err;
  }
}

export async function fetchLeaderboardSnapshotsAdmin(max = 30): Promise<LeaderboardSnapshot[]> {
  try {
    const q = query(collection(db, 'leaderboard_snapshots'), orderBy('createdAt', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardSnapshot);
  } catch {
    return [];
  }
}

// ---- Admin-Controlled Student Voices / Stories ----
function sanitizeHttpUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const candidate =
    trimmed.startsWith('https://') || trimmed.startsWith('http://')
      ? trimmed
      : trimmed.includes('://')
      ? ''
      : `https://${trimmed}`;
  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    return parsed.toString().slice(0, 240);
  } catch {
    return undefined;
  }
}

function sanitizeStringList(items: string[] | undefined, maxCount: number, maxLen: number): string[] {
  if (!Array.isArray(items)) return [];
  const out: string[] = [];
  for (const item of items) {
    const clean = String(item || '').trim().slice(0, maxLen);
    if (clean) out.push(clean);
    if (out.length >= maxCount) break;
  }
  return out;
}

export async function fetchPublishedStudentStories(): Promise<StudentStory[]> {
  try {
    const q = query(collection(db, 'student_stories'), where('published', '==', true), limit(48));
    const snap = await getDocs(q);
    const items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentStory, 'id'>) }))
      .filter((s) => s.verified !== false);
    return items.sort((a, b) => a.displayOrder - b.displayOrder);
  } catch {
    return [];
  }
}

export async function fetchAllStudentStoriesAdmin(): Promise<StudentStory[]> {
  try {
    const q = query(collection(db, 'student_stories'), orderBy('displayOrder', 'asc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentStory, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'student_stories');
    return [];
  }
}

export interface SaveStudentStoryInput {
  id?: string;
  studentName: string;
  branch: string;
  academicYear: string;
  story: string;
  avatarDataUrl?: string;
  achievement?: string;
  collegeName?: string;
  designation?: string;
  category?: StudentStory['category'];
  about?: string;
  skills?: string[];
  projects?: string[];
  awards?: string[];
  linkedUserUid?: string;
  memberStatus?: string;
  verified?: boolean;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  instagramUrl?: string;
  published: boolean;
  featured: boolean;
  displayOrder: number;
}

export async function saveStudentStory(
  story: SaveStudentStoryInput,
  actorUid: string,
  actorName: string
): Promise<void> {
  const studentName = story.studentName.trim().slice(0, 100);
  const branch = story.branch.trim().slice(0, 120);
  const academicYear = story.academicYear.trim().slice(0, 40);
  const storyText = story.story.trim().slice(0, 1200);
  const achievement = story.achievement?.trim().slice(0, 200) || '';
  const avatarDataUrl = story.avatarDataUrl?.trim() || '';
  const collegeName = story.collegeName?.trim().slice(0, 140) || '';
  const designation = story.designation?.trim().slice(0, 120) || '';
  const allowedCategories = ['featured', 'stories', 'innovators', 'builders', 'achievements'] as const;
  const category = allowedCategories.includes(story.category as (typeof allowedCategories)[number])
    ? story.category
    : undefined;
  const about = story.about?.trim().slice(0, 1200) || '';
  const skills = sanitizeStringList(story.skills, 12, 40);
  const projects = sanitizeStringList(story.projects, 8, 140);
  const awards = sanitizeStringList(story.awards, 8, 140);
  const linkedUserUidRaw = story.linkedUserUid?.trim() || '';
  const linkedUserUid = /^[a-zA-Z0-9_-]{1,128}$/.test(linkedUserUidRaw) ? linkedUserUidRaw : '';
  const memberStatus = story.memberStatus?.trim().slice(0, 60) || '';
  const githubUrl = sanitizeHttpUrl(story.githubUrl);
  const linkedinUrl = sanitizeHttpUrl(story.linkedinUrl);
  const portfolioUrl = sanitizeHttpUrl(story.portfolioUrl);
  const instagramUrl = sanitizeHttpUrl(story.instagramUrl);
  const displayOrder = Math.max(0, Math.min(1000, Math.round(Number(story.displayOrder) || 0)));
  const resolvedActorUid = auth.currentUser?.uid || actorUid;

  if (studentName.length < 2) {
    throw new Error('Student name must be at least 2 characters.');
  }
  if (branch.length < 2) {
    throw new Error('Branch must be at least 2 characters.');
  }
  if (academicYear.length < 2) {
    throw new Error('Academic year must be at least 2 characters.');
  }
  if (storyText.length < 10) {
    throw new Error('Story quote must be at least 10 characters.');
  }
  if (avatarDataUrl && avatarDataUrl.length > 20000) {
    throw new Error('Profile photo is too large. Please upload a smaller image.');
  }
  if (avatarDataUrl && !avatarDataUrl.startsWith('data:image/') && !sanitizeHttpUrl(avatarDataUrl)) {
    throw new Error('Invalid profile photo format.');
  }

  const payload: Record<string, unknown> = {
    studentName,
    branch,
    academicYear,
    story: storyText,
    initials: getInitials(studentName).slice(0, 4),
    published: Boolean(story.published),
    featured: Boolean(story.featured),
    verified: story.verified !== undefined ? Boolean(story.verified) : true,
    displayOrder,
    updatedAt: serverTimestamp(),
  };

  const isUpdate = Boolean(story.id);
  const optSet = (key: string, val: string | undefined) => {
    if (val) {
      payload[key] = val;
    } else if (isUpdate) {
      payload[key] = deleteField();
    }
  };
  const optListSet = (key: string, val: string[]) => {
    if (val.length > 0) {
      payload[key] = val;
    } else if (isUpdate) {
      payload[key] = deleteField();
    }
  };

  optSet('avatarDataUrl', avatarDataUrl || undefined);
  optSet('achievement', achievement || undefined);
  optSet('collegeName', collegeName || undefined);
  optSet('designation', designation || undefined);
  optSet('category', category);
  optSet('about', about || undefined);
  optListSet('skills', skills);
  optListSet('projects', projects);
  optListSet('awards', awards);
  optSet('linkedUserUid', linkedUserUid || undefined);
  optSet('memberStatus', memberStatus || undefined);
  optSet('githubUrl', githubUrl);
  optSet('linkedinUrl', linkedinUrl);
  optSet('portfolioUrl', portfolioUrl);
  optSet('instagramUrl', instagramUrl);

  try {
    if (story.id) {
      await updateDoc(doc(db, 'student_stories', story.id), payload);
      await logAuditEvent({
        action: 'UPDATE_STORY',
        entityType: 'story',
        entityId: story.id,
        summary: `Updated Student Voice spotlight for ${studentName}`,
        actorUid: resolvedActorUid,
        actorName,
      });
    } else {
      const ref = await addDoc(collection(db, 'student_stories'), {
        ...payload,
        createdByUid: resolvedActorUid,
        createdAt: serverTimestamp(),
      });
      await logAuditEvent({
        action: 'CREATE_STORY',
        entityType: 'story',
        entityId: ref.id,
        summary: `Created Student Voice spotlight for ${studentName}`,
        actorUid: resolvedActorUid,
        actorName,
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      story.id ? OperationType.UPDATE : OperationType.CREATE,
      story.id ? `student_stories/${story.id}` : 'student_stories'
    );
    throw err;
  }
}

export async function deleteStudentStory(storyId: string, actorUid: string, actorName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'student_stories', storyId));
    await logAuditEvent({
      action: 'DELETE_STORY',
      entityType: 'story',
      entityId: storyId,
      summary: `Deleted Student Voice story ${storyId}`,
      actorUid,
      actorName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `student_stories/${storyId}`);
    throw err;
  }
}
