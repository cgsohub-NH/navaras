import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Compass, ExternalLink, Search, Send, X } from 'lucide-react';
import {
  fetchMentorProjectsQueue,
  submitMentorReview,
  type StudentProjectDTO,
} from '../../lib/platformClient';
import { useToast } from '../../contexts/ToastContext';

export function MentorReviewPanel() {
  const { showToast } = useToast();
  const [projects, setProjects] = useState<StudentProjectDTO[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [reviewing, setReviewing] = useState<StudentProjectDTO | null>(null);
  const [innovationScore, setInnovationScore] = useState(8);
  const [feasibilityScore, setFeasibilityScore] = useState(8);
  const [designScore, setDesignScore] = useState(8);
  const [feedback, setFeedback] = useState('');
  const [recommendation, setRecommendation] = useState('approved');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchMentorProjectsQueue({ search, status, page, limit: 20 });
      setProjects(res.items);
      setTotalPages(res.totalPages);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load review queue.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, status, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    setSubmitting(true);
    try {
      await submitMentorReview(reviewing.id, {
        innovationScore,
        feasibilityScore,
        designScore,
        feedback,
        recommendation,
      });
      showToast(`Evaluation saved for "${reviewing.title}"!`, 'success');
      setReviewing(null);
      setFeedback('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit review.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#080B16] dark:text-white flex items-center gap-2">
            <Compass className="w-6 h-6 text-[#0D9488]" />
            Mentor Project Evaluation Workspace
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Evaluate student submissions with structured 30-point rubric scoring, constructive feedback, and feature nominations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search projects..."
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="revision_requested">Needs Revision</option>
            <option value="approved">Approved</option>
            <option value="featured">Featured</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-500">Loading project submissions...</div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl navaras-flag-card p-10 text-center text-xs text-slate-500">No projects match your current filter.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((p) => (
            <div key={p.id} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] text-slate-500">{p.projectCode} · {p.category}</p>
                  <h4 className="font-display text-base font-bold text-[#080B16] dark:text-white">{p.title}</h4>
                  <p className="text-[11px] text-slate-500">By {p.ownerName} {p.collegeName ? `· ${p.collegeName}` : ''}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-[10px] font-bold uppercase">
                  {p.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{p.summary}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-3 text-xs">
                  {p.repositoryUrl && (
                    <a href={p.repositoryUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#000080] dark:text-[#FF9933] hover:underline">
                      <ExternalLink className="w-3.5 h-3.5" /> Repo
                    </a>
                  )}
                  {p.demoUrl && (
                    <a href={p.demoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#138808] dark:text-emerald-400 hover:underline">
                      <ExternalLink className="w-3.5 h-3.5" /> Demo
                    </a>
                  )}
                  {p.reviewScore > 0 && (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {p.reviewScore}/30
                    </span>
                  )}
                </div>
                <button
                  onClick={() => {
                    setReviewing(p);
                    setFeedback(p.mentorFeedback || '');
                    setRecommendation(p.status === 'featured' ? 'featured' : 'approved');
                  }}
                  className="btn-navaras btn-navaras-primary px-3.5 py-1.5 text-xs"
                >
                  Evaluate Project
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-navaras btn-navaras-outline px-3 py-1.5 text-xs disabled:opacity-50">Prev</button>
          <span className="text-xs font-semibold py-1.5">Page {page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-navaras btn-navaras-outline px-3 py-1.5 text-xs disabled:opacity-50">Next</button>
        </div>
      )}

      {reviewing && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReview} className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0D1326] border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">Evaluate: {reviewing.title}</h3>
                <p className="text-xs text-slate-500">Total Score: {innovationScore + feasibilityScore + designScore} / 30</p>
              </div>
              <button type="button" onClick={() => setReviewing(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold">Innovation (0–10)</span>
                <input type="number" min={0} max={10} value={innovationScore} onChange={(e) => setInnovationScore(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Feasibility (0–10)</span>
                <input type="number" min={0} max={10} value={feasibilityScore} onChange={(e) => setFeasibilityScore(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Design (0–10)</span>
                <input type="number" min={0} max={10} value={designScore} onChange={(e) => setDesignScore(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2" />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Decision / Status</label>
              <select value={recommendation} onChange={(e) => setRecommendation(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3 py-2 text-xs">
                <option value="approved">Approve for Public Showcase</option>
                <option value="featured">Feature Project (+Badge for Student)</option>
                <option value="revision_requested">Request Revisions</option>
                <option value="under_review">Keep Under Review</option>
                <option value="rejected">Reject</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Mentor Feedback</label>
              <textarea rows={3} required value={feedback} onChange={(e) => setFeedback(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3 py-2 text-xs" placeholder="Share actionable technical, impact, and presentation guidance..." />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewing(null)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">Cancel</button>
              <button type="submit" disabled={submitting} className="btn-navaras btn-navaras-green px-5 py-2 text-xs">
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : 'Submit Evaluation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
