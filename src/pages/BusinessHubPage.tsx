import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Handshake,
  Megaphone,
  Send,
  X,
} from 'lucide-react';
import {
  applyToOpportunity,
  fetchPublicBusinessHub,
  trackAdClick,
  trackAdImpression,
  type AdCampaignDTO,
  type PartnerCollegeDTO,
  type PartnerCompanyDTO,
  type PartnerOpportunityDTO,
  type SponsorDTO,
} from '../lib/businessClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useAppearance } from '../contexts/AppearanceContext';
import { TricolorDivider } from '../components/TricolorDivider';
import type { PageRoute } from '../types';

export function BusinessHubPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const { appearance } = useAppearance();

  const [sponsors, setSponsors] = useState<SponsorDTO[]>([]);
  const [companies, setCompanies] = useState<PartnerCompanyDTO[]>([]);
  const [opportunities, setOpportunities] = useState<PartnerOpportunityDTO[]>([]);
  const [colleges, setColleges] = useState<PartnerCollegeDTO[]>([]);
  const [banners, setBanners] = useState<AdCampaignDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [applyingOpp, setApplyingOpp] = useState<PartnerOpportunityDTO | null>(null);
  const [resumeUrl, setResumeUrl] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const impressedIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    fetchPublicBusinessHub()
      .then((data) => {
        setSponsors(data.sponsors);
        setCompanies(data.companies);
        setOpportunities(data.opportunities);
        setColleges(data.colleges);
        setBanners(data.banners);
        for (const b of data.banners) {
          if (!impressedIds.current.has(b.id)) {
            impressedIds.current.add(b.id);
            trackAdImpression(b.id);
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !applyingOpp) {
      onNavigate('/auth');
      return;
    }
    setSubmitting(true);
    try {
      await applyToOpportunity(applyingOpp.id, {
        applicantName: profile?.displayName || user.displayName || 'Student',
        branch: profile?.branch || profile?.department || '',
        resumeUrl,
        referralCode,
        note,
      });
      showToast('Application submitted for free!', 'success');
      setApplyingOpp(null);
      setResumeUrl('');
      setReferralCode('');
      setNote('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit application.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative overflow-hidden">
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-16">
        {/* Header */}
        <section className="max-w-3xl space-y-4 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-7 sm:p-9 shadow-lg">
          <TricolorDivider className="w-24 rounded-full" />
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FF9933]">
            NAVARAS Business Hub
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#080B16] dark:text-white leading-[1.08]">
            Partnerships powering free student innovation
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Student registration, idea sharing, community participation, and events are always free on NAVARAS. Our community is sustained through company sponsorships, verified internship &amp; job partnerships, college chapter collaborations, and sponsored promotions.
          </p>
        </section>

        {/* 4. Active Promotional Banners */}
        {banners.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#8B5CF6]" /> Sponsored Highlights
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {banners.map((b) => (
                <a
                  key={b.id}
                  href={b.targetUrl || '#'}
                  target={b.targetUrl ? '_blank' : undefined}
                  rel="noreferrer"
                  onClick={() => trackAdClick(b.id)}
                  className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1224] overflow-hidden hover:border-[#8B5CF6]/50 transition-colors flex flex-col sm:flex-row"
                >
                  {b.bannerUrl && (
                    <img
                      src={b.bannerUrl}
                      alt={b.title}
                      className="h-32 sm:h-auto sm:w-44 object-cover shrink-0 bg-slate-900"
                    />
                  )}
                  <div className="p-5 flex flex-col justify-center">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8B5CF6]">
                      Sponsored · {b.advertiserName}
                    </span>
                    <p className="text-base font-semibold text-[#080B16] dark:text-white mt-1 group-hover:text-[#8B5CF6]">
                      {b.title}
                    </p>
                    {b.targetUrl && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#06B6D4] mt-2">
                        Learn more <ExternalLink className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* 1. Company Sponsors */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#080B16] dark:text-white flex items-center gap-2.5">
              <Handshake className="w-5 h-5 text-[#FF9933]" /> Company Sponsors
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Organizations backing NAVARAS campus innovation and student builders.
            </p>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">Loading partners...</p>
          ) : sponsors.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-sm text-slate-500">
              Official sponsor listings published by administrators will appear here.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {sponsors.map((s) => (
                <div key={s.id} className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col shadow-lg">
                  {s.bannerUrl && (
                    <img src={s.bannerUrl} alt={s.name} className="h-28 w-full object-cover bg-slate-900" />
                  )}
                  <div className="p-6 flex items-center gap-4">
                    {s.logoUrl ? (
                      <img src={s.logoUrl} alt={s.name} className="h-12 w-12 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0" />
                    ) : (
                      <div className="h-12 w-12 rounded-xl bg-[#FF9933]/15 text-[#FF9933] font-bold flex items-center justify-center shrink-0">
                        {s.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-[#FF9933] uppercase">{s.packageTier} Sponsor</span>
                      <h3 className="text-base font-semibold text-[#080B16] dark:text-white truncate">{s.name}</h3>
                      {s.websiteUrl && (
                        <a href={s.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#06B6D4] mt-0.5">
                          Visit <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Verified Internship & Job Partnerships */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#080B16] dark:text-white flex items-center gap-2.5">
              <Briefcase className="w-5 h-5 text-[#06B6D4]" /> Verified Internships &amp; Jobs
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Free-to-apply internship and full-time roles from verified hiring partner companies.
            </p>
          </div>
          {opportunities.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-sm text-slate-500">
              No verified partner openings posted yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {opportunities.map((o) => {
                const company = companies.find((c) => c.id === o.companyId);
                return (
                  <div key={o.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1224] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified {o.opportunityType}
                        </span>
                        <h3 className="text-lg font-semibold text-[#080B16] dark:text-white mt-1">{o.title}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <Building2 className="w-3.5 h-3.5" />
                          {company?.name || 'Verified Partner'} · {o.location || 'Remote'}
                        </p>
                      </div>
                      {o.compensation && (
                        <span className="font-mono text-xs font-semibold text-[#FF9933] shrink-0">
                          {o.compensation}
                        </span>
                      )}
                    </div>
                    {o.description && (
                      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{o.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        onClick={() => (user ? setApplyingOpp(o) : onNavigate('/auth'))}
                        className="btn-navaras btn-navaras-primary px-4 py-2 text-xs"
                      >
                        Apply Free
                      </button>
                      {o.applicationUrl && (
                        <a href={o.applicationUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#06B6D4]">
                          Company portal <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. College Partnerships */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#080B16] dark:text-white flex items-center gap-2.5">
              <GraduationCap className="w-5 h-5 text-[#138808]" /> Partner Colleges &amp; Chapters
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Academic institutions hosting official NAVARAS innovation chapters across India.
            </p>
          </div>
          {colleges.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-sm text-slate-500">
              Partner campus chapters will appear here once approved.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {colleges.map((c) => (
                <div key={c.id} className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 space-y-3 shadow-lg">
                  <p className="text-[11px] font-semibold uppercase text-[#138808] dark:text-emerald-400">
                    {c.chapterName || 'NAVARAS Chapter'}
                  </p>
                  <h3 className="text-base font-semibold text-[#080B16] dark:text-white">{c.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[c.city, c.state].filter(Boolean).join(', ') || 'India'}
                  </p>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{c.activeStudentsCount} students</span>
                    <span>{c.projectsSubmittedCount} projects</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Free Application Modal */}
        {applyingOpp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0C1224] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">Apply: {applyingOpp.title}</h3>
                  <p className="text-xs text-slate-400">Always free for NAVARAS students</p>
                </div>
                <button onClick={() => setApplyingOpp(null)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleApply} className="space-y-3">
                <input
                  placeholder="Resume / Portfolio URL (https://...)"
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-xs text-white"
                />
                <input
                  placeholder="Referral Code (optional)"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={3}
                  placeholder="Why are you a great fit? (optional)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#06B6D4] py-2.5 text-xs font-semibold text-[#080B16]"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Submitting...' : 'Submit Free Application'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
