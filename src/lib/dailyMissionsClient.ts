import { authFetch } from './apiClient';
import { auth } from './firebase';
import type { MissionDifficulty, WEEKLY_SPECIALS } from './dailyMissionsConstants';
import type { ComputedRankProfile, RankDirectoryEntry, VerifiedStudentRankDTO } from './rankSystem';
import type { ScheduleMode, TargetScope, TaskWindowState } from './taskScheduling';

export interface AcademicBranchDTO {
  id: number;
  code: string;
  name: string;
  shortName: string;
  description: string;
  colorHex: string;
  aliases: string[];
  isActive: boolean;
  isSystemDefault: boolean;
  createdAt?: string;
}

export interface TaskStudentGroupDTO {
  id: number;
  name: string;
  description: string;
  branchCode: string;
  collegeId: number | null;
  memberUids: string[];
  createdByName: string;
  createdAt?: string;
}

export interface AdminStudentPickerDTO {
  uid: string;
  displayName: string;
  email: string;
  branch: string | null;
  yearOfStudy: string | null;
  semester: string | null;
  collegeId: number | null;
  collegeName: string | null;
}

export interface TaskAttachmentRefDTO {
  name: string;
  url: string;
  type?: string;
}

export interface SubmissionHistoryEntryDTO {
  attemptNumber: number;
  submissionCode: string;
  isLate: boolean;
  lateByMinutes: number;
  status: string;
  attachmentName: string;
  submittedAt: string;
}

export interface MissionSubmissionSummary {
  id: number;
  submissionCode?: string;
  status: 'pending' | 'submitted' | 'approved' | 'rejected';
  submissionText: string;
  projectLink: string;
  githubUrl?: string;
  videoUrl: string;
  attachmentName: string;
  attachmentMimeType: string;
  attachmentSizeBytes?: number;
  hasProtectedFile?: boolean;
  isLate?: boolean;
  lateByMinutes?: number;
  marksAwarded?: number | null;
  maxMarks?: number;
  starsAwarded?: number;
  reviewFeedback: string;
  xpAwarded: number;
  attemptCount: number;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface DailyTaskDTO {
  id: number;
  title: string;
  description: string;
  instructions: string;
  category: string;
  difficulty: MissionDifficulty;
  xpReward: number;
  starReward: number;
  maxAttempts: number;
  taskType: 'daily' | 'weekly' | 'special';
  scheduleMode: ScheduleMode;
  weeklyDayKey: string;
  targetScope: TargetScope;
  targetBranches: string[];
  targetCollegeIds: number[];
  targetYears: string[];
  targetSemesters: string[];
  targetStudentUids: string[];
  targetGroupIds: number[];
  targetSkills: string[];
  submissionTypes: string[];
  allowedFileTypes: string[];
  maxFileSizeKb: number;
  attachments: TaskAttachmentRefDTO[];
  startDate: string;
  startTimeIst: string;
  deadlineDate: string;
  deadlineTimeIst: string;
  startAtIso: string | null;
  deadlineAtIso: string | null;
  lateDeadlineAtIso: string | null;
  allowLateSubmission: boolean;
  lateGraceMinutes: number;
  lifecycleStatus: 'draft' | 'scheduled' | 'published' | 'paused' | 'expired';
  windowState: TaskWindowState;
  secondsUntilStart: number;
  secondsUntilDeadline: number;
  secondsUntilLateClose: number;
  isLateWindow: boolean;
  canSubmitNow: boolean;
  isActive: boolean;
  isFeatured: boolean;
  submissionsCount: number;
  approvalsCount: number;
  isPersonalized?: boolean;
  matchesUserProfile?: boolean;
  isTodaySpecial?: boolean;
  mySubmission?: MissionSubmissionSummary | null;
  submissionHistory?: SubmissionHistoryEntryDTO[];
  createdByUid?: string;
  createdByName?: string;
}

export interface MissionCatalogResponse {
  serverNowIso: string;
  timezone: string;
  todayKey: string;
  weekdayKey: string;
  weeklySpecials: typeof WEEKLY_SPECIALS;
  categories: string[];
  branches: AcademicBranchDTO[];
  myAcademicProfile: {
    branch: string;
    collegeId: number | null;
    collegeName: string;
    yearOfStudy: string;
    semester: string;
  } | null;
  tasks: DailyTaskDTO[];
  colleges: { id: number; name: string; city: string | null }[];
}

export interface StreakCalendarDay {
  date: string;
  dayNum: number;
  weekday: string;
  active: boolean;
  graceUsed: boolean;
  isToday: boolean;
}

export interface MissionBadgeDTO {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  colorHex: string;
  xpBonus: number;
  criteriaText: string | null;
  unlocked: boolean;
  awardedAt: string | null;
}

export interface MissionDashboardResponse {
  serverNowIso?: string;
  todayKey: string;
  weekdayKey: string;
  user: {
    uid: string;
    displayName: string;
    branch: string;
    yearOfStudy?: string;
    semester?: string;
    collegeId: number | null;
    collegeName: string;
    photoDataUrl: string;
    roleKey: string;
  };
  xp: {
    total: number;
    verifiedLedgerXp: number;
    bonusStars?: number;
    rank: { level: number; title: string; nextLevelXp: number; progressPct: number };
    rankProfile?: ComputedRankProfile & {
      completedTasks: number;
      projectsCount: number;
      competitionWins: number;
      currentStreak: number;
      badgesCount: number;
      verifiedAt: string;
    };
  };
  streak: {
    currentStreak: number;
    longestStreak: number;
    graceCredits: number;
    lastActiveDate: string;
    calendar28: StreakCalendarDay[];
    milestones: {
      days: number;
      code: string;
      title: string;
      badge: string;
      xpBonus: number;
      color: string;
      description: string;
      unlocked: boolean;
      progressPct: number;
    }[];
  };
  stats: {
    completedTasks: number;
    awaitingReview: number;
    pendingTasks: number;
    rejectedTasks: number;
    completedToday: number;
    dailyGoal: number;
    dailyProgressPct: number;
    approvalRate: number;
    bonusStars?: number;
    unreadNotifications: number;
  };
  badges: MissionBadgeDTO[];
  performance: {
    weeklyTrend: { date: string; label: string; xp: number }[];
    categoryBreakdown: { category: string; submitted: number; approved: number; xp: number }[];
    recentXpLedger: {
      id: number;
      amount: number;
      reason: string;
      category: string;
      sourceType: string;
      awardedByName: string;
      createdAt: string;
    }[];
  };
  submissions: {
    id: number;
    submissionCode?: string;
    taskId: number;
    taskTitle: string;
    taskCategory: string;
    taskDifficulty: string;
    taskXpReward: number;
    status: 'pending' | 'submitted' | 'approved' | 'rejected';
    submissionText: string;
    projectLink: string;
    githubUrl?: string;
    videoUrl: string;
    attachmentName: string;
    isLate?: boolean;
    lateByMinutes?: number;
    marksAwarded?: number | null;
    maxMarks?: number;
    starsAwarded?: number;
    reviewFeedback: string;
    xpAwarded: number;
    attemptCount: number;
    submittedAt: string | null;
    reviewedAt: string | null;
    reviewedByName: string;
  }[];
}

export interface MissionLeaderboardEntry {
  rank: number;
  uid: string;
  displayName: string;
  photoDataUrl: string;
  collegeId: number | null;
  collegeName: string;
  branch: string;
  xp: number;
  streak: number;
  completedTasks: number;
  badgesCount: number;
  rankTitle: string;
  rankInfo?: ComputedRankProfile;
}

export interface CollegeLeaderboardEntry {
  rank: number;
  collegeId: number | null;
  collegeName: string;
  totalXp: number;
  membersCount: number;
  completedTasks: number;
  rankInfo?: ComputedRankProfile;
}

export interface MissionNotificationDTO {
  id: number;
  notifType: string;
  title: string;
  message: string;
  actionRoute: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPrefsDTO {
  dailyMissionAlerts: boolean;
  pendingTaskReminders: boolean;
  deadlineApproachAlerts?: boolean;
  taskExpiryAlerts?: boolean;
  submissionApprovalAlerts: boolean;
  streakReminders: boolean;
  competitionAnnouncements: boolean;
  weeklyResults: boolean;
}

export interface AdminSubmissionDTO {
  id: number;
  submissionCode: string;
  taskId: number;
  taskTitle: string;
  taskCategory: string;
  taskDifficulty: string;
  taskXpReward: number;
  taskStarReward: number;
  userUid: string;
  userName: string;
  userBranch: string;
  userYear: string;
  userSemester: string;
  userCollegeId: number | null;
  userCollegeName: string;
  userPhotoUrl: string;
  status: 'pending' | 'submitted' | 'approved' | 'rejected';
  submissionText: string;
  projectLink: string;
  githubUrl: string;
  videoUrl: string;
  attachmentName: string;
  attachmentMimeType: string;
  attachmentSizeBytes: number;
  hasProtectedFile: boolean;
  isLate: boolean;
  lateByMinutes: number;
  marksAwarded: number | null;
  maxMarks: number;
  starsAwarded: number;
  attemptCount: number;
  reviewFeedback: string;
  reviewedByName: string;
  xpAwarded: number;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface AdminMissionsOverviewDTO {
  serverNowIso: string;
  canManageTasks: boolean;
  canManageGlobal: boolean;
  scopedCollegeId: number | null;
  summary: {
    totalTasks: number;
    activeTasks: number;
    scheduledTasks: number;
    pendingReview: number;
    approved: number;
    rejected: number;
    lateSubmissions: number;
    avgMarks: number;
    totalXpDistributed: number;
    totalStarsDistributed: number;
  };
  tasks: DailyTaskDTO[];
  submissions: AdminSubmissionDTO[];
  analytics: {
    byCategory: { category: string; submissions: number; approvals: number }[];
    byBranch: { branch: string; count: number }[];
    branchCompletion: {
      branch: string;
      submitted: number;
      approved: number;
      late: number;
      completionRate: number;
      avgMarks: number;
    }[];
    topColleges: {
      collegeName: string;
      submissions: number;
      approved: number;
      totalXp: number;
    }[];
    statusBreakdown: { name: string; value: number; color: string }[];
  };
  activeLearners: {
    uid: string;
    displayName: string;
    branch: string;
    collegeName: string;
    xpTotal: number;
    currentStreak: number;
    longestStreak: number;
    totalSubmissions: number;
    totalApproved: number;
    lastActiveDate: string;
  }[];
  badges: {
    id: number;
    code: string;
    title: string;
    description: string;
    category: string;
    colorHex: string;
    xpBonus: number;
    criteriaText: string | null;
  }[];
  colleges: { id: number; name: string }[];
  branches: AcademicBranchDTO[];
  groups: TaskStudentGroupDTO[];
}

export interface TaskUpsertPayload {
  title: string;
  description: string;
  instructions: string;
  category: string;
  difficulty: MissionDifficulty;
  xpReward: number;
  starReward: number;
  maxAttempts: number;
  taskType: 'daily' | 'weekly' | 'special';
  scheduleMode: ScheduleMode;
  weeklyDayKey: string;
  targetScope: TargetScope;
  targetBranches: string[];
  targetCollegeIds: number[];
  targetYears: string[];
  targetSemesters: string[];
  targetStudentUids: string[];
  targetGroupIds: number[];
  submissionTypes: string[];
  allowedFileTypes: string[];
  maxFileSizeKb: number;
  attachments: TaskAttachmentRefDTO[];
  startDate: string;
  startTimeIst: string;
  deadlineDate: string;
  deadlineTimeIst: string;
  allowLateSubmission: boolean;
  lateGraceMinutes: number;
  lifecycleStatus: 'draft' | 'scheduled' | 'published' | 'paused';
  isActive: boolean;
  isFeatured: boolean;
  notifyStudents: boolean;
}

export interface SubmitTaskResponse {
  submission: {
    id: number;
    submissionCode: string;
    taskId: number;
    status: string;
    attemptCount: number;
    isLate: boolean;
    lateByMinutes: number;
    submittedAt: string;
    submittedAtIst: string;
  };
  message: string;
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

async function optionalAuthFetch(url: string): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return fetch(url);
  try {
    const token = await user.getIdToken();
    return fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    return fetch(url);
  }
}

export async function fetchAcademicBranches(): Promise<AcademicBranchDTO[]> {
  const res = await fetch('/api/missions/branches');
  const data = await readJson<{ branches: AcademicBranchDTO[] }>(res);
  return data.branches;
}

export async function fetchMissionCatalog(): Promise<MissionCatalogResponse> {
  const res = await optionalAuthFetch('/api/missions/catalog');
  return readJson<MissionCatalogResponse>(res);
}

export async function fetchMissionDashboard(): Promise<MissionDashboardResponse> {
  const res = await authFetch('/api/missions/dashboard');
  return readJson<MissionDashboardResponse>(res);
}

export async function startMissionTask(taskId: number): Promise<void> {
  const res = await authFetch(`/api/missions/tasks/${taskId}/start`, { method: 'POST' });
  await readJson(res);
}

export async function submitMissionTask(
  taskId: number,
  payload: {
    submissionText: string;
    projectLink?: string;
    githubUrl?: string;
    videoUrl?: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentDataUrl?: string;
  }
): Promise<SubmitTaskResponse> {
  const res = await authFetch(`/api/missions/tasks/${taskId}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<SubmitTaskResponse>(res);
}

export async function downloadProtectedSubmissionFile(subId: number, fileName: string): Promise<void> {
  const res = await authFetch(`/api/missions/submissions/${subId}/file`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Could not download file.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'submission-file';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchMissionLeaderboard(
  period: 'daily' | 'weekly' | 'monthly' | 'college' | 'national',
  collegeId?: number | null
): Promise<{ period: string; entries: MissionLeaderboardEntry[]; collegeRankings: CollegeLeaderboardEntry[] }> {
  const qs = new URLSearchParams({ period });
  if (collegeId) qs.set('collegeId', String(collegeId));
  const res = await fetch(`/api/missions/leaderboard?${qs.toString()}`);
  return readJson(res);
}

export async function fetchMissionNotifications(): Promise<{
  notifications: MissionNotificationDTO[];
  preferences: NotificationPrefsDTO;
}> {
  const res = await authFetch('/api/missions/notifications');
  return readJson(res);
}

export async function syncMissionReminders(): Promise<MissionNotificationDTO[]> {
  const res = await authFetch('/api/missions/notifications/sync-reminders', { method: 'POST' });
  const data = await readJson<{ notifications: MissionNotificationDTO[] }>(res);
  return data.notifications;
}

export async function saveNotificationPrefs(prefs: NotificationPrefsDTO): Promise<NotificationPrefsDTO> {
  const res = await authFetch('/api/missions/notifications/preferences', {
    method: 'PUT',
    body: JSON.stringify(prefs),
  });
  const data = await readJson<{ preferences: NotificationPrefsDTO }>(res);
  return data.preferences;
}

export async function markNotificationsRead(id?: number): Promise<void> {
  const res = await authFetch('/api/missions/notifications/mark-read', {
    method: 'POST',
    body: JSON.stringify(id ? { id } : {}),
  });
  await readJson(res);
}

export async function fetchAdminMissionsOverview(): Promise<AdminMissionsOverviewDTO> {
  const res = await authFetch('/api/missions/admin/overview');
  return readJson<AdminMissionsOverviewDTO>(res);
}

export async function searchAdminStudents(q = ''): Promise<AdminStudentPickerDTO[]> {
  const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  const res = await authFetch(`/api/missions/admin/students${qs}`);
  const data = await readJson<{ students: AdminStudentPickerDTO[] }>(res);
  return data.students;
}

export async function createBranchApi(payload: {
  code: string;
  name: string;
  shortName: string;
  description: string;
  colorHex: string;
  aliases: string[];
}): Promise<AcademicBranchDTO> {
  const res = await authFetch('/api/missions/admin/branches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ branch: AcademicBranchDTO }>(res);
  return data.branch;
}

export async function updateBranchApi(
  id: number,
  payload: Partial<{ name: string; shortName: string; description: string; colorHex: string; aliases: string[]; isActive: boolean }>
): Promise<AcademicBranchDTO> {
  const res = await authFetch(`/api/missions/admin/branches/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ branch: AcademicBranchDTO }>(res);
  return data.branch;
}

export async function deleteBranchApi(id: number): Promise<void> {
  const res = await authFetch(`/api/missions/admin/branches/${id}`, { method: 'DELETE' });
  await readJson(res);
}

export async function createStudentGroupApi(payload: {
  name: string;
  description: string;
  branchCode: string;
  memberUids: string[];
}): Promise<TaskStudentGroupDTO> {
  const res = await authFetch('/api/missions/admin/groups', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ group: TaskStudentGroupDTO }>(res);
  return data.group;
}

export async function deleteStudentGroupApi(id: number): Promise<void> {
  const res = await authFetch(`/api/missions/admin/groups/${id}`, { method: 'DELETE' });
  await readJson(res);
}

export async function createDailyTaskApi(payload: TaskUpsertPayload): Promise<DailyTaskDTO> {
  const res = await authFetch('/api/missions/admin/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ task: DailyTaskDTO }>(res);
  return data.task;
}

export async function updateDailyTaskApi(id: number, payload: Partial<TaskUpsertPayload>): Promise<DailyTaskDTO> {
  const res = await authFetch(`/api/missions/admin/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ task: DailyTaskDTO }>(res);
  return data.task;
}

export async function duplicateDailyTaskApi(id: number): Promise<DailyTaskDTO> {
  const res = await authFetch(`/api/missions/admin/tasks/${id}/duplicate`, { method: 'POST' });
  const data = await readJson<{ task: DailyTaskDTO }>(res);
  return data.task;
}

export async function setDailyTaskStatusApi(id: number, status: 'draft' | 'scheduled' | 'published' | 'paused'): Promise<DailyTaskDTO> {
  const res = await authFetch(`/api/missions/admin/tasks/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
  const data = await readJson<{ task: DailyTaskDTO }>(res);
  return data.task;
}

export async function deleteDailyTaskApi(id: number): Promise<void> {
  const res = await authFetch(`/api/missions/admin/tasks/${id}`, { method: 'DELETE' });
  await readJson(res);
}

export async function reviewMissionSubmissionApi(
  subId: number,
  decision: 'approved' | 'rejected',
  feedback: string,
  marksAwarded?: number | null
): Promise<{
  ok: boolean;
  decision: string;
  xpAwarded: number;
  starsAwarded: number;
  marksAwarded: number | null;
  streak: { currentStreak: number; unlockedTitles: string[] } | null;
}> {
  const res = await authFetch(`/api/missions/admin/submissions/${subId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, feedback, marksAwarded }),
  });
  return readJson(res);
}

export async function createMissionBadgeApi(payload: {
  title: string;
  code: string;
  description: string;
  category: string;
  colorHex: string;
  xpBonus: number;
  criteriaText: string;
}) {
  const res = await authFetch('/api/missions/admin/badges', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson(res);
}

export async function broadcastMissionAlertApi(payload: {
  notifType: 'daily_mission' | 'competition' | 'weekly_result' | 'streak_reminder';
  title: string;
  message: string;
}): Promise<{ ok: boolean; sent: number }> {
  const res = await authFetch('/api/missions/admin/broadcast', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson(res);
}

export async function exportMissionsCsvApi(filters?: {
  branch?: string;
  status?: string;
  collegeId?: string;
  lateOnly?: boolean;
}): Promise<void> {
  const qs = new URLSearchParams();
  if (filters?.branch) qs.set('branch', filters.branch);
  if (filters?.status && filters.status !== 'all') qs.set('status', filters.status);
  if (filters?.collegeId) qs.set('collegeId', filters.collegeId);
  if (filters?.lateOnly) qs.set('lateOnly', 'true');
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const res = await authFetch(`/api/missions/admin/export-csv${suffix}`);
  if (!res.ok) throw new Error('Failed to export CSV report.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `navaras-branch-tasks-report.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchVerifiedRankByUid(uid: string): Promise<VerifiedStudentRankDTO | null> {
  try {
    const res = await fetch(`/api/missions/rank/${encodeURIComponent(uid)}`);
    if (!res.ok) return null;
    return await readJson<VerifiedStudentRankDTO>(res);
  } catch {
    return null;
  }
}

export async function fetchRankDirectory(): Promise<Record<string, RankDirectoryEntry>> {
  try {
    const res = await fetch('/api/missions/rank-directory');
    if (!res.ok) return {};
    const data = await readJson<{ ranks: Record<string, RankDirectoryEntry> }>(res);
    return data.ranks || {};
  } catch {
    return {};
  }
}
