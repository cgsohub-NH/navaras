import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Clock,
  ExternalLink,
  IndianRupee,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  EARNING_CATEGORY_LABELS,
  applyToEarningOpportunity,
  fetchEarningOpportunities,
  fetchMyEarningApplications,
  type EarningApplicationDTO,
  type EarningCategory,
  type EarningOpportunityDTO,
} from '../lib/ecosystemMasterClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { PageRoute } from '../types';

export function EarningHubPage({ onNavigate }: { onNavigate: (route: PageRoute, query?: string) => void }) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [category, setCategory] = useState<'all' | EarningCategory>('all');
  const [opportunities, setOpportunities] = useState<EarningOpportunityDTO[]>([]);
  const [myApps, setMyApps] = useState<EarningApplicationDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [applying, setApplying] = useState<EarningOpportunityDTO | null>(null);
  const [proposal, setProposal] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [opps, apps] = await Promise.all([
        fetchEarningOpportunities(category),
        user ? fetchMyEarningApplications().catch(() => []) : Promise.resolve([]),
      ]);
      setOpportunities(opps);
      setMyApps(apps);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load Earning Hub.', 'error');
    } finally {
      setLoading(false);
    }
  }, [category, user, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const appliedIds = new Set(myApps.map((a) => a.opportunityId));

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!applying) return;
    if (!user) {
      onNavigate('/auth');
      return;
    }
    if (!termsAccepted) {
      showToast('Please accept the payment conditions and terms.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await applyToEarningOpportunity(applying.id, {
        studentName: profile?.displayName || user.displayName || 'Student',
        proposalNote: proposal,
        portfolioUrl,
        termsAccepted: true,
      });
      showToast('Application submitted!', 'success');
      setApplying(null);
      setProposal('');
      setPortfolioUrl('');
      setTermsAccepted(false);
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Application failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
      {/* Hero */}
      <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-[#071222] via-[#0B172B] to-[#08151E] p-7 sm:p-10 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <BadgeCheck className="w-4 h-4" /> Verified Paid Opportunities Only
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              NAVARAS Earning Hub
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Discover genuine freelance projects, paid internships, sponsored competitions, company projects, and approved rewards.
              Unpaid listings are never shown as paid, and XP is an experience metric — never converted to cash automatically.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate('/dashboard', '?tab=wallet')}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-2.5 text-xs font-bold text-[#05101A]"
            >
              <Wallet className="w-4 h-4" /> Open My Wallet
            </button>
            <button
              onClick={() => onNavigate('/dashboard', '?tab=work-with-navaras')}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 px-5 py-2.5 text-xs font-semibold text-cyan-200"
            >
              <Briefcase className="w-4 h-4" /> Work With NAVARAS
            </button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Verified Reward Amount Required
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1">
            <IndianRupee className="w-3.5 h-3.5 text-[#FF9933]" /> Clear Terms &amp; Payment Conditions
          </span>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setCategory('all')}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
            category === 'all'
              ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
              : 'border-white/10 bg-[#0C1224] text-slate-300 hover:text-white'
          }`}
        >
          All Paid Opportunities
        </button>
        {(Object.entries(EARNING_CATEGORY_LABELS) as [EarningCategory, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setCategory(key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
              category === key
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                : 'border-white/10 bg-[#0C1224] text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Opportunities Grid */}
      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-12 text-center text-sm text-slate-400">
          Loading verified paid opportunities...
        </div>
      ) : opportunities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0C1224] p-12 text-center space-y-3">
          <IndianRupee className="w-8 h-8 mx-auto text-emerald-400/70" />
          <h2 className="text-base font-bold text-white">No verified paid listings in this category yet</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Administrators only publish genuine paid opportunities after verifying reward amounts and payment terms.
            You can also browse internal NAVARAS roles or external career internships.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <button onClick={() => onNavigate('/career')} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white">
              Browse Career Hub
            </button>
            <button onClick={() => onNavigate('/competitions')} className="rounded-xl bg-[#FF9933] px-4 py-2 text-xs font-bold text-[#080B16]">
              Explore Competitions
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {opportunities.map((opp) => {
            const already = appliedIds.has(opp.id);
            return (
              <article
                key={opp.id}
                className="rounded-2xl border border-white/10 hover:border-emerald-400/45 bg-[#0C1224] p-6 flex flex-col justify-between gap-4 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                        <BadgeCheck className="w-3.5 h-3.5" /> {EARNING_CATEGORY_LABELS[opp.category] || opp.category}
                      </span>
                      <h2 className="text-lg font-bold text-white mt-0.5">{opp.title}</h2>
                      <p className="text-xs text-slate-400">{opp.organizationName}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xl font-bold text-emerald-300">
                        ₹{opp.rewardAmountInr.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-slate-400 uppercase">{opp.rewardType.replace('_', ' ')}</p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed">{opp.description}</p>

                  {opp.responsibilities && (
                    <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-xs text-slate-300">
                      <p className="font-semibold text-slate-400 uppercase text-[10px] mb-1">Responsibilities</p>
                      <p className="whitespace-pre-line">{opp.responsibilities}</p>
                    </div>
                  )}

                  {opp.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {opp.skills.map((s) => (
                        <span key={s} className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-slate-200">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-white/10">
                    <div>
                      <p className="text-slate-500">Eligibility</p>
                      <p className="text-slate-200">{opp.eligibility || 'Open to eligible students'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Deadline</p>
                      <p className="text-amber-300 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {opp.deadline || 'Open until filled'}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    <strong className="text-slate-300">Payment Conditions:</strong> {opp.paymentConditions}
                  </p>
                  {opp.termsConditions && (
                    <p className="text-[11px] text-slate-400">
                      <strong className="text-slate-300">Terms:</strong> {opp.termsConditions}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    disabled={already}
                    onClick={() => (user ? setApplying(opp) : onNavigate('/auth'))}
                    className={`flex-1 rounded-xl py-2.5 text-xs font-bold transition ${
                      already
                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 cursor-default'
                        : 'bg-[#FF9933] hover:brightness-110 text-[#080B16]'
                    }`}
                  >
                    {already ? 'Applied' : user ? 'Apply Now' : 'Sign In to Apply'}
                  </button>
                  {opp.applyUrl && (
                    <a
                      href={opp.applyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-cyan-300 hover:bg-white/5"
                    >
                      External Link <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* My Applications */}
      {user && myApps.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-6 space-y-3">
          <h2 className="text-base font-bold text-white">My Earning Hub Applications ({myApps.length})</h2>
          <div className="divide-y divide-white/5">
            {myApps.map((a) => (
              <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-white">{a.opportunityTitle}</p>
                  <p className="text-slate-400">
                    {a.organizationName} · ₹{(a.rewardAmountInr || 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <span className="capitalize px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-200 font-semibold">
                  {a.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Apply Modal */}
      {applying && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-emerald-500/35 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                  ₹{applying.rewardAmountInr.toLocaleString('en-IN')} Verified Paid Opportunity
                </p>
                <h3 className="text-lg font-bold text-white">{applying.title}</h3>
              </div>
              <button onClick={() => setApplying(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleApply} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Proposal / Pitch</label>
                <textarea required rows={4} value={proposal} onChange={(e) => setProposal(e.target.value)} placeholder="Explain why you're a strong fit and your relevant experience..." className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Portfolio / Proof of Work URL</label>
                <input type="url" value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} placeholder="https://..." className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white" />
              </div>
              <label className="flex items-start gap-2.5 text-slate-300 cursor-pointer">
                <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} className="mt-0.5 accent-emerald-400" />
                <span>I understand and accept the eligibility, deliverable terms, and payment conditions ({applying.paymentConditions}).</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setApplying(null)} className="rounded-xl border border-white/15 px-4 py-2 text-slate-300">Cancel</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-emerald-500 px-5 py-2 font-bold text-[#05101A] disabled:opacity-50">
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
