import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  IndianRupee,
  Lock,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  APPLICATION_STATUS_LABELS,
  ENGAGEMENT_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TYPE_LABELS,
  applyToOpportunity,
  fetchMyWorkforcePortal,
  fetchPublishedOpportunities,
  respondToHiringOffer,
  startWorkAssignment,
  submitWorkAssignment,
  updateMyWorkProfileConsent,
  type HiringOfferDTO,
  type HiringOpportunityDTO,
  type WorkAssignmentDTO,
  type WorkforceMeResponse,
} from '../../lib/workforceClient';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

type SubTab = 'roles' | 'applications' | 'team' | 'payments' | 'profile';

const STATUS_BADGE: Record<string, string> = {
  applied: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  under_review: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  shortlisted: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  interview: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  selected: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  offer_accepted: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  offer_declined: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  assigned: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  in_progress: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  submitted: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  revision_requested: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  not_due: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  pending_approval: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  processing: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  paid: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  cancelled: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

export function WorkWithNavarasPanel() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<SubTab>('roles');
  const [opportunities, setOpportunities] = useState<HiringOpportunityDTO[]>([]);
  const [portal, setPortal] = useState<WorkforceMeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Apply modal
  const [applyingOpp, setApplyingOpp] = useState<HiringOpportunityDTO | null>(null);
  const [resumeUrl, setResumeUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [skillsSummary, setSkillsSummary] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Work submission modal
  const [submitTask, setSubmitTask] = useState<WorkAssignmentDTO | null>(null);
  const [workSummary, setWorkSummary] = useState('');
  const [deliverableUrl, setDeliverableUrl] = useState('');

  // Consent state
  const [publicConsent, setPublicConsent] = useState(false);
  const [workBio, setWorkBio] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [opps, me] = await Promise.all([
        fetchPublishedOpportunities(),
        fetchMyWorkforcePortal(),
      ]);
      setOpportunities(opps);
      setPortal(me);
      if (me.teamMembership) {
        setPublicConsent(me.teamMembership.publicWorkConsent);
        setWorkBio(me.teamMembership.bio || '');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load Work With NAVARAS portal.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const appliedOppIds = new Set((portal?.applications || []).map((a) => a.opportunityId));

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!applyingOpp) return;
    if (!ageConfirmed || !consentGiven) {
      showToast(`Please confirm age eligibility (${applyingOpp.minAge}+) and written terms.`, 'error');
      return;
    }
    setSubmitting(true);
    try {
      await applyToOpportunity(applyingOpp.id, {
        studentName: profile?.displayName || 'Student',
        studentBranch: profile?.branch || '',
        resumeUrl,
        portfolioUrl,
        skillsSummary,
        coverNote,
        ageConfirmed,
        consentGiven,
      });
      showToast('Application submitted successfully.', 'success');
      setApplyingOpp(null);
      setResumeUrl('');
      setPortfolioUrl('');
      setSkillsSummary('');
      setCoverNote('');
      setAgeConfirmed(false);
      setConsentGiven(false);
      await loadAll();
      setSubTab('applications');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Application failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferDecision = async (offer: HiringOfferDTO, decision: 'accepted' | 'declined') => {
    try {
      await respondToHiringOffer(offer.id, decision);
      showToast(
        decision === 'accepted'
          ? 'Offer accepted! Welcome to the NAVARAS internal team.'
          : 'Offer declined.',
        'success'
      );
      await loadAll();
      if (decision === 'accepted') setSubTab('team');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to respond to offer.', 'error');
    }
  };

  const handleStartTask = async (id: number) => {
    try {
      await startWorkAssignment(id);
      showToast('Task marked In Progress.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update task.', 'error');
    }
  };

  const handleSubmitWork = async (e: FormEvent) => {
    e.preventDefault();
    if (!submitTask) return;
    setSubmitting(true);
    try {
      await submitWorkAssignment(submitTask.id, {
        summary: workSummary,
        deliverableUrl,
      });
      showToast('Work submitted for manager review. Payment requires approval & verification.', 'success');
      setSubmitTask(null);
      setWorkSummary('');
      setDeliverableUrl('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveConsent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await updateMyWorkProfileConsent({ publicWorkConsent: publicConsent, bio: workBio });
      showToast('Work profile privacy settings saved.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save privacy settings.', 'error');
    }
  };

  const pendingOffersCount = (portal?.offers || []).filter((o) => o.status === 'sent').length;
  const totalPaidInr = (portal?.payments || [])
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.amountInr, 0);
  const totalPendingInr = (portal?.payments || [])
    .filter((p) => p.status === 'pending_approval' || p.status === 'approved' || p.status === 'processing')
    .reduce((sum, p) => sum + p.amountInr, 0);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#0B142C] via-[#0E1833] to-[#11192E] p-6 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Sparkles className="w-3.5 h-3.5 text-[#FF9933]" />
              NAVARAS Internal Talent Program
            </div>
            <h2 className="text-2xl font-bold text-white">Work With NAVARAS</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Apply for official internal roles powering NAVARAS operations, engineering, design, media, and campus chapters.
              Every engagement lists clear responsibilities, engagement type, hours, and written compensation terms before acceptance.
            </p>
          </div>
          {portal?.teamMembership && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-right shrink-0">
              <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">Internal Team Member</p>
              <p className="text-base font-bold text-white">{portal.teamMembership.roleTitle}</p>
              <p className="text-xs text-slate-300">{portal.teamMembership.departmentName || 'NAVARAS Core'}</p>
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Separate Hiring & Payment Approvals
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">
            <Lock className="w-3.5 h-3.5 text-cyan-400" /> No Bank Passwords or UPI PINs Collected
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">
            <FileText className="w-3.5 h-3.5 text-[#FF9933]" /> Written Offers & Transparent Terms
          </span>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'roles', label: `Open Roles (${opportunities.length})`, icon: Briefcase },
            {
              id: 'applications',
              label: `Applications & Offers (${portal?.applications.length || 0})${pendingOffersCount ? ` · ${pendingOffersCount} New Offer` : ''}`,
              icon: FileText,
            },
            { id: 'team', label: `My Team Work (${portal?.assignments.length || 0})`, icon: ClipboardList },
            { id: 'payments', label: `My Payments & Statements (${portal?.payments.length || 0})`, icon: IndianRupee },
            { id: 'profile', label: 'Work Profile & Consent', icon: Users },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold border transition ${
                active
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 shadow-[0_0_20px_rgba(6,182,212,0.18)]'
                  : 'border-white/10 bg-[#0C1224] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-10 text-center text-sm text-slate-400">
          Loading internal opportunities and workspace...
        </div>
      ) : (
        <>
          {/* OPEN ROLES */}
          {subTab === 'roles' && (
            <div className="grid gap-5 md:grid-cols-2">
              {opportunities.length === 0 ? (
                <div className="md:col-span-2 rounded-2xl border border-dashed border-white/15 bg-[#0C1224] p-10 text-center">
                  <Briefcase className="w-8 h-8 mx-auto text-slate-500 mb-3" />
                  <p className="text-sm font-semibold text-white">No open internal positions right now</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Check back soon — authorized NAVARAS admins publish new internal hiring roles here.
                  </p>
                </div>
              ) : (
                opportunities.map((opp) => {
                  const alreadyApplied = appliedOppIds.has(opp.id);
                  const remaining = Math.max(0, opp.positionsTotal - opp.positionsFilled);
                  return (
                    <div
                      key={opp.id}
                      className="rounded-2xl border border-white/10 hover:border-cyan-400/40 bg-[#0C1224] p-6 flex flex-col justify-between gap-4 transition"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                            {ENGAGEMENT_LABELS[opp.engagementType] || opp.engagementType}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {remaining} / {opp.positionsTotal} spots open
                          </span>
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-white">{opp.title}</h3>
                          <p className="text-xs text-slate-400">
                            {opp.departmentName || 'NAVARAS Internal'}
                            {opp.roleTitle ? ` · ${opp.roleTitle}` : ''}
                          </p>
                        </div>

                        <p className="text-sm text-slate-300 leading-relaxed">{opp.description}</p>

                        {opp.responsibilities && (
                          <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                              Responsibilities
                            </p>
                            <p className="text-xs text-slate-300 whitespace-pre-line">{opp.responsibilities}</p>
                          </div>
                        )}

                        {opp.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {opp.skills.map((skill) => (
                              <span
                                key={skill}
                                className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-slate-200"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-white/10">
                          <div>
                            <p className="text-slate-500">Compensation</p>
                            <p className="font-semibold text-emerald-300">
                              {opp.paymentAmountInr > 0
                                ? `₹${opp.paymentAmountInr.toLocaleString('en-IN')} (${PAYMENT_TYPE_LABELS[opp.paymentType] || opp.paymentType})`
                                : 'Per Written Offer'}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Hours / Duration</p>
                            <p className="font-medium text-slate-200">
                              {opp.workingHours || 'Flexible'} {opp.durationLabel ? `· ${opp.durationLabel}` : ''}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Eligibility</p>
                            <p className="text-slate-300">{opp.eligibility || `Age ${opp.minAge}+`}</p>
                          </div>
                          <div>
                            <p className="text-slate-500">Deadline</p>
                            <p className="text-amber-300">{opp.deadline || 'Open until filled'}</p>
                          </div>
                        </div>

                        {opp.paymentTerms && (
                          <p className="text-[11px] text-slate-400 italic">Terms: {opp.paymentTerms}</p>
                        )}
                      </div>

                      <button
                        disabled={alreadyApplied || remaining <= 0}
                        onClick={() => setApplyingOpp(opp)}
                        className={`w-full rounded-xl py-2.5 text-sm font-semibold transition ${
                          alreadyApplied
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                            : remaining <= 0
                              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              : 'bg-gradient-to-r from-[#FF9933] to-amber-500 hover:brightness-110 text-[#080B16]'
                        }`}
                      >
                        {alreadyApplied ? 'Already Applied' : remaining <= 0 ? 'Positions Filled' : 'Apply for This Role'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* APPLICATIONS & OFFERS */}
          {subTab === 'applications' && (
            <div className="space-y-6">
              {/* Written Offers */}
              {(portal?.offers || []).length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
                    Written Hiring Offers
                  </h3>
                  {portal!.offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-emerald-500/35 bg-[#0C1626] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-emerald-300 font-semibold uppercase tracking-wider">
                            {ENGAGEMENT_LABELS[offer.engagementType] || offer.engagementType} Offer #{offer.id}
                          </p>
                          <h4 className="text-lg font-bold text-white">
                            {offer.roleTitle || offer.opportunityTitle}
                          </h4>
                          <p className="text-xs text-slate-300">
                            {offer.departmentName || 'NAVARAS Internal'} · {offer.workingHours || 'Per agreement'}{' '}
                            {offer.durationLabel ? `· ${offer.durationLabel}` : ''}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-emerald-300">
                            ₹{offer.compensationAmountInr.toLocaleString('en-IN')}
                          </p>
                          <p className="text-xs text-slate-400">
                            {PAYMENT_TYPE_LABELS[offer.compensationType] || offer.compensationType}
                          </p>
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/25 border border-white/10 p-3 text-xs text-slate-300 whitespace-pre-line">
                        {offer.termsText}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-slate-400">
                          Status: <strong className="text-white uppercase">{offer.status}</strong>
                        </span>
                        {offer.status === 'sent' && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleOfferDecision(offer, 'declined')}
                              className="rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200"
                            >
                              Decline Offer
                            </button>
                            <button
                              onClick={() => handleOfferDecision(offer, 'accepted')}
                              className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-bold text-[#05101A]"
                            >
                              Accept Written Offer
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Applications */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
                  My Applications
                </h3>
                {(portal?.applications || []).length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-[#0C1224] p-8 text-center text-sm text-slate-400">
                    You have not applied to any internal NAVARAS positions yet.
                  </div>
                ) : (
                  portal!.applications.map((app) => (
                    <div key={app.id} className="rounded-2xl border border-white/10 bg-[#0C1224] p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-base font-bold text-white">{app.opportunityTitle}</h4>
                          <p className="text-xs text-slate-400">
                            Applied {new Date(app.createdAt).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold px-3 py-1 rounded-lg border ${
                            STATUS_BADGE[app.status] || 'bg-slate-700 text-slate-200 border-slate-600'
                          }`}
                        >
                          {APPLICATION_STATUS_LABELS[app.status] || app.status}
                        </span>
                      </div>
                      {app.reviewerNote && (
                        <p className="text-xs text-slate-300 rounded-lg bg-white/[0.03] border border-white/10 p-2.5">
                          <span className="text-slate-400 font-semibold">HR Note:</span> {app.reviewerNote}
                        </p>
                      )}
                      {app.interviews && app.interviews.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-white/10">
                          {app.interviews.map((iv) => (
                            <div
                              key={iv.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2 text-amber-200">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>
                                  Interview: <strong>{iv.scheduledAt}</strong> ({iv.mode}) · {iv.interviewerName}
                                </span>
                              </div>
                              {iv.meetingLink && (
                                <a
                                  href={iv.meetingLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-cyan-300 hover:underline font-semibold"
                                >
                                  Join Link <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TEAM WORK */}
          {subTab === 'team' && (
            <div className="space-y-5">
              {portal?.teamMembership ? (
                <div className="rounded-2xl border border-cyan-500/25 bg-[#0C1224] p-5 grid sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-[11px] uppercase text-slate-400">Role</p>
                    <p className="font-bold text-white">{portal.teamMembership.roleTitle}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-slate-400">Department</p>
                    <p className="font-semibold text-cyan-300">{portal.teamMembership.departmentName || 'General'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-slate-400">Reporting Manager</p>
                    <p className="font-medium text-slate-200">{portal.teamMembership.managerName || 'NAVARAS Admin'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-slate-400">Status</p>
                    <p className="font-semibold text-emerald-300 capitalize">{portal.teamMembership.status}</p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#0C1224] p-8 text-center text-sm text-slate-400">
                  Accept a written NAVARAS offer to unlock your internal team dashboard and assigned projects.
                </div>
              )}

              {(portal?.assignments || []).length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-8 text-center text-sm text-slate-400">
                  No work assignments assigned yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {portal!.assignments.map((task) => (
                    <div key={task.id} className="rounded-2xl border border-white/10 bg-[#0C1224] p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-cyan-300 font-medium">{task.projectName}</p>
                          <h4 className="text-base font-bold text-white">{task.title}</h4>
                          <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Due: {task.deadline || 'TBD'}
                            </span>
                            {task.paymentAmountInr > 0 && (
                              <span className="text-emerald-300 font-semibold">
                                ₹{task.paymentAmountInr.toLocaleString('en-IN')} ({PAYMENT_TYPE_LABELS[task.paymentType] || task.paymentType})
                              </span>
                            )}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold px-3 py-1 rounded-lg border capitalize ${
                            STATUS_BADGE[task.status] || 'bg-slate-700 text-slate-200 border-slate-600'
                          }`}
                        >
                          {task.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      {task.description && <p className="text-sm text-slate-300">{task.description}</p>}
                      {task.deliverables && (
                        <p className="text-xs text-slate-400">
                          <strong className="text-slate-200">Deliverables:</strong> {task.deliverables}
                        </p>
                      )}

                      {task.reviews.length > 0 && (
                        <div className="space-y-1.5 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Manager Feedback History
                          </p>
                          {task.reviews.map((rv) => (
                            <div key={rv.id} className="text-xs text-slate-300">
                              <span className="font-semibold text-white">{rv.reviewerName}</span> ({rv.decision.replace(/_/g, ' ')}):{' '}
                              {rv.feedback || 'No comment'}
                            </div>
                          ))}
                        </div>
                      )}

                      {task.submissions.length > 0 && (
                        <div className="space-y-1 text-xs text-slate-400">
                          <p className="font-semibold text-slate-300">Latest Submission:</p>
                          <p>{task.submissions[0].summary}</p>
                          {task.submissions[0].deliverableUrl && (
                            <a
                              href={task.submissions[0].deliverableUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                            >
                              View Deliverable <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                        {task.status === 'assigned' && (
                          <button
                            onClick={() => handleStartTask(task.id)}
                            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 px-3.5 py-1.5 text-xs font-semibold text-cyan-200"
                          >
                            Start Work
                          </button>
                        )}
                        {task.status !== 'approved' && (
                          <button
                            onClick={() => setSubmitTask(task)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF9933] hover:brightness-110 px-3.5 py-1.5 text-xs font-bold text-[#080B16]"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {task.submissions.length > 0 ? 'Resubmit Work' : 'Submit Completed Work'}
                          </button>
                        )}
                        {task.status === 'approved' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="w-4 h-4" /> Approved by Manager (Payroll reviewed separately)
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PRIVATE PAYMENTS & STATEMENTS */}
          {subTab === 'payments' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Lock className="w-4 h-4 text-cyan-400" />
                  Private to your account only. Never displayed on your public profile.
                </div>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white print:hidden"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Payment Statement
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-emerald-500/25 bg-[#0C1624] p-4">
                  <p className="text-xs text-slate-400">Total Confirmed Paid</p>
                  <p className="text-2xl font-bold text-emerald-300">₹{totalPaidInr.toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-2xl border border-amber-500/25 bg-[#0C1624] p-4">
                  <p className="text-xs text-slate-400">Pending / Processing</p>
                  <p className="text-2xl font-bold text-amber-300">₹{totalPendingInr.toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-2xl border border-cyan-500/25 bg-[#0C1624] p-4">
                  <p className="text-xs text-slate-400">Active Agreements</p>
                  <p className="text-2xl font-bold text-cyan-300">
                    {(portal?.agreements || []).filter((a) => a.status === 'active').length}
                  </p>
                </div>
              </div>

              {(portal?.payments || []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#0C1224] p-8 text-center text-sm text-slate-400">
                  No payment records issued yet. Payments are queued only after approved work or an active written agreement.
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-[#0C1224] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Period / Deliverable</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Reference / Date</th>
                        <th className="px-4 py-3">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-slate-200">
                      {portal!.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-white">{p.periodLabel}</p>
                            <p className="text-[11px] text-slate-400">{PAYMENT_TYPE_LABELS[p.paymentType] || p.paymentType}</p>
                          </td>
                          <td className="px-4 py-3 font-bold text-emerald-300">₹{p.amountInr.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                                STATUS_BADGE[p.status] || 'bg-slate-700 text-slate-200'
                              }`}
                            >
                              {PAYMENT_STATUS_LABELS[p.status] || p.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-300">
                            {p.transactionId ? <span className="font-mono text-[11px]">{p.transactionId}</span> : '—'}
                            {p.paymentDate && <div className="text-[11px] text-slate-400">{p.paymentDate}</div>}
                          </td>
                          <td className="px-4 py-3">
                            {p.receipts.length > 0 ? (
                              p.receipts.map((rc) => (
                                <div key={rc.id} className="text-[11px]">
                                  <span className="font-mono text-cyan-300">{rc.receiptCode}</span>
                                  {rc.receiptUrl && (
                                    <a
                                      href={rc.receiptUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="ml-2 text-amber-300 hover:underline"
                                    >
                                      Open
                                    </a>
                                  )}
                                </div>
                              ))
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* WORK PROFILE & PRIVACY CONSENT */}
          {subTab === 'profile' && (
            <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-6 space-y-5 max-w-2xl">
              <div>
                <h3 className="text-lg font-bold text-white">Public Work Profile Consent</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Control whether your NAVARAS internal role and completed project titles appear on your public profile.
                  Payment amounts, receipts, transaction IDs, and agreements are <strong>never</strong> shared publicly.
                </p>
              </div>
              {!portal?.teamMembership ? (
                <p className="text-sm text-slate-400">
                  Once you join the NAVARAS internal team via an accepted offer, you can manage your public contribution visibility here.
                </p>
              ) : (
                <form onSubmit={handleSaveConsent} className="space-y-4">
                  <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={publicConsent}
                      onChange={(e) => setPublicConsent(e.target.checked)}
                      className="mt-0.5 accent-cyan-400"
                    />
                    <span className="text-xs text-slate-200 leading-relaxed">
                      <strong>Display my NAVARAS Team role & approved contribution titles publicly.</strong>
                      <br />
                      <span className="text-slate-400">
                        You may revoke this consent anytime. Compensation and payout records always stay private.
                      </span>
                    </span>
                  </label>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Team Work Bio (optional)</label>
                    <textarea
                      value={workBio}
                      onChange={(e) => setWorkBio(e.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder="Briefly describe what you contribute to NAVARAS..."
                      className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-cyan-500 hover:bg-cyan-400 px-5 py-2 text-xs font-bold text-[#05101A]"
                  >
                    Save Privacy Preferences
                  </button>
                </form>
              )}
            </div>
          )}
        </>
      )}

      {/* APPLY MODAL */}
      {applyingOpp && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-cyan-500/30 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
                  {ENGAGEMENT_LABELS[applyingOpp.engagementType]} Application
                </p>
                <h3 className="text-lg font-bold text-white">{applyingOpp.title}</h3>
              </div>
              <button onClick={() => setApplyingOpp(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleApply} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Resume URL (Google Drive / PDF link)</label>
                <input
                  type="url"
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Portfolio / GitHub / Behance URL</label>
                <input
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Key Skills Summary</label>
                <input
                  type="text"
                  required
                  value={skillsSummary}
                  onChange={(e) => setSkillsSummary(e.target.value)}
                  placeholder="React, Figma, Content Writing, Research..."
                  className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Why do you want to join this team?</label>
                <textarea
                  required
                  rows={3}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white"
                />
              </div>
              <label className="flex items-start gap-2.5 text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                  className="mt-0.5 accent-cyan-400"
                />
                <span>
                  I confirm I meet the eligibility requirements including the minimum age requirement ({applyingOpp.minAge}+).
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5 accent-cyan-400"
                />
                <span>
                  I understand this is a {ENGAGEMENT_LABELS[applyingOpp.engagementType]} opportunity and compensation is payable only under an accepted written offer & verified approval.
                </span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyingOpp(null)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#FF9933] hover:brightness-110 px-5 py-2 font-bold text-[#080B16] disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WORK SUBMISSION MODAL */}
      {submitTask && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-cyan-500/30 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">Submit Deliverable</p>
                <h3 className="text-lg font-bold text-white">{submitTask.title}</h3>
              </div>
              <button onClick={() => setSubmitTask(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitWork} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Work Summary & Notes</label>
                <textarea
                  required
                  rows={4}
                  value={workSummary}
                  onChange={(e) => setWorkSummary(e.target.value)}
                  placeholder="Describe what was completed and how to verify it..."
                  className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Deliverable Link (GitHub / Figma / Drive)</label>
                <input
                  type="url"
                  value={deliverableUrl}
                  onChange={(e) => setDeliverableUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/15 bg-[#080B16] px-3 py-2 text-white"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Note: Submitting work moves this task to review. Payment is never auto-marked Paid without manager approval and Finance confirmation.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSubmitTask(null)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#FF9933] hover:brightness-110 px-5 py-2 font-bold text-[#080B16] disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
