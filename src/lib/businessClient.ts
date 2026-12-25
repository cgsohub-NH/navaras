import { authFetch } from './apiClient';

export interface SponsorDTO {
  id: number;
  name: string;
  packageTier: string;
  industry: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  websiteUrl: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  amountInr?: number;
  paymentStatus?: string;
  status?: string;
  startDate: string | null;
  endDate: string | null;
  notes?: string | null;
}

export interface SponsorAgreementDTO {
  id: number;
  sponsorId: number;
  title: string;
  referenceCode: string | null;
  agreementUrl: string | null;
  signedDate: string | null;
  validUntil: string | null;
  status: string;
  deliverables: string | null;
}

export interface PartnerCompanyDTO {
  id: number;
  name: string;
  industry: string | null;
  websiteUrl: string | null;
  logoUrl: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  partnershipTier: string;
  partnershipStatus?: string;
  partnershipFeeInr?: number;
  verified: boolean;
  description: string | null;
}

export interface PartnerOpportunityDTO {
  id: number;
  companyId: number;
  title: string;
  opportunityType: 'internship' | 'job';
  location: string | null;
  compensation: string | null;
  applicationUrl: string | null;
  deadline: string | null;
  description: string | null;
  verified: boolean;
  status: string;
  createdAt: string;
}

export interface OpportunityApplicationDTO {
  id: number;
  opportunityId: number;
  companyId: number;
  applicantUid: string;
  applicantName: string;
  applicantEmail: string;
  branch: string | null;
  resumeUrl: string | null;
  referralCode: string | null;
  note: string | null;
  status: string;
  createdAt: string;
}

export interface PartnerCollegeDTO {
  id: number;
  name: string;
  city: string | null;
  state: string | null;
  chapterName: string | null;
  coordinatorName?: string | null;
  coordinatorEmail?: string | null;
  coordinatorPhone?: string | null;
  partnershipStatus: string;
  agreementRef?: string | null;
  agreementUrl?: string | null;
  annualFeeInr?: number;
  activeStudentsCount: number;
  eventsHostedCount: number;
  projectsSubmittedCount: number;
}

export interface AdCampaignDTO {
  id: number;
  title: string;
  advertiserName: string;
  placement: string;
  bannerUrl: string | null;
  targetUrl: string | null;
  startDate: string;
  endDate: string;
  budgetInr?: number;
  status?: string;
  impressions?: number;
  clicks?: number;
}

export interface BusinessTransactionDTO {
  id: number;
  category: 'sponsorship' | 'job_partnership' | 'college_partnership' | 'advertising';
  entityId: number;
  entityName: string;
  description: string | null;
  amountInr: number;
  paymentStatus: 'pending' | 'verified' | 'rejected';
  paymentReference: string | null;
  paidDate: string | null;
  verifiedByUid: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface FinancialSummaryDTO {
  sponsorshipRevenue: number;
  jobPartnershipRevenue: number;
  collegePartnershipRevenue: number;
  advertisingRevenue: number;
  verifiedPaymentsTotal: number;
  verifiedPaymentsCount: number;
  pendingPaymentsTotal: number;
  pendingPaymentsCount: number;
  totalRevenue: number;
  monthlyRevenue: {
    month: string;
    sponsorship: number;
    job_partnership: number;
    college_partnership: number;
    advertising: number;
    total: number;
  }[];
  transactions: BusinessTransactionDTO[];
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

// ---- Public Business Hub API ----
export async function fetchPublicBusinessHub() {
  const res = await fetch('/api/business/public');
  return readJson<{
    sponsors: SponsorDTO[];
    companies: PartnerCompanyDTO[];
    opportunities: PartnerOpportunityDTO[];
    colleges: PartnerCollegeDTO[];
    banners: AdCampaignDTO[];
  }>(res);
}

export async function fetchPublicAds(placement: string): Promise<AdCampaignDTO[]> {
  const res = await fetch(`/api/business/ads/active?placement=${encodeURIComponent(placement)}`);
  const data = await readJson<{ banners: AdCampaignDTO[] }>(res);
  return data.banners;
}

export async function trackAdImpression(id: number) {
  await fetch(`/api/business/ads/${id}/impression`, { method: 'POST' }).catch(() => undefined);
}

export async function trackAdClick(id: number) {
  await fetch(`/api/business/ads/${id}/click`, { method: 'POST' }).catch(() => undefined);
}

export async function applyToOpportunity(
  opportunityId: number,
  payload: { applicantName?: string; branch?: string; resumeUrl?: string; referralCode?: string; note?: string }
) {
  const res = await authFetch(`/api/business/opportunities/${opportunityId}/apply`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ application: OpportunityApplicationDTO }>(res);
}

// ---- Admin Sponsorships ----
export async function fetchAdminSponsors() {
  const res = await authFetch('/api/admin/business/sponsors');
  return readJson<{
    sponsors: SponsorDTO[];
    agreements: SponsorAgreementDTO[];
    transactions: BusinessTransactionDTO[];
  }>(res);
}

export async function createSponsorApi(payload: Record<string, unknown>) {
  const res = await authFetch('/api/admin/business/sponsors', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ sponsor: SponsorDTO }>(res);
}

export async function updateSponsorApi(id: number, payload: Record<string, unknown>) {
  const res = await authFetch(`/api/admin/business/sponsors/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ sponsor: SponsorDTO }>(res);
}

export async function deleteSponsorApi(id: number) {
  const res = await authFetch(`/api/admin/business/sponsors/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

export async function createAgreementApi(payload: Record<string, unknown>) {
  const res = await authFetch('/api/admin/business/agreements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ agreement: SponsorAgreementDTO }>(res);
}

export async function updateAgreementStatusApi(id: number, status: string) {
  const res = await authFetch(`/api/admin/business/agreements/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return readJson<{ agreement: SponsorAgreementDTO }>(res);
}

export async function deleteAgreementApi(id: number) {
  const res = await authFetch(`/api/admin/business/agreements/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

// ---- Admin Jobs & Internships ----
export async function fetchAdminJobsHub() {
  const res = await authFetch('/api/admin/business/jobs-hub');
  return readJson<{
    companies: PartnerCompanyDTO[];
    opportunities: PartnerOpportunityDTO[];
    applications: OpportunityApplicationDTO[];
  }>(res);
}

export async function createCompanyApi(payload: Record<string, unknown>) {
  const res = await authFetch('/api/admin/business/companies', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ company: PartnerCompanyDTO }>(res);
}

export async function updateCompanyApi(id: number, payload: Record<string, unknown>) {
  const res = await authFetch(`/api/admin/business/companies/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ company: PartnerCompanyDTO }>(res);
}

export async function deleteCompanyApi(id: number) {
  const res = await authFetch(`/api/admin/business/companies/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

export async function createOpportunityApi(payload: Record<string, unknown>) {
  const res = await authFetch('/api/admin/business/opportunities', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ opportunity: PartnerOpportunityDTO }>(res);
}

export async function updateOpportunityApi(id: number, payload: Record<string, unknown>) {
  const res = await authFetch(`/api/admin/business/opportunities/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ opportunity: PartnerOpportunityDTO }>(res);
}

export async function deleteOpportunityApi(id: number) {
  const res = await authFetch(`/api/admin/business/opportunities/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

export async function updateApplicationStatusApi(id: number, status: string) {
  const res = await authFetch(`/api/admin/business/applications/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return readJson<{ application: OpportunityApplicationDTO }>(res);
}

// ---- Admin College Partnerships ----
export async function fetchAdminColleges() {
  const res = await authFetch('/api/admin/business/colleges');
  return readJson<{ colleges: PartnerCollegeDTO[] }>(res);
}

export async function createCollegeApi(payload: Record<string, unknown>) {
  const res = await authFetch('/api/admin/business/colleges', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ college: PartnerCollegeDTO }>(res);
}

export async function updateCollegeApi(id: number, payload: Record<string, unknown>) {
  const res = await authFetch(`/api/admin/business/colleges/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ college: PartnerCollegeDTO }>(res);
}

export async function deleteCollegeApi(id: number) {
  const res = await authFetch(`/api/admin/business/colleges/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

// ---- Admin Advertising & Promotions ----
export async function fetchAdminAds() {
  const res = await authFetch('/api/admin/business/ads');
  return readJson<{
    campaigns: AdCampaignDTO[];
    verifiedRevenueInr: number;
    pendingRevenueInr: number;
    transactions: BusinessTransactionDTO[];
  }>(res);
}

export async function createAdApi(payload: Record<string, unknown>) {
  const res = await authFetch('/api/admin/business/ads', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ campaign: AdCampaignDTO }>(res);
}

export async function updateAdApi(id: number, payload: Record<string, unknown>) {
  const res = await authFetch(`/api/admin/business/ads/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ campaign: AdCampaignDTO }>(res);
}

export async function deleteAdApi(id: number) {
  const res = await authFetch(`/api/admin/business/ads/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

// ---- Admin Financial Dashboard ----
export async function fetchFinancialSummaryApi() {
  const res = await authFetch('/api/admin/business/finance');
  return readJson<FinancialSummaryDTO>(res);
}

export async function recordTransactionApi(payload: {
  category: BusinessTransactionDTO['category'];
  entityId?: number;
  entityName: string;
  description?: string;
  amountInr: number;
  paymentReference?: string;
  paidDate?: string;
}) {
  const res = await authFetch('/api/admin/business/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ transaction: BusinessTransactionDTO }>(res);
}

export async function verifyTransactionApi(id: number, paymentStatus: 'pending' | 'verified' | 'rejected') {
  const res = await authFetch(`/api/admin/business/transactions/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentStatus }),
  });
  return readJson<{ transaction: BusinessTransactionDTO }>(res);
}
