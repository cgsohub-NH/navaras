import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Github,
  Linkedin,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAppearance } from '../contexts/AppearanceContext';
import { useToast } from '../contexts/ToastContext';
import { RoleBadge } from '../components/RoleBadge';
import { INTEREST_GROUPS, safeUrl, SAMPLE_MEMBERS } from '../lib/constants';
import {
  addDiscussionReply,
  createDiscussion,
  fetchAnnouncements,
  fetchDiscussionReplies,
  fetchDiscussions,
  fetchPublicMembers,
  sendConnectionRequest,
} from '../lib/firestoreService';
import { formatTimestamp } from '../lib/validation';
import type { Announcement, DiscussionPost, DiscussionReply, UserProfile } from '../types';

interface CommunityPageProps {
  onRequireAuth: () => void;
}

export function CommunityPage({ onRequireAuth }: CommunityPageProps) {
  const { user, profile } = useAuth();
  const { getRoleForUid } = useAppearance();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'members' | 'discussions' | 'announcements' | 'groups'>('members');
  const [members, setMembers] = useState<UserProfile[]>(SAMPLE_MEMBERS);
  const [membersAreSample, setMembersAreSample] = useState(true);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [discussions, setDiscussions] = useState<DiscussionPost[]>([]);
  const [discIsSample, setDiscIsSample] = useState(true);

  const [search, setSearch] = useState('');
  const [newPostOpen, setNewPostOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postTopic, setPostTopic] = useState('Collaboration');
  const [postBody, setPostBody] = useState('');
  const [posting, setPosting] = useState(false);

  const [activePost, setActivePost] = useState<DiscussionPost | null>(null);
  const [replies, setReplies] = useState<DiscussionReply[]>([]);
  const [replyText, setReplyText] = useState('');

  const [connectTarget, setConnectTarget] = useState<UserProfile | null>(null);
  const [connectMsg, setConnectMsg] = useState('');
  const [sendingConn, setSendingConn] = useState(false);

  const [joinedGroups, setJoinedGroups] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('navaras-groups') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    fetchPublicMembers().then((res) => {
      if (res.length > 0) {
        setMembers(res);
        setMembersAreSample(false);
      } else {
        setMembers(SAMPLE_MEMBERS);
        setMembersAreSample(true);
      }
    });
    fetchAnnouncements().then((res) => setAnnouncements(res.items));
    fetchDiscussions().then((res) => {
      setDiscussions(res.items);
      setDiscIsSample(res.isSample);
    });
  }, []);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) =>
      `${m.displayName} ${m.department || ''} ${(m.skills || []).join(' ')} ${(m.interests || []).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [members, search]);

  const handleOpenPost = async (post: DiscussionPost) => {
    setActivePost(post);
    if (discIsSample) {
      setReplies([
        {
          id: 'sr1',
          authorId: 'sample',
          authorName: 'Rohan Kulkarni',
          text: 'Happy to share our enclosure notes and wiring diagram at Thursday’s studio session.',
        },
      ]);
      return;
    }
    const list = await fetchDiscussionReplies(post.id);
    setReplies(list);
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before starting discussions.', 'error');
      return;
    }
    setPosting(true);
    try {
      await createDiscussion({
        title: postTitle,
        body: postBody,
        topic: postTopic,
        authorId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Member',
        authorDepartment: profile?.department || 'Student',
      });
      setPostTitle('');
      setPostBody('');
      setNewPostOpen(false);
      const refreshed = await fetchDiscussions();
      setDiscussions(refreshed.items);
      setDiscIsSample(refreshed.isSample);
      showToast('Discussion posted to the community.', 'success');
    } catch {
      showToast('Could not create discussion.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!activePost || !replyText.trim()) return;
    if (discIsSample) {
      setReplies((prev) => [
        ...prev,
        { id: `lr-${Date.now()}`, authorId: user.uid, authorName: profile?.displayName || 'You', text: replyText.trim() },
      ]);
      setReplyText('');
      showToast('Reply added in preview mode.', 'info');
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before replying.', 'error');
      return;
    }
    try {
      await addDiscussionReply(activePost.id, user.uid, profile?.displayName || user.displayName || 'Member', replyText.trim());
      setReplyText('');
      setReplies(await fetchDiscussionReplies(activePost.id));
      const refreshed = await fetchDiscussions();
      setDiscussions(refreshed.items);
      showToast('Reply posted.', 'success');
    } catch {
      showToast('Could not post reply.', 'error');
    }
  };

  const handleSendConnection = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !connectTarget) return;
    if (membersAreSample) {
      setConnectTarget(null);
      setConnectMsg('');
      showToast(`Preview connection note sent to ${connectTarget.displayName}.`, 'info');
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address first.', 'error');
      return;
    }
    setSendingConn(true);
    try {
      await sendConnectionRequest(
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        connectTarget.uid,
        connectTarget.displayName,
        connectMsg.trim()
      );
      setConnectTarget(null);
      setConnectMsg('');
      showToast(`Connection request sent to ${connectTarget.displayName}.`, 'success');
    } catch {
      showToast('Could not send connection request.', 'error');
    } finally {
      setSendingConn(false);
    }
  };

  const toggleGroup = (name: string) => {
    const next = joinedGroups.includes(name)
      ? joinedGroups.filter((g) => g !== name)
      : [...joinedGroups, name];
    setJoinedGroups(next);
    localStorage.setItem('navaras-groups', JSON.stringify(next));
    showToast(
      next.includes(name) ? `Joined ${name}.` : `Left ${name}.`,
      'success'
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#7657FF] dark:text-[#00D4FF] mb-2">Community</p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0B1020] dark:text-white mb-3">
            Connect with fellow innovators
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Discover public student profiles, join collaboration threads, read campus announcements, and find an interest group.
          </p>
        </div>

        {tab === 'discussions' && (
          <button
            onClick={() => (user ? setNewPostOpen(true) : onRequireAuth())}
            className="btn-primary px-5 py-2.5 text-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Discussion
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'members', label: 'Members', icon: Users },
            { id: 'discussions', label: 'Discussions', icon: MessageSquare },
            { id: 'announcements', label: 'Announcements', icon: Megaphone },
            { id: 'groups', label: 'Interest Groups', icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as typeof tab)}
                data-active={tab === item.id ? 'true' : 'false'}
                className="btn-chip px-3.5 py-1.5 text-xs whitespace-nowrap"
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'members' && (
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, skill, dept..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] pl-9 pr-3.5 py-2 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
            />
          </div>
        )}
      </div>

      {/* Tab Content */}
      {tab === 'members' && (
        <div className="space-y-4">
          {membersAreSample && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing sample member profiles. Sign up and keep your profile public in your dashboard to appear here.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredMembers.map((m) => (
              <div
                key={m.uid}
                className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-center gap-3.5 mb-4">
                    <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-[#7657FF] to-[#00D4FF] flex items-center justify-center text-sm font-bold text-white shrink-0">
                      {m.initials || m.displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-[#0B1020] dark:text-white truncate">{m.displayName}</h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {m.department || 'Campus Member'}{m.yearOfStudy ? ` · ${m.yearOfStudy}` : ''}
                      </p>
                      <div className="mt-1">
                        <RoleBadge roleKey={getRoleForUid(m.uid)} compact />
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4 line-clamp-3">
                    {m.bio || 'Exploring interdisciplinary technology and collaboration at NAVARAS.'}
                  </p>
                  {m.skills && m.skills.length > 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-5 line-clamp-1">
                      {m.skills.slice(0, 4).join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    {safeUrl(m.github) && (
                      <a href={safeUrl(m.github)} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-[#0B1020] dark:hover:text-white" aria-label="GitHub">
                        <Github className="w-4 h-4" />
                      </a>
                    )}
                    {safeUrl(m.linkedin) && (
                      <a href={safeUrl(m.linkedin)} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-[#0B1020] dark:hover:text-white" aria-label="LinkedIn">
                        <Linkedin className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                  {user?.uid !== m.uid && (
                    <button
                      onClick={() => (user ? setConnectTarget(m) : onRequireAuth())}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7657FF] dark:text-[#00D4FF] hover:opacity-80"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Connect
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'discussions' && (
        <div className="space-y-4">
          {discussions.map((post) => (
            <button
              key={post.id}
              onClick={() => handleOpenPost(post)}
              className="w-full text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-6 hover:border-[#7657FF]/45 transition-colors"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>{post.topic}</span>
                <span aria-hidden="true">·</span>
                <span>{post.authorName}</span>
                <RoleBadge roleKey={getRoleForUid(post.authorId)} compact />
                {post.authorDepartment && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{post.authorDepartment}</span>
                  </>
                )}
              </div>
              <h2 className="text-lg font-semibold text-[#0B1020] dark:text-white mb-2">{post.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mb-4">{post.body}</p>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7657FF] dark:text-[#00D4FF] font-mono tabular-nums">
                <MessageSquare className="w-3.5 h-3.5" />
                {post.repliesCount} {post.repliesCount === 1 ? 'reply' : 'replies'}
              </p>
            </button>
          ))}
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-4">
          {announcements.map((a) => (
            <article
              key={a.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-6 sm:p-7"
            >
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>{a.category}</span>
                <span aria-hidden="true">·</span>
                <span>{a.authorName}</span>
                {a.pinned && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#7657FF] dark:text-[#00D4FF] font-medium">Pinned</span>
                  </>
                )}
                {a.createdAt ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimestamp(a.createdAt)}</span>
                  </>
                ) : null}
              </div>
              <h2 className="text-lg font-semibold text-[#0B1020] dark:text-white mb-2">{a.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{a.content}</p>
            </article>
          ))}
        </div>
      )}

      {tab === 'groups' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {INTEREST_GROUPS.map((g) => {
            const joined = joinedGroups.includes(g.name);
            return (
              <div
                key={g.name}
                className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span>{g.cadence}</span>
                    <span className="font-mono tabular-nums">{g.members + (joined ? 1 : 0)} members</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#0B1020] dark:text-white mb-2">{g.name}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-5">{g.focus}</p>
                </div>
                <button
                  onClick={() => toggleGroup(g.name)}
                  className={`w-fit ${joined ? 'btn-secondary' : 'btn-accent'} px-4 py-2 text-xs`}
                >
                  {joined ? 'Leave Group' : 'Join Group'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* New Discussion Modal */}
      {newPostOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 navaras-glass" onClick={() => setNewPostOpen(false)}>
          <div className="max-w-lg w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#0B1020] dark:text-white">Start a Discussion</h3>
              <button onClick={() => setNewPostOpen(false)} className="btn-icon h-8 w-8" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Title</label>
                <input
                  required
                  minLength={3}
                  maxLength={160}
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2 text-sm text-[#0B1020] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Topic</label>
                <select
                  value={postTopic}
                  onChange={(e) => setPostTopic(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2 text-sm text-[#0B1020] dark:text-white"
                >
                  <option>Collaboration</option>
                  <option>AI & ML</option>
                  <option>Hardware & Robotics</option>
                  <option>Entrepreneurship</option>
                  <option>Design</option>
                  <option>General</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Details</label>
                <textarea
                  required
                  rows={4}
                  minLength={5}
                  maxLength={2000}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2 text-sm text-[#0B1020] dark:text-white"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setNewPostOpen(false)} className="btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" disabled={posting} className="btn-primary px-5 py-2 text-xs">
                  {posting ? 'Posting...' : 'Publish Thread'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Active Discussion Modal */}
      {activePost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 navaras-glass" onClick={() => setActivePost(null)}>
          <div className="max-w-xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-6 sm:p-7 shadow-2xl max-h-[82vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{activePost.topic} · {activePost.authorName}</p>
                <h3 className="text-xl font-bold text-[#0B1020] dark:text-white">{activePost.title}</h3>
              </div>
              <button onClick={() => setActivePost(null)} className="btn-icon h-8 w-8 shrink-0" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pb-5 border-b border-slate-200 dark:border-slate-800">{activePost.body}</p>

            <div className="py-4 space-y-3">
              {replies.map((r) => (
                <div key={r.id} className="border-b border-slate-100 dark:border-slate-800/70 pb-3 last:border-0">
                  <p className="text-xs font-semibold text-[#0B1020] dark:text-white mb-0.5">{r.authorName}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{r.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleReply} className="flex gap-2 pt-2">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={user ? 'Write a reply...' : 'Sign in to reply...'}
                className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1020] px-4 py-2 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]"
              />
              <button type="submit" className="btn-accent px-4 py-2 text-xs whitespace-nowrap">
                <Send className="w-3.5 h-3.5" /> Reply
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Connect Request Modal */}
      {connectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 navaras-glass" onClick={() => setConnectTarget(null)}>
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-[#0B1020] dark:text-white">Connect with {connectTarget.displayName}</h3>
              <button onClick={() => setConnectTarget(null)} className="btn-icon h-8 w-8" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSendConnection} className="space-y-4">
              <textarea
                rows={3}
                maxLength={400}
                value={connectMsg}
                onChange={(e) => setConnectMsg(e.target.value)}
                placeholder="Introduce yourself or mention a project you want to collaborate on..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setConnectTarget(null)} className="btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" disabled={sendingConn} className="btn-primary px-5 py-2 text-xs">
                  {sendingConn ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
