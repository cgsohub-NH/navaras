import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  MessageSquare,
  Plus,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import {
  createTeam,
  fetchMyTeams,
  fetchPlatformMeta,
  fetchPublicTeams,
  fetchTeamMessages,
  requestJoinTeam,
  sendTeamMessage,
  updateTeamMemberStatus,
  type StudentTeamDTO,
  type TeamMessageDTO,
} from '../lib/platformClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { PageRoute } from '../types';

export function TeamsPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'discover' | 'mine'>('discover');
  const [teams, setTeams] = useState<StudentTeamDTO[]>([]);
  const [myTeams, setMyTeams] = useState<StudentTeamDTO[]>([]);
  const [categories, setCategories] = useState<string[]>(['AI & ML', 'AgriTech', 'HealthTech', 'Clean Energy', 'FinTech', 'EdTech', 'Web & Mobile']);
  const [search, setSearch] = useState('');
  const [domain, setDomain] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [newDomain, setNewDomain] = useState('AI & ML');
  const [maxMembers, setMaxMembers] = useState(5);
  const [skillsCsv, setSkillsCsv] = useState('');
  const [creating, setCreating] = useState(false);

  const [activeJoinTeam, setActiveJoinTeam] = useState<StudentTeamDTO | null>(null);
  const [joinRole, setJoinRole] = useState('Developer');
  const [joinMessage, setJoinMessage] = useState('');

  const [chatTeam, setChatTeam] = useState<StudentTeamDTO | null>(null);
  const [messages, setMessages] = useState<TeamMessageDTO[]>([]);
  const [draftMsg, setDraftMsg] = useState('');

  const loadDiscover = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchPublicTeams({ search, domain, status: 'all', page });
      setTeams(res.items);
      setTotalPages(res.totalPages);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load teams.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, domain, page, showToast]);

  const loadMine = useCallback(async () => {
    if (!user) {
      setMyTeams([]);
      return;
    }
    try {
      const list = await fetchMyTeams();
      setMyTeams(list);
    } catch {
      setMyTeams([]);
    }
  }, [user]);

  useEffect(() => {
    fetchPlatformMeta().then((m) => {
      if (m.categories.length) setCategories(m.categories);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    loadDiscover();
  }, [loadDiscover]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const openChat = async (team: StudentTeamDTO) => {
    setChatTeam(team);
    try {
      const msgs = await fetchTeamMessages(team.id);
      setMessages(msgs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Join this team to view messages.', 'error');
      setChatTeam(null);
    }
  };

  const handleSendMsg = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatTeam || !draftMsg.trim()) return;
    try {
      const sent = await sendTeamMessage(chatTeam.id, draftMsg.trim());
      setMessages((prev) => [...prev, sent]);
      setDraftMsg('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message.', 'error');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('/auth');
      return;
    }
    setCreating(true);
    try {
      await createTeam({
        name,
        description,
        domain: newDomain,
        maxMembers,
        lookingForSkills: skillsCsv.split(',').map((s) => s.trim()).filter(Boolean),
      });
      showToast('Team created! You earned the Team Builder badge.', 'success');
      setCreateOpen(false);
      setName('');
      setDescription('');
      setSkillsCsv('');
      setTab('mine');
      await Promise.all([loadDiscover(), loadMine()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create team.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !activeJoinTeam) return;
    try {
      await requestJoinTeam(activeJoinTeam.id, { roleInTeam: joinRole, message: joinMessage });
      showToast('Join request sent to the team lead!', 'success');
      setActiveJoinTeam(null);
      setJoinMessage('');
      await loadMine();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send join request.', 'error');
    }
  };

  const handleMemberDecision = async (teamId: number, memberId: number, status: 'accepted' | 'rejected') => {
    try {
      await updateTeamMemberStatus(teamId, memberId, status);
      showToast(status === 'accepted' ? 'Member accepted!' : 'Request declined.', 'success');
      await Promise.all([loadMine(), loadDiscover()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#080B16]/90 px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]/50';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#FF9933]">
            Collaboration Hub
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white mt-1">
            Student Team Formation &amp; Workspace
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Discover builders across partner colleges in India, form multidisciplinary hackathon or startup squads, manage join requests, and collaborate inside private team channels.
          </p>
        </div>
        <button
          onClick={() => {
            if (!user) {
              showToast('Sign in to create a team.', 'info');
              onNavigate('/auth');
              return;
            }
            setCreateOpen(true);
          }}
          className="btn-navaras btn-navaras-saffron px-5 py-3 text-sm"
        >
          <Plus className="w-4 h-4" />
          Form a New Team
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-1">
          <button
            onClick={() => setTab('discover')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'discover' ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Discover Teams
          </button>
          <button
            onClick={() => setTab('mine')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'mine' ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            My Teams ({myTeams.length})
          </button>
        </div>

        {tab === 'discover' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-[#080B16]/85 pl-9 pr-3 py-2 text-xs text-[#080B16] dark:text-white"
                placeholder="Search teams or colleges..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-[#080B16]/85 px-3 py-2 text-xs text-[#080B16] dark:text-white"
              value={domain}
              onChange={(e) => {
                setDomain(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Domains</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Create Team Form */}
      {createOpen && (
        <form onSubmit={handleCreate} className="rounded-2xl navaras-flag-card border border-[#FF9933]/50 p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">Create a Student Innovation Team</h3>
            <button type="button" onClick={() => setCreateOpen(false)}><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Team Name *</label>
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. BharatAgri AI" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Domain</label>
              <select className={inputCls} value={newDomain} onChange={(e) => setNewDomain(e.target.value)}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Max Members (2–12)</label>
              <input type="number" min={2} max={12} className={inputCls} value={maxMembers} onChange={(e) => setMaxMembers(Number(e.target.value))} />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">Mission &amp; What You Are Building</label>
              <textarea className={inputCls} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the problem you're tackling and ideal teammates..." />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">Skills Needed (comma separated)</label>
              <input className={inputCls} value={skillsCsv} onChange={(e) => setSkillsCsv(e.target.value)} placeholder="UI/UX, Flutter, ML, Embedded C" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={creating} className="btn-navaras btn-navaras-primary px-5 py-2 text-xs">{creating ? 'Creating...' : 'Create Team'}</button>
          </div>
        </form>
      )}

      {/* Discover Tab */}
      {tab === 'discover' ? (
        loading ? (
          <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-500">Loading active student teams...</div>
        ) : teams.length === 0 ? (
          <div className="rounded-2xl navaras-flag-card border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-[#080B16] dark:text-white">No teams found yet</p>
            <p className="text-xs text-slate-500">Be the first to form a team and recruit innovators from across India!</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div key={t.id} className="rounded-2xl navaras-flag-card navaras-card-interactive border border-white/75 dark:border-slate-700/70 p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-slate-500">{t.teamCode} · {t.domain}</span>
                      <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">{t.name}</h3>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${t.status === 'open' ? 'bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{t.description || 'Collaborative student innovation squad.'}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Lead: <strong className="text-[#080B16] dark:text-white">{t.creatorName}</strong>
                    {t.collegeName ? ` · ${t.collegeName}` : ''}
                  </p>
                  {t.lookingForSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {t.lookingForSkills.map((sk) => (
                        <span key={sk} className="px-2 py-0.5 rounded-md bg-[#000080]/10 dark:bg-[#FF9933]/15 text-[11px] font-semibold text-[#000080] dark:text-[#FF9933]">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      {t.acceptedCount || 0} / {t.maxMembers} members
                    </span>
                    <button
                      disabled={t.status !== 'open'}
                      onClick={() => {
                        if (!user) {
                          showToast('Sign in to join teams.', 'info');
                          onNavigate('/auth');
                          return;
                        }
                        setActiveJoinTeam(t);
                      }}
                      className="btn-navaras btn-navaras-primary px-3.5 py-1.5 text-xs disabled:opacity-50"
                    >
                      Request to Join
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="flex justify-center gap-2 pt-2">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-navaras btn-navaras-outline px-3 py-1.5 text-xs disabled:opacity-50">Prev</button>
                <span className="px-3 py-1.5 text-xs font-semibold">Page {page} of {totalPages}</span>
                <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-navaras btn-navaras-outline px-3 py-1.5 text-xs disabled:opacity-50">Next</button>
              </div>
            )}
          </>
        )
      ) : !user ? (
        <div className="rounded-2xl navaras-flag-card p-10 text-center space-y-3">
          <p className="text-sm font-semibold">Sign in to manage your teams and collaboration messages.</p>
          <button onClick={() => onNavigate('/auth')} className="btn-navaras btn-navaras-primary px-5 py-2.5 text-xs">Sign In</button>
        </div>
      ) : myTeams.length === 0 ? (
        <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-500">
          You have not joined or created any teams yet. Browse the Discover tab or form your own squad!
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {myTeams.map((t) => (
            <div key={t.id} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] text-slate-500">{t.teamCode} · {t.domain}</span>
                  <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">{t.name}</h3>
                </div>
                <button onClick={() => openChat(t)} className="btn-navaras btn-navaras-green px-3.5 py-1.5 text-xs">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Team Board
                </button>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Roster &amp; Requests</p>
                {(t.members || []).map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/65 dark:bg-[#080B16]/55 border border-slate-200/70 dark:border-slate-700/70 px-3 py-2 text-xs">
                    <div>
                      <span className="font-bold text-[#080B16] dark:text-white">{m.userName}</span>
                      <span className="text-slate-500 ml-2">{m.roleInTeam}</span>
                      {m.message && <p className="text-[11px] text-slate-500 italic mt-0.5">&ldquo;{m.message}&rdquo;</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {t.isCreator && m.status === 'requested' ? (
                        <>
                          <button onClick={() => handleMemberDecision(t.id, m.id, 'accepted')} className="inline-flex items-center gap-1 rounded-lg bg-[#138808] text-white px-2.5 py-1 text-[11px] font-bold">
                            <Check className="w-3 h-3" /> Accept
                          </button>
                          <button onClick={() => handleMemberDecision(t.id, m.id, 'rejected')} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 text-white px-2.5 py-1 text-[11px] font-bold">
                            <X className="w-3 h-3" /> Decline
                          </button>
                        </>
                      ) : (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${m.status === 'accepted' ? 'bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'}`}>
                          {m.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Join Request Modal */}
      {activeJoinTeam && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleJoin} className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1326] border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">Join {activeJoinTeam.name}</h3>
              <button type="button" onClick={() => setActiveJoinTeam(null)}><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Your Preferred Role</label>
              <input className={inputCls} value={joinRole} onChange={(e) => setJoinRole(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Short Note to Team Lead</label>
              <textarea className={inputCls} rows={3} value={joinMessage} onChange={(e) => setJoinMessage(e.target.value)} placeholder="Share relevant skills or past builds..." />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveJoinTeam(null)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-navaras btn-navaras-primary px-5 py-2 text-xs">Send Request</button>
            </div>
          </form>
        </div>
      )}

      {/* Team Collaboration Board Modal */}
      {chatTeam && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0D1326] border border-slate-200 dark:border-slate-700 flex flex-col max-h-[82vh] shadow-2xl">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#080B16] dark:text-white">{chatTeam.name} · Collaboration Board</h3>
                <p className="text-xs text-slate-500">Private workspace for accepted team members</p>
              </div>
              <button onClick={() => setChatTeam(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-8">No messages yet. Kick off your build plan!</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`rounded-xl p-3 text-xs ${m.authorUid === user?.uid ? 'bg-[#000080]/10 dark:bg-[#FF9933]/15 ml-8' : 'bg-slate-100 dark:bg-[#080B16]/70 mr-8'}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-[#080B16] dark:text-white">{m.authorName}</span>
                      <span className="text-[10px] text-slate-500">{new Date(m.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendMsg} className="p-3 border-t border-slate-200 dark:border-slate-700 flex gap-2">
              <input className={inputCls} value={draftMsg} onChange={(e) => setDraftMsg(e.target.value)} placeholder="Share an update, link, or milestone..." />
              <button type="submit" className="btn-navaras btn-navaras-primary px-4 py-2 text-xs shrink-0">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
