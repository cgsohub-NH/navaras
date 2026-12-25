import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Heart,
  Lightbulb,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { IDEA_CATEGORIES, IDEA_STATUS_META } from '../lib/constants';
import {
  addIdeaComment,
  checkIdeaLiked,
  fetchIdeaComments,
  fetchPublicIdeas,
  requestIdeaCollaboration,
  toggleIdeaLike,
} from '../lib/navarasService';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  checkSupabaseIdeaVoted,
  fetchSupabaseIdeas,
  subscribeToSupabaseIdeas,
  toggleSupabaseIdeaVote,
} from '../lib/supabaseIdeaService';
import { TricolorDivider } from '../components/TricolorDivider';
import type { IdeaComment, IdeaItem, PageRoute } from '../types';

export function IdeasShowcasePage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');
  const [onlyHighlighted, setOnlyHighlighted] = useState(false);

  const [activeIdea, setActiveIdea] = useState<IdeaItem | null>(null);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState<IdeaComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [collabOpen, setCollabOpen] = useState(false);
  const [collabMsg, setCollabMsg] = useState('');
  const [collabSkills, setCollabSkills] = useState('');
  const [busy, setBusy] = useState(false);

  const loadIdeas = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = isSupabaseConfigured ? await fetchSupabaseIdeas(80) : await fetchPublicIdeas(80);
      setIdeas(list);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load ideas right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIdeas();
    const unsubscribe = subscribeToSupabaseIdeas(() => {
      loadIdeas();
    });
    return () => {
      unsubscribe?.();
    };
  }, [loadIdeas]);

  useEffect(() => {
    if (!activeIdea) return;
    if (isSupabaseConfigured) {
      setComments([]);
      checkSupabaseIdeaVoted(activeIdea.id).then(setLiked);
      return;
    }
    fetchIdeaComments(activeIdea.id).then(setComments);
    if (user) {
      checkIdeaLiked(activeIdea.id, user.uid).then(setLiked);
    } else {
      setLiked(false);
    }
  }, [activeIdea, user]);

  const branches = useMemo(() => {
    const set = new Set<string>();
    ideas.forEach((i) => {
      if (i.ownerBranch) set.add(i.ownerBranch);
    });
    return ['All', ...Array.from(set).sort()];
  }, [ideas]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ideas.filter((i) => {
      if (categoryFilter !== 'All' && i.category !== categoryFilter) return false;
      if (branchFilter !== 'All' && i.ownerBranch !== branchFilter) return false;
      if (onlyHighlighted && !i.featured && !i.mostInnovative) return false;
      if (q) {
        const hay = `${i.title} ${i.problemStatement} ${i.proposedSolution} ${i.ownerName} ${i.ownerBranch || ''} ${(i.technologies || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') return (b.likesCount || 0) - (a.likesCount || 0);
      return 0;
    });
  }, [ideas, search, categoryFilter, branchFilter, onlyHighlighted, sortBy]);

  const handleToggleLike = async () => {
    if (!activeIdea) return;
    setBusy(true);
    try {
      let next: boolean;
      if (isSupabaseConfigured) {
        next = await toggleSupabaseIdeaVote(activeIdea.id, liked);
      } else {
        if (!user) {
          showToast('Please sign in to like ideas.', 'info');
          onNavigate('/auth');
          return;
        }
        if (!user.emailVerified) {
          showToast('Verify your email to interact with ideas.', 'error');
          return;
        }
        next = await toggleIdeaLike(activeIdea.id, user.uid, liked);
      }
      setLiked(next);
      const delta = next ? 1 : -1;
      setActiveIdea((prev) => (prev ? { ...prev, likesCount: Math.max(0, prev.likesCount + delta) } : null));
      setIdeas((prev) =>
        prev.map((item) =>
          item.id === activeIdea.id ? { ...item, likesCount: Math.max(0, item.likesCount + delta) } : item
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update vote.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeIdea || !commentText.trim()) return;
    if (!user) {
      onNavigate('/auth');
      return;
    }
    if (!user.emailVerified) {
      showToast('Verify your email to comment.', 'error');
      return;
    }
    setBusy(true);
    try {
      await addIdeaComment(
        activeIdea.id,
        { uid: user.uid, name: profile?.displayName || user.displayName || 'Member', branch: profile?.branch || profile?.department },
        commentText.trim()
      );
      setCommentText('');
      const updated = await fetchIdeaComments(activeIdea.id);
      setComments(updated);
      setActiveIdea((prev) => (prev ? { ...prev, commentsCount: prev.commentsCount + 1 } : null));
      showToast('Feedback posted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post comment.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendCollab = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeIdea || collabMsg.trim().length < 5) return;
    if (!user) {
      onNavigate('/auth');
      return;
    }
    if (!user.emailVerified) {
      showToast('Verify your email before requesting collaboration.', 'error');
      return;
    }
    if (activeIdea.ownerId === user.uid) {
      showToast('You are already the owner of this idea.', 'info');
      return;
    }
    setBusy(true);
    try {
      await requestIdeaCollaboration(
        activeIdea.id,
        {
          uid: user.uid,
          name: profile?.displayName || user.displayName || 'Student',
          branch: profile?.branch || profile?.department,
          year: profile?.yearOfStudy,
        },
        { message: collabMsg.trim(), skillsOffered: collabSkills.trim() }
      );
      setCollabMsg('');
      setCollabSkills('');
      setCollabOpen(false);
      setActiveIdea((prev) => (prev ? { ...prev, collaborationsCount: prev.collaborationsCount + 1 } : null));
      showToast('Collaboration request sent to the idea owner!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send collaboration request.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div>
          <TricolorDivider className="w-20 mb-4 rounded-full" />
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FF9933] mb-2">
            Public Student Pipeline
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#080B16] dark:text-white">
            INNOVATION IDEAS
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
            Explore approved, in-development, and completed proposals pitched by students across every branch. Upvote, critique, or join a team to build.
          </p>
        </div>
        <button
          onClick={() => onNavigate('/share-idea')}
          className="btn-primary px-6 py-3 text-sm"
        >
          <Plus className="w-4 h-4" />
          Share Your Idea
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 mb-8 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ideas, problem statements, skills, or students..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] pl-9 pr-3 py-2 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#000080]/30 dark:focus:ring-[#FF9933]/50"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2 text-sm text-[#080B16] dark:text-white"
        >
          <option value="All">All Categories</option>
          {IDEA_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2 text-sm text-[#080B16] dark:text-white"
        >
          {branches.map((b) => (
            <option key={b} value={b}>{b === 'All' ? 'All Branches' : b}</option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'popular')}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2 text-sm text-[#080B16] dark:text-white"
        >
          <option value="newest">Newest First</option>
          <option value="popular">Most Popular</option>
        </select>
        <button
          type="button"
          onClick={() => setOnlyHighlighted((v) => !v)}
          data-active={onlyHighlighted ? 'true' : undefined}
          className="btn-chip"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Featured / Top
        </button>
      </div>

      {/* Results Grid */}
      {loadError && !loading && (
        <div className="mb-6 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm text-rose-800 dark:text-rose-200">
            <p className="font-semibold">Could not fetch ideas</p>
            <p className="text-xs opacity-90 mt-0.5">{loadError}</p>
          </div>
          <button
            onClick={loadIdeas}
            className="btn-secondary px-4 py-2 text-xs shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#0D1326] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] p-14 text-center">
          <Lightbulb className="w-10 h-10 text-[#FF9933] mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-[#080B16] dark:text-white mb-1">
            {ideas.length === 0 ? 'No approved ideas published yet' : 'No ideas match your filters'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
            {ideas.length === 0
              ? 'Be the first campus innovator to pitch a problem and proposed solution for the community.'
              : 'Try clearing your search or switching category filters.'}
          </p>
          <button
            onClick={() => onNavigate('/share-idea')}
            className="btn-primary px-6 py-2.5 text-sm"
          >
            <Plus className="w-4 h-4" />
            Share the First Idea
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((idea) => {
            const st = IDEA_STATUS_META[idea.status] || IDEA_STATUS_META.approved;
            return (
              <article
                key={idea.id}
                onClick={() => setActiveIdea(idea)}
                className="navaras-card-interactive group cursor-pointer rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col hover:border-[#FF9933]/75 shadow-xl"
              >
                {idea.imageDataUrl && (
                  <div className="h-44 overflow-hidden bg-slate-100 dark:bg-[#080B16]">
                    <img
                      src={idea.imageDataUrl}
                      alt={idea.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                )}
                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center justify-between gap-2 mb-3 text-[11px] font-semibold">
                    <span className="text-[#000080] dark:text-[#FF9933] truncate">{idea.category}</span>
                    <span className={`px-2 py-0.5 rounded shrink-0 ${st.className}`}>{st.label}</span>
                  </div>

                  {(idea.featured || idea.mostInnovative) && (
                    <div className="flex items-center gap-3 mb-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      {idea.featured && (
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> Featured
                        </span>
                      )}
                      {idea.mostInnovative && (
                        <span className="inline-flex items-center gap-1">
                          <Award className="w-3 h-3" /> Most Innovative
                        </span>
                      )}
                    </div>
                  )}

                  <h3 className="text-lg font-bold text-[#080B16] dark:text-white leading-snug mb-2 group-hover:text-[#000080] dark:group-hover:text-[#FF9933] transition-colors">
                    {idea.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1 mb-4">
                    {idea.problemStatement}
                  </p>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#080B16] dark:text-slate-200 truncate">{idea.ownerName}</p>
                      <p className="truncate text-[11px]">{idea.ownerBranch || 'All Branches'}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" /> {idea.likesCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" /> {idea.commentsCount}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {activeIdea && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 navaras-glass"
          onClick={() => {
            setActiveIdea(null);
            setCollabOpen(false);
          }}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {activeIdea.imageDataUrl && (
              <div className="h-56 w-full overflow-hidden bg-slate-900">
                <img src={activeIdea.imageDataUrl} alt={activeIdea.title} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 text-xs font-semibold mb-2">
                    <span className="text-[#FF9933]">{activeIdea.category}</span>
                    <span className={`px-2 py-0.5 rounded ${(IDEA_STATUS_META[activeIdea.status] || IDEA_STATUS_META.approved).className}`}>
                      {(IDEA_STATUS_META[activeIdea.status] || IDEA_STATUS_META.approved).label}
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold text-[#080B16] dark:text-white">{activeIdea.title}</h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Proposed by <strong className="text-[#080B16] dark:text-white">{activeIdea.ownerName}</strong>
                    {activeIdea.ownerBranch ? ` · ${activeIdea.ownerBranch}` : ''}
                    {activeIdea.ownerYear ? ` · ${activeIdea.ownerYear}` : ''}
                    {activeIdea.ownerMemberId ? ` · ${activeIdea.ownerMemberId}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setActiveIdea(null);
                    setCollabOpen(false);
                  }}
                  className="btn-icon shrink-0"
                  aria-label="Close idea detail"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 dark:bg-[#080B16] p-4 border border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#FF9933] mb-1.5">Problem Statement</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{activeIdea.problemStatement}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-[#080B16] p-4 border border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#138808] dark:text-emerald-400 mb-1.5">Proposed Solution</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{activeIdea.proposedSolution}</p>
                </div>
              </div>

              {activeIdea.description && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Detailed Overview</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{activeIdea.description}</p>
                </div>
              )}

              {(activeIdea.uniqueness || activeIdea.expectedImpact) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  {activeIdea.uniqueness && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Uniqueness</h4>
                      <p className="text-slate-700 dark:text-slate-300">{activeIdea.uniqueness}</p>
                    </div>
                  )}
                  {activeIdea.expectedImpact && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Expected Impact</h4>
                      <p className="text-slate-700 dark:text-slate-300">{activeIdea.expectedImpact}</p>
                    </div>
                  )}
                </div>
              )}

              {(activeIdea.technologies?.length || 0) > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <strong className="text-[#080B16] dark:text-slate-200">Tech Stack:</strong>{' '}
                  {activeIdea.technologies.join(' · ')}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={handleToggleLike}
                  disabled={busy}
                  className={`${liked ? 'btn-accent' : 'btn-secondary'} px-5 py-2 text-xs`}
                >
                  <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                  {liked ? 'Upvoted' : 'Support Idea'} ({activeIdea.likesCount})
                </button>
                <button
                  onClick={() => {
                    if (!user) {
                      onNavigate('/auth');
                      return;
                    }
                    setCollabOpen((v) => !v);
                  }}
                  className="btn-accent px-5 py-2 text-xs"
                >
                  <Users className="w-4 h-4" />
                  Collaborate on This Idea
                </button>
              </div>

              {collabOpen && (
                <form onSubmit={handleSendCollab} className="rounded-xl border border-[#138808]/40 bg-[#138808]/5 p-4 space-y-3">
                  <h4 className="text-xs font-bold text-[#138808] dark:text-emerald-300 uppercase tracking-wider">
                    Send Collaboration Pitch to {activeIdea.ownerName}
                  </h4>
                  <input
                    value={collabSkills}
                    onChange={(e) => setCollabSkills(e.target.value)}
                    placeholder="Skills you bring (e.g., PCB Design, UI/UX, Python)"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3 py-2 text-sm text-[#080B16] dark:text-white"
                  />
                  <textarea
                    required
                    rows={2}
                    value={collabMsg}
                    onChange={(e) => setCollabMsg(e.target.value)}
                    placeholder="Briefly explain how you'd like to contribute..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3 py-2 text-sm text-[#080B16] dark:text-white"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-primary px-5 py-2 text-xs"
                    >
                      Send Request
                    </button>
                  </div>
                </form>
              )}

              {/* Comments */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <h4 className="text-sm font-bold text-[#080B16] dark:text-white">
                  Community Feedback ({comments.length})
                </h4>
                <form onSubmit={handlePostComment} className="flex gap-2">
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={user ? 'Share constructive feedback or suggest resources...' : 'Sign in to leave feedback'}
                    className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-4 py-2 text-sm text-[#080B16] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={busy || !commentText.trim()}
                    className="btn-primary px-5 py-2 text-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Post
                  </button>
                </form>

                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {comments.map((c) => (
                    <div key={c.id} className="rounded-lg bg-slate-50 dark:bg-[#080B16] p-3 border border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-semibold text-[#080B16] dark:text-white">
                        {c.authorName}{' '}
                        {c.authorBranch && (
                          <span className="font-normal text-slate-500">· {c.authorBranch}</span>
                        )}
                      </p>
                      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{c.text}</p>
                    </div>
                  ))}
                  {comments.length === 0 && (
                    <p className="text-xs text-slate-400">No feedback yet. Start the discussion!</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
