import { auth } from './firebase';
import type {
  AppearanceConfigDTO,
  NavarasPermission,
  NavarasRoleKey,
  RoleDefinitionDTO,
} from '../db/permissions';

export interface PlatformUserDTO {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  memberId: string | null;
  branch: string | null;
  yearOfStudy: string | null;
  photoDataUrl: string | null;
  roleKey: NavarasRoleKey;
  accountStatus: 'active' | 'suspended';
  verified: boolean;
  xpTotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface MyRbacInfo {
  uid: string;
  roleKey: NavarasRoleKey;
  roleLabel: string;
  accountStatus: 'active' | 'suspended';
  verified: boolean;
  permissions: NavarasPermission[];
  hierarchyLevel: number;
}

export interface BackendAuditLogDTO {
  id: number;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  previousValue: string | null;
  nextValue: string | null;
  createdAt: string;
}

export interface AnalyticsSummaryDTO {
  totalUsers: number;
  verifiedCount: number;
  activeTeamCount: number;
  roleDistribution: { roleKey: string; label: string; count: number }[];
  branchDistribution: { branch: string; count: number }[];
  registrationTrend: { month: string; count: number }[];
  snapshots: Record<string, unknown>[];
}

const rawApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

function getValidApiBaseUrl(value: string): string {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return value;
    }
  } catch {
    // Ignore invalid non-URL values (e.g. mistakenly pasted API keys)
  }
  return '';
}

const API_BASE_URL = getValidApiBaseUrl(rawApiBase);

if (rawApiBase && !API_BASE_URL && typeof console !== 'undefined') {
  console.warn(
    '[NAVARAS] VITE_API_BASE_URL is ignored because it is not a valid http(s) URL. ' +
      'Leave it empty for same-origin hosting, or set it to your deployed Express backend URL (never a Supabase key).'
  );
}

export function resolveApiUrl(path: string): string {
  if (!API_BASE_URL) return path;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to perform this action.');
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(resolveApiUrl(input), { ...init, headers });
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchAppearanceConfig(): Promise<AppearanceConfigDTO> {
  const res = await fetch(resolveApiUrl('/api/appearance'));
  const data = await readJson<{ appearance: AppearanceConfigDTO }>(res);
  return data.appearance;
}

export async function updateAppearanceConfig(patch: Partial<AppearanceConfigDTO>): Promise<AppearanceConfigDTO> {
  const res = await authFetch('/api/appearance', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
  const data = await readJson<{ appearance: AppearanceConfigDTO }>(res);
  return data.appearance;
}

export async function fetchRoleDefinitions(): Promise<RoleDefinitionDTO[]> {
  const res = await fetch(resolveApiUrl('/api/roles'));
  const data = await readJson<{ roles: RoleDefinitionDTO[] }>(res);
  return data.roles;
}

export async function updateRolePermissions(
  roleKey: NavarasRoleKey,
  permissions: NavarasPermission[]
): Promise<RoleDefinitionDTO[]> {
  const res = await authFetch(`/api/roles/${encodeURIComponent(roleKey)}/permissions`, {
    method: 'PUT',
    body: JSON.stringify({ permissions }),
  });
  const data = await readJson<{ roles: RoleDefinitionDTO[] }>(res);
  return data.roles;
}

export async function fetchPublicRoleBadgeMap(): Promise<Record<string, NavarasRoleKey>> {
  const res = await fetch(resolveApiUrl('/api/users/roles'));
  const data = await readJson<{ roleMap: Record<string, NavarasRoleKey> }>(res);
  return data.roleMap;
}

export async function syncCurrentUserToPostgres(meta: {
  displayName?: string;
  memberId?: string;
  branch?: string;
  yearOfStudy?: string;
  photoDataUrl?: string;
  xpTotal?: number;
}): Promise<MyRbacInfo> {
  const res = await authFetch('/api/auth/sync', {
    method: 'POST',
    body: JSON.stringify(meta),
  });
  const data = await readJson<{ user: MyRbacInfo }>(res);
  return data.user;
}

export async function fetchAdminPlatformUsers(): Promise<PlatformUserDTO[]> {
  const res = await authFetch('/api/admin/users');
  const data = await readJson<{ users: PlatformUserDTO[] }>(res);
  return data.users;
}

export async function syncBatchUsersToPostgres(
  users: {
    uid: string;
    email?: string;
    displayName?: string;
    memberId?: string;
    branch?: string;
    yearOfStudy?: string;
    photoDataUrl?: string;
    verified?: boolean;
    xpTotal?: number;
  }[]
): Promise<PlatformUserDTO[]> {
  const res = await authFetch('/api/admin/users/sync-batch', {
    method: 'POST',
    body: JSON.stringify({ users }),
  });
  const data = await readJson<{ users: PlatformUserDTO[] }>(res);
  return data.users;
}

export async function assignUserRoleApi(uid: string, roleKey: NavarasRoleKey): Promise<PlatformUserDTO> {
  const res = await authFetch(`/api/admin/users/${encodeURIComponent(uid)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ roleKey }),
  });
  const data = await readJson<{ user: PlatformUserDTO }>(res);
  return data.user;
}

export async function updateUserStatusApi(
  uid: string,
  accountStatus: 'active' | 'suspended'
): Promise<PlatformUserDTO> {
  const res = await authFetch(`/api/admin/users/${encodeURIComponent(uid)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ accountStatus }),
  });
  const data = await readJson<{ user: PlatformUserDTO }>(res);
  return data.user;
}

export async function verifyUserApi(uid: string, verified: boolean): Promise<PlatformUserDTO> {
  const res = await authFetch(`/api/admin/users/${encodeURIComponent(uid)}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({ verified }),
  });
  const data = await readJson<{ user: PlatformUserDTO }>(res);
  return data.user;
}

export async function fetchBackendAuditLogs(): Promise<BackendAuditLogDTO[]> {
  const res = await authFetch('/api/admin/audit-logs');
  const data = await readJson<{ logs: BackendAuditLogDTO[] }>(res);
  return data.logs;
}

export async function fetchAnalyticsSummary(): Promise<AnalyticsSummaryDTO> {
  const res = await authFetch('/api/admin/analytics/summary');
  return readJson<AnalyticsSummaryDTO>(res);
}

export async function captureAnalyticsSnapshot(counts: {
  totalStudents: number;
  verifiedStudents: number;
  activeTeamMembers: number;
  totalProjects: number;
  totalIdeas: number;
  totalEvents: number;
  totalCertificates: number;
  totalCommunityMembers: number;
}) {
  const res = await authFetch('/api/admin/analytics/snapshot', {
    method: 'POST',
    body: JSON.stringify(counts),
  });
  return readJson(res);
}
