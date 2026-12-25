import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  History,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ALL_PERMISSIONS,
  type NavarasPermission,
  type NavarasRoleKey,
  type RoleDefinitionDTO,
} from '../db/permissions';
import {
  assignUserRoleApi,
  fetchAdminPlatformUsers,
  fetchBackendAuditLogs,
  syncBatchUsersToPostgres,
  updateRolePermissions,
  updateUserStatusApi,
  verifyUserApi,
  type BackendAuditLogDTO,
  type PlatformUserDTO,
} from '../lib/apiClient';
import { getInitials } from '../lib/constants';
import { useAppearance } from '../contexts/AppearanceContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { RoleBadge } from './RoleBadge';
import type { UserProfile } from '../types';

interface AdminRoleManagementPanelProps {
  mode: 'users' | 'roles' | 'verification' | 'audit';
  firestoreStudents: UserProfile[];
  onRefreshParent: () => void;
}

const PAGE_SIZE = 10;

export function AdminRoleManagementPanel({
  mode,
  firestoreStudents,
  onRefreshParent,
}: AdminRoleManagementPanelProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { roleDefs, myRbac, hasPermission, refreshRoles, refreshMyRbac } = useAppearance();

  const [users, setUsers] = useState<PlatformUserDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<BackendAuditLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Filters, search, sort & pagination
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'xp' | 'role'>('newest');
  const [page, setPage] = useState(1);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);

  // Modals
  const [profileModalUser, setProfileModalUser] = useState<PlatformUserDTO | null>(null);
  const [roleModalUser, setRoleModalUser] = useState<PlatformUserDTO | null>(null);
  const [roleDraft, setRoleDraft] = useState<NavarasRoleKey>('general_student');
  const [roleConfirmed, setRoleConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Confirm status modal
  const [statusModal, setStatusModal] = useState<{
    target: PlatformUserDTO;
    nextStatus: 'active' | 'suspended';
  } | null>(null);

  // Permission editor state (Super Admin only)
  const [selectedRoleKey, setSelectedRoleKey] = useState<NavarasRoleKey>('admin');
  const [permDraft, setPermDraft] = useState<NavarasPermission[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  const isSuperAdmin = myRbac?.roleKey === 'super_admin';
  const myLevel = myRbac?.hierarchyLevel ?? 0;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'audit') {
        const logs = await fetchBackendAuditLogs();
        setAuditLogs(logs);
      } else {
        const list = await fetchAdminPlatformUsers();
        setUsers(list);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load backend records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [mode, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keep permission draft synced with selected role
  useEffect(() => {
    const def = roleDefs.find((r) => r.roleKey === selectedRoleKey);
    if (def) setPermDraft(def.permissions);
  }, [selectedRoleKey, roleDefs]);

  const handleSyncDirectory = async () => {
    setSyncing(true);
    try {
      const payload = firestoreStudents.map((s) => ({
        uid: s.uid,
        displayName: s.displayName,
        memberId: s.memberId,
        branch: s.branch || s.department,
        yearOfStudy: s.yearOfStudy,
        photoDataUrl: s.photoDataUrl,
        verified: Boolean(s.verified),
        xpTotal: typeof s.xpTotal === 'number' ? s.xpTotal : 0,
      }));
      const merged = await syncBatchUsersToPostgres(payload);
      setUsers(merged);
      await refreshRoles();
      showToast(`Synchronized ${payload.length} student accounts with PostgreSQL.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Directory sync failed.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      if (mode === 'verification' && u.verified) return false;
      if (roleFilter !== 'all' && u.roleKey !== roleFilter) return false;
      if (statusFilter === 'active' && u.accountStatus !== 'active') return false;
      if (statusFilter === 'suspended' && u.accountStatus !== 'suspended') return false;
      if (statusFilter === 'verified' && !u.verified) return false;
      if (statusFilter === 'unverified' && u.verified) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.memberId || '').toLowerCase().includes(q) ||
        (u.branch || '').toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'name') return a.displayName.localeCompare(b.displayName);
      if (sortBy === 'xp') return b.xpTotal - a.xpTotal;
      if (sortBy === 'role') return a.roleKey.localeCompare(b.roleKey);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [users, mode, search, roleFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter, mode]);

  const toggleSelect = (uid: string) => {
    setSelectedUids((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  const toggleSelectPage = () => {
    const ids = pageRows.map((r) => r.uid);
    const allSelected = ids.every((id) => selectedUids.includes(id));
    setSelectedUids((prev) =>
      allSelected ? prev.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev, ...ids]))
    );
  };

  const handleBulkVerify = async (verified: boolean) => {
    if (selectedUids.length === 0) return;
    setSubmitting(true);
    try {
      await Promise.all(selectedUids.map((uid) => verifyUserApi(uid, verified)));
      showToast(`${verified ? 'Verified' : 'Unverified'} ${selectedUids.length} account(s).`, 'success');
      setSelectedUids([]);
      await loadData();
      onRefreshParent();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk verification failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkSuspend = async (status: 'active' | 'suspended') => {
    const targets = selectedUids.filter((uid) => uid !== user?.uid);
    if (targets.length === 0) {
      showToast('Select other accounts (you cannot suspend your own account).', 'info');
      return;
    }
    setSubmitting(true);
    try {
      await Promise.all(targets.map((uid) => updateUserStatusApi(uid, status)));
      showToast(`Set ${targets.length} account(s) to ${status}.`, 'success');
      setSelectedUids([]);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk status change failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openRoleModal = (target: PlatformUserDTO) => {
    setRoleModalUser(target);
    setRoleDraft(target.roleKey);
    setRoleConfirmed(false);
  };

  const confirmRoleChange = async () => {
    if (!roleModalUser || !roleConfirmed) return;
    setSubmitting(true);
    try {
      await assignUserRoleApi(roleModalUser.uid, roleDraft);
      showToast(`Assigned ${roleDraft.replace(/_/g, ' ')} to ${roleModalUser.displayName}.`, 'success');
      setRoleModalUser(null);
      await Promise.all([loadData(), refreshRoles(), refreshMyRbac()]);
      onRefreshParent();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Role update rejected by security policy.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmStatusChange = async () => {
    if (!statusModal) return;
    setSubmitting(true);
    try {
      await updateUserStatusApi(statusModal.target.uid, statusModal.nextStatus);
      showToast(
        `${statusModal.target.displayName} is now ${statusModal.nextStatus}.`,
        'success'
      );
      setStatusModal(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVerify = async (target: PlatformUserDTO) => {
    try {
      await verifyUserApi(target.uid, !target.verified);
      showToast(`${!target.verified ? 'Verified' : 'Unverified'} ${target.displayName}.`, 'success');
      await loadData();
      onRefreshParent();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed.', 'error');
    }
  };

  const handleSaveRolePermissions = async () => {
    if (!isSuperAdmin) return;
    setSavingPerms(true);
    try {
      await updateRolePermissions(selectedRoleKey, permDraft);
      await refreshRoles();
      showToast(`Permissions updated for ${selectedRoleKey.replace(/_/g, ' ')}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update role permissions.', 'error');
    } finally {
      setSavingPerms(false);
    }
  };

  const selectedRoleDef: RoleDefinitionDTO | undefined = roleDefs.find(
    (r) => r.roleKey === selectedRoleKey
  );

  // ---------------- AUDIT LOG VIEW ----------------
  if (mode === 'audit') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
              <History className="w-5 h-5 text-[#06B6D4]" />
              Security &amp; Role Audit Logs
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Immutable PostgreSQL audit trail of role assignments, account suspensions, verifications, and appearance changes.
            </p>
          </div>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0C1224] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
          {loading ? (
            <p className="p-8 text-sm text-slate-400">Loading security audit trail...</p>
          ) : auditLogs.length === 0 ? (
            <p className="p-8 text-sm text-slate-400">No administrative security changes logged yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-800 text-left text-xs text-slate-400 bg-[#080B16]/60">
                <tr>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Summary</th>
                  <th className="px-5 py-3 font-medium">Change</th>
                  <th className="px-5 py-3 font-medium">Actor</th>
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/20">
                    <td className="px-5 py-3">
                      <span className="font-mono text-[11px] font-semibold text-[#06B6D4]">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-200">{log.summary}</td>
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {log.previousValue || '—'} → <span className="text-[#FF9933]">{log.nextValue || '—'}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-300">
                      <p>{log.actorName}</p>
                      <p className="text-[11px] text-slate-500">{log.actorEmail}</p>
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // ---------------- ROLE PERMISSIONS MATRIX ----------------
  if (mode === 'roles') {
    const groups = Array.from(new Set(ALL_PERMISSIONS.map((p) => p.group)));
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#FF9933]" />
              Role Hierarchy &amp; Permission Matrix
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              10 backend-enforced NAVARAS roles stored in PostgreSQL. Only Super Admin may modify role permissions.
            </p>
          </div>
          {!isSuperAdmin && (
            <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
              View-only — Super Admin required to edit permissions
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Role selector cards */}
          <div className="lg:col-span-4 space-y-2">
            {roleDefs.map((r) => {
              const active = r.roleKey === selectedRoleKey;
              return (
                <button
                  key={r.roleKey}
                  onClick={() => setSelectedRoleKey(r.roleKey)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#FF9933] bg-[#FF9933]/10'
                      : 'border-slate-800 bg-[#0C1224] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <RoleBadge roleKey={r.roleKey} />
                    <span className="font-mono text-[11px] text-slate-500">LVL {r.hierarchyLevel}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">{r.description}</p>
                  <p className="text-[11px] font-mono text-slate-500 mt-1.5">
                    {r.permissions.length} permission{r.permissions.length === 1 ? '' : 's'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Permission checkboxes */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-5">
            {selectedRoleDef && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-lg font-semibold text-white">{selectedRoleDef.label}</h3>
                      <RoleBadge roleKey={selectedRoleDef.roleKey} compact />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{selectedRoleDef.description}</p>
                  </div>
                  {selectedRoleDef.isSystemProtected && (
                    <span className="rounded-md border border-[#FF9933]/40 bg-[#FF9933]/10 px-2.5 py-1 text-[11px] font-semibold text-[#FF9933]">
                      System Protected
                    </span>
                  )}
                </div>

                <div className="space-y-5">
                  {groups.map((group) => (
                    <div key={group} className="space-y-2.5">
                      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {group}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {ALL_PERMISSIONS.filter((p) => p.group === group).map((perm) => {
                          const checked = permDraft.includes(perm.key);
                          const disabled = !isSuperAdmin || selectedRoleDef.isSystemProtected;
                          return (
                            <label
                              key={perm.key}
                              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                checked
                                  ? 'border-[#138808]/50 bg-[#138808]/10 text-emerald-200'
                                  : 'border-slate-800 bg-[#080B16] text-slate-400'
                              } ${disabled ? 'cursor-not-allowed opacity-75' : 'cursor-pointer hover:border-slate-700'}`}
                            >
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setPermDraft((prev) => Array.from(new Set([...prev, perm.key])));
                                  } else {
                                    setPermDraft((prev) => prev.filter((k) => k !== perm.key));
                                  }
                                }}
                                className="h-3.5 w-3.5 accent-[#138808]"
                              />
                              <span className="font-medium">{perm.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {isSuperAdmin && !selectedRoleDef.isSystemProtected && (
                  <div className="pt-4 border-t border-slate-800 flex justify-end">
                    <button
                      onClick={handleSaveRolePermissions}
                      disabled={savingPerms}
                      className="rounded-xl bg-[#FF9933] hover:bg-[#f08b24] text-[#080B16] px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                    >
                      {savingPerms ? 'Saving Permissions...' : 'Save Role Permissions'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- USER & ROLE MANAGEMENT / VERIFICATION TABLE ----------------
  const isVerificationView = mode === 'verification';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
            {isVerificationView ? (
              <UserCheck className="w-5 h-5 text-[#138808]" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-[#FF9933]" />
            )}
            {isVerificationView ? 'Student Verification Queue' : 'User & Role Management'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isVerificationView
              ? 'Review unverified registered students and approve official campus badges.'
              : 'Assign roles, suspend/activate accounts, verify students, and inspect full profiles with backend-enforced RBAC.'}
          </p>
        </div>

        <button
          onClick={handleSyncDirectory}
          disabled={syncing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0C1224] hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#06B6D4] ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing Directory...' : `Sync Firestore (${firestoreStudents.length})`}
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-[#0C1224] p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, member ID, branch..."
            className="w-full rounded-lg border border-slate-700 bg-[#080B16] pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none"
          />
        </div>

        {!isVerificationView && (
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">All Roles</option>
            {roleDefs.map((r) => (
              <option key={r.roleKey} value={r.roleKey}>{r.label}</option>
            ))}
          </select>
        )}

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-xs text-slate-200"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="verified">Verified</option>
          <option value="unverified">Unverified</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-xs text-slate-200"
        >
          <option value="newest">Newest First</option>
          <option value="name">Name A–Z</option>
          <option value="xp">Highest XP</option>
          <option value="role">Role</option>
        </select>
      </div>

      {/* Bulk actions bar */}
      {selectedUids.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FF9933]/40 bg-[#FF9933]/10 px-4 py-2.5 text-xs">
          <span className="font-semibold text-white">{selectedUids.length} selected</span>
          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('verify_students') && (
              <>
                <button
                  disabled={submitting}
                  onClick={() => handleBulkVerify(true)}
                  className="rounded-lg bg-[#138808] px-3 py-1.5 font-semibold text-white"
                >
                  Verify Selected
                </button>
                <button
                  disabled={submitting}
                  onClick={() => handleBulkVerify(false)}
                  className="rounded-lg border border-slate-600 px-3 py-1.5 text-slate-200"
                >
                  Unverify
                </button>
              </>
            )}
            {hasPermission('manage_users') && (
              <>
                <button
                  disabled={submitting}
                  onClick={() => handleBulkSuspend('suspended')}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white"
                >
                  Suspend
                </button>
                <button
                  disabled={submitting}
                  onClick={() => handleBulkSuspend('active')}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                >
                  Activate
                </button>
              </>
            )}
            <button
              onClick={() => setSelectedUids([])}
              className="px-2 py-1 text-slate-300 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
        {loading ? (
          <p className="p-8 text-sm text-slate-400">Loading platform users from PostgreSQL...</p>
        ) : pageRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">
              {isVerificationView ? 'All registered students are verified!' : 'No matching users found.'}
            </p>
            <p className="text-xs text-slate-500">
              Click “Sync Firestore” above if new students just registered.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={pageRows.length > 0 && pageRows.every((r) => selectedUids.includes(r.uid))}
                    onChange={toggleSelectPage}
                    className="accent-[#FF9933]"
                  />
                </th>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Member ID</th>
                <th className="px-4 py-3 font-medium">Branch &amp; Year</th>
                <th className="px-4 py-3 font-medium">Current Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Registered</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {pageRows.map((u) => {
                const isSelf = u.uid === user?.uid;
                const targetLevel = roleDefs.find((r) => r.roleKey === u.roleKey)?.hierarchyLevel ?? 0;
                const canAssignThis =
                  hasPermission('manage_roles') && !isSelf && (isSuperAdmin || targetLevel < myLevel);
                const canSuspendThis =
                  hasPermission('manage_users') && !isSelf && (isSuperAdmin || targetLevel < myLevel);

                return (
                  <tr key={u.uid} className="hover:bg-slate-800/25">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedUids.includes(u.uid)}
                        onChange={() => toggleSelect(u.uid)}
                        className="accent-[#FF9933]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {u.photoDataUrl ? (
                          <img
                            src={u.photoDataUrl}
                            alt={u.displayName}
                            className="h-9 w-9 rounded-full object-cover border border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/30 text-[#c4b5fd] text-xs font-bold flex items-center justify-center shrink-0">
                            {getInitials(u.displayName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium text-white truncate max-w-[180px]">{u.displayName}</p>
                            {u.verified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            {isSelf && (
                              <span className="text-[10px] font-mono text-[#FF9933]">(You)</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate max-w-[200px]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-300 whitespace-nowrap">
                      {u.memberId || 'Pending'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      <p className="truncate max-w-[160px]">{u.branch || '—'}</p>
                      <p className="text-[11px] text-slate-500">{u.yearOfStudy || '—'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <RoleBadge roleKey={u.roleKey} />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          u.accountStatus === 'active'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-rose-500/10 text-rose-400'
                        }`}
                      >
                        {u.accountStatus === 'active' ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(u.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setProfileModalUser(u)}
                          title="View full profile"
                          className="rounded-lg border border-slate-700/80 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {hasPermission('verify_students') && (
                          <button
                            onClick={() => handleToggleVerify(u)}
                            title={u.verified ? 'Unverify account' : 'Verify account'}
                            className={`rounded-lg border p-1.5 ${
                              u.verified
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                                : 'border-slate-700/80 text-slate-300 hover:text-emerald-400'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canAssignThis && (
                          <button
                            onClick={() => openRoleModal(u)}
                            className="rounded-lg border border-[#FF9933]/40 bg-[#FF9933]/10 px-2.5 py-1 text-[11px] font-semibold text-[#FF9933] hover:bg-[#FF9933]/20 whitespace-nowrap"
                          >
                            Assign Role
                          </button>
                        )}
                        {canSuspendThis && (
                          <button
                            onClick={() =>
                              setStatusModal({
                                target: u,
                                nextStatus: u.accountStatus === 'active' ? 'suspended' : 'active',
                              })
                            }
                            title={u.accountStatus === 'active' ? 'Suspend account' : 'Activate account'}
                            className={`rounded-lg border p-1.5 ${
                              u.accountStatus === 'active'
                                ? 'border-slate-700/80 text-slate-400 hover:text-rose-400 hover:border-rose-500/40'
                                : 'border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10'
                            }`}
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3 text-xs text-slate-400">
          <span>
            Showing {pageRows.length} of {filteredUsers.length} account{filteredUsers.length === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-700 p-1.5 disabled:opacity-40 hover:bg-slate-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-slate-200">
              {safePage} / {totalPages}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-700 p-1.5 disabled:opacity-40 hover:bg-slate-800"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Role Assignment Confirmation Modal */}
      {roleModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0C1224] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-white">Assign Platform Role</h3>
                <p className="text-xs text-slate-400 mt-0.5">{roleModalUser.displayName}</p>
              </div>
              <button onClick={() => setRoleModalUser(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#080B16] p-3.5 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">Current Role</span>
              <RoleBadge roleKey={roleModalUser.roleKey} />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">New Role</label>
              <select
                value={roleDraft}
                onChange={(e) => {
                  setRoleDraft(e.target.value as NavarasRoleKey);
                  setRoleConfirmed(false);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2.5 text-sm text-white focus:border-[#FF9933] focus:outline-none"
              >
                {roleDefs
                  .filter((r) => isSuperAdmin || (r.hierarchyLevel < myLevel && r.roleKey !== 'super_admin' && r.roleKey !== 'admin'))
                  .map((r) => (
                    <option key={r.roleKey} value={r.roleKey}>
                      {r.label} (Level {r.hierarchyLevel})
                    </option>
                  ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-2">
                {roleDefs.find((r) => r.roleKey === roleDraft)?.description}
              </p>
            </div>

            {(roleDraft === 'super_admin' || roleDraft === 'admin' || roleDraft === 'faculty_coordinator') && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  This role grants elevated administrative permissions enforced across backend APIs. Verify identity carefully.
                </span>
              </div>
            )}

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={roleConfirmed}
                onChange={(e) => setRoleConfirmed(e.target.checked)}
                className="h-4 w-4 accent-[#FF9933]"
              />
              I confirm this role change and understand it will be recorded in the audit log.
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRoleModalUser(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                disabled={!roleConfirmed || submitting || roleDraft === roleModalUser.roleKey}
                onClick={confirmRoleChange}
                className="rounded-lg bg-[#FF9933] px-4 py-2 text-xs font-semibold text-[#080B16] disabled:opacity-50"
              >
                {submitting ? 'Updating...' : 'Confirm Role Change'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Confirmation Modal */}
      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0C1224] p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">
              {statusModal.nextStatus === 'suspended' ? 'Suspend Account?' : 'Reactivate Account?'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {statusModal.nextStatus === 'suspended'
                ? `Suspending ${statusModal.target.displayName} will immediately block privileged API actions.`
                : `Reactivating ${statusModal.target.displayName} restores normal platform access.`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setStatusModal(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={confirmStatusChange}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                  statusModal.nextStatus === 'suspended' ? 'bg-rose-600' : 'bg-[#138808]'
                }`}
              >
                {submitting ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Student Profile Modal */}
      {profileModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0C1224] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {profileModalUser.photoDataUrl ? (
                  <img
                    src={profileModalUser.photoDataUrl}
                    alt={profileModalUser.displayName}
                    className="h-12 w-12 rounded-full object-cover border border-slate-700"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-full bg-[#8B5CF6]/20 text-[#c4b5fd] font-bold flex items-center justify-center">
                    {getInitials(profileModalUser.displayName)}
                  </div>
                )}
                <div>
                  <h3 className="text-base font-semibold text-white">{profileModalUser.displayName}</h3>
                  <p className="text-xs text-slate-400">{profileModalUser.email}</p>
                </div>
              </div>
              <button onClick={() => setProfileModalUser(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { label: 'Member ID', value: profileModalUser.memberId || 'Pending' },
                { label: 'Verified', value: profileModalUser.verified ? 'Yes' : 'No' },
                { label: 'Branch', value: profileModalUser.branch || '—' },
                { label: 'Year of Study', value: profileModalUser.yearOfStudy || '—' },
                { label: 'Account Status', value: profileModalUser.accountStatus },
                { label: 'Verified XP', value: `${profileModalUser.xpTotal} XP` },
                { label: 'Joined', value: new Date(profileModalUser.createdAt).toLocaleDateString('en-IN') },
                { label: 'Updated', value: new Date(profileModalUser.updatedAt).toLocaleDateString('en-IN') },
              ].map((row) => (
                <div key={row.label} className="rounded-lg border border-slate-800 bg-[#080B16] p-3">
                  <p className="text-[11px] text-slate-500">{row.label}</p>
                  <p className="font-medium text-slate-200 mt-0.5 capitalize">{row.value}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <RoleBadge roleKey={profileModalUser.roleKey} />
              <button
                onClick={() => setProfileModalUser(null)}
                className="rounded-lg border border-slate-700 px-4 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
