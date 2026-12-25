import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  assignUserCollege,
  awardBadgeToStudent,
  createBadge,
  fetchAdminCertificates,
  fetchAdminUsersPaginated,
  fetchAllBadges,
  fetchCollegeOptions,
  fetchPlatformMeta,
  fetchScaleAnalytics,
  issueVerifiedCertificate,
  revokeVerifiedCertificate,
  type CollegeOptionDTO,
  type DigitalBadgeDTO,
  type PlatformProfileDTO,
  type ScaleAnalyticsDTO,
  type VerifiedCertificateDTO,
} from '../../lib/platformClient';
import { useToast } from '../../contexts/ToastContext';

export function SuperAdminPlatformPanel() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<'analytics' | 'directory' | 'badges' | 'certificates'>('analytics');
  const [analytics, setAnalytics] = useState<ScaleAnalyticsDTO | null>(null);
  const [colleges, setColleges] = useState<CollegeOptionDTO[]>([]);
  const [states, setStates] = useState<string[]>([]);

  // Directory
  const [users, setUsers] = useState<PlatformProfileDTO[]>([]);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  // Badges
  const [badges, setBadges] = useState<DigitalBadgeDTO[]>([]);
  const [badgeTitle, setBadgeTitle] = useState('');
  const [badgeCode, setBadgeCode] = useState('');
  const [badgeCategory, setBadgeCategory] = useState('Innovation');
  const [badgeXp, setBadgeXp] = useState(150);
  const [badgeDesc, setBadgeDesc] = useState('');
  const [awardUid, setAwardUid] = useState('');
  const [awardBadgeId, setAwardBadgeId] = useState<number>(0);
  const [awardReason, setAwardReason] = useState('');

  // Certificates
  const [certs, setCerts] = useState<VerifiedCertificateDTO[]>([]);
  const [certUid, setCertUid] = useState('');
  const [certTitle, setCertTitle] = useState('');
  const [certRank, setCertRank] = useState('Verified National Innovator');
  const [certCategory, setCertCategory] = useState('Innovation');
  const [certPeriod, setCertPeriod] = useState(String(new Date().getFullYear()));

  const loadAnalytics = useCallback(async () => {
    try {
      const [an, cols, meta] = await Promise.all([
        fetchScaleAnalytics(),
        fetchCollegeOptions().catch(() => []),
        fetchPlatformMeta().catch(() => ({ states: [], categories: [] })),
      ]);
      setAnalytics(an);
      setColleges(cols);
      setStates(meta.states);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load scale analytics.', 'error');
    }
  }, [showToast]);

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetchAdminUsersPaginated({ search, state: stateFilter, page, limit: 25 });
      setUsers(res.items);
      setTotalPages(res.totalPages);
      setTotalUsers(res.total);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load directory.', 'error');
    }
  }, [search, stateFilter, page, showToast]);

  const loadBadgesAndCerts = useCallback(async () => {
    try {
      const [b, c] = await Promise.all([fetchAllBadges(), fetchAdminCertificates(1)]);
      setBadges(b);
      if (b.length > 0 && !awardBadgeId) setAwardBadgeId(b[0].id);
      setCerts(c.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load recognition data.', 'error');
    }
  }, [awardBadgeId, showToast]);

  useEffect(() => {
    loadAnalytics();
    loadBadgesAndCerts();
  }, [loadAnalytics, loadBadgesAndCerts]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleAssignCollege = async (uid: string, collegeId: number | null) => {
    try {
      await assignUserCollege(uid, collegeId);
      showToast('College assignment updated.', 'success');
      await Promise.all([loadUsers(), loadAnalytics()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to assign college.', 'error');
    }
  };

  const handleCreateBadge = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createBadge({
        code: badgeCode,
        title: badgeTitle,
        description: badgeDesc,
        category: badgeCategory,
        iconKey: 'award',
        colorHex: '#FF9933',
        xpBonus: badgeXp,
        criteriaText: badgeDesc,
      });
      showToast('Digital badge created!', 'success');
      setBadgeTitle('');
      setBadgeCode('');
      setBadgeDesc('');
      await loadBadgesAndCerts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create badge.', 'error');
    }
  };

  const handleAwardBadge = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await awardBadgeToStudent({ userUid: awardUid, badgeId: awardBadgeId, reason: awardReason });
      showToast('Badge awarded and XP credited!', 'success');
      setAwardReason('');
      await loadAnalytics();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to award badge.', 'error');
    }
  };

  const handleIssueCert = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const cert = await issueVerifiedCertificate({
        userUid: certUid,
        title: certTitle,
        category: certCategory,
        rankTitle: certRank,
        periodLabel: certPeriod,
      });
      showToast(`Certificate issued: ${cert.certCode}`, 'success');
      setCertTitle('');
      await Promise.all([loadBadgesAndCerts(), loadAnalytics()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to issue certificate.', 'error');
    }
  };

  const handleRevokeCert = async (id: number) => {
    try {
      await revokeVerifiedCertificate(id);
      showToast('Certificate revoked.', 'info');
      await Promise.all([loadBadgesAndCerts(), loadAnalytics()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to revoke certificate.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3 py-2 text-xs text-[#080B16] dark:text-white';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[#080B16] dark:text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-[#FF9933]" />
            National Scale Analytics, Badges &amp; Certificates
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Indexed SQL aggregations &amp; paginated queries engineered for 100,000+ student registrations across India.
          </p>
        </div>
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#080B16]/70 p-1 gap-1">
          {[
            { id: 'analytics', label: 'Scale Analytics', icon: BarChart3 },
            { id: 'directory', label: 'National Directory', icon: Users },
            { id: 'badges', label: 'Digital Badges', icon: Award },
            { id: 'certificates', label: 'Verified Certs', icon: CheckCircle2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                  subTab === t.id ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scale Analytics */}
      {subTab === 'analytics' && analytics && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Registered Students', value: analytics.users.total, sub: `${analytics.users.verified} verified` },
              { label: 'Consent Accepted', value: `${analytics.users.total ? Math.round((analytics.users.consented / analytics.users.total) * 100) : 0}%`, sub: `${analytics.users.consented} students` },
              { label: 'Partner Colleges', value: analytics.colleges.total, sub: `${analytics.colleges.active} active chapters` },
              { label: 'Projects Uploaded', value: analytics.projects.total, sub: `${analytics.projects.featured} featured` },
              { label: 'Student Teams', value: analytics.teams.total, sub: `${analytics.teams.open} recruiting` },
              { label: 'Badges Awarded', value: analytics.badges.awarded, sub: `${badges.length} badge types` },
              { label: 'Verified Certs', value: analytics.certificates.issued, sub: `${analytics.certificates.revoked} revoked` },
              { label: 'Mentor Reviews', value: analytics.reviews.total, sub: `${analytics.users.mentors} active mentors` },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                <p className="font-display text-2xl font-extrabold text-[#080B16] dark:text-white mt-1 tabular-nums">{k.value}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#080B16] dark:text-white">Role Distribution</h3>
              {analytics.roleBreakdown.map((r) => (
                <div key={r.roleKey} className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{r.label}</span>
                  <span className="font-bold tabular-nums">{r.count}</span>
                </div>
              ))}
            </div>
            <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#080B16] dark:text-white">State / UT Distribution</h3>
              {analytics.stateBreakdown.map((s) => (
                <div key={s.state} className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{s.state}</span>
                  <span className="font-bold tabular-nums">{s.count}</span>
                </div>
              ))}
            </div>
            <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#080B16] dark:text-white">Top College Chapters</h3>
              {analytics.topColleges.map((c, idx) => (
                <div key={`${c.collegeName}-${idx}`} className="flex items-center justify-between text-xs gap-2">
                  <span className="text-slate-600 dark:text-slate-300 truncate">{c.collegeName}</span>
                  <span className="font-bold tabular-nums shrink-0">{c.students} ({c.verified}✓)</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Paginated National Directory */}
      {subTab === 'directory' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] pl-9 pr-3 py-2 text-xs"
                placeholder="Search across all students by name, email, college, branch..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3 py-2 text-xs"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All States</option>
              {states.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 px-2">{totalUsers.toLocaleString()} records</span>
          </div>

          <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/80 dark:bg-white/5 uppercase text-[10px] text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">State</th>
                    <th className="px-4 py-3">Consent</th>
                    <th className="px-4 py-3">Assigned Chapter</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.uid}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#080B16] dark:text-white">{u.displayName}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">{u.roleLabel}</td>
                      <td className="px-4 py-3">{u.state || '—'}</td>
                      <td className="px-4 py-3">
                        {u.consentPrivacyAccepted ? (
                          <span className="text-[#138808] dark:text-emerald-400 font-semibold">Yes</span>
                        ) : (
                          <span className="text-amber-600 font-semibold">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.collegeId || ''}
                          onChange={(e) => handleAssignCollege(u.uid, e.target.value ? Number(e.target.value) : null)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B16] px-2 py-1 text-[11px]"
                        >
                          <option value="">Unassigned</option>
                          {colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="p-3 border-t border-slate-200/70 dark:border-slate-800 flex justify-center gap-2">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-navaras btn-navaras-outline px-3 py-1 text-xs disabled:opacity-50">Prev</button>
                <span className="text-xs font-semibold py-1">Page {page} / {totalPages}</span>
                <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-navaras btn-navaras-outline px-3 py-1 text-xs disabled:opacity-50">Next</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Digital Badges Manager */}
      {subTab === 'badges' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleAwardBadge} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-3">
            <h3 className="font-display text-base font-bold">Award Digital Badge to Student</h3>
            <select className={inputCls} value={awardUid} onChange={(e) => setAwardUid(e.target.value)} required>
              <option value="">Select student...</option>
              {users.map((u) => <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>)}
            </select>
            <select className={inputCls} value={awardBadgeId} onChange={(e) => setAwardBadgeId(Number(e.target.value))} required>
              {badges.map((b) => <option key={b.id} value={b.id}>{b.title} (+{b.xpBonus} XP)</option>)}
            </select>
            <input className={inputCls} value={awardReason} onChange={(e) => setAwardReason(e.target.value)} placeholder="Achievement citation / reason..." />
            <button type="submit" className="btn-navaras btn-navaras-green px-4 py-2 text-xs">
              <Award className="w-3.5 h-3.5" /> Award Badge
            </button>
          </form>

          <form onSubmit={handleCreateBadge} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-3">
            <h3 className="font-display text-base font-bold">Create Custom Badge</h3>
            <div className="grid grid-cols-2 gap-2">
              <input className={inputCls} value={badgeTitle} onChange={(e) => setBadgeTitle(e.target.value)} required placeholder="Badge Title" />
              <input className={inputCls} value={badgeCode} onChange={(e) => setBadgeCode(e.target.value)} required placeholder="CODE_KEY" />
              <input className={inputCls} value={badgeCategory} onChange={(e) => setBadgeCategory(e.target.value)} placeholder="Category" />
              <input type="number" className={inputCls} value={badgeXp} onChange={(e) => setBadgeXp(Number(e.target.value))} placeholder="XP Bonus" />
            </div>
            <input className={inputCls} value={badgeDesc} onChange={(e) => setBadgeDesc(e.target.value)} placeholder="Description & unlock criteria" />
            <button type="submit" className="btn-navaras btn-navaras-saffron px-4 py-2 text-xs">
              <Plus className="w-3.5 h-3.5" /> Create Badge
            </button>
          </form>
        </div>
      )}

      {/* Verified Certificates Issuer */}
      {subTab === 'certificates' && (
        <div className="space-y-5">
          <form onSubmit={handleIssueCert} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-3">
            <h3 className="font-display text-base font-bold">Issue SHA-256 Verified Certificate</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select className={inputCls} value={certUid} onChange={(e) => setCertUid(e.target.value)} required>
                <option value="">Select recipient student...</option>
                {users.map((u) => <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>)}
              </select>
              <input className={inputCls} value={certTitle} onChange={(e) => setCertTitle(e.target.value)} required placeholder="Certificate Title (e.g. National Hackathon Winner)" />
              <input className={inputCls} value={certRank} onChange={(e) => setCertRank(e.target.value)} placeholder="Rank / Distinction" />
              <input className={inputCls} value={certCategory} onChange={(e) => setCertCategory(e.target.value)} placeholder="Category" />
              <input className={inputCls} value={certPeriod} onChange={(e) => setCertPeriod(e.target.value)} placeholder="Cycle / Year" />
              <button type="submit" className="btn-navaras btn-navaras-primary px-4 py-2 text-xs">
                Issue Verified Certificate
              </button>
            </div>
          </form>

          <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/80 dark:bg-white/5 uppercase text-[10px] text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {certs.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No verified certificates issued yet.</td></tr>
                  ) : (
                    certs.map((c) => (
                      <tr key={c.certCode}>
                        <td className="px-4 py-3 font-mono font-bold text-[#000080] dark:text-[#FF9933]">{c.certCode}</td>
                        <td className="px-4 py-3 font-semibold">{c.recipientName}</td>
                        <td className="px-4 py-3">{c.title}</td>
                        <td className="px-4 py-3 uppercase font-bold text-[10px]">{c.status}</td>
                        <td className="px-4 py-3 text-right">
                          {c.status === 'issued' && c.id && (
                            <button onClick={() => handleRevokeCert(c.id!)} className="inline-flex items-center gap-1 rounded-lg border border-rose-300 text-rose-600 px-2.5 py-1 text-[11px] font-bold">
                              <ShieldAlert className="w-3 h-3" /> Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
