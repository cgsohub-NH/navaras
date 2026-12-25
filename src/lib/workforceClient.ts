import { authFetch } from './apiClient';

export type EngagementType = 'employment' | 'internship' | 'freelance' | 'project_contract';
export type PaymentType = 'fixed' | 'hourly' | 'milestone' | 'monthly';
export type OpportunityStatus = 'draft' | 'published' | 'closed';
export type ApplicationStatus =
  | 'applied'
  | 'under_review'
  | 'shortlisted'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'offer_accepted'
  | 'offer_declined';
export type AssignmentStatus =
  | 'assigned'
  | 'in_progress'
  | 'submitted'
  | 'revision_requested'
  | 'approved'
  | 'rejected';
export type PaymentStatus =
  | 'not_due'
  | 'pending_approval'
  | 'approved'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'cancelled';

export const ENGAGEMENT_LABELS: Record<EngagementType, string> = {
  employment: 'Employment',
  internship: 'Internship',
  freelance: 'Freelance',
  project_contract: 'Project Contract',
};

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  fixed: 'Fixed',
  hourly: 'Hourly',
  milestone: 'Milestone',
  monthly: 'Monthly',
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  applied: 'Applied',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  selected: 'Selected',
  rejected: 'Rejected',
  offer_accepted: 'Offer Accepted',
  offer_declined: 'Offer Declined',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  not_due: 'Not Due',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  processing: 'Processing',
  paid: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export interface WorkforceCaps {
  manage_hiring: boolean;
  review_hiring_applications: boolean;
  manage_internal_team: boolean;
  assign_internal_work: boolean;
  manage_workforce_payroll: boolean;
  approve_workforce_payments: boolean;
}

export interface InternalDepartmentDTO {
  id: number;
  code: string;
  name: string;
  description: string;
  headUid: string;
  isActive: boolean;
}

export interface InternalRoleDTO {
  id: number;
  code: string;
  title: string;
  departmentId: number | null;
  description: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface HiringOpportunityDTO {
  id: number;
  title: string;
  description: string;
  departmentId: number | null;
  departmentName: string;
  roleId: number | null;
  roleTitle: string;
  skills: string[];
  responsibilities: string;
  positionsTotal: number;
  positionsFilled: number;
  workingHours: string;
  durationLabel: string;
  engagementType: EngagementType;
  paymentAmountInr: number;
  paymentType: PaymentType;
  paymentTerms: string;
  eligibility: string;
  minAge: number;
  deadline: string;
  status: OpportunityStatus;
  createdAt: string;
}

export interface InterviewDTO {
  id: number;
  applicationId: number;
  scheduledAt: string;
  mode: string;
  meetingLink: string;
  interviewerUid: string;
  interviewerName: string;
  notes: string;
  outcome: string;
}

export interface HiringOfferDTO {
  id: number;
  applicationId: number;
  opportunityId: number;
  opportunityTitle?: string;
  studentUid: string;
  studentName?: string;
  departmentId: number | null;
  departmentName?: string;
  roleId: number | null;
  roleTitle?: string;
  customRoleTitle: string;
  reportingManagerUid: string;
  engagementType: EngagementType;
  compensationAmountInr: number;
  compensationType: PaymentType;
  workingHours: string;
  durationLabel: string;
  termsText: string;
  status: 'sent' | 'accepted' | 'declined' | 'withdrawn';
  respondedAt: string | null;
  createdAt: string;
}

export interface HiringApplicationDTO {
  id: number;
  opportunityId: number;
  opportunityTitle?: string;
  engagementType?: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  studentBranch: string;
  resumeUrl: string;
  portfolioUrl: string;
  skillsSummary: string;
  coverNote: string;
  ageConfirmed: boolean;
  consentGiven: boolean;
  status: ApplicationStatus;
  reviewerNote: string;
  createdAt: string;
  interviews?: InterviewDTO[];
  offers?: HiringOfferDTO[];
}

export interface InternalTeamMemberDTO {
  id: number;
  userUid: string;
  displayName: string;
  email?: string;
  departmentId: number | null;
  departmentName: string;
  roleId: number | null;
  roleTitle: string;
  customRoleTitle: string;
  managerUid: string;
  managerName?: string;
  offerId: number | null;
  status: 'active' | 'inactive';
  publicWorkConsent: boolean;
  bio: string;
  joinedAt: string;
}

export interface WorkSubmissionDTO {
  id: number;
  assignmentId: number;
  submittedByUid: string;
  summary: string;
  deliverableUrl: string;
  attachments: string[];
  submittedAt: string;
}

export interface WorkReviewDTO {
  id: number;
  assignmentId: number;
  submissionId: number | null;
  reviewerUid: string;
  reviewerName: string;
  decision: 'approved' | 'revision_requested' | 'rejected';
  feedback: string;
  createdAt: string;
}

export interface WorkAssignmentDTO {
  id: number;
  teamMemberId: number;
  assigneeUid: string;
  assigneeName?: string;
  departmentId: number | null;
  departmentName: string;
  projectName: string;
  title: string;
  description: string;
  deliverables: string;
  deadline: string;
  paymentAmountInr: number;
  paymentType: PaymentType;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: AssignmentStatus;
  submissions: WorkSubmissionDTO[];
  reviews: WorkReviewDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface CompensationAgreementDTO {
  id: number;
  teamMemberId: number;
  userUid: string;
  memberName?: string;
  memberEmail?: string;
  offerId: number | null;
  engagementType: EngagementType;
  paymentType: PaymentType;
  amountInr: number;
  currency: string;
  termsSummary: string;
  status: 'active' | 'completed' | 'terminated';
  createdAt: string;
}

export interface PaymentReceiptDTO {
  id: number;
  paymentRecordId: number;
  receiptCode: string;
  receiptUrl: string;
  notes: string;
  issuedAt: string;
}

export interface PaymentRecordDTO {
  id: number;
  agreementId: number | null;
  assignmentId: number | null;
  assignmentTitle?: string;
  teamMemberId: number;
  userUid: string;
  memberName?: string;
  memberEmail?: string;
  periodLabel: string;
  amountInr: number;
  paymentType: PaymentType;
  status: PaymentStatus;
  paymentMethodLabel: string;
  transactionId: string;
  paymentDate: string;
  approvedAt: string | null;
  notes: string;
  receipts: PaymentReceiptDTO[];
  createdAt: string;
}

export interface PublicWorkProfileDTO {
  userUid: string;
  displayName: string;
  departmentName: string;
  roleTitle: string;
  status: 'active' | 'inactive';
  bio: string;
  joinedAt: string;
  completedCount: number;
  completedContributions: {
    id: number;
    projectName: string;
    title: string;
    updatedAt: string;
  }[];
}

export interface AdminWorkforceOverrideDTO {
  userUid: string;
  canManageHiring: boolean;
  canReviewApplications: boolean;
  canManageTeam: boolean;
  canAssignWork: boolean;
  canManagePayroll: boolean;
  canApprovePayments: boolean;
}

export interface WorkforceAuditLogDTO {
  id: number;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  previousValue: string;
  nextValue: string;
  createdAt: string;
}

export interface WorkforceUserLite {
  uid: string;
  displayName: string;
  email: string;
  roleKey: string;
  branch?: string;
}

export interface WorkforceMeResponse {
  capabilities: WorkforceCaps;
  applications: HiringApplicationDTO[];
  offers: HiringOfferDTO[];
  teamMembership: InternalTeamMemberDTO | null;
  assignments: WorkAssignmentDTO[];
  agreements: CompensationAgreementDTO[];
  payments: PaymentRecordDTO[];
}

export interface AdminWorkforceOverviewResponse {
  capabilities: WorkforceCaps;
  departments: InternalDepartmentDTO[];
  roles: InternalRoleDTO[];
  users: WorkforceUserLite[];
  opportunities: HiringOpportunityDTO[];
  applications: HiringApplicationDTO[];
  interviews: InterviewDTO[];
  offers: HiringOfferDTO[];
  teamMembers: InternalTeamMemberDTO[];
  assignments: WorkAssignmentDTO[];
}

export interface AdminPayrollOverviewResponse {
  capabilities: WorkforceCaps;
  summary: {
    pendingApprovalCount: number;
    pendingApprovalInr: number;
    approvedOrProcessingInr: number;
    paidTotalInr: number;
    paidCount: number;
    cancelledOrFailedInr: number;
  };
  teamMembers: InternalTeamMemberDTO[];
  agreements: CompensationAgreementDTO[];
  payments: PaymentRecordDTO[];
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchPublishedOpportunities(): Promise<HiringOpportunityDTO[]> {
  const res = await fetch('/api/workforce/opportunities');
  const data = await readJson<{ opportunities: HiringOpportunityDTO[] }>(res);
  return data.opportunities || [];
}

export async function fetchPublicWorkProfile(uid: string): Promise<PublicWorkProfileDTO | null> {
  const res = await fetch(`/api/workforce/public/${encodeURIComponent(uid)}`);
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { profile?: PublicWorkProfileDTO | null };
  return data.profile || null;
}

export async function fetchMyWorkforcePortal(): Promise<WorkforceMeResponse> {
  const res = await authFetch('/api/workforce/me');
  return readJson<WorkforceMeResponse>(res);
}

export async function applyToOpportunity(
  id: number,
  payload: {
    studentName: string;
    studentBranch: string;
    resumeUrl: string;
    portfolioUrl: string;
    skillsSummary: string;
    coverNote: string;
    ageConfirmed: boolean;
    consentGiven: boolean;
  }
) {
  const res = await authFetch(`/api/workforce/opportunities/${id}/apply`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ application: HiringApplicationDTO }>(res);
}

export async function respondToHiringOffer(id: number, decision: 'accepted' | 'declined') {
  const res = await authFetch(`/api/workforce/offers/${id}/respond`, {
    method: 'PATCH',
    body: JSON.stringify({ decision }),
  });
  return readJson<{ offer: HiringOfferDTO }>(res);
}

export async function startWorkAssignment(id: number) {
  const res = await authFetch(`/api/workforce/assignments/${id}/start`, { method: 'PATCH' });
  return readJson<{ assignment: WorkAssignmentDTO }>(res);
}

export async function submitWorkAssignment(
  id: number,
  payload: { summary: string; deliverableUrl: string; attachments?: string[] }
) {
  const res = await authFetch(`/api/workforce/assignments/${id}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ submission: WorkSubmissionDTO; assignment: WorkAssignmentDTO }>(res);
}

export async function updateMyWorkProfileConsent(payload: { publicWorkConsent: boolean; bio: string }) {
  const res = await authFetch('/api/workforce/me/profile-consent', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ teamMembership: InternalTeamMemberDTO }>(res);
}

// ---- Admin Talent & Workforce ----
export async function fetchAdminWorkforceOverview(): Promise<AdminWorkforceOverviewResponse> {
  const res = await authFetch('/api/admin/workforce/overview');
  return readJson<AdminWorkforceOverviewResponse>(res);
}

export async function createDepartment(payload: { name: string; description: string }) {
  const res = await authFetch('/api/admin/workforce/departments', { method: 'POST', body: JSON.stringify(payload) });
  return readJson<{ department: InternalDepartmentDTO }>(res);
}

export async function createInternalRole(payload: { title: string; departmentId: number | null; description: string }) {
  const res = await authFetch('/api/admin/workforce/roles', { method: 'POST', body: JSON.stringify(payload) });
  return readJson<{ role: InternalRoleDTO }>(res);
}

export async function saveOpportunity(
  payload: Partial<HiringOpportunityDTO> & { title: string },
  id?: number
) {
  const res = await authFetch(id ? `/api/admin/workforce/opportunities/${id}` : '/api/admin/workforce/opportunities', {
    method: id ? 'PATCH' : 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ opportunity: HiringOpportunityDTO }>(res);
}

export async function deleteOpportunity(id: number) {
  const res = await authFetch(`/api/admin/workforce/opportunities/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

export async function updateApplicationStatus(id: number, status: ApplicationStatus, reviewerNote?: string) {
  const res = await authFetch(`/api/admin/workforce/applications/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reviewerNote }),
  });
  return readJson<{ application: HiringApplicationDTO }>(res);
}

export async function scheduleInterview(
  appId: number,
  payload: { scheduledAt: string; mode: string; meetingLink: string; notes: string }
) {
  const res = await authFetch(`/api/admin/workforce/applications/${appId}/interviews`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ interview: InterviewDTO }>(res);
}

export async function updateInterviewOutcome(id: number, outcome: string, notes?: string) {
  const res = await authFetch(`/api/admin/workforce/interviews/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ outcome, notes }),
  });
  return readJson<{ interview: InterviewDTO }>(res);
}

export async function issueHiringOffer(
  appId: number,
  payload: {
    departmentId: number | null;
    roleId: number | null;
    customRoleTitle: string;
    engagementType: EngagementType;
    compensationAmountInr: number;
    compensationType: PaymentType;
    workingHours: string;
    durationLabel: string;
    termsText: string;
  }
) {
  const res = await authFetch(`/api/admin/workforce/applications/${appId}/offers`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ offer: HiringOfferDTO }>(res);
}

export async function withdrawOffer(id: number) {
  const res = await authFetch(`/api/admin/workforce/offers/${id}/withdraw`, { method: 'PATCH' });
  return readJson<{ offer: HiringOfferDTO }>(res);
}

export async function addInternalTeamMember(payload: {
  userUid: string;
  departmentId: number | null;
  roleId: number | null;
  customRoleTitle: string;
  managerUid: string;
}) {
  const res = await authFetch('/api/admin/workforce/team', { method: 'POST', body: JSON.stringify(payload) });
  return readJson<{ teamMember: InternalTeamMemberDTO }>(res);
}

export async function updateInternalTeamMember(
  id: number,
  payload: Partial<{
    departmentId: number | null;
    roleId: number | null;
    customRoleTitle: string;
    managerUid: string;
    status: 'active' | 'inactive';
  }>
) {
  const res = await authFetch(`/api/admin/workforce/team/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ teamMember: InternalTeamMemberDTO }>(res);
}

export async function createWorkAssignment(payload: {
  teamMemberId: number;
  projectName: string;
  title: string;
  description: string;
  deliverables: string;
  deadline: string;
  paymentAmountInr: number;
  paymentType: PaymentType;
  priority: 'low' | 'normal' | 'high' | 'urgent';
}) {
  const res = await authFetch('/api/admin/workforce/assignments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ assignment: WorkAssignmentDTO }>(res);
}

export async function reviewWorkAssignment(
  id: number,
  payload: { decision: 'approved' | 'revision_requested' | 'rejected'; feedback: string; submissionId?: number }
) {
  const res = await authFetch(`/api/admin/workforce/assignments/${id}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ review: WorkReviewDTO; assignment: WorkAssignmentDTO; queuedPayment: PaymentRecordDTO | null }>(res);
}

export async function fetchWorkforcePermissions(): Promise<{
  overrides: AdminWorkforceOverrideDTO[];
  users: WorkforceUserLite[];
}> {
  const res = await authFetch('/api/admin/workforce/permissions');
  return readJson(res);
}

export async function saveWorkforcePermissions(uid: string, payload: Omit<AdminWorkforceOverrideDTO, 'userUid'>) {
  const res = await authFetch(`/api/admin/workforce/permissions/${encodeURIComponent(uid)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return readJson<{ permissions: AdminWorkforceOverrideDTO }>(res);
}

export async function fetchWorkforceAuditLogs(): Promise<WorkforceAuditLogDTO[]> {
  const res = await authFetch('/api/admin/workforce/audit-logs');
  const data = await readJson<{ logs: WorkforceAuditLogDTO[] }>(res);
  return data.logs || [];
}

// ---- Admin Payroll & Payments ----
export async function fetchAdminPayrollOverview(): Promise<AdminPayrollOverviewResponse> {
  const res = await authFetch('/api/admin/payroll/overview');
  return readJson<AdminPayrollOverviewResponse>(res);
}

export async function createCompensationAgreement(payload: {
  teamMemberId: number;
  engagementType: EngagementType;
  paymentType: PaymentType;
  amountInr: number;
  termsSummary: string;
}) {
  const res = await authFetch('/api/admin/payroll/agreements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ agreement: CompensationAgreementDTO }>(res);
}

export async function updateAgreementStatus(id: number, status: 'active' | 'completed' | 'terminated') {
  const res = await authFetch(`/api/admin/payroll/agreements/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return readJson<{ agreement: CompensationAgreementDTO }>(res);
}

export async function createPaymentRecord(payload: {
  teamMemberId: number;
  agreementId?: number | null;
  assignmentId?: number | null;
  periodLabel: string;
  amountInr: number;
  paymentType: PaymentType;
  status: 'not_due' | 'pending_approval';
  paymentMethodLabel: string;
  notes: string;
}) {
  const res = await authFetch('/api/admin/payroll/payments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ payment: PaymentRecordDTO }>(res);
}

export async function updatePaymentStatus(
  id: number,
  payload: {
    status: PaymentStatus;
    transactionId?: string;
    paymentDate?: string;
    paymentMethodLabel?: string;
    notes?: string;
  }
) {
  const res = await authFetch(`/api/admin/payroll/payments/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ payment: PaymentRecordDTO }>(res);
}

export async function issuePaymentReceipt(
  paymentId: number,
  payload: { receiptCode?: string; receiptUrl?: string; notes?: string }
) {
  const res = await authFetch(`/api/admin/payroll/payments/${paymentId}/receipts`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ receipt: PaymentReceiptDTO }>(res);
}
