import { authFetch } from './apiClient';

export interface PersonaDTO {
  key: string;
  label: string;
  group: string;
}

export interface LearningCourseDTO {
  id: number;
  slug: string;
  title: string;
  category: string;
  level: string;
  format: 'course' | 'notes' | 'video' | 'resource';
  instructorName: string;
  description: string;
  modules: string[];
  resourceUrl: string;
  durationMinutes: number;
  priceInr: number;
  isPremium: boolean;
  status: string;
  enrollmentsCount: number;
}

export interface EnrollmentDTO {
  id: number;
  courseId: number;
  progressPct: number;
  completed: boolean;
}

export interface ResumeDTO {
  fullName: string;
  headline: string;
  summary: string;
  email: string;
  phone: string;
  location: string;
  skills: string[];
  education: { school: string; degree: string; year: string }[];
  experience: { role: string; company: string; period: string; highlights: string }[];
  projects: { name: string; link: string; summary: string }[];
}

export interface CareerGigDTO {
  id: number;
  title: string;
  companyOrClient: string;
  gigType: 'freelance' | 'interview_guide' | 'guidance';
  budgetLabel: string;
  skills: string[];
  description: string;
  applyUrl: string;
  status: string;
}

export interface BusinessVentureDTO {
  id: number;
  title: string;
  ventureType: 'business_idea' | 'startup' | 'cofounder' | 'earning';
  stage: string;
  industry: string;
  seekingRoles: string[];
  summary: string;
  investmentLabel: string;
  contactUrl: string;
  ownerName: string;
  upvotes: number;
  createdAt: string;
}

export interface NetworkPersonDTO {
  uid: string;
  displayName: string;
  persona: string;
  headline: string;
  collegeName: string;
  state: string;
  skills: string[];
  roleKey: string;
  verified: boolean;
  xpTotal: number;
}

export interface CommunityGroupDTO {
  id: number;
  name: string;
  category: string;
  description: string;
  creatorName: string;
  membersCount: number;
}

export interface DirectMessageDTO {
  id: number;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  body: string;
  createdAt: string;
}

export interface CompetitionDTO {
  id: number;
  title: string;
  organizer: string;
  category: string;
  prizeLabel: string;
  deadlineDate: string;
  description: string;
  rulesText: string;
  isSponsored: boolean;
  status: string;
  entriesCount: number;
}

export interface MonetizationPlanDTO {
  id: number;
  code: string;
  name: string;
  category: string;
  priceInr: number;
  billingCycle: string;
  description: string;
  features: string[];
  paymentEnabled: boolean;
  active: boolean;
}

export interface ContentReportDTO {
  id: number;
  reporterName: string;
  entityType: string;
  entityId: string;
  reason: string;
  status: string;
  resolutionNote: string;
  createdAt: string;
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export async function fetchEcosystemMeta(): Promise<{ personas: PersonaDTO[] }> {
  return readJson(await fetch('/api/ecosystem/meta'));
}

export async function fetchEcosystemDashboard() {
  return readJson<{
    profile: {
      uid: string;
      displayName: string;
      persona: string;
      username: string;
      headline: string;
      qualification: string;
      interests: string[];
      monetizationTier: string;
    } | null;
    completionPct: number;
    recommendedCourses: LearningCourseDTO[];
    recommendedOpportunities: { id: number; title: string; opportunityType: string; location: string; compensation: string }[];
    trendingProjects: { id: number; title: string; category: string; ownerName: string; likesCount: number }[];
    upcomingCompetitions: CompetitionDTO[];
    suggestedConnections: { uid: string; displayName: string; persona: string; headline: string; collegeName: string; verified: boolean }[];
    enrollmentsCount: number;
    completedCoursesCount: number;
  }>(await authFetch('/api/ecosystem/dashboard'));
}

export async function saveMyPersona(payload: Record<string, unknown>) {
  return readJson(await authFetch('/api/ecosystem/me/persona', { method: 'PUT', body: JSON.stringify(payload) }));
}

export async function fetchCourses(params: { format?: string; search?: string } = {}): Promise<LearningCourseDTO[]> {
  const q = new URLSearchParams();
  if (params.format && params.format !== 'all') q.set('format', params.format);
  if (params.search) q.set('search', params.search);
  const data = await readJson<{ courses: LearningCourseDTO[] }>(await fetch(`/api/ecosystem/courses?${q.toString()}`));
  return data.courses;
}

export async function createCourse(payload: Record<string, unknown>): Promise<LearningCourseDTO> {
  const data = await readJson<{ course: LearningCourseDTO }>(await authFetch('/api/ecosystem/courses', { method: 'POST', body: JSON.stringify(payload) }));
  return data.course;
}

export async function fetchMyEnrollments(): Promise<EnrollmentDTO[]> {
  const data = await readJson<{ enrollments: EnrollmentDTO[] }>(await authFetch('/api/ecosystem/me/enrollments'));
  return data.enrollments;
}

export async function enrollInCourse(courseId: number) {
  return readJson(await authFetch(`/api/ecosystem/courses/${courseId}/enroll`, { method: 'POST' }));
}

export async function updateCourseProgress(courseId: number, progressPct: number) {
  return readJson(await authFetch(`/api/ecosystem/courses/${courseId}/progress`, { method: 'PATCH', body: JSON.stringify({ progressPct }) }));
}

export async function fetchCareerHub(gigType = 'all') {
  return readJson<{
    gigs: CareerGigDTO[];
    jobs: { id: number; title: string; opportunityType: string; location: string; compensation: string; applicationUrl: string; deadline: string; description: string }[];
  }>(await fetch(`/api/ecosystem/career/gigs?gigType=${encodeURIComponent(gigType)}`));
}

export async function createCareerGig(payload: Record<string, unknown>) {
  return readJson(await authFetch('/api/ecosystem/career/gigs', { method: 'POST', body: JSON.stringify(payload) }));
}

export async function fetchMyResume(): Promise<ResumeDTO | null> {
  const data = await readJson<{ resume: ResumeDTO | null }>(await authFetch('/api/ecosystem/me/resume'));
  return data.resume;
}

export async function saveMyResume(payload: ResumeDTO) {
  return readJson(await authFetch('/api/ecosystem/me/resume', { method: 'PUT', body: JSON.stringify(payload) }));
}

export async function fetchVentures(ventureType = 'all', search = ''): Promise<BusinessVentureDTO[]> {
  const q = new URLSearchParams();
  if (ventureType !== 'all') q.set('ventureType', ventureType);
  if (search) q.set('search', search);
  const data = await readJson<{ ventures: BusinessVentureDTO[] }>(await fetch(`/api/ecosystem/ventures?${q.toString()}`));
  return data.ventures;
}

export async function createVenture(payload: Record<string, unknown>) {
  return readJson(await authFetch('/api/ecosystem/ventures', { method: 'POST', body: JSON.stringify(payload) }));
}

export async function upvoteVenture(id: number) {
  return readJson<{ venture: { id: number; upvotes: number } }>(await authFetch(`/api/ecosystem/ventures/${id}/upvote`, { method: 'POST' }));
}

export async function fetchNetworkPeople(persona = 'all', search = ''): Promise<NetworkPersonDTO[]> {
  const q = new URLSearchParams();
  if (persona !== 'all') q.set('persona', persona);
  if (search) q.set('search', search);
  const data = await readJson<{ people: NetworkPersonDTO[] }>(await fetch(`/api/ecosystem/network/people?${q.toString()}`));
  return data.people;
}

export async function fetchFollowingUids(): Promise<string[]> {
  const data = await readJson<{ followingUids: string[] }>(await authFetch('/api/ecosystem/me/following'));
  return data.followingUids;
}

export async function toggleFollowUser(targetUid: string): Promise<{ following: boolean }> {
  return readJson(await authFetch(`/api/ecosystem/network/follow/${encodeURIComponent(targetUid)}`, { method: 'POST' }));
}

export async function fetchCommunityGroups(): Promise<CommunityGroupDTO[]> {
  const data = await readJson<{ groups: CommunityGroupDTO[] }>(await fetch('/api/ecosystem/groups'));
  return data.groups;
}

export async function createCommunityGroup(payload: { name: string; category: string; description: string }) {
  return readJson(await authFetch('/api/ecosystem/groups', { method: 'POST', body: JSON.stringify(payload) }));
}

export async function joinCommunityGroup(groupId: number) {
  return readJson(await authFetch(`/api/ecosystem/groups/${groupId}/join`, { method: 'POST' }));
}

export async function fetchDirectMessages(peerUid: string): Promise<DirectMessageDTO[]> {
  const data = await readJson<{ messages: DirectMessageDTO[] }>(await authFetch(`/api/ecosystem/messages/${encodeURIComponent(peerUid)}`));
  return data.messages;
}

export async function sendDirectMessage(peerUid: string, body: string): Promise<DirectMessageDTO> {
  const data = await readJson<{ message: DirectMessageDTO }>(await authFetch(`/api/ecosystem/messages/${encodeURIComponent(peerUid)}`, { method: 'POST', body: JSON.stringify({ body }) }));
  return data.message;
}

export async function fetchCompetitions(): Promise<CompetitionDTO[]> {
  const data = await readJson<{ competitions: CompetitionDTO[] }>(await fetch('/api/ecosystem/competitions'));
  return data.competitions;
}

export async function submitCompetitionEntry(competitionId: number, payload: { title: string; summary: string; submissionUrl: string }) {
  return readJson(await authFetch(`/api/ecosystem/competitions/${competitionId}/enter`, { method: 'POST', body: JSON.stringify(payload) }));
}

export async function fetchMonetizationPlans(): Promise<MonetizationPlanDTO[]> {
  const data = await readJson<{ plans: MonetizationPlanDTO[] }>(await fetch('/api/ecosystem/plans'));
  return data.plans;
}

export async function submitContentReport(payload: { entityType: string; entityId: string; reason: string }) {
  return readJson(await authFetch('/api/ecosystem/reports', { method: 'POST', body: JSON.stringify(payload) }));
}

export async function fetchAdminEcosystemOverview() {
  return readJson<{
    courses: LearningCourseDTO[];
    competitions: CompetitionDTO[];
    plans: MonetizationPlanDTO[];
    reports: ContentReportDTO[];
  }>(await authFetch('/api/ecosystem/admin/overview'));
}

export async function createAdminCompetition(payload: Record<string, unknown>) {
  return readJson(await authFetch('/api/ecosystem/admin/competitions', { method: 'POST', body: JSON.stringify(payload) }));
}

export async function updateMonetizationPlan(id: number, patch: Partial<{ priceInr: number; paymentEnabled: boolean; active: boolean }>) {
  return readJson(await authFetch(`/api/ecosystem/admin/plans/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }));
}

export async function resolveContentReport(id: number, status: 'resolved' | 'dismissed', resolutionNote: string) {
  return readJson(await authFetch(`/api/ecosystem/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status, resolutionNote }) }));
}
