import { useEffect, useState, type FormEvent } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  ExternalLink,
  Github,
  Heart,
  MessageSquare,
  Pencil,
  Send,
  Share2,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { MediaFrame } from './MediaFrame';
import { RankMedalCrest } from './ranks/RankMedalCrest';
import { fetchRankDirectory } from '../lib/dailyMissionsClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { safeUrl } from '../lib/constants';
import type { RankDirectoryEntry } from '../lib/rankSystem';
import {
  addProjectComment,
  addProjectCommentReply,
  checkProjectLiked,
  deleteProjectComment,
  deleteProjectCommentReply,
  fetchProjectCommentReplies,
  fetchProjectComments,
  fetchUserProjectRating,
  submitProjectRating,
  toggleProjectLike,
  toggleSavedProject,
} from '../lib/firestoreService';
import { formatTimestamp } from '../lib/validation';
import type {
  ProjectComment,
  ProjectCommentReply,
  ProjectItem,
  ProjectRating,
} from '../types';

interface ProjectDetailModalProps {
  project: ProjectItem;
  isSaved: boolean;
  isSample: boolean;
  onClose: () => void;
  onEdit?: (project: ProjectItem) => void;
  onRequireAuth: () => void;
  onProjectMutated: () => void;
  onToggleSavedLocal: (projectId: string, nextSaved: boolean) => void;
}

type RatingCriterion = 'innovation' | 'feasibility' | 'design';

const CRITERIA: { key: RatingCriterion; label: string; hint: string }[] = [
  { key: 'innovation', label: 'Innovation', hint: 'Originality of idea and approach' },
  { key: 'feasibility', label: 'Feasibility', hint: 'Technical execution & real-world practicality' },
  { key: 'design', label: 'Design', hint: 'Clarity, polish, and usability' },
];

const SAMPLE_INITIAL_COMMENTS: ProjectComment[] = [
  {
    id: 'sc-1',
    userId: 'sample-faculty',
    authorName: 'Dr. Kavita Sundaram',
    authorDepartment: 'Faculty Advisor',
    text: 'Strong hardware-software integration. Have you benchmarked power draw during continuous field sampling?',
    repliesCount: 1,
  },
  {
    id: 'sc-2',
    userId: 'sample-peer',
    authorName: 'Meera Krishnan',
    authorDepartment: 'Industrial Design',
    text: 'The modular enclosure makes maintenance straightforward. Clearer status markings on the top bezel would help new operators.',
    repliesCount: 0,
  },
];

const SAMPLE_INITIAL_REPLIES: Record<string, ProjectCommentReply[]> = {
  'sc-1': [
    {
      id: 'sr-1',
      userId: 'sample-lead',
      authorName: 'Aarav Mehta',
      authorDepartment: 'Robotics & Automation',
      text: 'Yes! Deep-sleep duty cycling brought average consumption under 4.2W, giving roughly 11 hours per charge.',
    },
  ],
};

function StarRow({
  value,
  hoverValue,
  onHover,
  onLeave,
  onSelect,
  label,
}: {
  value: number;
  hoverValue: number;
  onHover: (n: number) => void;
  onLeave: () => void;
  onSelect: (n: number) => void;
  label: string;
}) {
  const active = hoverValue || value;
  return (
    <div
      className="inline-flex items-center gap-1"
      onMouseLeave={onLeave}
      role="radiogroup"
      aria-label={`Rate ${label} from 1 to 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= active;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} out of 5 for ${label}`}
            onMouseEnter={() => onHover(star)}
            onClick={() => onSelect(star)}
            className="p-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7657FF] transition-transform hover:scale-110"
          >
            <Star
              className={`w-4 h-4 transition-colors ${
                filled
                  ? 'fill-[#7657FF] text-[#7657FF] dark:fill-[#00D4FF] dark:text-[#00D4FF]'
                  : 'text-slate-300 dark:text-slate-600'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}

export function ProjectDetailModal({
  project,
  isSaved,
  isSample,
  onClose,
  onEdit,
  onRequireAuth,
  onProjectMutated,
  onToggleSavedLocal,
}: ProjectDetailModalProps) {
  const { user, profile, isAdmin } = useAuth();
  const { showToast } = useToast();

  // Likes
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(project.likesCount);

  // Ratings state
  const [ratingTotals, setRatingTotals] = useState({
    ratingCount: project.ratingCount ?? 0,
    innovationSum: project.innovationSum ?? 0,
    feasibilitySum: project.feasibilitySum ?? 0,
    designSum: project.designSum ?? 0,
  });
  const [userRating, setUserRating] = useState<ProjectRating | null>(null);
  const [draftRating, setDraftRating] = useState({ innovation: 0, feasibility: 0, design: 0 });
  const [hoverRating, setHoverRating] = useState({ innovation: 0, feasibility: 0, design: 0 });
  const [savingRating, setSavingRating] = useState(false);

  // Comments & Replies state
  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [repliesByComment, setRepliesByComment] = useState<Record<string, ProjectCommentReply[]>>({});
  const [loadingRepliesFor, setLoadingRepliesFor] = useState<Record<string, boolean>>({});
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [postingReply, setPostingReply] = useState(false);
  const [rankDir, setRankDir] = useState<Record<string, RankDirectoryEntry>>({});

  useEffect(() => {
    let active = true;
    fetchRankDirectory().then((dir) => {
      if (active) setRankDir(dir);
    });
    return () => {
      active = false;
    };
  }, []);

  const canEdit = Boolean(user && (project.ownerId === user.uid || isAdmin) && !isSample);

  useEffect(() => {
    setLikesCount(project.likesCount);
    setRatingTotals({
      ratingCount: project.ratingCount ?? 0,
      innovationSum: project.innovationSum ?? 0,
      feasibilitySum: project.feasibilitySum ?? 0,
      designSum: project.designSum ?? 0,
    });
    setUserRating(null);
    setDraftRating({ innovation: 0, feasibility: 0, design: 0 });
    setReplyingToId(null);
    setReplyDraft('');

    if (isSample) {
      setComments(SAMPLE_INITIAL_COMMENTS);
      setRepliesByComment(SAMPLE_INITIAL_REPLIES);
      setExpandedReplies({ 'sc-1': true });
      return;
    }

    setExpandedReplies({});
    setRepliesByComment({});
    setLoadingComments(true);
    fetchProjectComments(project.id)
      .then(setComments)
      .finally(() => setLoadingComments(false));

    if (user) {
      checkProjectLiked(project.id, user.uid).then(setLiked);
      fetchUserProjectRating(project.id, user.uid).then((existing) => {
        if (existing) {
          setUserRating(existing);
          setDraftRating({
            innovation: existing.innovation,
            feasibility: existing.feasibility,
            design: existing.design,
          });
        }
      });
    }
  }, [
    project.id,
    project.likesCount,
    project.ratingCount,
    project.innovationSum,
    project.feasibilitySum,
    project.designSum,
    user,
    isSample,
  ]);

  const avgFor = (sum: number) =>
    ratingTotals.ratingCount > 0 ? sum / ratingTotals.ratingCount : 0;

  const avgInnovation = avgFor(ratingTotals.innovationSum);
  const avgFeasibility = avgFor(ratingTotals.feasibilitySum);
  const avgDesign = avgFor(ratingTotals.designSum);
  const overallAverage =
    ratingTotals.ratingCount > 0 ? (avgInnovation + avgFeasibility + avgDesign) / 3 : 0;

  const isRatingComplete =
    draftRating.innovation >= 1 && draftRating.feasibility >= 1 && draftRating.design >= 1;

  const handleLike = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isSample) {
      setLiked((prev) => {
        setLikesCount((c) => (prev ? c - 1 : c + 1));
        return !prev;
      });
      showToast('Preview like recorded locally. Seed data in Admin Dashboard to persist.', 'info');
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before liking projects.', 'error');
      return;
    }
    try {
      const nextLiked = await toggleProjectLike(project.id, user.uid, liked);
      setLiked(nextLiked);
      setLikesCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));
      onProjectMutated();
    } catch {
      showToast('Could not update like right now.', 'error');
    }
  };

  const handleSave = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isSample) {
      onToggleSavedLocal(project.id, !isSaved);
      showToast(!isSaved ? 'Bookmarked in preview.' : 'Removed from preview bookmarks.', 'info');
      return;
    }
    try {
      const next = await toggleSavedProject(user.uid, project.id, isSaved);
      onToggleSavedLocal(project.id, next);
      showToast(next ? 'Project saved to your dashboard.' : 'Project removed from saved list.', 'success');
    } catch {
      showToast('Could not update bookmark.', 'error');
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/projects?id=${project.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Project link copied to clipboard.', 'success');
    } catch {
      showToast('Could not copy link. Share URL from address bar.', 'info');
    }
  };

  const handleSubmitRating = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!isRatingComplete) {
      showToast('Select a rating (1–5) for innovation, feasibility, and design.', 'info');
      return;
    }

    if (isSample) {
      const prev = userRating;
      const nextTotals = prev
        ? {
            ratingCount: ratingTotals.ratingCount,
            innovationSum: ratingTotals.innovationSum - prev.innovation + draftRating.innovation,
            feasibilitySum: ratingTotals.feasibilitySum - prev.feasibility + draftRating.feasibility,
            designSum: ratingTotals.designSum - prev.design + draftRating.design,
          }
        : {
            ratingCount: ratingTotals.ratingCount + 1,
            innovationSum: ratingTotals.innovationSum + draftRating.innovation,
            feasibilitySum: ratingTotals.feasibilitySum + draftRating.feasibility,
            designSum: ratingTotals.designSum + draftRating.design,
          };
      setRatingTotals(nextTotals);
      setUserRating({ userId: user.uid, ...draftRating });
      showToast(
        prev
          ? 'Preview rating updated locally.'
          : 'Preview rating submitted locally. Seed data in Admin Dashboard to persist.',
        'info'
      );
      return;
    }

    if (!user.emailVerified) {
      showToast('Please verify your email address before rating projects.', 'error');
      return;
    }

    setSavingRating(true);
    try {
      const nextTotals = await submitProjectRating(
        project.id,
        user.uid,
        draftRating,
        userRating,
        ratingTotals
      );
      setRatingTotals(nextTotals);
      setUserRating({ userId: user.uid, ...draftRating });
      onProjectMutated();
      showToast(userRating ? 'Your project rating has been updated.' : 'Thanks for rating this project!', 'success');
    } catch {
      showToast('Could not save rating right now.', 'error');
    } finally {
      setSavingRating(false);
    }
  };

  const handleComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const text = commentText.trim();
    if (!text) return;

    if (isSample) {
      setComments((prev) => [
        {
          id: `local-${Date.now()}`,
          userId: user.uid,
          authorName: profile?.displayName || user.displayName || 'Member',
          authorDepartment: profile?.department || 'Student',
          text,
          repliesCount: 0,
        },
        ...prev,
      ]);
      setCommentText('');
      showToast('Feedback previewed locally.', 'info');
      return;
    }

    if (!user.emailVerified) {
      showToast('Please verify your email address before commenting.', 'error');
      return;
    }

    setPostingComment(true);
    try {
      await addProjectComment(
        project.id,
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        profile?.department || 'Student',
        text
      );
      setCommentText('');
      const refreshed = await fetchProjectComments(project.id);
      setComments(refreshed);
      onProjectMutated();
      showToast('Feedback posted.', 'success');
    } catch {
      showToast('Failed to post comment.', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (comment: ProjectComment) => {
    if (!user) return;
    if (isSample) {
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      showToast('Comment removed from preview.', 'info');
      return;
    }
    try {
      await deleteProjectComment(project.id, comment.id);
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      onProjectMutated();
      showToast('Comment deleted.', 'info');
    } catch {
      showToast('Could not delete comment.', 'error');
    }
  };

  const toggleReplies = async (commentId: string) => {
    const nextOpen = !expandedReplies[commentId];
    setExpandedReplies((prev) => ({ ...prev, [commentId]: nextOpen }));
    if (nextOpen && !isSample && !repliesByComment[commentId]) {
      setLoadingRepliesFor((prev) => ({ ...prev, [commentId]: true }));
      try {
        const list = await fetchProjectCommentReplies(project.id, commentId);
        setRepliesByComment((prev) => ({ ...prev, [commentId]: list }));
      } finally {
        setLoadingRepliesFor((prev) => ({ ...prev, [commentId]: false }));
      }
    }
  };

  const handleOpenReplyForm = (commentId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (replyingToId === commentId) {
      setReplyingToId(null);
      setReplyDraft('');
      return;
    }
    setReplyingToId(commentId);
    setReplyDraft('');
    if (!expandedReplies[commentId]) {
      void toggleReplies(commentId);
    }
  };

  const handlePostReply = async (e: FormEvent, commentId: string) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const text = replyDraft.trim();
    if (!text) return;

    if (isSample) {
      const localReply: ProjectCommentReply = {
        id: `lr-${Date.now()}`,
        userId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Member',
        authorDepartment: profile?.department || 'Student',
        text,
      };
      setRepliesByComment((prev) => ({
        ...prev,
        [commentId]: [...(prev[commentId] || []), localReply],
      }));
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, repliesCount: (c.repliesCount || 0) + 1 } : c
        )
      );
      setExpandedReplies((prev) => ({ ...prev, [commentId]: true }));
      setReplyDraft('');
      setReplyingToId(null);
      showToast('Reply previewed locally.', 'info');
      return;
    }

    if (!user.emailVerified) {
      showToast('Please verify your email address before replying.', 'error');
      return;
    }

    setPostingReply(true);
    try {
      await addProjectCommentReply(
        project.id,
        commentId,
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        profile?.department || 'Student',
        text
      );
      const list = await fetchProjectCommentReplies(project.id, commentId);
      setRepliesByComment((prev) => ({ ...prev, [commentId]: list }));
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, repliesCount: list.length } : c
        )
      );
      setExpandedReplies((prev) => ({ ...prev, [commentId]: true }));
      setReplyDraft('');
      setReplyingToId(null);
      showToast('Reply posted.', 'success');
    } catch {
      showToast('Could not post reply.', 'error');
    } finally {
      setPostingReply(false);
    }
  };

  const handleDeleteReply = async (commentId: string, replyId: string) => {
    if (!user) return;
    if (isSample) {
      setRepliesByComment((prev) => ({
        ...prev,
        [commentId]: (prev[commentId] || []).filter((r) => r.id !== replyId),
      }));
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, repliesCount: Math.max(0, (c.repliesCount || 1) - 1) }
            : c
        )
      );
      showToast('Reply removed from preview.', 'info');
      return;
    }
    try {
      await deleteProjectCommentReply(project.id, commentId, replyId);
      setRepliesByComment((prev) => ({
        ...prev,
        [commentId]: (prev[commentId] || []).filter((r) => r.id !== replyId),
      }));
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, repliesCount: Math.max(0, (c.repliesCount || 1) - 1) }
            : c
        )
      );
      showToast('Reply deleted.', 'info');
    } catch {
      showToast('Could not delete reply.', 'error');
    }
  };

  const gh = safeUrl(project.githubUrl);
  const dm = safeUrl(project.demoUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 navaras-glass overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-8 max-w-3xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <MediaFrame
            assetKey={project.thumbnailKey}
            alt={project.title}
            aspectClass="aspect-[21/9]"
            overlayClassName="absolute inset-0 bg-gradient-to-t from-[#0B1020]/90 via-[#0B1020]/30 to-transparent"
          />
          <button
            onClick={onClose}
            aria-label="Close project details"
            className="btn-icon absolute top-4 right-4 h-9 w-9 bg-[#0B1020]/70 text-white"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-5 left-6 right-6 text-white">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 mb-1.5">
              <span>{project.category}</span>
              <span aria-hidden="true">·</span>
              <span>Led by {project.leaderName}</span>
              {ratingTotals.ratingCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#00D4FF]">
                    <Star className="w-3 h-3 fill-current" />
                    {overallAverage.toFixed(1)} ({ratingTotals.ratingCount})
                  </span>
                </>
              )}
              {project.status !== 'approved' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize text-amber-300">{project.status} review</span>
                </>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{project.title}</h2>
          </div>
        </div>

        <div className="p-6 sm:p-8 max-h-[65vh] overflow-y-auto space-y-7">
          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleLike}
                className={`${liked ? 'btn-accent' : 'btn-secondary'} px-4 py-2 text-xs`}
              >
                <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                <span className="tabular-nums">{likesCount}</span>
              </button>

              <button
                onClick={handleSave}
                className={`${isSaved ? 'btn-accent' : 'btn-secondary'} px-4 py-2 text-xs`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                {isSaved ? 'Saved' : 'Save'}
              </button>

              <button
                onClick={handleShare}
                className="btn-secondary px-4 py-2 text-xs"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>

              {canEdit && onEdit && (
                <button
                  onClick={() => onEdit(project)}
                  className="btn-secondary px-4 py-2 text-xs"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {gh && (
                <a
                  href={gh}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary px-4 py-2 text-xs"
                >
                  <Github className="w-3.5 h-3.5" />
                  Code
                </a>
              )}
              {dm && (
                <a
                  href={dm}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary px-4 py-2 text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Live Demo
                </a>
              )}
            </div>
          </div>

          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
            {project.shortDescription}
          </p>

          {(project.problemStatement || project.proposedSolution) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {project.problemStatement && (
                <div>
                  <h3 className="text-sm font-semibold text-[#0B1020] dark:text-white mb-2">Problem Statement</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{project.problemStatement}</p>
                </div>
              )}
              {project.proposedSolution && (
                <div>
                  <h3 className="text-sm font-semibold text-[#0B1020] dark:text-white mb-2">Proposed Solution</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{project.proposedSolution}</p>
                </div>
              )}
            </div>
          )}

          {/* Unboxed clean metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-sm">
            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Technologies</h4>
              <p className="text-[#0B1020] dark:text-slate-200">
                {project.technologies?.length ? project.technologies.join(' · ') : 'Not specified'}
              </p>
            </div>
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                <Users className="w-3.5 h-3.5" /> Team Members
              </h4>
              <p className="text-[#0B1020] dark:text-slate-200">
                {project.teamMembers?.length ? project.teamMembers.join(', ') : project.leaderName}
              </p>
            </div>
          </div>

          {/* Multi-Criteria Rating Section */}
          <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0B1020] dark:text-white">
                  Peer Evaluation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Score this project on innovation, feasibility, and design.
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="font-mono tabular-nums text-2xl font-bold text-[#0B1020] dark:text-white">
                  {ratingTotals.ratingCount > 0 ? overallAverage.toFixed(1) : '—'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                  / 5 · {ratingTotals.ratingCount} {ratingTotals.ratingCount === 1 ? 'rating' : 'ratings'}
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-y border-slate-200 dark:border-slate-800">
              {CRITERIA.map((c) => {
                const avg =
                  c.key === 'innovation'
                    ? avgInnovation
                    : c.key === 'feasibility'
                    ? avgFeasibility
                    : avgDesign;
                const fillPct = Math.min(100, (avg / 5) * 100);

                return (
                  <div
                    key={c.key}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 sm:w-48">
                      <p className="text-sm font-medium text-[#0B1020] dark:text-white">{c.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.hint}</p>
                    </div>

                    <div className="flex-1 flex items-center gap-3 max-w-[200px] sm:max-w-none">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#7657FF] to-[#00D4FF] transition-all duration-300"
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                        {ratingTotals.ratingCount > 0 ? avg.toFixed(1) : '—'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <StarRow
                        label={c.label}
                        value={draftRating[c.key]}
                        hoverValue={hoverRating[c.key]}
                        onHover={(n) => setHoverRating((prev) => ({ ...prev, [c.key]: n }))}
                        onLeave={() => setHoverRating((prev) => ({ ...prev, [c.key]: 0 }))}
                        onSelect={(n) => setDraftRating((prev) => ({ ...prev, [c.key]: n }))}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {userRating
                  ? `Your rating: Innovation ${userRating.innovation} · Feasibility ${userRating.feasibility} · Design ${userRating.design}`
                  : user
                  ? 'Select a score for all three criteria to submit.'
                  : 'Sign in to submit your evaluation.'}
              </p>
              <button
                type="button"
                onClick={handleSubmitRating}
                disabled={savingRating || (Boolean(user) && !isRatingComplete)}
                className="btn-primary px-5 py-2 text-xs whitespace-nowrap"
              >
                {savingRating
                  ? 'Saving...'
                  : !user
                  ? 'Sign In to Rate'
                  : userRating
                  ? 'Update Rating'
                  : 'Submit Rating'}
              </button>
            </div>
          </section>

          {/* Threaded Comments & Feedback Section */}
          <section className="pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0B1020] dark:text-white">
                <MessageSquare className="w-4 h-4 text-[#7657FF]" />
                Feedback & Discussion ({comments.length})
              </h3>
              {isSample && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Preview mode
                </span>
              )}
            </div>

            <form onSubmit={handleComment} className="space-y-2 mb-6">
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={1000}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={user ? 'Share constructive feedback or ask about architecture...' : 'Sign in to leave feedback...'}
                  className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1020] px-4 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]"
                />
                <button
                  type="submit"
                  disabled={postingComment || (Boolean(user) && !commentText.trim())}
                  className="btn-primary px-5 py-2 text-xs whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  {postingComment ? 'Posting...' : 'Post'}
                </button>
              </div>
              {commentText.length > 800 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-right font-mono tabular-nums">
                  {commentText.length} / 1000
                </p>
              )}
            </form>

            {loadingComments ? (
              <p className="text-xs text-slate-500">Loading feedback...</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No feedback yet. Be the first to share constructive thoughts.
              </p>
            ) : (
              <div className="space-y-4">
                {comments.map((c) => {
                  const replies = repliesByComment[c.id] || [];
                  const isExpanded = Boolean(expandedReplies[c.id]);
                  const replyCount = Math.max(c.repliesCount || 0, replies.length);
                  const canDeleteComment = Boolean(user && (c.userId === user.uid || isAdmin));

                  return (
                    <div
                      key={c.id}
                      className="pb-4 border-b border-slate-100 dark:border-slate-800/70 last:border-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                          {c.userId && rankDir[c.userId] && (
                            <RankMedalCrest
                              tierId={rankDir[c.userId].tierId}
                              divisionLabel={rankDir[c.userId].divisionLabel}
                              stars={rankDir[c.userId].stars}
                              size="xs"
                              interactive={false}
                            />
                          )}
                          <span className="font-semibold text-[#0B1020] dark:text-white">
                            {c.authorName}
                          </span>
                          {c.authorDepartment && (
                            <>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {c.authorDepartment}
                              </span>
                            </>
                          )}
                          {c.createdAt ? (
                            <>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-400">
                                {formatTimestamp(c.createdAt)}
                              </span>
                            </>
                          ) : null}
                        </div>

                        {canDeleteComment && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c)}
                            className="text-slate-400 hover:text-rose-500 transition-colors"
                            aria-label="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-2">
                        {c.text}
                      </p>

                      {/* Comment Actions */}
                      <div className="flex items-center gap-4 text-xs">
                        <button
                          type="button"
                          onClick={() => handleOpenReplyForm(c.id)}
                          className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-[#7657FF] dark:text-slate-400 dark:hover:text-[#00D4FF] transition-colors"
                        >
                          <CornerDownRight className="w-3.5 h-3.5" />
                          {replyingToId === c.id ? 'Cancel Reply' : 'Reply'}
                        </button>

                        {replyCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void toggleReplies(c.id)}
                            className="inline-flex items-center gap-1 font-medium text-[#7657FF] dark:text-[#00D4FF] hover:opacity-80 transition-opacity"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            {isExpanded ? 'Hide' : 'View'} {replyCount}{' '}
                            {replyCount === 1 ? 'reply' : 'replies'}
                          </button>
                        )}
                      </div>

                      {/* Nested Replies Thread */}
                      {isExpanded && (
                        <div className="mt-3 pl-5 sm:pl-6 space-y-3 border-t border-slate-100 dark:border-slate-800/50 pt-3">
                          {loadingRepliesFor[c.id] ? (
                            <p className="text-xs text-slate-500">Loading replies...</p>
                          ) : replies.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">No replies yet.</p>
                          ) : (
                            replies.map((r) => {
                              const canDeleteReply = Boolean(
                                user && (r.userId === user.uid || isAdmin)
                              );
                              return (
                                <div
                                  key={r.id}
                                  className="rounded-xl bg-slate-50 dark:bg-[#0B1020]/70 px-4 py-3"
                                >
                                  <div className="flex items-start justify-between gap-2 mb-1">
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <span className="font-semibold text-[#0B1020] dark:text-white">
                                        {r.authorName}
                                      </span>
                                      {r.authorDepartment && (
                                        <>
                                          <span className="text-slate-400">·</span>
                                          <span className="text-slate-500 dark:text-slate-400">
                                            {r.authorDepartment}
                                          </span>
                                        </>
                                      )}
                                      {r.createdAt ? (
                                        <>
                                          <span className="text-slate-400">·</span>
                                          <span className="text-slate-400">
                                            {formatTimestamp(r.createdAt)}
                                          </span>
                                        </>
                                      ) : null}
                                    </div>
                                    {canDeleteReply && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteReply(c.id, r.id)}
                                        className="text-slate-400 hover:text-rose-500 transition-colors"
                                        aria-label="Delete reply"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {r.text}
                                  </p>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* Inline Reply Composer */}
                      {replyingToId === c.id && (
                        <form
                          onSubmit={(e) => handlePostReply(e, c.id)}
                          className="mt-3 pl-5 sm:pl-6 flex gap-2"
                        >
                          <input
                            type="text"
                            autoFocus
                            maxLength={1000}
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={`Reply to ${c.authorName}...`}
                            className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1020] px-4 py-2 text-xs text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]"
                          />
                          <button
                            type="submit"
                            disabled={postingReply || !replyDraft.trim()}
                            className="btn-accent px-4 py-2 text-xs whitespace-nowrap"
                          >
                            <Send className="w-3 h-3" />
                            {postingReply ? 'Sending...' : 'Reply'}
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
