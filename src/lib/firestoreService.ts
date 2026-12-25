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
import {
  DEFAULT_SITE_STATS,
  getInitials,
  SAMPLE_ANNOUNCEMENTS,
  SAMPLE_DISCUSSIONS,
  SAMPLE_EVENTS,
  SAMPLE_PROJECTS,
  SAMPLE_TEAM,
  SAMPLE_TESTIMONIALS,
} from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clampStr } from './validation';
import type {
  Announcement,
  ConnectionRequest,
  ContactMessage,
  DiscussionPost,
  DiscussionReply,
  EventItem,
  NotificationItem,
  ProjectComment,
  ProjectCommentReply,
  ProjectItem,
  ProjectRating,
  RegistrationItem,
  SiteStats,
  TeamMember,
  Testimonial,
  UserProfile,
} from '../types';

function mapDocs<T extends { id: string }>(snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }): T[] {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
}

// ---- Site Settings & Editable Stats ----
export async function fetchSiteStats(): Promise<SiteStats> {
  try {
    const snap = await getDoc(doc(db, 'site_settings', 'main'));
    if (snap.exists()) {
      const d = snap.data();
      return {
        totalMembers: typeof d.totalMembers === 'number' ? d.totalMembers : DEFAULT_SITE_STATS.totalMembers,
        innovativeProjects: typeof d.innovativeProjects === 'number' ? d.innovativeProjects : DEFAULT_SITE_STATS.innovativeProjects,
        eventsOrganized: typeof d.eventsOrganized === 'number' ? d.eventsOrganized : DEFAULT_SITE_STATS.eventsOrganized,
        studentCollaborations: typeof d.studentCollaborations === 'number' ? d.studentCollaborations : DEFAULT_SITE_STATS.studentCollaborations,
        officialEmail: typeof d.officialEmail === 'string' ? d.officialEmail : DEFAULT_SITE_STATS.officialEmail,
        campusAddress: typeof d.campusAddress === 'string' ? d.campusAddress : DEFAULT_SITE_STATS.campusAddress,
        tagline: typeof d.tagline === 'string' ? d.tagline : 'Where Ideas Connect, Innovation Begins.',
        introVideoUrl: typeof d.introVideoUrl === 'string' ? d.introVideoUrl : '',
        githubUrl: typeof d.githubUrl === 'string' ? d.githubUrl : '',
        linkedinUrl: typeof d.linkedinUrl === 'string' ? d.linkedinUrl : '',
        instagramUrl: typeof d.instagramUrl === 'string' ? d.instagramUrl : '',
        youtubeUrl: typeof d.youtubeUrl === 'string' ? d.youtubeUrl : '',
        seeded: Boolean(d.seeded),
      };
    }
    return DEFAULT_SITE_STATS;
  } catch (error) {
    console.warn('Using default stats:', error);
    return DEFAULT_SITE_STATS;
  }
}

export async function saveSiteStats(stats: SiteStats, adminUid: string): Promise<void> {
  const path = 'site_settings/main';
  try {
    await setDoc(doc(db, 'site_settings', 'main'), {
      totalMembers: Math.max(0, Math.floor(stats.totalMembers)),
      innovativeProjects: Math.max(0, Math.floor(stats.innovativeProjects)),
      eventsOrganized: Math.max(0, Math.floor(stats.eventsOrganized)),
      studentCollaborations: Math.max(0, Math.floor(stats.studentCollaborations)),
      officialEmail: clampStr(stats.officialEmail, 200),
      campusAddress: clampStr(stats.campusAddress, 300),
      tagline: clampStr(stats.tagline || 'Where Ideas Connect, Innovation Begins.', 160),
      introVideoUrl: clampStr(stats.introVideoUrl || '', 300),
      githubUrl: clampStr(stats.githubUrl || '', 300),
      linkedinUrl: clampStr(stats.linkedinUrl || '', 300),
      instagramUrl: clampStr(stats.instagramUrl || '', 300),
      youtubeUrl: clampStr(stats.youtubeUrl || '', 300),
      seeded: Boolean(stats.seeded),
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Events ----
export async function fetchEvents(): Promise<{ items: EventItem[]; isSample: boolean }> {
  try {
    const q = query(
      collection(db, 'events'),
      where('status', 'in', ['upcoming', 'ongoing', 'past']),
      limit(50)
    );
    const snap = await getDocs(q);
    if (snap.empty) return { items: SAMPLE_EVENTS, isSample: true };
    return { items: mapDocs<EventItem>(snap), isSample: false };
  } catch (error) {
    console.warn('Events fallback:', error);
    return { items: SAMPLE_EVENTS, isSample: true };
  }
}

export async function createEvent(data: Omit<EventItem, 'id' | 'createdAt' | 'updatedAt' | 'registeredCount' | 'createdBy'>, uid: string): Promise<string> {
  const path = 'events';
  try {
    const docRef = await addDoc(collection(db, path), {
      title: clampStr(data.title, 160),
      category: data.category,
      status: data.status,
      date: clampStr(data.date, 60),
      time: clampStr(data.time, 60),
      venue: clampStr(data.venue, 160),
      description: clampStr(data.description, 2500),
      bannerKey: clampStr(data.bannerKey || 'hackathon', 80),
      capacity: Math.max(1, Math.floor(data.capacity)),
      registeredCount: 0,
      organizer: clampStr(data.organizer || 'NAVARAS Campus Team', 120),
      featured: Boolean(data.featured),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEvent(id: string, data: Partial<EventItem>): Promise<void> {
  const path = `events/${id}`;
  try {
    await updateDoc(doc(db, 'events', id), {
      ...(data.title !== undefined ? { title: clampStr(data.title, 160) } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.date !== undefined ? { date: clampStr(data.date, 60) } : {}),
      ...(data.time !== undefined ? { time: clampStr(data.time, 60) } : {}),
      ...(data.venue !== undefined ? { venue: clampStr(data.venue, 160) } : {}),
      ...(data.description !== undefined ? { description: clampStr(data.description, 2500) } : {}),
      ...(data.bannerKey !== undefined ? { bannerKey: clampStr(data.bannerKey, 80) } : {}),
      ...(data.capacity !== undefined ? { capacity: Math.max(1, Math.floor(data.capacity)) } : {}),
      ...(data.organizer !== undefined ? { organizer: clampStr(data.organizer, 120) } : {}),
      ...(data.featured !== undefined ? { featured: Boolean(data.featured) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const path = `events/${id}`;
  try {
    await deleteDoc(doc(db, 'events', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function registerForEvent(
  event: EventItem,
  uid: string,
  userName: string,
  userDepartment?: string
): Promise<void> {
  const regId = `${event.id}_${uid}`;
  const path = `registrations/${regId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'registrations', regId), {
      eventId: event.id,
      eventTitle: clampStr(event.title, 160),
      userId: uid,
      userName: clampStr(userName, 120),
      userDepartment: clampStr(userDepartment || 'General', 120),
      status: 'confirmed',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'events', event.id), {
      registeredCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'notifications')), {
      userId: uid,
      title: 'Event Registration Confirmed',
      message: `You are registered for ${clampStr(event.title, 120)} on ${event.date}.`,
      type: 'event',
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelEventRegistration(eventId: string, uid: string): Promise<void> {
  const regId = `${eventId}_${uid}`;
  const path = `registrations/${regId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'registrations', regId));
    batch.update(doc(db, 'events', eventId), {
      registeredCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserRegistrations(uid: string): Promise<RegistrationItem[]> {
  const path = 'registrations';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return mapDocs<RegistrationItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllRegistrations(): Promise<RegistrationItem[]> {
  const path = 'registrations';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return mapDocs<RegistrationItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---- Projects ----
export async function fetchApprovedProjects(): Promise<{ items: ProjectItem[]; isSample: boolean }> {
  try {
    const q = query(
      collection(db, 'projects'),
      where('status', '==', 'approved'),
      limit(60)
    );
    const snap = await getDocs(q);
    if (snap.empty) return { items: SAMPLE_PROJECTS, isSample: true };
    return { items: mapDocs<ProjectItem>(snap), isSample: false };
  } catch (error) {
    console.warn('Projects fallback:', error);
    return { items: SAMPLE_PROJECTS, isSample: true };
  }
}

export async function fetchUserProjects(uid: string): Promise<ProjectItem[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return mapDocs<ProjectItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProjectsForAdmin(): Promise<ProjectItem[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return mapDocs<ProjectItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProject(
  input: {
    title: string;
    shortDescription: string;
    problemStatement: string;
    proposedSolution: string;
    technologies: string[];
    category: string;
    teamMembers: string[];
    leaderName: string;
    githubUrl: string;
    demoUrl: string;
    thumbnailKey: string;
  },
  ownerId: string,
  isAdminUser: boolean
): Promise<string> {
  const path = 'projects';
  try {
    const docRef = await addDoc(collection(db, path), {
      title: clampStr(input.title, 140),
      shortDescription: clampStr(input.shortDescription, 360),
      problemStatement: clampStr(input.problemStatement, 2000),
      proposedSolution: clampStr(input.proposedSolution, 2500),
      technologies: input.technologies.slice(0, 12),
      category: clampStr(input.category, 80),
      teamMembers: input.teamMembers.slice(0, 12),
      leaderName: clampStr(input.leaderName, 100),
      ownerId,
      githubUrl: clampStr(input.githubUrl, 300),
      demoUrl: clampStr(input.demoUrl, 300),
      thumbnailKey: clampStr(input.thumbnailKey || 'heroLab', 80),
      status: isAdminUser ? 'approved' : 'pending',
      featured: false,
      likesCount: 0,
      commentsCount: 0,
      ratingCount: 0,
      innovationSum: 0,
      feasibilitySum: 0,
      designSum: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProject(id: string, data: Partial<ProjectItem>): Promise<void> {
  const path = `projects/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (data.title !== undefined) payload.title = clampStr(data.title, 140);
    if (data.shortDescription !== undefined) payload.shortDescription = clampStr(data.shortDescription, 360);
    if (data.problemStatement !== undefined) payload.problemStatement = clampStr(data.problemStatement, 2000);
    if (data.proposedSolution !== undefined) payload.proposedSolution = clampStr(data.proposedSolution, 2500);
    if (data.technologies !== undefined) payload.technologies = data.technologies.slice(0, 12);
    if (data.category !== undefined) payload.category = clampStr(data.category, 80);
    if (data.teamMembers !== undefined) payload.teamMembers = data.teamMembers.slice(0, 12);
    if (data.leaderName !== undefined) payload.leaderName = clampStr(data.leaderName, 100);
    if (data.githubUrl !== undefined) payload.githubUrl = clampStr(data.githubUrl, 300);
    if (data.demoUrl !== undefined) payload.demoUrl = clampStr(data.demoUrl, 300);
    if (data.thumbnailKey !== undefined) payload.thumbnailKey = clampStr(data.thumbnailKey, 80);
    if (data.status !== undefined) payload.status = data.status;
    if (data.featured !== undefined) payload.featured = Boolean(data.featured);
    await updateDoc(doc(db, 'projects', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProject(id: string): Promise<void> {
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkProjectLiked(projectId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'projects', projectId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleProjectLike(projectId: string, uid: string, currentlyLiked: boolean): Promise<boolean> {
  const path = `projects/${projectId}/likes/${uid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'projects', projectId, 'likes', uid);
    const projectRef = doc(db, 'projects', projectId);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(projectRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, { userId: uid, createdAt: serverTimestamp() });
      batch.update(projectRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
      await batch.commit();
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchProjectComments(projectId: string): Promise<ProjectComment[]> {
  const path = `projects/${projectId}/comments`;
  try {
    const q = query(collection(db, 'projects', projectId, 'comments'), limit(50));
    const snap = await getDocs(q);
    return mapDocs<ProjectComment>(snap);
  } catch (error) {
    console.warn('Could not load comments:', error);
    return [];
  }
}

export async function addProjectComment(
  projectId: string,
  uid: string,
  authorName: string,
  authorDepartment: string,
  text: string
): Promise<void> {
  const path = `projects/${projectId}/comments`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(collection(db, 'projects', projectId, 'comments')), {
      userId: uid,
      authorName: clampStr(authorName, 100),
      authorDepartment: clampStr(authorDepartment || 'Student', 100),
      text: clampStr(text, 1000),
      repliesCount: 0,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', projectId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProjectComment(projectId: string, commentId: string): Promise<void> {
  const path = `projects/${projectId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'projects', projectId, 'comments', commentId));
    batch.update(doc(db, 'projects', projectId), {
      commentsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchProjectCommentReplies(
  projectId: string,
  commentId: string
): Promise<ProjectCommentReply[]> {
  try {
    const q = query(collection(db, 'projects', projectId, 'comments', commentId, 'replies'), limit(50));
    const snap = await getDocs(q);
    return mapDocs<ProjectCommentReply>(snap);
  } catch (error) {
    console.warn('Could not load replies:', error);
    return [];
  }
}

export async function addProjectCommentReply(
  projectId: string,
  commentId: string,
  uid: string,
  authorName: string,
  authorDepartment: string,
  text: string
): Promise<void> {
  const path = `projects/${projectId}/comments/${commentId}/replies`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(collection(db, 'projects', projectId, 'comments', commentId, 'replies')), {
      userId: uid,
      authorName: clampStr(authorName, 100),
      authorDepartment: clampStr(authorDepartment || 'Student', 100),
      text: clampStr(text, 1000),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', projectId, 'comments', commentId), {
      repliesCount: increment(1),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProjectCommentReply(
  projectId: string,
  commentId: string,
  replyId: string
): Promise<void> {
  const path = `projects/${projectId}/comments/${commentId}/replies/${replyId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'projects', projectId, 'comments', commentId, 'replies', replyId));
    batch.update(doc(db, 'projects', projectId, 'comments', commentId), {
      repliesCount: increment(-1),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserProjectRating(
  projectId: string,
  uid: string
): Promise<ProjectRating | null> {
  try {
    const snap = await getDoc(doc(db, 'projects', projectId, 'ratings', uid));
    return snap.exists() ? (snap.data() as ProjectRating) : null;
  } catch {
    return null;
  }
}

export async function submitProjectRating(
  projectId: string,
  uid: string,
  scores: { innovation: number; feasibility: number; design: number },
  previous: ProjectRating | null,
  currentTotals: { ratingCount: number; innovationSum: number; feasibilitySum: number; designSum: number }
): Promise<{ ratingCount: number; innovationSum: number; feasibilitySum: number; designSum: number }> {
  const path = `projects/${projectId}/ratings/${uid}`;
  const clampScore = (n: number) => Math.min(5, Math.max(1, Math.round(n)));
  const innovation = clampScore(scores.innovation);
  const feasibility = clampScore(scores.feasibility);
  const design = clampScore(scores.design);

  const nextTotals = previous
    ? {
        ratingCount: currentTotals.ratingCount,
        innovationSum: currentTotals.innovationSum - previous.innovation + innovation,
        feasibilitySum: currentTotals.feasibilitySum - previous.feasibility + feasibility,
        designSum: currentTotals.designSum - previous.design + design,
      }
    : {
        ratingCount: currentTotals.ratingCount + 1,
        innovationSum: currentTotals.innovationSum + innovation,
        feasibilitySum: currentTotals.feasibilitySum + feasibility,
        designSum: currentTotals.designSum + design,
      };

  try {
    const batch = writeBatch(db);
    const ratingRef = doc(db, 'projects', projectId, 'ratings', uid);
    if (previous) {
      batch.update(ratingRef, {
        innovation,
        feasibility,
        design,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ratingRef, {
        userId: uid,
        innovation,
        feasibility,
        design,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'projects', projectId), {
      ratingCount: nextTotals.ratingCount,
      innovationSum: nextTotals.innovationSum,
      feasibilitySum: nextTotals.feasibilitySum,
      designSum: nextTotals.designSum,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextTotals;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Saved Projects ----
export async function fetchSavedProjectIds(uid: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'saved_projects'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().projectId));
  } catch {
    return [];
  }
}

export async function toggleSavedProject(uid: string, projectId: string, saved: boolean): Promise<boolean> {
  const docId = `${uid}_${projectId}`;
  const path = `saved_projects/${docId}`;
  try {
    if (saved) {
      await deleteDoc(doc(db, 'saved_projects', docId));
      return false;
    } else {
      await setDoc(doc(db, 'saved_projects', docId), {
        userId: uid,
        projectId,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Public Members & Connections ----
export async function fetchPublicMembers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), where('isPublic', '==', true), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch {
    return [];
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleByAdmin(uid: string, role: 'student' | 'admin', email?: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      updatedAt: serverTimestamp(),
    });
    if (role === 'admin' && email) {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: clampStr(email, 200),
        grantedAt: serverTimestamp(),
      });
    } else if (role === 'student') {
      await deleteDoc(doc(db, 'admins', uid)).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendConnectionRequest(
  fromUid: string,
  fromName: string,
  toUid: string,
  toName: string,
  message: string
): Promise<void> {
  const docId = `${fromUid}_${toUid}`;
  const path = `connection_requests/${docId}`;
  try {
    await setDoc(doc(db, 'connection_requests', docId), {
      fromUid,
      fromName: clampStr(fromName, 120),
      toUid,
      toName: clampStr(toName, 120),
      message: clampStr(message, 400),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchMyConnections(uid: string): Promise<ConnectionRequest[]> {
  try {
    const [outSnap, inSnap] = await Promise.all([
      getDocs(query(collection(db, 'connection_requests'), where('fromUid', '==', uid), limit(30))),
      getDocs(query(collection(db, 'connection_requests'), where('toUid', '==', uid), limit(30))),
    ]);
    return [...mapDocs<ConnectionRequest>(outSnap), ...mapDocs<ConnectionRequest>(inSnap)];
  } catch {
    return [];
  }
}

export async function respondConnectionRequest(docId: string, status: 'accepted' | 'declined'): Promise<void> {
  const path = `connection_requests/${docId}`;
  try {
    await updateDoc(doc(db, 'connection_requests', docId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Team ----
export async function fetchTeam(): Promise<{ items: TeamMember[]; isSample: boolean }> {
  try {
    const q = query(collection(db, 'team'), where('order', '>=', 0), limit(80));
    const snap = await getDocs(q);
    if (snap.empty) return { items: SAMPLE_TEAM, isSample: true };
    const list = mapDocs<TeamMember>(snap).sort((a, b) => a.order - b.order);
    return { items: list, isSample: false };
  } catch {
    return { items: SAMPLE_TEAM, isSample: true };
  }
}

export async function createTeamMember(data: Omit<TeamMember, 'id' | 'createdAt'>): Promise<string> {
  const path = 'team';
  try {
    const ref = await addDoc(collection(db, path), {
      name: clampStr(data.name, 120),
      designation: clampStr(data.designation, 120),
      group: data.group,
      department: clampStr(data.department, 120),
      bio: clampStr(data.bio || '', 500),
      linkedin: clampStr(data.linkedin || '', 240),
      github: clampStr(data.github || '', 240),
      initials: getInitials(data.name),
      order: Math.max(0, Math.floor(data.order)),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTeamMember(id: string): Promise<void> {
  const path = `team/${id}`;
  try {
    await deleteDoc(doc(db, 'team', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Announcements ----
export async function fetchAnnouncements(): Promise<{ items: Announcement[]; isSample: boolean }> {
  try {
    const q = query(collection(db, 'announcements'), limit(40));
    const snap = await getDocs(q);
    if (snap.empty) return { items: SAMPLE_ANNOUNCEMENTS, isSample: true };
    const items = mapDocs<Announcement>(snap).sort((a, b) => Number(b.pinned) - Number(a.pinned));
    return { items, isSample: false };
  } catch {
    return { items: SAMPLE_ANNOUNCEMENTS, isSample: true };
  }
}

export async function createAnnouncement(data: {
  title: string;
  content: string;
  category: string;
  authorName: string;
  authorId: string;
  pinned: boolean;
}): Promise<string> {
  const path = 'announcements';
  try {
    const ref = await addDoc(collection(db, path), {
      title: clampStr(data.title, 160),
      content: clampStr(data.content, 2000),
      category: clampStr(data.category, 60),
      authorName: clampStr(data.authorName, 100),
      authorId: data.authorId,
      pinned: Boolean(data.pinned),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Discussions ----
export async function fetchDiscussions(): Promise<{ items: DiscussionPost[]; isSample: boolean }> {
  try {
    const q = query(collection(db, 'discussions'), limit(40));
    const snap = await getDocs(q);
    if (snap.empty) return { items: SAMPLE_DISCUSSIONS, isSample: true };
    return { items: mapDocs<DiscussionPost>(snap), isSample: false };
  } catch {
    return { items: SAMPLE_DISCUSSIONS, isSample: true };
  }
}

export async function createDiscussion(data: {
  title: string;
  body: string;
  topic: string;
  authorId: string;
  authorName: string;
  authorDepartment: string;
}): Promise<string> {
  const path = 'discussions';
  try {
    const ref = await addDoc(collection(db, path), {
      title: clampStr(data.title, 160),
      body: clampStr(data.body, 2000),
      topic: clampStr(data.topic, 60),
      authorId: data.authorId,
      authorName: clampStr(data.authorName, 100),
      authorDepartment: clampStr(data.authorDepartment, 100),
      repliesCount: 0,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchDiscussionReplies(postId: string): Promise<DiscussionReply[]> {
  try {
    const snap = await getDocs(query(collection(db, 'discussions', postId, 'replies'), limit(50)));
    return mapDocs<DiscussionReply>(snap);
  } catch {
    return [];
  }
}

export async function addDiscussionReply(
  postId: string,
  authorId: string,
  authorName: string,
  text: string
): Promise<void> {
  const path = `discussions/${postId}/replies`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(collection(db, 'discussions', postId, 'replies')), {
      authorId,
      authorName: clampStr(authorName, 100),
      text: clampStr(text, 1000),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'discussions', postId), {
      repliesCount: increment(1),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDiscussion(id: string): Promise<void> {
  const path = `discussions/${id}`;
  try {
    await deleteDoc(doc(db, 'discussions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Testimonials ----
export async function fetchTestimonials(): Promise<{ items: Testimonial[]; isSample: boolean }> {
  try {
    const q = query(collection(db, 'testimonials'), limit(20));
    const snap = await getDocs(q);
    if (snap.empty) return { items: SAMPLE_TESTIMONIALS, isSample: true };
    return { items: mapDocs<Testimonial>(snap), isSample: false };
  } catch {
    return { items: SAMPLE_TESTIMONIALS, isSample: true };
  }
}

export async function createTestimonial(data: Omit<Testimonial, 'id' | 'createdAt'>): Promise<string> {
  const path = 'testimonials';
  try {
    const ref = await addDoc(collection(db, path), {
      name: clampStr(data.name, 100),
      department: clampStr(data.department, 120),
      year: clampStr(data.year || '', 40),
      role: clampStr(data.role || 'Member', 100),
      quote: clampStr(data.quote, 600),
      initials: getInitials(data.name),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTestimonial(id: string): Promise<void> {
  const path = `testimonials/${id}`;
  try {
    await deleteDoc(doc(db, 'testimonials', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Contact Messages ----
export async function submitContactMessage(data: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const path = 'contact_messages';
  try {
    await addDoc(collection(db, path), {
      name: clampStr(data.name, 120),
      email: clampStr(data.email, 200),
      subject: clampStr(data.subject, 180),
      message: clampStr(data.message, 2500),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchContactMessages(): Promise<ContactMessage[]> {
  const path = 'contact_messages';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return mapDocs<ContactMessage>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateContactMessageStatus(id: string, status: 'new' | 'reviewed' | 'resolved'): Promise<void> {
  const path = `contact_messages/${id}`;
  try {
    await updateDoc(doc(db, 'contact_messages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(id: string): Promise<void> {
  const path = `contact_messages/${id}`;
  try {
    await deleteDoc(doc(db, 'contact_messages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Notifications ----
export async function fetchNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'notifications'), where('userId', '==', uid), limit(40)));
    return mapDocs<NotificationItem>(snap);
  } catch {
    return [];
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- One-Click Admin Seed (<= 10 core items per batch, guarded by sentinel) ----
export async function seedSampleDatabase(adminUid: string, adminName: string): Promise<void> {
  const path = 'site_settings/main';
  try {
    const batch = writeBatch(db);
    SAMPLE_EVENTS.slice(0, 4).forEach((ev) => {
      batch.set(doc(db, 'events', ev.id), {
        title: ev.title,
        category: ev.category,
        status: ev.status,
        date: ev.date,
        time: ev.time,
        venue: ev.venue,
        description: ev.description,
        bannerKey: ev.bannerKey || 'hackathon',
        capacity: ev.capacity,
        registeredCount: 0,
        organizer: ev.organizer || 'NAVARAS',
        featured: ev.featured,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    SAMPLE_PROJECTS.slice(0, 4).forEach((pr) => {
      batch.set(doc(db, 'projects', pr.id), {
        title: pr.title,
        shortDescription: pr.shortDescription,
        problemStatement: pr.problemStatement || '',
        proposedSolution: pr.proposedSolution || '',
        technologies: pr.technologies || [],
        category: pr.category,
        teamMembers: pr.teamMembers || [],
        leaderName: pr.leaderName,
        ownerId: adminUid,
        githubUrl: pr.githubUrl || '',
        demoUrl: pr.demoUrl || '',
        thumbnailKey: pr.thumbnailKey || 'heroLab',
        status: 'approved',
        featured: pr.featured,
        likesCount: 0,
        commentsCount: 0,
        ratingCount: 0,
        innovationSum: 0,
        feasibilitySum: 0,
        designSum: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    SAMPLE_TEAM.slice(0, 6).forEach((tm) => {
      batch.set(doc(db, 'team', tm.id), {
        name: tm.name,
        designation: tm.designation,
        group: tm.group,
        department: tm.department,
        bio: tm.bio || '',
        linkedin: tm.linkedin || '',
        github: tm.github || '',
        initials: tm.initials || getInitials(tm.name),
        order: tm.order,
        createdAt: serverTimestamp(),
      });
    });

    SAMPLE_ANNOUNCEMENTS.forEach((an) => {
      batch.set(doc(db, 'announcements', an.id), {
        title: an.title,
        content: an.content,
        category: an.category,
        authorName: adminName,
        authorId: adminUid,
        pinned: an.pinned,
        createdAt: serverTimestamp(),
      });
    });

    SAMPLE_TESTIMONIALS.forEach((ts) => {
      batch.set(doc(db, 'testimonials', ts.id), {
        name: ts.name,
        department: ts.department,
        year: ts.year || '',
        role: ts.role || 'Member',
        quote: ts.quote,
        initials: ts.initials || getInitials(ts.name),
        createdAt: serverTimestamp(),
      });
    });

    batch.set(doc(db, 'site_settings', 'main'), {
      ...DEFAULT_SITE_STATS,
      seeded: true,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
