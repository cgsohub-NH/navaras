import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  Inbox,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { safeUrl } from '../lib/constants';
import {
  applyAsMentor,
  createMentorshipRequest,
  fetchMyMentorProfile,
  fetchMyMentorshipRequests,
  fetchVerifiedMentors,
  rateMentorshipRequest,
  REQUEST_TYPE_LABELS,
  respondMentorshipRequest,
  type MentorProfileDTO,
  type MentorshipRequestDTO,
  type MentorshipRequestType,
} from '../lib/mentorHubClient';
import type { PageRoute } from '../types';

const EXPERTISE_CHIPS = [
  'All',
  'AI & ML',
  'Web Dev',
  'App Dev',
  'Robotics',
  'UI/UX',
  'Startups',
  'Careers',
  'Digital Marketing',
];

export function MentorsPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'directory' | 'requests'>('directory');
  const [mentors, setMentors] = useState<MentorProfileDTO[]>([]);
  const [myMentor, setMyMentor] = useState<MentorProfileDTO | null>(null);
  const [sent, setSent] = useState<MentorshipRequestDTO[]>([]);
  const [incoming, setIncoming] = useState<MentorshipRequestDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expertise, setExpertise] = useState('All');

  // Request modal
  const [activeMentor, setActiveMentor] = useState<MentorProfileDTO | null>(null);
  const [reqTopic, setReqTopic] = useState('');
  const [reqType, setReqType] = useState<MentorshipRequestType>('career_guidance');
  const [reqMessage, setReqMessage] = useState('');
  const [reqConsent, setReqConsent] = useState(false);
  const [sendingReq, setSendingReq] = useState(false);

  // Mentor application modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [mName, setMName] = useState('');
  const [mHeadline, setMHeadline] = useState('');
  const [mBio, setMBio] = useState('');
  const [mOrg, setMOrg] = useState('');
  const [mRole, setMRole] = useState('');
  const [mExpertise, setMExpertise] = useState('');
  const [mYears, setMYears] = useState(2);
  const [mAvail, setMAvail] = useState('Weekend evenings (IST)');
  const [mLinkedin, setMLinkedin] = useState('');
  const [mPortfolio, setMPortfolio] = useState('');
  const [mSessionTypes, setMSessionTypes] = useState<MentorshipRequestType[]>([
    'career_guidance',
    'project_feedback',
  ]);
  const [savingMentor, setSavingMentor] = useState(false);

  // Mentor reply & rating drafts
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [ratingTarget, setRatingTarget] = useState<MentorshipRequestDTO | null>(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchVerifiedMentors(search, expertise === 'All' ? 'all' : expertise);
      setMentors(list);
      if (user) {
        const [mine, reqs] = await Promise.all([
          fetchMyMentorProfile().catch(() => null),
          fetchMyMentorshipRequests().catch(() => ({ sent: [], incoming: [] })),
        ]);
        setMyMentor(mine);
        setSent(reqs.sent);
        setIncoming(reqs.incoming);
      } else {
        setMyMentor(null);
        setSent([]);
        setIncoming([]);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load mentors.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, expertise, user, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openApplyModal = () => {
    if (!user) {
      showToast('Sign in to apply as a NAVARAS mentor.', 'info');
      onNavigate('/auth');
      return;
    }
    if (myMentor) {
      setMName(myMentor.displayName);
      setMHeadline(myMentor.headline);
      setMBio(myMentor.bio);
      setMOrg(myMentor.companyOrCollege);
      setMRole(myMentor.roleTitle);
      setMExpertise(myMentor.expertise.join(', '));
      setMYears(myMentor.yearsExperience);
      setMAvail(myMentor.availabilityLabel);
      setMLinkedin(myMentor.linkedinUrl);
      setMPortfolio(myMentor.portfolioUrl);
      setMSessionTypes(myMentor.sessionTypes.length ? myMentor.sessionTypes : ['career_guidance']);
    } else {
      setMName(profile?.displayName || user.displayName || '');
    }
    setApplyOpen(true);
  };

  const handleApplyMentor = async (e: FormEvent) => {
    e.preventDefault();
    setSavingMentor(true);
    try {
      const saved = await applyAsMentor({
        displayName: mName,
        headline: mHeadline,
        bio: mBio,
        companyOrCollege: mOrg,
        roleTitle: mRole,
        expertise: mExpertise.split(',').map((s) => s.trim()).filter(Boolean),
        sessionTypes: mSessionTypes,
        yearsExperience: mYears,
        availabilityLabel: mAvail,
        linkedinUrl: mLinkedin,
        portfolioUrl: mPortfolio,
      });
      setMyMentor(saved);
      setApplyOpen(false);
      showToast(
        saved.verified
          ? 'Mentor profile updated!'
          : 'Application submitted! It will appear publicly after Admin verification.',
        'success'
      );
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit application.', 'error');
    } finally {
      setSavingMentor(false);
    }
  };

  const handleSendRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeMentor) return;
    setSendingReq(true);
    try {
      await createMentorshipRequest(activeMentor.id, {
        topic: reqTopic,
        requestType: reqType,
        message: reqMessage,
        consentToShareProfile: reqConsent,
      });
      showToast('Mentorship request sent privately!', 'success');
      setActiveMentor(null);
      setReqTopic('');
      setReqMessage('');
      setReqConsent(false);
      setTab('requests');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send request.', 'error');
    } finally {
      setSendingReq(false);
    }
  };

  const handleRespond = async (id: number, status: 'accepted' | 'completed' | 'declined') => {
    try {
      await respondMentorshipRequest(id, {
        status,
        mentorReply: replyDrafts[id] || '',
      });
      showToast(`Request marked ${status}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update request.', 'error');
    }
  };

  const handleSubmitRating = async (e: FormEvent) => {
    e.preventDefault();
    if (!ratingTarget) return;
    try {
      await rateMentorshipRequest(ratingTarget.id, {
        rating: ratingValue,
        feedback: ratingFeedback,
      });
      showToast('Thank you for rating your mentor!', 'success');
      setRatingTarget(null);
      setRatingFeedback('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit rating.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3.5 py-2 text-xs text-[#080B16] dark:text-white focus:border-[#FF9933] focus:outline-none';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xl">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-600 dark:text-cyan-400">
            Mentor Hub · Verified Guidance
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white">
            Learn Directly From Verified Mentors
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Request private career guidance, project feedback, skill roadmaps, and doubt-solving sessions. Every mentor is reviewed and verified by NAVARAS admins before appearing here.
          </p>
          {myMentor && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
              <ShieldCheck className="w-4 h-4" />
              Your mentor profile status: <span className="uppercase">{myMentor.status}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/network')}
            className="btn-secondary px-4 py-2.5 text-xs"
          >
            Peer Network
          </button>
          <button
            type="button"
            onClick={openApplyModal}
            className="btn-primary px-5 py-2.5 text-xs"
          >
            <UserCheck className="w-4 h-4" />
            {myMentor ? 'Edit Mentor Profile' : 'Become a Mentor'}
          </button>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-1 gap-1 w-fit">
          <button
            type="button"
            onClick={() => setTab('directory')}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${
              tab === 'directory'
                ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Verified Mentors ({mentors.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (!user) {
                showToast('Sign in to view your mentorship requests.', 'info');
                onNavigate('/auth');
                return;
              }
              setTab('requests');
            }}
            className={`rounded-lg px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${
              tab === 'requests'
                ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            My Requests &amp; Inbox ({sent.length + incoming.length})
          </button>
        </div>

        {tab === 'directory' && (
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, skill, company..."
              className={`${inputCls} pl-9`}
            />
          </div>
        )}
      </div>

      {tab === 'directory' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {EXPERTISE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setExpertise(chip)}
                data-active={expertise === chip ? 'true' : 'false'}
                className="btn-chip px-3.5 py-1.5 text-xs whitespace-nowrap"
              >
                {chip}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-56 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-[#0D1326]/60 animate-pulse"
                />
              ))}
            </div>
          ) : mentors.length === 0 ? (
            <div className="rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-800 p-12 text-center space-y-3">
              <Sparkles className="w-8 h-8 mx-auto text-[#FF9933]" />
              <h2 className="text-lg font-bold text-[#080B16] dark:text-white">
                No verified mentors match this filter yet
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Only admin-verified mentors are listed publicly. Faculty, alumni, and industry professionals can apply to mentor students right now.
              </p>
              <button type="button" onClick={openApplyModal} className="btn-accent px-5 py-2 text-xs">
                Apply to Become a Mentor
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {mentors.map((m) => {
                const li = safeUrl(m.linkedinUrl);
                const pf = safeUrl(m.portfolioUrl);
                const isSelf = user?.uid === m.userUid;
                return (
                  <article
                    key={m.id}
                    className="navaras-card-interactive rounded-2xl navaras-flag-card border border-white/75 dark:border-cyan-500/25 p-5 flex flex-col gap-3 shadow-lg"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white truncate">
                            {m.displayName}
                          </h3>
                          <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" aria-label="Verified mentor" />
                        </div>
                        <p className="text-xs font-semibold text-[#FF9933] truncate">
                          {m.roleTitle || m.headline}
                        </p>
                        {m.companyOrCollege && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                            <Briefcase className="w-3 h-3 shrink-0" /> {m.companyOrCollege}
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          <span>{m.ratingCount > 0 ? m.ratingAvg.toFixed(1) : 'New'}</span>
                        </div>
                        <p className="text-[10px] text-slate-500">{m.sessionsCompleted} sessions</p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {m.bio}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {m.expertise.slice(0, 5).map((e) => (
                        <span
                          key={e}
                          className="rounded-md bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-700 dark:text-cyan-300"
                        >
                          {e}
                        </span>
                      ))}
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span className="truncate">{m.availabilityLabel}</span>
                    </div>

                    <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {li && (
                          <a href={li} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-0.5">
                            LinkedIn <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {pf && (
                          <a href={pf} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline inline-flex items-center gap-0.5">
                            Portfolio <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {!isSelf ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (!user) {
                              showToast('Sign in to request mentorship.', 'info');
                              onNavigate('/auth');
                              return;
                            }
                            setActiveMentor(m);
                          }}
                          className="btn-accent px-3.5 py-1.5 text-xs"
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> Request
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-emerald-500">Your Profile</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'requests' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sent Requests */}
          <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-base font-bold text-[#080B16] dark:text-white">
              My Mentorship Requests ({sent.length})
            </h2>
            {sent.length === 0 ? (
              <p className="text-xs text-slate-500 py-6">
                You haven&apos;t sent any mentorship requests yet.
              </p>
            ) : (
              sent.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-[#080B16]/70 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#080B16] dark:text-white">{r.topic}</p>
                      <p className="text-[11px] text-slate-500">
                        To {r.mentorName} · {REQUEST_TYPE_LABELS[r.requestType] || r.requestType}
                      </p>
                    </div>
                    <span className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{r.message}</p>
                  {r.mentorReply && (
                    <p className="text-xs rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2.5 text-emerald-800 dark:text-emerald-200">
                      <strong>Mentor Reply:</strong> {r.mentorReply}
                    </p>
                  )}
                  {r.status === 'completed' && r.studentRating === null && (
                    <button
                      type="button"
                      onClick={() => {
                        setRatingTarget(r);
                        setRatingValue(5);
                      }}
                      className="btn-primary px-3.5 py-1.5 text-[11px]"
                    >
                      <Star className="w-3.5 h-3.5" /> Rate Session
                    </button>
                  )}
                  {r.studentRating !== null && (
                    <p className="text-[11px] text-amber-500 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Rated {r.studentRating}/5
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Mentor Incoming Requests */}
          <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-base font-bold text-[#080B16] dark:text-white">
              Incoming Requests ({incoming.length})
            </h2>
            {!myMentor ? (
              <p className="text-xs text-slate-500 py-6">
                Apply to become a verified mentor to receive student requests here.
              </p>
            ) : incoming.length === 0 ? (
              <p className="text-xs text-slate-500 py-6">No student requests yet.</p>
            ) : (
              incoming.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-[#080B16]/70 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#080B16] dark:text-white">{r.topic}</p>
                      <p className="text-[11px] text-slate-500">
                        From {r.studentName}
                        {r.studentBranch ? ` · ${r.studentBranch}` : ''} ·{' '}
                        {REQUEST_TYPE_LABELS[r.requestType] || r.requestType}
                      </p>
                    </div>
                    <span className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase bg-[#FF9933]/15 text-[#FF9933]">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{r.message}</p>
                  {r.status !== 'completed' && r.status !== 'declined' && (
                    <>
                      <textarea
                        rows={2}
                        className={inputCls}
                        value={replyDrafts[r.id] ?? r.mentorReply}
                        onChange={(e) => setReplyDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                        placeholder="Write guidance, meeting time, or feedback..."
                      />
                      <div className="flex flex-wrap gap-2">
                        {r.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleRespond(r.id, 'accepted')}
                            className="btn-secondary px-3 py-1.5 text-[11px]"
                          >
                            Accept
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRespond(r.id, 'completed')}
                          className="btn-primary px-3 py-1.5 text-[11px]"
                        >
                          Mark Completed
                        </button>
                        {r.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleRespond(r.id, 'declined')}
                            className="rounded-full border border-rose-500/40 px-3 py-1.5 text-[11px] font-semibold text-rose-500"
                          >
                            Decline
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Request Mentorship Modal */}
      {activeMentor && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveMentor(null)}
        >
          <form
            onSubmit={handleSendRequest}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0D1326] border border-cyan-500/35 p-6 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">
                  Request Mentorship
                </h3>
                <p className="text-xs text-slate-500">To {activeMentor.displayName}</p>
              </div>
              <button type="button" onClick={() => setActiveMentor(null)} className="btn-icon h-9 w-9">
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              className={inputCls}
              value={reqType}
              onChange={(e) => setReqType(e.target.value as MentorshipRequestType)}
            >
              {Object.entries(REQUEST_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              required
              minLength={3}
              maxLength={140}
              className={inputCls}
              value={reqTopic}
              onChange={(e) => setReqTopic(e.target.value)}
              placeholder="Topic (e.g. Review my AI capstone architecture)"
            />
            <textarea
              required
              minLength={15}
              maxLength={1500}
              rows={4}
              className={inputCls}
              value={reqMessage}
              onChange={(e) => setReqMessage(e.target.value)}
              placeholder="Explain what help or feedback you need..."
            />
            <label className="flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={reqConsent}
                onChange={(e) => setReqConsent(e.target.checked)}
                className="mt-0.5 accent-[#FF9933]"
              />
              <span>
                I consent to sharing my name and academic branch privately with this verified mentor to respond to my request.
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setActiveMentor(null)} className="btn-secondary px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" disabled={sendingReq} className="btn-primary px-5 py-2 text-xs">
                <Send className="w-3.5 h-3.5" /> {sendingReq ? 'Sending...' : 'Send Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Become a Mentor Modal */}
      {applyOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setApplyOpen(false)}
        >
          <form
            onSubmit={handleApplyMentor}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#0D1326] border border-[#FF9933]/40 p-6 space-y-3.5 shadow-2xl my-8"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">
                  {myMentor ? 'Update Mentor Profile' : 'Apply as a NAVARAS Mentor'}
                </h3>
                <p className="text-xs text-slate-500">
                  Admin verification is required before appearing in the public directory.
                </p>
              </div>
              <button type="button" onClick={() => setApplyOpen(false)} className="btn-icon h-9 w-9">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required className={inputCls} value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Full Name" />
              <input required className={inputCls} value={mRole} onChange={(e) => setMRole(e.target.value)} placeholder="Role Title (e.g. ML Engineer)" />
              <input className={inputCls} value={mOrg} onChange={(e) => setMOrg(e.target.value)} placeholder="Company or College" />
              <input type="number" min={0} max={50} className={inputCls} value={mYears} onChange={(e) => setMYears(Number(e.target.value))} placeholder="Years experience" />
              <input required className={`${inputCls} sm:col-span-2`} value={mHeadline} onChange={(e) => setMHeadline(e.target.value)} placeholder="Short headline (e.g. Guiding AI & Full-Stack students)" />
              <input required className={`${inputCls} sm:col-span-2`} value={mExpertise} onChange={(e) => setMExpertise(e.target.value)} placeholder="Expertise areas (comma separated: AI & ML, Web Dev, Careers)" />
              <input className={inputCls} value={mAvail} onChange={(e) => setMAvail(e.target.value)} placeholder="Availability (e.g. Sat 6–8 PM IST)" />
              <input type="url" className={inputCls} value={mLinkedin} onChange={(e) => setMLinkedin(e.target.value)} placeholder="LinkedIn URL (https://)" />
              <input type="url" className={`${inputCls} sm:col-span-2`} value={mPortfolio} onChange={(e) => setMPortfolio(e.target.value)} placeholder="Portfolio / GitHub URL (https://)" />
              <textarea required minLength={20} rows={3} className={`${inputCls} sm:col-span-2`} value={mBio} onChange={(e) => setMBio(e.target.value)} placeholder="Short mentor bio and how you can help students (20+ chars)..." />
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(REQUEST_TYPE_LABELS) as MentorshipRequestType[]).map((type) => {
                const active = mSessionTypes.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      setMSessionTypes((prev) =>
                        prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {REQUEST_TYPE_LABELS[type]}
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setApplyOpen(false)} className="btn-secondary px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" disabled={savingMentor} className="btn-primary px-5 py-2 text-xs">
                {savingMentor ? 'Submitting...' : 'Submit for Verification'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rating Modal */}
      {ratingTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRatingTarget(null)}
        >
          <form
            onSubmit={handleSubmitRating}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#0D1326] border border-amber-400/40 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">
              Rate {ratingTarget.mentorName}
            </h3>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRatingValue(n)}
                  className="p-1"
                  aria-label={`Rate ${n} stars`}
                >
                  <Star
                    className={`w-6 h-6 ${
                      n <= ratingValue ? 'text-amber-400 fill-amber-400' : 'text-slate-400'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              className={inputCls}
              value={ratingFeedback}
              onChange={(e) => setRatingFeedback(e.target.value)}
              placeholder="Share optional feedback about how the session helped..."
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRatingTarget(null)} className="btn-secondary px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary px-5 py-2 text-xs">
                Save Rating
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
