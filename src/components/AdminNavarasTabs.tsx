import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  Check,
  Database,
  Download,
  History,
  Lightbulb,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  awardVerifiedXP,
  deleteBranch,
  deleteIdea,
  fetchAllCertificatesAdmin,
  fetchAllIdeasAdmin,
  fetchAllStudentStoriesAdmin,
  fetchAuditLogs,
  fetchBranches,
  fetchLeaderboardSnapshotsAdmin,
  fetchXPTransactionsAdmin,
  issueTop5Certificates,
  moderateIdeaAdmin,
  revokeCertificateAdmin,
  saveBranch,
  seedDefaultBranches,
} from '../lib/navarasService';
import { downloadCertificatePdf } from '../lib/certificatePdf';
import { CERT_PERIODS, IDEA_STATUS_META } from '../lib/constants';
import { formatTimestamp } from '../lib/validation';
import { AdminStudentVoicesManager } from './spotlight/AdminStudentVoicesManager';
import type {
  AuditLog,
  BranchItem,
  CertificateItem,
  CertificatePeriodType,
  IdeaItem,
  IdeaStatus,
  LeaderboardSnapshot,
  StudentStory,
  UserProfile,
  XPTransaction,
} from '../types';

export type NavarasAdminSection =
  | 'branches'
  | 'ideas'
  | 'certificates'
  | 'xp'
  | 'stories'
  | 'audit';

interface AdminNavarasTabsProps {
  section: NavarasAdminSection;
  students: UserProfile[];
  adminUid: string;
  adminName: string;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onRefreshParent: () => void;
}

export function AdminNavarasTabs({
  section,
  students,
  adminUid,
  adminName,
  onNotify,
  onRefreshParent,
}: AdminNavarasTabsProps) {
  const inputCls =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3 py-2 text-sm text-[#080B16] dark:text-white';

  // ---- Branches ----
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [brName, setBrName] = useState('');
  const [brCode, setBrCode] = useState('');
  const [brOrder, setBrOrder] = useState(20);

  // ---- Ideas ----
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});

  // ---- Certificates & Snapshots ----
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [snapshots, setSnapshots] = useState<LeaderboardSnapshot[]>([]);
  const [certPeriod, setCertPeriod] = useState<CertificatePeriodType>('monthly');
  const [certLabel, setCertLabel] = useState(
    `${new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })}`
  );
  const [issuing, setIssuing] = useState(false);

  // ---- XP Ledger ----
  const [xpList, setXpList] = useState<XPTransaction[]>([]);
  const [xpUserId, setXpUserId] = useState('');
  const [xpAmount, setXpAmount] = useState(50);
  const [xpReason, setXpReason] = useState('');
  const [xpCat, setXpCat] = useState<XPTransaction['category']>('event');
  const [xpPeriod, setXpPeriod] = useState<CertificatePeriodType>('monthly');

  // ---- Student Voices / Stories ----
  const [stories, setStories] = useState<StudentStory[]>([]);

  // ---- Audit Logs ----
  const [logs, setLogs] = useState<AuditLog[]>([]);

  const loadSection = useCallback(async () => {
    if (section === 'branches') {
      setBranches(await fetchBranches(true));
    } else if (section === 'ideas') {
      setIdeas(await fetchAllIdeasAdmin(100));
    } else if (section === 'certificates') {
      const [c, s] = await Promise.all([
        fetchAllCertificatesAdmin(100),
        fetchLeaderboardSnapshotsAdmin(30),
      ]);
      setCerts(c);
      setSnapshots(s);
    } else if (section === 'xp') {
      setXpList(await fetchXPTransactionsAdmin(80));
    } else if (section === 'stories') {
      setStories(await fetchAllStudentStoriesAdmin());
    } else if (section === 'audit') {
      setLogs(await fetchAuditLogs(80));
    }
  }, [section]);

  useEffect(() => {
    loadSection();
  }, [loadSection]);

  const top5Candidates = [...students]
    .sort((a, b) => Number(b.xpTotal || 0) - Number(a.xpTotal || 0))
    .slice(0, 5);

  // ---- BRANCHES ----
  if (section === 'branches') {
    const handleAddBranch = async (e: FormEvent) => {
      e.preventDefault();
      if (!brName.trim() || !brCode.trim()) return;
      try {
        await saveBranch(
          { name: brName.trim(), shortCode: brCode.trim(), active: true, order: Number(brOrder) || 20 },
          adminUid,
          adminName
        );
        setBrName('');
        setBrCode('');
        onNotify('Branch saved.', 'success');
        loadSection();
      } catch {
        onNotify('Could not save branch.', 'error');
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#080B16] dark:text-white">Manage Academic Branches</h2>
            <p className="text-xs text-slate-500">Controls selectable departments during student registration.</p>
          </div>
          <button
            onClick={async () => {
              try {
                await seedDefaultBranches(adminUid, adminName);
                onNotify('18 default branches seeded.', 'success');
                loadSection();
              } catch {
                onNotify('Could not seed branches.', 'error');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] px-3.5 py-2 text-xs font-semibold text-[#080B16] dark:text-white"
          >
            <Database className="w-3.5 h-3.5 text-[#FF9933]" />
            Seed Default Branches
          </button>
        </div>

        <form onSubmit={handleAddBranch} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input required placeholder="Branch Name (e.g., Data Science)" value={brName} onChange={(e) => setBrName(e.target.value)} className={`sm:col-span-2 ${inputCls}`} />
          <input required placeholder="Code (e.g., DS)" value={brCode} onChange={(e) => setBrCode(e.target.value)} className={inputCls} />
          <div className="flex gap-2">
            <input type="number" min={0} value={brOrder} onChange={(e) => setBrOrder(Number(e.target.value))} className={`w-20 ${inputCls}`} />
            <button type="submit" className="flex-1 rounded-lg bg-[#080B16] dark:bg-[#FF9933] text-white dark:text-[#080B16] text-xs font-semibold px-3">Add</button>
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] divide-y divide-slate-100 dark:divide-slate-800">
          {branches.map((b) => (
            <div key={b.id} className="px-5 py-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#080B16] dark:text-white">
                  {b.name} <span className="font-mono text-xs text-slate-500">({b.shortCode})</span>
                </p>
                <p className="text-[11px] text-slate-400">Order {b.order} · {b.active ? 'Active' : 'Hidden'}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    await saveBranch({ ...b, active: !b.active }, adminUid, adminName);
                    loadSection();
                  }}
                  className="text-xs font-semibold text-[#000080] dark:text-[#FF9933]"
                >
                  {b.active ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={async () => {
                    await deleteBranch(b.id, adminUid, adminName);
                    onNotify('Branch deleted.', 'info');
                    loadSection();
                  }}
                  className="text-rose-500 p-1"
                  aria-label="Delete branch"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---- IDEAS MODERATION ----
  if (section === 'ideas') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-bold text-[#080B16] dark:text-white">Ideas Moderation ({ideas.length})</h2>
          <p className="text-xs text-slate-500">Approve, mark in development, feature, or provide revision feedback on student ideas.</p>
        </div>

        {ideas.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-10 text-center text-sm text-slate-500">
            <Lightbulb className="w-7 h-7 mx-auto mb-2 text-[#FF9933]" />
            No ideas submitted yet.
          </div>
        ) : (
          <div className="space-y-4">
            {ideas.map((idea) => {
              const st = IDEA_STATUS_META[idea.status] || IDEA_STATUS_META.submitted;
              return (
                <div key={idea.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs mb-1">
                        <span className={`px-2 py-0.5 rounded font-semibold ${st.className}`}>{st.label}</span>
                        <span className="text-[#FF9933] font-semibold">{idea.category}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#080B16] dark:text-white">{idea.title}</h3>
                      <p className="text-xs text-slate-500">
                        {idea.ownerName} {idea.ownerBranch ? `· ${idea.ownerBranch}` : ''} {idea.ownerMemberId ? `· ${idea.ownerMemberId}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={idea.status}
                        onChange={async (e) => {
                          await moderateIdeaAdmin(
                            idea.id,
                            { status: e.target.value as IdeaStatus },
                            adminUid,
                            adminName
                          );
                          onNotify(`Status updated to ${e.target.value}.`, 'success');
                          loadSection();
                          onRefreshParent();
                        }}
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-2 py-1 text-xs"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under Review</option>
                        <option value="approved">Approved</option>
                        <option value="in_development">In Development</option>
                        <option value="completed">Completed</option>
                        <option value="rejected">Needs Revision</option>
                      </select>
                      <button
                        onClick={async () => {
                          await moderateIdeaAdmin(idea.id, { featured: !idea.featured }, adminUid, adminName);
                          loadSection();
                        }}
                        className={`p-1.5 rounded-md border ${idea.featured ? 'border-amber-500 text-amber-500 bg-amber-500/10' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
                        title="Toggle Featured"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await moderateIdeaAdmin(idea.id, { mostInnovative: !idea.mostInnovative }, adminUid, adminName);
                          loadSection();
                        }}
                        className={`p-1.5 rounded-md border ${idea.mostInnovative ? 'border-[#138808] text-[#138808] bg-emerald-500/10' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
                        title="Toggle Most Innovative"
                      >
                        <Award className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await deleteIdea(idea.id);
                          onNotify('Idea deleted.', 'info');
                          loadSection();
                        }}
                        className="p-1.5 text-rose-500"
                        aria-label="Delete idea"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{idea.problemStatement}</p>
                  <div className="flex gap-2">
                    <input
                      value={feedbackDraft[idea.id] ?? idea.adminFeedback ?? ''}
                      onChange={(e) => setFeedbackDraft((prev) => ({ ...prev, [idea.id]: e.target.value }))}
                      placeholder="Write reviewer feedback visible to student..."
                      className={`flex-1 text-xs ${inputCls}`}
                    />
                    <button
                      onClick={async () => {
                        await moderateIdeaAdmin(
                          idea.id,
                          { adminFeedback: feedbackDraft[idea.id] ?? idea.adminFeedback ?? '' },
                          adminUid,
                          adminName
                        );
                        onNotify('Feedback saved for student.', 'success');
                        loadSection();
                      }}
                      className="rounded-lg bg-[#080B16] dark:bg-[#000080] text-white px-3.5 text-xs font-semibold"
                    >
                      Save Feedback
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---- CERTIFICATES & SNAPSHOTS ----
  if (section === 'certificates') {
    const handleIssue = async () => {
      if (top5Candidates.length === 0) {
        onNotify('No students found to issue certificates.', 'error');
        return;
      }
      setIssuing(true);
      try {
        const res = await issueTop5Certificates(top5Candidates, certPeriod, certLabel, adminUid, adminName);
        onNotify(`Issued ${res.certIds.length} certificates (Snapshot ${res.snapshotId}).`, 'success');
        loadSection();
      } catch {
        onNotify('Failed to issue certificates.', 'error');
      } finally {
        setIssuing(false);
      }
    };

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-[#080B16] dark:text-white">Top 5 Leaderboard Certificates</h2>
          <p className="text-xs text-slate-500">Freezes an immutable Top 5 snapshot and issues QR-verifiable PDF certificates.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={certPeriod} onChange={(e) => setCertPeriod(e.target.value as CertificatePeriodType)} className={inputCls}>
              {CERT_PERIODS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
            <input
              value={certLabel}
              onChange={(e) => setCertLabel(e.target.value)}
              placeholder="Cycle label (e.g., Spring 2027)"
              className={`sm:col-span-2 ${inputCls}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {top5Candidates.map((s, idx) => (
              <div key={s.uid} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080B16] p-3">
                <p className="font-mono text-[11px] font-bold text-[#FF9933]">RANK #{idx + 1}</p>
                <p className="text-xs font-semibold text-[#080B16] dark:text-white truncate">{s.displayName}</p>
                <p className="text-[11px] font-mono text-slate-500">{Number(s.xpTotal || 0)} XP</p>
              </div>
            ))}
          </div>

          <button
            onClick={handleIssue}
            disabled={issuing || top5Candidates.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#138808] hover:bg-[#0F6F06] text-white px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            <Award className="w-4 h-4" />
            {issuing ? 'Issuing Certificates...' : `Issue Top ${top5Candidates.length} Certificates & Freeze Snapshot`}
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-x-auto">
          <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 font-semibold text-sm text-[#080B16] dark:text-white">
            Issued Certificates ({certs.length})
          </div>
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Cert ID</th>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Rank / Cycle</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {certs.map((c) => (
                <tr key={c.certId}>
                  <td className="px-4 py-2.5 font-mono text-[#000080] dark:text-[#FF9933]">{c.certId}</td>
                  <td className="px-4 py-2.5 font-semibold text-[#080B16] dark:text-white">{c.studentName}</td>
                  <td className="px-4 py-2.5 text-slate-500">#{c.rank} · {c.periodLabel}</td>
                  <td className="px-4 py-2.5 capitalize">{c.status}</td>
                  <td className="px-4 py-2.5 flex items-center gap-2">
                    <button onClick={() => downloadCertificatePdf(c)} className="text-[#000080] dark:text-cyan-400" title="Download PDF">
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {c.status === 'issued' && (
                      <button
                        onClick={async () => {
                          await revokeCertificateAdmin(c.certId, 'Revoked via Admin Console', adminUid, adminName);
                          onNotify(`Revoked ${c.certId}.`, 'info');
                          loadSection();
                        }}
                        className="text-rose-500 font-semibold"
                      >
                        Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5">
          <h3 className="text-sm font-bold text-[#080B16] dark:text-white mb-2">Snapshot History ({snapshots.length})</h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {snapshots.map((s) => (
              <div key={s.snapshotId} className="py-2 flex items-center justify-between gap-3">
                <span className="font-mono text-[#080B16] dark:text-slate-200">{s.snapshotId} · {s.periodLabel}</span>
                <span className="text-slate-500">{s.periodType} · {s.createdByName}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---- VERIFIED XP AWARDS ----
  if (section === 'xp') {
    const handleAward = async (e: FormEvent) => {
      e.preventDefault();
      const target = students.find((s) => s.uid === xpUserId);
      const cleanReason = xpReason.trim();
      const cleanAmount = Math.round(Number(xpAmount));

      if (!target) {
        onNotify('Please select a student.', 'error');
        return;
      }
      if (!Number.isFinite(cleanAmount) || cleanAmount < -10000 || cleanAmount > 50000) {
        onNotify('XP amount must be between -10,000 and 50,000.', 'error');
        return;
      }
      if (cleanReason.length < 3) {
        onNotify('Please enter a reason of at least 3 characters.', 'error');
        return;
      }

      try {
        await awardVerifiedXP(
          {
            userId: target.uid,
            userName: target.displayName || 'Student',
            amount: cleanAmount,
            reason: cleanReason,
            category: xpCat,
            periodType: xpPeriod,
          },
          adminUid,
          adminName || 'Administrator'
        );
        setXpReason('');
        onNotify(`Awarded ${cleanAmount >= 0 ? '+' : ''}${cleanAmount} XP to ${target.displayName || 'Student'}.`, 'success');
        loadSection();
        onRefreshParent();
      } catch (err) {
        const msg = err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Could not award XP. Please verify your admin permissions and try again.';
        onNotify(msg, 'error');
      }
    };

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-[#080B16] dark:text-white">Verified XP Awards &amp; Ledger</h2>
          <p className="text-xs text-slate-500">All official leaderboard adjustments are recorded immutably.</p>
        </div>

        <form onSubmit={handleAward} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select required value={xpUserId} onChange={(e) => setXpUserId(e.target.value)} className={inputCls}>
            <option value="">Select Student...</option>
            {students.map((s) => (
              <option key={s.uid} value={s.uid}>{s.displayName || s.uid} ({s.xpTotal || 0} XP)</option>
            ))}
          </select>
          <input required type="number" step={1} min={-10000} max={50000} value={xpAmount} onChange={(e) => setXpAmount(Number(e.target.value))} placeholder="XP Amount" className={inputCls} />
          <select value={xpCat} onChange={(e) => setXpCat(e.target.value as XPTransaction['category'])} className={inputCls}>
            <option value="event">Event</option>
            <option value="project">Project</option>
            <option value="idea">Idea</option>
            <option value="mentorship">Mentorship</option>
            <option value="leadership">Leadership</option>
            <option value="adjustment">Adjustment</option>
          </select>
          <input required minLength={3} maxLength={240} placeholder="Verified reason (min 3 chars, e.g., Winner – Buildathon 2027)" value={xpReason} onChange={(e) => setXpReason(e.target.value)} className={`sm:col-span-2 ${inputCls}`} />
          <div className="flex gap-2">
            <select value={xpPeriod} onChange={(e) => setXpPeriod(e.target.value as CertificatePeriodType)} className={`w-28 ${inputCls}`}>
              {CERT_PERIODS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <button type="submit" className="flex-1 rounded-lg bg-[#080B16] dark:bg-[#FF9933] text-white dark:text-[#080B16] text-xs font-semibold">Award</button>
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {xpList.map((tx) => (
            <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-[#080B16] dark:text-white">{tx.userName} · {tx.reason}</p>
                <p className="text-slate-400">{tx.category} · {tx.periodType} · by {tx.awardedByName}</p>
              </div>
              <span className={`font-mono font-bold tabular-nums ${tx.amount >= 0 ? 'text-[#138808] dark:text-emerald-400' : 'text-rose-500'}`}>
                {tx.amount >= 0 ? '+' : ''}{tx.amount} XP
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---- MANAGE STUDENT VOICES (ADMIN-CONTROLLED SPOTLIGHTS) ----
  if (section === 'stories') {
    return (
      <AdminStudentVoicesManager
        stories={stories}
        students={students}
        adminUid={adminUid}
        adminName={adminName}
        onNotify={onNotify}
        onReload={loadSection}
        onRefreshParent={onRefreshParent}
      />
    );
  }

  // ---- AUDIT LOGS ----
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-x-auto">
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
        <History className="w-4 h-4 text-[#FF9933]" />
        <h2 className="text-base font-bold text-[#080B16] dark:text-white">Immutable Admin Audit Logs ({logs.length})</h2>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
        {logs.map((l) => (
          <div key={l.id} className="px-6 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-semibold text-[#080B16] dark:text-white">
                <span className="font-mono text-[#000080] dark:text-[#FF9933] mr-2">{l.action}</span>
                {l.summary}
              </p>
              <p className="text-slate-400">
                {l.entityType} · {l.entityId} · by {l.actorName}
              </p>
            </div>
            <span className="text-slate-400 shrink-0">{formatTimestamp(l.createdAt)}</span>
          </div>
        ))}
        {logs.length === 0 && (
          <p className="px-6 py-10 text-center text-slate-500">No administrative actions logged yet.</p>
        )}
      </div>
    </div>
  );
}
