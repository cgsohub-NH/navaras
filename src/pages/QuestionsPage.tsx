import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowBigUp,
  CheckCircle2,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { QUESTION_CATEGORIES } from '../lib/constants';
import {
  addQuestionAnswer,
  createQuestion,
  deleteQuestion,
  deleteQuestionAnswer,
  fetchQuestionAnswers,
  fetchQuestions,
  hasUpvotedQuestion,
  toggleAcceptedAnswer,
  toggleQuestionUpvote,
  updateQuestion,
} from '../lib/campusModulesService';
import { formatTimestamp } from '../lib/validation';
import type { PageRoute, QuestionAnswer, QuestionItem } from '../types';

interface QuestionsPageProps {
  onNavigate: (route: PageRoute) => void;
  onOpenProfile?: (uid: string) => void;
}

export function QuestionsPage({ onNavigate, onOpenProfile }: QuestionsPageProps) {
  const { user, profile, isAdmin, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [isSample, setIsSample] = useState(false);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [onlyUnresolved, setOnlyUnresolved] = useState(false);

  const [askOpen, setAskOpen] = useState(false);
  const [qTitle, setQTitle] = useState('');
  const [qCat, setQCat] = useState<string>(QUESTION_CATEGORIES[1]);
  const [qBody, setQBody] = useState('');
  const [posting, setPosting] = useState(false);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [answersMap, setAnswersMap] = useState<Record<string, QuestionAnswer[]>>({});
  const [upvotedMap, setUpvotedMap] = useState<Record<string, boolean>>({});
  const [answerDraft, setAnswerDraft] = useState('');
  const [answering, setAnswering] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchQuestions();
      setQuestions(res.items);
      setIsSample(res.isSample);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return questions.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (onlyUnresolved && item.resolved) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q)
      );
    });
  }, [questions, categoryFilter, onlyUnresolved, searchText]);

  const handleToggleExpand = async (q: QuestionItem) => {
    if (expandedId === q.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(q.id);
    setAnswerDraft('');
    if (isSample || q.id.startsWith('sample-')) return;
    const [ans, up] = await Promise.all([
      fetchQuestionAnswers(q.id),
      user ? hasUpvotedQuestion(q.id, user.uid) : Promise.resolve(false),
    ]);
    setAnswersMap((prev) => ({ ...prev, [q.id]: ans }));
    setUpvotedMap((prev) => ({ ...prev, [q.id]: up }));
  };

  const handleAskOpen = () => {
    if (!user) {
      showToast('Please sign in to ask a question.', 'info');
      onNavigate('/auth');
      return;
    }
    if (!user.emailVerified) {
      showToast('Verify your email first to post questions.', 'error');
      onNavigate('/dashboard');
      return;
    }
    setAskOpen(true);
  };

  const handleAskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPosting(true);
    try {
      await createQuestion(
        { title: qTitle, body: qBody, category: qCat },
        user.uid,
        profile?.displayName || user.displayName || 'Student',
        profile?.department
      );
      showToast('Question posted to Ask Seniors!', 'success');
      setAskOpen(false);
      setQTitle('');
      setQBody('');
      await load();
    } catch {
      showToast('Could not post question.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleUpvote = async (q: QuestionItem) => {
    if (!user) {
      showToast('Sign in to upvote helpful questions.', 'info');
      onNavigate('/auth');
      return;
    }
    if (isSample || q.id.startsWith('sample-')) {
      showToast('Sample starter questions are read-only. Post a live question to interact.', 'info');
      return;
    }
    if (!user.emailVerified) {
      showToast('Verify your email to vote.', 'error');
      return;
    }
    const already = Boolean(upvotedMap[q.id]);
    try {
      await toggleQuestionUpvote(q.id, user.uid, already);
      setUpvotedMap((prev) => ({ ...prev, [q.id]: !already }));
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id
            ? { ...item, upvotesCount: Math.max(0, (item.upvotesCount || 0) + (already ? -1 : 1)) }
            : item
        )
      );
    } catch {
      showToast('Could not update vote.', 'error');
    }
  };

  const handlePostAnswer = async (e: FormEvent, q: QuestionItem) => {
    e.preventDefault();
    if (!user) {
      onNavigate('/auth');
      return;
    }
    if (isSample || q.id.startsWith('sample-')) {
      showToast('Post a live question to reply.', 'info');
      return;
    }
    if (!user.emailVerified) {
      showToast('Verify your email before posting an answer.', 'error');
      return;
    }
    if (!answerDraft.trim()) return;
    setAnswering(true);
    try {
      await addQuestionAnswer(
        q.id,
        answerDraft.trim(),
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        profile?.department
      );
      setAnswerDraft('');
      const ans = await fetchQuestionAnswers(q.id);
      setAnswersMap((prev) => ({ ...prev, [q.id]: ans }));
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id ? { ...item, answersCount: (item.answersCount || 0) + 1 } : item
        )
      );
      await refreshProfile();
      showToast('Answer posted! +10 XP awarded.', 'success');
    } catch {
      showToast('Could not post answer.', 'error');
    } finally {
      setAnswering(false);
    }
  };

  const handleResolveToggle = async (q: QuestionItem) => {
    try {
      await updateQuestion(q.id, { resolved: !q.resolved });
      setQuestions((prev) =>
        prev.map((item) => (item.id === q.id ? { ...item, resolved: !item.resolved } : item))
      );
      showToast(q.resolved ? 'Marked unresolved.' : 'Marked resolved!', 'success');
    } catch {
      showToast('Could not update question status.', 'error');
    }
  };

  const handleDeleteQuestion = async (q: QuestionItem) => {
    try {
      await deleteQuestion(q.id);
      setQuestions((prev) => prev.filter((item) => item.id !== q.id));
      if (expandedId === q.id) setExpandedId(null);
      showToast('Question deleted.', 'info');
    } catch {
      showToast('Could not delete question.', 'error');
    }
  };

  const handleAcceptAnswer = async (q: QuestionItem, ans: QuestionAnswer) => {
    try {
      await toggleAcceptedAnswer(q.id, ans.id, !ans.isAccepted);
      setAnswersMap((prev) => ({
        ...prev,
        [q.id]: (prev[q.id] || []).map((a) =>
          a.id === ans.id ? { ...a, isAccepted: !ans.isAccepted } : a
        ),
      }));
      if (!ans.isAccepted && !q.resolved) {
        await updateQuestion(q.id, { resolved: true });
        setQuestions((prev) =>
          prev.map((item) => (item.id === q.id ? { ...item, resolved: true } : item))
        );
      }
    } catch {
      showToast('Could not mark answer.', 'error');
    }
  };

  const handleDeleteAnswer = async (qId: string, ansId: string) => {
    try {
      await deleteQuestionAnswer(qId, ansId);
      setAnswersMap((prev) => ({
        ...prev,
        [qId]: (prev[qId] || []).filter((a) => a.id !== ansId),
      }));
      showToast('Answer deleted.', 'info');
    } catch {
      showToast('Could not delete answer.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div>
          <p className="text-xs font-medium text-[#8B5CF6] dark:text-[#06B6D4] mb-2">
            Ask Seniors
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-[#F8FAFC]">
            Campus questions & peer guidance
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] max-w-2xl">
            Ask senior builders about hardware tracks, hackathon prep, internships, and research labs. Posting helpful answers earns +10 XP.
          </p>
        </div>
        <button
          onClick={handleAskOpen}
          className="btn-primary px-5 py-2.5 text-sm whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Ask Question
        </button>
      </div>

      {isSample && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#101629] px-4 py-3 text-xs text-slate-600 dark:text-[#94A3B8]">
          Showing sample starter questions. Post a question to start the live campus Q&amp;A thread.
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search questions..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] pl-10 pr-4 py-2.5 text-sm text-[#080B16] dark:text-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] px-3 py-2.5 text-xs font-medium text-[#080B16] dark:text-white"
          >
            <option value="All">All Categories</option>
            {QUESTION_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            onClick={() => setOnlyUnresolved((v) => !v)}
            data-active={onlyUnresolved ? 'true' : 'false'}
            className="btn-chip px-4 py-2 text-xs whitespace-nowrap"
          >
            Open Only
          </button>
        </div>
      </div>

      {/* Questions List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#101629]/60"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-12 text-center">
          <MessageSquare className="w-8 h-8 mx-auto text-slate-400 mb-3" />
          <p className="text-base font-semibold text-[#080B16] dark:text-white mb-1">
            No questions match your filters
          </p>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Be the first to ask the community.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((q) => {
            const expanded = expandedId === q.id;
            const answers = answersMap[q.id] || [];
            const canManage = !isSample && user && (isAdmin || q.authorId === user.uid);
            const upvoted = Boolean(upvotedMap[q.id]);

            return (
              <article
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] overflow-hidden"
              >
                <div className="p-6 flex gap-4">
                  {/* Upvote column */}
                  <div className="flex flex-col items-center shrink-0">
                    <button
                      onClick={() => handleUpvote(q)}
                      data-active={upvoted ? 'true' : 'false'}
                      className={`${upvoted ? 'btn-accent' : 'btn-icon'} h-10 w-10 flex items-center justify-center`}
                      aria-label="Upvote question"
                    >
                      <ArrowBigUp className="w-5 h-5" />
                    </button>
                    <span className="mt-1 font-mono tabular-nums text-xs font-semibold text-[#080B16] dark:text-white">
                      {q.upvotesCount || 0}
                    </span>
                  </div>

                  {/* Body column */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8] mb-1.5">
                      {q.pinned && (
                        <span className="inline-flex items-center gap-1 text-[#8B5CF6] dark:text-[#06B6D4] font-medium">
                          <Pin className="w-3 h-3" /> Pinned
                        </span>
                      )}
                      <span>{q.category}</span>
                      <span aria-hidden="true">·</span>
                      <button
                        onClick={() => onOpenProfile?.(q.authorId)}
                        className="hover:text-[#8B5CF6] dark:hover:text-[#06B6D4]"
                      >
                        {q.authorName}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(q.createdAt)}</span>
                      {q.resolved && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Resolved
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      onClick={() => handleToggleExpand(q)}
                      className="text-left w-full group"
                    >
                      <h2 className="text-lg font-semibold text-[#080B16] dark:text-[#F8FAFC] group-hover:text-[#8B5CF6] dark:group-hover:text-[#06B6D4] transition-colors">
                        {q.title}
                      </h2>
                      <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                        {q.body}
                      </p>
                    </button>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <button
                        onClick={() => handleToggleExpand(q)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5CF6] dark:text-[#06B6D4] hover:opacity-80"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span className="font-mono tabular-nums">{q.answersCount || 0}</span>{' '}
                        {expanded ? 'Hide Answers' : 'View & Answer'}
                      </button>

                      {canManage && (
                        <div className="flex items-center gap-3 text-xs">
                          <button
                            onClick={() => handleResolveToggle(q)}
                            className="font-medium text-slate-600 dark:text-[#94A3B8] hover:text-emerald-500"
                          >
                            {q.resolved ? 'Reopen' : 'Mark Resolved'}
                          </button>
                          <button
                            onClick={() => handleDeleteQuestion(q)}
                            className="text-slate-400 hover:text-rose-500"
                            aria-label="Delete question"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Answers Thread */}
                {expanded && (
                  <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080B16]/60 px-6 py-5 space-y-4">
                    {isSample || q.id.startsWith('sample-') ? (
                      <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                        This is a starter sample thread. Post a live question above to collect and accept real answers.
                      </p>
                    ) : (
                      <>
                        {answers.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                            No answers yet. Share your experience to help out and earn +10 XP.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {answers.map((ans) => (
                              <div
                                key={ans.id}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-4"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#94A3B8] mb-2">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-[#080B16] dark:text-white">
                                      {ans.authorName}
                                    </span>
                                    {ans.authorDepartment && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{ans.authorDepartment}</span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span>{formatTimestamp(ans.createdAt)}</span>
                                    {ans.isAccepted && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                          Accepted Answer
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {canManage && (
                                      <button
                                        onClick={() => handleAcceptAnswer(q, ans)}
                                        className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                                      >
                                        {ans.isAccepted ? 'Unmark' : 'Accept'}
                                      </button>
                                    )}
                                    {user && (isAdmin || ans.authorId === user.uid) && (
                                      <button
                                        onClick={() => handleDeleteAnswer(q.id, ans.id)}
                                        className="text-slate-400 hover:text-rose-500"
                                        aria-label="Delete answer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                                  {ans.body}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        <form onSubmit={(e) => handlePostAnswer(e, q)} className="flex gap-2">
                          <input
                            value={answerDraft}
                            onChange={(e) => setAnswerDraft(e.target.value)}
                            maxLength={2000}
                            placeholder={
                              user ? 'Write a clear, helpful answer (+10 XP)...' : 'Sign in to answer...'
                            }
                            className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101629] px-4 py-2 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]"
                          />
                          <button
                            type="submit"
                            disabled={answering || !answerDraft.trim()}
                            className="btn-accent px-4 py-2 text-xs whitespace-nowrap"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Post
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Ask Question Modal */}
      {askOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 navaras-glass"
          onClick={() => setAskOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-[#080B16] dark:text-white">Ask Seniors</h2>
              <button
                onClick={() => setAskOpen(false)}
                className="btn-icon h-9 w-9"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAskSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Question Title
                </label>
                <input
                  required
                  minLength={4}
                  maxLength={180}
                  value={qTitle}
                  onChange={(e) => setQTitle(e.target.value)}
                  placeholder="Be specific so mentors can help quickly"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Category
                </label>
                <select
                  value={qCat}
                  onChange={(e) => setQCat(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                >
                  {QUESTION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Details
                </label>
                <textarea
                  required
                  minLength={10}
                  maxLength={2500}
                  rows={5}
                  value={qBody}
                  onChange={(e) => setQBody(e.target.value)}
                  placeholder="Share context, what you've tried, or your current goal."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAskOpen(false)}
                  className="btn-secondary px-5 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={posting}
                  className="btn-primary px-6 py-2 text-sm"
                >
                  {posting ? 'Posting...' : 'Post Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
