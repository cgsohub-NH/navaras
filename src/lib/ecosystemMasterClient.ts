import { authFetch } from './apiClient';
import type { PaymentRecordDTO, PaymentStatus } from './workforceClient';

export type EarningCategory =
  | 'freelance'
  | 'paid_internship'
  | 'internal_work'
  | 'sponsored_competition'
  | 'company_project'
  | 'approved_task_reward'
  | 'project_marketplace';

export const EARNING_CATEGORY_LABELS: Record<EarningCategory, string> = {
  freelance: 'Freelance Project',
  paid_internship: 'Paid Internship',
  internal_work: 'NAVARAS Internal Work',
  sponsored_competition: 'Sponsored Competition',
  company_project: 'Company Project',
  approved_task_reward: 'Approved Task Reward',
  project_marketplace: 'Project Marketplace',
};

export interface EarningOpportunityDTO {
  id: number;
  title: string;
  organizationName: string;
  category: EarningCategory;
  description: string;
  rewardAmountInr: number;
  rewardType: 'fixed' | 'monthly' | 'milestone' | 'hourly' | 'prize_pool';
  eligibility: string;
  responsibilities: string;
  deadline: string;
  termsConditions: string;
  applicationProcess: string;
  paymentConditions: string;
  applyUrl: string;
  skills: string[];
  isVerifiedPaid: boolean;
  status: 'draft' | 'published' | 'closed';
  createdAt: string;
}

export interface EarningApplicationDTO {
  id: number;
  opportunityId: number;
  opportunityTitle?: string;
  rewardAmountInr?: number;
  organizationName?: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  proposalNote: string;
  portfolioUrl: string;
  status: 'applied' | 'under_review' | 'shortlisted' | 'selected' | 'rejected';
  reviewerNote: string;
  createdAt: string;
}

export interface WalletTransactionDTO {
  id: number;
  userUid: string;
  direction: 'credit' | 'debit' | 'adjustment';
  amountInr: number;
  status: PaymentStatus;
  sourceType: string;
  sourceId: string;
  referenceCode: string;
  description: string;
  createdAt: string;
}

export interface WalletSummaryResponse {
  summary: {
    totalEarningsInr: number;
    walletBalanceInr: number;
    pendingInr: number;
    approvedInr: number;
    processingInr: number;
    failedOrCancelledInr: number;
  };
  payments: PaymentRecordDTO[];
  walletTransactions: WalletTransactionDTO[];
}

export interface XpRuleDTO {
  ruleKey: string;
  label: string;
  description: string;
  xpValue: number;
  dailyLimit: number;
  requiresApproval: boolean;
  isEnabled: boolean;
}

export interface LevelThresholdDTO {
  levelNumber: number;
  levelName: string;
  minXp: number;
  accentColor: string;
  badgeIcon: string;
}

export interface XpProgressResponse {
  totalXp: number;
  level: {
    levelNumber: number;
    levelName: string;
    accentColor: string;
    minXp: number;
    nextLevelName: string | null;
    nextLevelXp: number | null;
    xpToNext: number;
    progressPct: number;
  };
  levels: LevelThresholdDTO[];
  dailyLogin: {
    todayIst: string;
    claimedToday: boolean;
    enabled: boolean;
    xpValue: number;
  };
  history: {
    id: number;
    sourceType: string;
    amount: number;
    reason: string;
    category: string;
    createdAt: string;
  }[];
}

export interface RecommendedOpportunitiesResponse {
  earning: { id: number; title: string; category: string; rewardAmountInr: number; deadline: string }[];
  internalHiring: { id: number; title: string; engagementType: string; paymentAmountInr: number; deadline: string }[];
  competitions: { id: number; title: string; rewardText: string | null; deadline: string | null }[];
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchEarningOpportunities(category = 'all'): Promise<EarningOpportunityDTO[]> {
  const res = await fetch(`/api/earning/opportunities?category=${encodeURIComponent(category)}`);
  const data = await readJson<{ opportunities: EarningOpportunityDTO[] }>(res);
  return data.opportunities || [];
}

export async function applyToEarningOpportunity(
  id: number,
  payload: { studentName: string; proposalNote: string; portfolioUrl: string; termsAccepted: boolean }
) {
  const res = await authFetch(`/api/earning/opportunities/${id}/apply`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ application: EarningApplicationDTO }>(res);
}

export async function fetchMyEarningApplications(): Promise<EarningApplicationDTO[]> {
  const res = await authFetch('/api/earning/my-applications');
  const data = await readJson<{ applications: EarningApplicationDTO[] }>(res);
  return data.applications || [];
}

export async function fetchWalletSummary(): Promise<WalletSummaryResponse> {
  const res = await authFetch('/api/wallet/summary');
  return readJson<WalletSummaryResponse>(res);
}

export async function fetchXpConfig(): Promise<{ rules: XpRuleDTO[]; levels: LevelThresholdDTO[] }> {
  const res = await fetch('/api/xp/config');
  return readJson(res);
}

export async function fetchMyXpProgress(): Promise<XpProgressResponse> {
  const res = await authFetch('/api/xp/my-progress');
  return readJson<XpProgressResponse>(res);
}

export async function claimDailyLoginXp(): Promise<{
  alreadyClaimed: boolean;
  xpAwarded: number;
  totalXp?: number;
  message: string;
}> {
  const res = await authFetch('/api/xp/daily-login', { method: 'POST' });
  return readJson(res);
}

export async function fetchRecommendedOpportunities(): Promise<RecommendedOpportunitiesResponse> {
  const res = await fetch('/api/dashboard/recommended');
  return readJson<RecommendedOpportunitiesResponse>(res);
}

// ---- Admin ----
export async function fetchAdminEarningOverview(): Promise<{
  opportunities: EarningOpportunityDTO[];
  applications: EarningApplicationDTO[];
}> {
  const res = await authFetch('/api/admin/earning/overview');
  return readJson(res);
}

export async function createEarningOpportunity(payload: Partial<EarningOpportunityDTO> & { title: string; rewardAmountInr: number }) {
  const res = await authFetch('/api/admin/earning/opportunities', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return readJson<{ opportunity: EarningOpportunityDTO }>(res);
}

export async function updateEarningOpportunity(id: number, payload: Partial<EarningOpportunityDTO>) {
  const res = await authFetch(`/api/admin/earning/opportunities/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return readJson<{ opportunity: EarningOpportunityDTO }>(res);
}

export async function deleteEarningOpportunity(id: number) {
  const res = await authFetch(`/api/admin/earning/opportunities/${id}`, { method: 'DELETE' });
  return readJson<{ ok: boolean }>(res);
}

export async function updateEarningApplicationStatus(
  id: number,
  status: EarningApplicationDTO['status'],
  reviewerNote?: string
) {
  const res = await authFetch(`/api/admin/earning/applications/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reviewerNote }),
  });
  return readJson<{ application: EarningApplicationDTO }>(res);
}

export async function updateXpRule(ruleKey: string, payload: Partial<XpRuleDTO>) {
  const res = await authFetch(`/api/admin/xp/rules/${encodeURIComponent(ruleKey)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return readJson<{ rule: XpRuleDTO }>(res);
}

export async function saveLevelThresholds(levels: LevelThresholdDTO[]) {
  const res = await authFetch('/api/admin/xp/levels', {
    method: 'PUT',
    body: JSON.stringify({ levels }),
  });
  return readJson<{ levels: LevelThresholdDTO[] }>(res);
}
