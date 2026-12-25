import { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { safeUrl } from '../../lib/constants';
import {
  fetchAdminMentors,
  verifyAdminMentor,
  type MentorProfileDTO,
} from '../../lib/mentorHubClient';

export function AdminMentorVerificationPanel() {
  const { showToast } = useToast();
  const [mentors, setMentors] = useState<MentorProfileDTO[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    totalRequests: 0,
    completedSessions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminMentors();
      setMentors(res.mentors);
      setStats(res.stats);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load mentor applications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReview = async (id: number, status: 'approved' | 'rejected' | 'pending') => {
    try {
      await verifyAdminMentor(id, { status, adminNote: notes[id] || '' });
      showToast(`Mentor marked ${status}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update mentor.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Applications', value: stats.total, color: 'text-white' },
          { label: 'Pending Review', value: stats.pending, color: 'text-[#FF9933]' },
          { label: 'Verified Mentors', value: stats.approved, color: 'text-emerald-400' },
          { label: 'Completed Sessions', value: stats.completedSessions, color: 'text-cyan-400' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
            <p className={`font-mono tabular-nums text-2xl font-bold ${k.color}`}>{k.value}</p>
            <p className="text-xs text-slate-400 mt-1">{k.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">Mentor Verification Queue</h2>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF9933]" /> Loading mentors...
          </div>
        ) : mentors.length === 0 ? (
          <p className="p-8 text-sm text-slate-400 text-center">
            No mentor applications submitted yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {mentors.map((m) => {
              const li = safeUrl(m.linkedinUrl);
              const pf = safeUrl(m.portfolioUrl);
              return (
                <div key={m.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-white">{m.displayName}</p>
                        {m.verified && <BadgeCheck className="w-4 h-4 text-emerald-400" />}
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            m.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : m.status === 'rejected'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-[#FF9933]/20 text-[#FF9933]'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                      <p className="text-xs text-cyan-300">
                        {m.roleTitle || m.headline}
                        {m.companyOrCollege ? ` · ${m.companyOrCollege}` : ''}
                        {` · ${m.yearsExperience} yr exp`}
                      </p>
                      <p className="text-xs text-slate-300">{m.bio}</p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {m.availabilityLabel}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-400" /> {m.ratingAvg.toFixed(1)} ({m.ratingCount})
                        </span>
                        {li && (
                          <a href={li} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline inline-flex items-center gap-0.5">
                            LinkedIn <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {pf && (
                          <a href={pf} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline inline-flex items-center gap-0.5">
                            Portfolio <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {m.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleReview(m.id, 'approved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#080B16] px-3 py-1.5 text-xs font-bold"
                        >
                          <Check className="w-3.5 h-3.5" /> Verify &amp; Publish
                        </button>
                      )}
                      {m.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleReview(m.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    value={notes[m.id] ?? m.adminNote}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [m.id]: e.target.value }))}
                    placeholder="Optional internal verification note..."
                    className="w-full max-w-md rounded-lg border border-slate-700 bg-[#080B16] px-3 py-1.5 text-xs text-white placeholder-slate-500"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
