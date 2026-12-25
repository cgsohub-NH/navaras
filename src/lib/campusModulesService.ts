import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SAMPLE_OPPORTUNITIES, SAMPLE_QUESTIONS } from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clampStr } from './validation';
import type {
  AllowedEmail,
  MeetingAttendance,
  MeetingItem,
  OpportunityCategory,
  OpportunityItem,
  OpportunityMode,
  OpportunityStatus,
  ProjectItem,
  QuestionAnswer,
  QuestionItem,
  SkillCategory,
  SkillItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UserProfile,
} from '../types';

function mapDocs<T extends { id: string }>(
  snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }
): T[] {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
}

// ---- Opportunities ----
export async function fetchApprovedOpportunities(): Promise<{
  items: OpportunityItem[];
  isSample: boolean;
}> {
  try {
    const q = query(
      collection(db, 'opportunities'),
      where('status', '==', 'approved'),
      limit(60)
    );
    const snap = await getDocs(q);
    if (snap.empty) return { items: SAMPLE_OPPORTUNITIES, isSample: true };
    return { items: mapDocs<OpportunityItem>(snap), isSample: false };
  } catch (error) {
    console.warn('Opportunities fallback:', error);
    return { items: SAMPLE_OPPORTUNITIES, isSample: true };
  }
}

export async function fetchAllOpportunitiesForAdmin(): Promise<OpportunityItem[]> {
  const path = 'opportunities';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return mapDocs<OpportunityItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOpportunity(
  data: {
    title: string;
    organization: string;
    category: OpportunityCategory;
    mode: OpportunityMode;
    deadline: string;
    location?: string;
    stipendOrPrize?: string;
    applyUrl: string;
    description: string;
  },
  uid: string,
  submitterName: string,
  isAdmin: boolean
): Promise<string> {
  const path = 'opportunities';
  try {
    const ref = await addDoc(collection(db, path), {
      title: clampStr(data.title, 160),
      organization: clampStr(data.organization, 120),
      category: data.category,
      mode: data.mode,
      deadline: clampStr(data.deadline, 60),
      location: clampStr(data.location || '', 120),
      stipendOrPrize: clampStr(data.stipendOrPrize || '', 80),
      applyUrl: clampStr(data.applyUrl, 300),
      description: clampStr(data.description, 2000),
      submittedBy: uid,
      submitterName: clampStr(submitterName || 'Member', 100),
      status: isAdmin ? 'approved' : 'pending',
      featured: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOpportunityStatus(
  id: string,
  status: OpportunityStatus,
  featured?: boolean
): Promise<void> {
  const path = `opportunities/${id}`;
  try {
    await updateDoc(doc(db, 'opportunities', id), {
      status,
      ...(featured !== undefined ? { featured: Boolean(featured) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOpportunity(id: string): Promise<void> {
  const path = `opportunities/${id}`;
  try {
    await deleteDoc(doc(db, 'opportunities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Ask Seniors Questions & Answers ----
export async function fetchQuestions(): Promise<{
  items: QuestionItem[];
  isSample: boolean;
}> {
  try {
    const snap = await getDocs(query(collection(db, 'questions'), limit(80)));
    if (snap.empty) return { items: SAMPLE_QUESTIONS, isSample: true };
    const items = mapDocs<QuestionItem>(snap);
    items.sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.upvotesCount || 0) - (a.upvotesCount || 0));
    return { items, isSample: false };
  } catch (error) {
    console.warn('Questions fallback:', error);
    return { items: SAMPLE_QUESTIONS, isSample: true };
  }
}

export async function createQuestion(
  data: { title: string; body: string; category: string },
  uid: string,
  authorName: string,
  authorDepartment?: string
): Promise<string> {
  const path = 'questions';
  try {
    const ref = await addDoc(collection(db, path), {
      title: clampStr(data.title, 180),
      body: clampStr(data.body, 2500),
      category: clampStr(data.category, 60),
      authorId: uid,
      authorName: clampStr(authorName || 'Student', 100),
      authorDepartment: clampStr(authorDepartment || '', 100),
      resolved: false,
      pinned: false,
      answersCount: 0,
      upvotesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuestion(
  id: string,
  patch: Partial<Pick<QuestionItem, 'title' | 'body' | 'category' | 'resolved' | 'pinned'>>
): Promise<void> {
  const path = `questions/${id}`;
  try {
    await updateDoc(doc(db, 'questions', id), {
      ...(patch.title !== undefined ? { title: clampStr(patch.title, 180) } : {}),
      ...(patch.body !== undefined ? { body: clampStr(patch.body, 2500) } : {}),
      ...(patch.category !== undefined ? { category: clampStr(patch.category, 60) } : {}),
      ...(patch.resolved !== undefined ? { resolved: Boolean(patch.resolved) } : {}),
      ...(patch.pinned !== undefined ? { pinned: Boolean(patch.pinned) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuestion(id: string): Promise<void> {
  const path = `questions/${id}`;
  try {
    await deleteDoc(doc(db, 'questions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchQuestionAnswers(questionId: string): Promise<QuestionAnswer[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'questions', questionId, 'answers'), limit(50))
    );
    return mapDocs<QuestionAnswer>(snap);
  } catch {
    return [];
  }
}

export async function addQuestionAnswer(
  questionId: string,
  body: string,
  uid: string,
  authorName: string,
  authorDepartment?: string
): Promise<string> {
  const path = `questions/${questionId}/answers`;
  try {
    const batch = writeBatch(db);
    const ansRef = doc(collection(db, 'questions', questionId, 'answers'));
    batch.set(ansRef, {
      authorId: uid,
      authorName: clampStr(authorName || 'Member', 100),
      authorDepartment: clampStr(authorDepartment || '', 100),
      body: clampStr(body, 2000),
      isAccepted: false,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'questions', questionId), {
      answersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    // Reward helper with +10 XP on answering if profile exists
    batch.update(doc(db, 'users', uid), {
      xpTotal: increment(10),
      answersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return ansRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteQuestionAnswer(
  questionId: string,
  answerId: string
): Promise<void> {
  const path = `questions/${questionId}/answers/${answerId}`;
  try {
    await deleteDoc(doc(db, 'questions', questionId, 'answers', answerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleAcceptedAnswer(
  questionId: string,
  answerId: string,
  isAccepted: boolean
): Promise<void> {
  const path = `questions/${questionId}/answers/${answerId}`;
  try {
    await updateDoc(doc(db, 'questions', questionId, 'answers', answerId), {
      isAccepted,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hasUpvotedQuestion(questionId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'questions', questionId, 'upvotes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleQuestionUpvote(
  questionId: string,
  uid: string,
  currentlyUpvoted: boolean
): Promise<void> {
  const path = `questions/${questionId}/upvotes/${uid}`;
  try {
    const batch = writeBatch(db);
    const voteRef = doc(db, 'questions', questionId, 'upvotes', uid);
    const qRef = doc(db, 'questions', questionId);
    if (currentlyUpvoted) {
      batch.delete(voteRef);
      batch.update(qRef, { upvotesCount: increment(-1), updatedAt: serverTimestamp() });
    } else {
      batch.set(voteRef, { userId: uid, createdAt: serverTimestamp() });
      batch.update(qRef, { upvotesCount: increment(1), updatedAt: serverTimestamp() });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Tasks (Personal Workspace + XP Rewards) ----
export async function fetchUserTasks(uid: string): Promise<TaskItem[]> {
  const path = 'tasks';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('ownerId', '==', uid), limit(100))
    );
    return mapDocs<TaskItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTask(
  data: {
    title: string;
    description?: string;
    priority: TaskPriority;
    dueDate?: string;
    xpReward: number;
    subtasksJson?: string;
  },
  uid: string
): Promise<string> {
  const path = 'tasks';
  try {
    const xp = Math.min(100, Math.max(10, Math.floor(data.xpReward)));
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      title: clampStr(data.title, 160),
      description: clampStr(data.description || '', 1200),
      priority: data.priority,
      status: 'todo',
      dueDate: clampStr(data.dueDate || '', 40),
      xpReward: xp,
      xpAwarded: false,
      subtasksJson: (data.subtasksJson || '[]').slice(0, 3000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTask(
  task: TaskItem,
  patch: Partial<{
    title: string;
    description: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string;
    subtasksJson: string;
  }>,
  uid: string
): Promise<{ awardedXp: number }> {
  const path = `tasks/${task.id}`;
  const nextStatus = patch.status ?? task.status;
  const shouldAwardXp = nextStatus === 'done' && !task.xpAwarded;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'tasks', task.id), {
      ...(patch.title !== undefined ? { title: clampStr(patch.title, 160) } : {}),
      ...(patch.description !== undefined ? { description: clampStr(patch.description, 1200) } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: clampStr(patch.dueDate, 40) } : {}),
      ...(patch.subtasksJson !== undefined ? { subtasksJson: patch.subtasksJson.slice(0, 3000) } : {}),
      ...(shouldAwardXp ? { xpAwarded: true } : {}),
      updatedAt: serverTimestamp(),
    });
    if (shouldAwardXp) {
      batch.update(doc(db, 'users', uid), {
        xpTotal: increment(Math.min(100, Math.max(10, task.xpReward))),
        completedTasksCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { awardedXp: shouldAwardXp ? task.xpReward : 0 };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(id: string): Promise<void> {
  const path = `tasks/${id}`;
  try {
    await deleteDoc(doc(db, 'tasks', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Skills Tracker ----
export async function fetchUserSkills(uid: string): Promise<SkillItem[]> {
  const path = 'skills';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('ownerId', '==', uid), limit(80))
    );
    return mapDocs<SkillItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSkill(
  data: {
    name: string;
    category: SkillCategory;
    status: 'learning' | 'mastered';
    progress: number;
    notes?: string;
  },
  uid: string
): Promise<string> {
  const path = 'skills';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      name: clampStr(data.name, 80),
      category: data.category,
      status: data.status,
      progress: Math.min(100, Math.max(0, Math.floor(data.progress))),
      notes: clampStr(data.notes || '', 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSkill(
  id: string,
  patch: Partial<{
    name: string;
    category: SkillCategory;
    status: 'learning' | 'mastered';
    progress: number;
    notes: string;
  }>
): Promise<void> {
  const path = `skills/${id}`;
  try {
    await updateDoc(doc(db, 'skills', id), {
      ...(patch.name !== undefined ? { name: clampStr(patch.name, 80) } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.progress !== undefined
        ? { progress: Math.min(100, Math.max(0, Math.floor(patch.progress))) }
        : {}),
      ...(patch.notes !== undefined ? { notes: clampStr(patch.notes, 400) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSkill(id: string): Promise<void> {
  const path = `skills/${id}`;
  try {
    await deleteDoc(doc(db, 'skills', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Meetings & Attendance ----
export async function fetchMeetings(): Promise<MeetingItem[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'meetings'),
        where('status', 'in', ['scheduled', 'completed', 'cancelled']),
        limit(60)
      )
    );
    return mapDocs<MeetingItem>(snap);
  } catch {
    return [];
  }
}

export async function createMeeting(
  data: {
    title: string;
    date: string;
    time: string;
    location: string;
    agenda: string;
    meetingLink?: string;
    status: 'scheduled' | 'completed' | 'cancelled';
  },
  adminUid: string
): Promise<string> {
  const path = 'meetings';
  try {
    const ref = await addDoc(collection(db, path), {
      title: clampStr(data.title, 160),
      date: clampStr(data.date, 60),
      time: clampStr(data.time, 60),
      location: clampStr(data.location, 160),
      agenda: clampStr(data.agenda, 2000),
      meetingLink: clampStr(data.meetingLink || '', 300),
      status: data.status,
      attendeeCount: 0,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMeetingStatus(
  id: string,
  status: 'scheduled' | 'completed' | 'cancelled'
): Promise<void> {
  const path = `meetings/${id}`;
  try {
    await updateDoc(doc(db, 'meetings', id), { status, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMeeting(id: string): Promise<void> {
  const path = `meetings/${id}`;
  try {
    await deleteDoc(doc(db, 'meetings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMeetingAttendance(meetingId: string): Promise<MeetingAttendance[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'meetings', meetingId, 'attendance'), limit(100))
    );
    return mapDocs<MeetingAttendance>(snap);
  } catch {
    return [];
  }
}

export async function checkInMeeting(
  meetingId: string,
  uid: string,
  userName: string,
  department?: string,
  status: 'present' | 'rsvp' = 'present'
): Promise<void> {
  const path = `meetings/${meetingId}/attendance/${uid}`;
  try {
    const attRef = doc(db, 'meetings', meetingId, 'attendance', uid);
    const existing = await getDoc(attRef);
    const batch = writeBatch(db);
    if (existing.exists()) {
      batch.set(
        attRef,
        {
          userId: uid,
          userName: clampStr(userName, 120),
          department: clampStr(department || '', 120),
          status,
          checkedInAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      batch.set(attRef, {
        userId: uid,
        userName: clampStr(userName, 120),
        department: clampStr(department || '', 120),
        status,
        checkedInAt: serverTimestamp(),
      });
      batch.update(doc(db, 'meetings', meetingId), {
        attendeeCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Allowed Emails (Admin-Only PII) ----
export async function fetchAllowedEmails(): Promise<AllowedEmail[]> {
  const path = 'allowed_emails';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return mapDocs<AllowedEmail>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAllowedEmail(
  email: string,
  note: string,
  roleTag: string,
  adminUid: string
): Promise<void> {
  const normalized = clampStr(email.toLowerCase(), 200);
  const docId = normalized.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `allowed_emails/${docId}`;
  try {
    await setDoc(doc(db, 'allowed_emails', docId), {
      email: normalized,
      note: clampStr(note, 200),
      roleTag: clampStr(roleTag || 'Member', 60),
      addedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllowedEmail(id: string): Promise<void> {
  const path = `allowed_emails/${id}`;
  try {
    await deleteDoc(doc(db, 'allowed_emails', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Public Profile & Leaderboard ----
export async function fetchPublicProfileById(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as UserProfile;
    return { ...data, uid: data.uid || snap.id };
  } catch {
    return null;
  }
}

export async function fetchUserApprovedProjectsByOwner(uid: string): Promise<ProjectItem[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'projects'),
        where('ownerId', '==', uid),
        where('status', '==', 'approved'),
        limit(30)
      )
    );
    return mapDocs<ProjectItem>(snap);
  } catch {
    return [];
  }
}

export async function fetchLeaderboardUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('isPublic', '==', true), limit(60))
    );
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile));
  } catch {
    return [];
  }
}
