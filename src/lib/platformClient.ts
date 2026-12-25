import { authFetch } from './apiClient';
import type { NavarasRoleKey } from '../db/permissions';

export interface PlatformProfileDTO {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  memberId: string;
  branch: string;
  yearOfStudy: string;
  semester?: string;
  photoDataUrl: string;
  roleKey: NavarasRoleKey;
  roleLabel: string;
  accountStatus: string;
  verified: boolean;
  xpTotal: number;
  collegeId: number | null;
  collegeName: string;
  state: string;
  city: string;
  rollNumber: string;
  phone: string;
  bio: string;
  skills: string[];
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  consentPrivacyAccepted: boolean;
  consentAcceptedAt: string | null;
  consentPublicProfile: boolean;
  consentMentorContact: boolean;
  consentAnalytics: boolean;
  consentVersion: string;
  createdAt: string;
  updatedAt: string;
}

export interface CollegeOptionDTO {
  id: number;
  name: string;
  city: string | null;
  state: string | null;
  chapterName: string | null;
  partnershipStatus: string;
}

export interface StudentProjectDTO {
  id: number;
  projectCode: string;
  ownerUid: string;
  ownerName: string;
  collegeId: number | null;
  collegeName: string;
  title: string;
  summary: string;
  problemStatement: string;
  solutionOverview: string;
  category: string;
  techStack: string[];
  repositoryUrl: string;
  demoUrl: string;
  mediaUrls: string[];
  status: string;
  mentorUid: string;
  mentorName: string;
  mentorFeedback: string;
  reviewScore: number;
  likesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MentorReviewDTO {
  id: number;
  projectId: number;
  mentorUid: string;
  mentorName: string;
  innovationScore: number;
  feasibilityScore: number;
  designScore: number;
  totalScore: number;
  feedback: string;
  recommendation: string;
  createdAt: string;
}

export interface TeamMemberDTO {
  id: number;
  teamId: number;
  userUid: string;
  userName: string;
  userBranch: string | null;
  roleInTeam: string;
  status: string;
  message: string | null;
  joinedAt: string | null;
  createdAt: string;
}

export interface StudentTeamDTO {
  id: number;
  teamCode: string;
  name: string;
  projectId: number | null;
  collegeId: number | null;
  collegeName: string;
  creatorUid: string;
  creatorName: string;
  description: string;
  domain: string;
  maxMembers: number;
  lookingForSkills: string[];
  status: string;
  acceptedCount?: number;
  members?: TeamMemberDTO[];
  isCreator?: boolean;
  createdAt: string;
}

export interface TeamMessageDTO {
  id: number;
  teamId: number;
  authorUid: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface DigitalBadgeDTO {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  iconKey: string;
  colorHex: string;
  xpBonus: number;
  criteriaText?: string;
}

export interface EarnedBadgeDTO extends DigitalBadgeDTO {
  badgeId: number;
  awardedByName: string | null;
  reason: string | null;
  awardedAt: string;
}

export interface VerifiedCertificateDTO {
  id?: number;
  certCode: string;
  userUid?: string;
  recipientName: string;
  collegeId?: number | null;
  collegeName: string;
  title: string;
  category: string;
  rankTitle: string;
  issuedByName: string;
  periodLabel: string;
  scorePoints: number;
  status: 'issued' | 'revoked';
  verificationHash: string;
  issuedAt: string;
  revokedAt?: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ScaleAnalyticsDTO {
  users: {
    total: number;
    verified: number;
    consented: number;
    active: number;
    suspended: number;
    collegeAdmins: number;
    mentors: number;
    totalXp: number;
  };
  colleges: { total: number; active: number };
  projects: { total: number; pendingReview: number; approved: number; featured: number };
  teams: { total: number; open: number };
  badges: { awarded: number };
  certificates: { issued: number; revoked: number };
  reviews: { total: number };
  roleBreakdown: { roleKey: string; label: string; count: number }[];
  stateBreakdown: { state: string; count: number }[];
  branchBreakdown: { branch: string; count: number }[];
  topColleges: { collegeId: number | null; collegeName: string; students: number; verified: number }[];
}

export interface CollegeOverviewDTO {
  assigned: boolean;
  college: {
    id: number;
    name: string;
    city: string | null;
    state: string | null;
    chapterName: string | null;
    coordinatorName: string | null;
    partnershipStatus: string;
  } | null;
  stats: {
    totalStudents: number;
    verifiedStudents: number;
    consentedStudents: number;
    totalXp: number;
    totalProjects: number;
    approvedProjects: number;
    pendingProjects: number;
    totalTeams: number;
    issuedCertificates: number;
  } | null;
  branchDistribution: { branch: string; count: number }[];
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchPlatformMeta(): Promise<{ states: string[]; categories: string[] }> {
  const res = await fetch('/api/platform/meta');
  return readJson(res);
}

export async function fetchCollegeOptions(): Promise<CollegeOptionDTO[]> {
  const res = await fetch('/api/platform/colleges/options');
  const data = await readJson<{ colleges: CollegeOptionDTO[] }>(res);
  return data.colleges;
}

export async function fetchMyPlatformOverview(): Promise<{
  profile: PlatformProfileDTO | null;
  stats: {
    projectsCount: number;
    approvedProjectsCount: number;
    teamsCount: number;
    badgesCount: number;
    certificatesCount: number;
  };
}> {
  const res = await authFetch('/api/platform/me');
  return readJson(res);
}

export async function updateMyPlatformProfile(
  patch: Partial<{
    displayName: string;
    branch: string;
    yearOfStudy: string;
    semester: string;
    memberId: string;
    collegeId: number | null;
    collegeName: string;
    state: string;
    city: string;
    rollNumber: string;
    phone: string;
    bio: string;
    skills: string[];
    linkedinUrl: string;
    githubUrl: string;
    portfolioUrl: string;
  }>
): Promise<PlatformProfileDTO> {
  const res = await authFetch('/api/platform/me/profile', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
  const data = await readJson<{ profile: PlatformProfileDTO }>(res);
  return data.profile;
}

export async function updateMyConsent(consent: {
  consentPrivacyAccepted: boolean;
  consentPublicProfile: boolean;
  consentMentorContact: boolean;
  consentAnalytics: boolean;
}): Promise<PlatformProfileDTO> {
  const res = await authFetch('/api/platform/me/consent', {
    method: 'PUT',
    body: JSON.stringify(consent),
  });
  const data = await readJson<{ profile: PlatformProfileDTO }>(res);
  return data.profile;
}

export async function downloadMyDataExport(): Promise<void> {
  const res = await authFetch('/api/platform/me/export');
  if (!res.ok) throw new Error('Unable to export your data.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'navaras-my-data.json';
  a.click();
  URL.revokeObjectURL(url);
}

// Projects
export async function fetchMyPlatformProjects(): Promise<StudentProjectDTO[]> {
  const res = await authFetch('/api/platform/me/projects');
  const data = await readJson<{ projects: StudentProjectDTO[] }>(res);
  return data.projects;
}

export async function createPlatformProject(payload: Record<string, unknown>): Promise<StudentProjectDTO> {
  const res = await authFetch('/api/platform/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ project: StudentProjectDTO }>(res);
  return data.project;
}

export async function updatePlatformProject(id: number, payload: Record<string, unknown>): Promise<StudentProjectDTO> {
  const res = await authFetch(`/api/platform/projects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ project: StudentProjectDTO }>(res);
  return data.project;
}

export async function deletePlatformProject(id: number): Promise<void> {
  const res = await authFetch(`/api/platform/projects/${id}`, { method: 'DELETE' });
  await readJson(res);
}

export async function fetchMentorProjectsQueue(params: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResponse<StudentProjectDTO>> {
  const q = new URLSearchParams();
  if (params.search) q.set('search', params.search);
  if (params.status) q.set('status', params.status);
  if (params.page) q.set('page', String(params.page));
  if (params.limit) q.set('limit', String(params.limit));
  const res = await authFetch(`/api/platform/mentor/projects?${q.toString()}`);
  return readJson(res);
}

export async function submitMentorReview(
  projectId: number,
  payload: {
    innovationScore: number;
    feasibilityScore: number;
    designScore: number;
    feedback: string;
    recommendation: string;
  }
): Promise<{ review: MentorReviewDTO; project: StudentProjectDTO }> {
  const res = await authFetch(`/api/platform/projects/${projectId}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson(res);
}

export async function fetchProjectReviews(projectId: number): Promise<MentorReviewDTO[]> {
  const res = await authFetch(`/api/platform/projects/${projectId}/reviews`);
  const data = await readJson<{ reviews: MentorReviewDTO[] }>(res);
  return data.reviews;
}

// Teams
export async function fetchPublicTeams(params: {
  search?: string;
  domain?: string;
  status?: string;
  page?: number;
}): Promise<PaginatedResponse<StudentTeamDTO>> {
  const q = new URLSearchParams();
  if (params.search) q.set('search', params.search);
  if (params.domain) q.set('domain', params.domain);
  if (params.status) q.set('status', params.status);
  if (params.page) q.set('page', String(params.page));
  const res = await fetch(`/api/platform/teams?${q.toString()}`);
  return readJson(res);
}

export async function fetchMyTeams(): Promise<StudentTeamDTO[]> {
  const res = await authFetch('/api/platform/me/teams');
  const data = await readJson<{ teams: StudentTeamDTO[] }>(res);
  return data.teams;
}

export async function createTeam(payload: {
  name: string;
  description: string;
  domain: string;
  maxMembers: number;
  lookingForSkills: string[];
}): Promise<StudentTeamDTO> {
  const res = await authFetch('/api/platform/teams', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ team: StudentTeamDTO }>(res);
  return data.team;
}

export async function requestJoinTeam(
  teamId: number,
  payload: { roleInTeam: string; message: string }
): Promise<TeamMemberDTO> {
  const res = await authFetch(`/api/platform/teams/${teamId}/join`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ member: TeamMemberDTO }>(res);
  return data.member;
}

export async function updateTeamMemberStatus(
  teamId: number,
  memberId: number,
  status: 'accepted' | 'rejected' | 'left'
): Promise<TeamMemberDTO> {
  const res = await authFetch(`/api/platform/teams/${teamId}/members/${memberId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  const data = await readJson<{ member: TeamMemberDTO }>(res);
  return data.member;
}

export async function fetchTeamMessages(teamId: number): Promise<TeamMessageDTO[]> {
  const res = await authFetch(`/api/platform/teams/${teamId}/messages`);
  const data = await readJson<{ messages: TeamMessageDTO[] }>(res);
  return data.messages;
}

export async function sendTeamMessage(teamId: number, body: string): Promise<TeamMessageDTO> {
  const res = await authFetch(`/api/platform/teams/${teamId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
  const data = await readJson<{ message: TeamMessageDTO }>(res);
  return data.message;
}

// College Admin
export async function fetchCollegeOverview(collegeId?: number | null): Promise<CollegeOverviewDTO> {
  const q = collegeId ? `?collegeId=${collegeId}` : '';
  const res = await authFetch(`/api/platform/college/overview${q}`);
  return readJson(res);
}

export async function fetchCollegeStudents(params: {
  collegeId?: number | null;
  search?: string;
  verified?: string;
  page?: number;
}): Promise<PaginatedResponse<PlatformProfileDTO>> {
  const q = new URLSearchParams();
  if (params.collegeId) q.set('collegeId', String(params.collegeId));
  if (params.search) q.set('search', params.search);
  if (params.verified && params.verified !== 'all') q.set('verified', params.verified);
  if (params.page) q.set('page', String(params.page));
  const res = await authFetch(`/api/platform/college/students?${q.toString()}`);
  return readJson(res);
}

export async function verifyCollegeStudent(uid: string, verified: boolean): Promise<PlatformProfileDTO> {
  const res = await authFetch(`/api/platform/college/students/${encodeURIComponent(uid)}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({ verified }),
  });
  const data = await readJson<{ student: PlatformProfileDTO }>(res);
  return data.student;
}

export async function fetchCollegeProjects(params: {
  collegeId?: number | null;
  search?: string;
  status?: string;
  page?: number;
}): Promise<PaginatedResponse<StudentProjectDTO>> {
  const q = new URLSearchParams();
  if (params.collegeId) q.set('collegeId', String(params.collegeId));
  if (params.search) q.set('search', params.search);
  if (params.status) q.set('status', params.status);
  if (params.page) q.set('page', String(params.page));
  const res = await authFetch(`/api/platform/college/projects?${q.toString()}`);
  return readJson(res);
}

export async function downloadCollegeCsvExport(collegeId?: number | null): Promise<void> {
  const q = collegeId ? `?collegeId=${collegeId}` : '';
  const res = await authFetch(`/api/platform/college/export.csv${q}`);
  if (!res.ok) throw new Error('Unable to export college CSV.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `navaras-college-students.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// Super Admin Scale Analytics & Users
export async function fetchScaleAnalytics(): Promise<ScaleAnalyticsDTO> {
  const res = await authFetch('/api/platform/admin/analytics');
  return readJson(res);
}

export async function fetchAdminUsersPaginated(params: {
  search?: string;
  roleKey?: string;
  state?: string;
  collegeId?: number | null;
  verified?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResponse<PlatformProfileDTO>> {
  const q = new URLSearchParams();
  if (params.search) q.set('search', params.search);
  if (params.roleKey && params.roleKey !== 'all') q.set('roleKey', params.roleKey);
  if (params.state && params.state !== 'all') q.set('state', params.state);
  if (params.collegeId) q.set('collegeId', String(params.collegeId));
  if (params.verified && params.verified !== 'all') q.set('verified', params.verified);
  if (params.status && params.status !== 'all') q.set('status', params.status);
  if (params.page) q.set('page', String(params.page));
  if (params.limit) q.set('limit', String(params.limit));
  const res = await authFetch(`/api/platform/admin/users?${q.toString()}`);
  return readJson(res);
}

export async function assignUserCollege(uid: string, collegeId: number | null): Promise<PlatformProfileDTO> {
  const res = await authFetch(`/api/platform/admin/users/${encodeURIComponent(uid)}/college`, {
    method: 'PATCH',
    body: JSON.stringify({ collegeId }),
  });
  const data = await readJson<{ user: PlatformProfileDTO }>(res);
  return data.user;
}

// Badges & Verified Certificates
export async function fetchAllBadges(): Promise<DigitalBadgeDTO[]> {
  const res = await fetch('/api/platform/badges');
  const data = await readJson<{ badges: DigitalBadgeDTO[] }>(res);
  return data.badges;
}

export async function fetchMyBadges(): Promise<EarnedBadgeDTO[]> {
  const res = await authFetch('/api/platform/me/badges');
  const data = await readJson<{ badges: EarnedBadgeDTO[] }>(res);
  return data.badges;
}

export async function createBadge(payload: {
  code: string;
  title: string;
  description: string;
  category: string;
  iconKey: string;
  colorHex: string;
  xpBonus: number;
  criteriaText: string;
}): Promise<DigitalBadgeDTO> {
  const res = await authFetch('/api/platform/admin/badges', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ badge: DigitalBadgeDTO }>(res);
  return data.badge;
}

export async function awardBadgeToStudent(payload: {
  userUid: string;
  badgeId: number;
  reason: string;
}): Promise<void> {
  const res = await authFetch('/api/platform/admin/badges/award', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  await readJson(res);
}

export async function fetchMyVerifiedCertificates(): Promise<VerifiedCertificateDTO[]> {
  const res = await authFetch('/api/platform/me/certificates');
  const data = await readJson<{ certificates: VerifiedCertificateDTO[] }>(res);
  return data.certificates;
}

export async function fetchAdminCertificates(page = 1): Promise<PaginatedResponse<VerifiedCertificateDTO>> {
  const res = await authFetch(`/api/platform/admin/certificates?page=${page}&limit=30`);
  return readJson(res);
}

export async function issueVerifiedCertificate(payload: {
  userUid: string;
  title: string;
  category: string;
  rankTitle: string;
  periodLabel: string;
  scorePoints?: number;
}): Promise<VerifiedCertificateDTO> {
  const res = await authFetch('/api/platform/admin/certificates/issue', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ certificate: VerifiedCertificateDTO }>(res);
  return data.certificate;
}

export async function revokeVerifiedCertificate(id: number): Promise<VerifiedCertificateDTO> {
  const res = await authFetch(`/api/platform/admin/certificates/${id}/revoke`, {
    method: 'PATCH',
  });
  const data = await readJson<{ certificate: VerifiedCertificateDTO }>(res);
  return data.certificate;
}

export async function verifyPublicCertificate(certCode: string): Promise<VerifiedCertificateDTO> {
  const res = await fetch(`/api/platform/certificates/verify/${encodeURIComponent(certCode)}`);
  const data = await readJson<{ certificate: VerifiedCertificateDTO }>(res);
  return data.certificate;
}
