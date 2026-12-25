import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  Plus,
  Search,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  createCommunityGroup,
  fetchCommunityGroups,
  fetchDirectMessages,
  fetchEcosystemMeta,
  fetchFollowingUids,
  fetchNetworkPeople,
  joinCommunityGroup,
  sendDirectMessage,
  toggleFollowUser,
  type CommunityGroupDTO,
  type DirectMessageDTO,
  type NetworkPersonDTO,
  type PersonaDTO,
} from '../lib/ecosystemClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { PageRoute } from '../types';

export function NetworkPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'people' | 'groups'>('people');
  const [personas, setPersonas] = useState<PersonaDTO[]>([]);
  const [people, setPeople] = useState<NetworkPersonDTO[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [groups, setGroups] = useState<CommunityGroupDTO[]>([]);
  const [personaFilter, setPersonaFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [gName, setGName] = useState('');
  const [gCat, setGCat] = useState('Innovation');
  const [gDesc, setGDesc] = useState('');

  const [dmPeer, setDmPeer] = useState<NetworkPersonDTO | null>(null);
  const [messages, setMessages] = useState<DirectMessageDTO[]>([]);
  const [draft, setDraft] = useState('');

  const load = useCallback(async () => {
    try {
      const [meta, ppl, grps] = await Promise.all([
        fetchEcosystemMeta().catch(() => ({ personas: [] })),
        fetchNetworkPeople(personaFilter, search),
        fetchCommunityGroups(),
      ]);
      setPersonas(meta.personas);
      setPeople(ppl);
      setGroups(grps);
      if (user) {
        const uids = await fetchFollowingUids().catch(() => []);
        setFollowing(new Set(uids));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load network.', 'error');
    }
  }, [personaFilter, search, user, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFollow = async (targetUid: string) => {
    if (!user) {
      showToast('Sign in to follow members.', 'info');
      onNavigate('/auth');
      return;
    }
    try {
      const res = await toggleFollowUser(targetUid);
      setFollowing((prev) => {
        const next = new Set(prev);
        if (res.following) next.add(targetUid);
        else next.delete(targetUid);
        return next;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createCommunityGroup({ name: gName, category: gCat, description: gDesc });
      showToast('Group created!', 'success');
      setCreateGroupOpen(false);
      setGName('');
      setGDesc('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create group.', 'error');
    }
  };

  const handleJoinGroup = async (id: number) => {
    if (!user) {
      onNavigate('/auth');
      return;
    }
    try {
      await joinCommunityGroup(id);
      showToast('Joined group!', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to join.', 'error');
    }
  };

  const openDm = async (person: NetworkPersonDTO) => {
    if (!user) {
      showToast('Sign in to send private messages.', 'info');
      onNavigate('/auth');
      return;
    }
    setDmPeer(person);
    try {
      const msgs = await fetchDirectMessages(person.uid);
      setMessages(msgs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open messages.', 'error');
    }
  };

  const handleSendDm = async (e: FormEvent) => {
    e.preventDefault();
    if (!dmPeer || !draft.trim()) return;
    try {
      const sent = await sendDirectMessage(dmPeer.uid, draft.trim());
      setMessages((prev) => [...prev, sent]);
      setDraft('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3.5 py-2 text-xs text-[#080B16] dark:text-white';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#FF9933]">Pillar 04 · Networking &amp; Community</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white mt-1">
            Connect, Follow, Find Mentors &amp; Message
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Build real professional relationships across students, educators, freelancers, entrepreneurs, researchers, and business owners.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onNavigate('/teams')} className="btn-navaras btn-navaras-outline px-4 py-2.5 text-xs">
            Team Formation
          </button>
          <button
            onClick={() => {
              if (!user) return onNavigate('/auth');
              setCreateGroupOpen(true);
            }}
            className="btn-navaras btn-navaras-primary px-5 py-2.5 text-xs"
          >
            <Plus className="w-4 h-4" /> Create Group
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-1">
          <button onClick={() => setTab('people')} className={`rounded-lg px-4 py-2 text-xs font-bold ${tab === 'people' ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : ''}`}>
            People &amp; Mentors ({people.length})
          </button>
          <button onClick={() => setTab('groups')} className={`rounded-lg px-4 py-2 text-xs font-bold ${tab === 'groups' ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : ''}`}>
            Interest Groups ({groups.length})
          </button>
        </div>

        {tab === 'people' && (
          <div className="flex flex-wrap gap-2">
            <select value={personaFilter} onChange={(e) => setPersonaFilter(e.target.value)} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3 py-2 text-xs">
              <option value="all">All Roles</option>
              {personas.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people..." className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] pl-9 pr-3 py-2 text-xs" />
            </div>
          </div>
        )}
      </div>

      {createGroupOpen && (
        <form onSubmit={handleCreateGroup} className="rounded-2xl navaras-flag-card border border-[#FF9933]/50 p-6 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Create Community Group</h3>
            <button type="button" onClick={() => setCreateGroupOpen(false)}><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input className={inputCls} value={gName} onChange={(e) => setGName(e.target.value)} required placeholder="Group Name" />
            <input className={inputCls} value={gCat} onChange={(e) => setGCat(e.target.value)} placeholder="Category (e.g. AI, Startups, Careers)" />
            <textarea rows={2} className={`${inputCls} md:col-span-2`} value={gDesc} onChange={(e) => setGDesc(e.target.value)} placeholder="What will this group collaborate on?" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateGroupOpen(false)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="btn-navaras btn-navaras-primary px-5 py-2 text-xs">Create Group</button>
          </div>
        </form>
      )}

      {tab === 'people' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {people.map((p) => {
            const isSelf = user?.uid === p.uid;
            const isFollowing = following.has(p.uid);
            return (
              <div key={p.uid} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 flex flex-col gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display text-base font-bold text-[#080B16] dark:text-white truncate">{p.displayName}</h3>
                    {p.verified && <CheckCircle2 className="w-4 h-4 text-[#138808] dark:text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">{p.persona.replace(/_/g, ' ')}</p>
                  {p.headline && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{p.headline}</p>}
                  <p className="text-[11px] text-slate-500 mt-0.5">{[p.collegeName, p.state].filter(Boolean).join(' · ') || 'NAVARAS Member'}</p>
                </div>
                {p.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {p.skills.slice(0, 4).map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-slate-100/90 dark:bg-white/10 text-[10px] font-semibold">{s}</span>
                    ))}
                  </div>
                )}
                {!isSelf && (
                  <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex gap-2">
                    <button onClick={() => handleFollow(p.uid)} className={`flex-1 inline-flex items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${isFollowing ? 'bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]'}`}>
                      <UserPlus className="w-3.5 h-3.5" /> {isFollowing ? 'Following' : 'Follow'}
                    </button>
                    <button onClick={() => openDm(p)} className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-xs font-bold">
                      <MessageSquare className="w-3.5 h-3.5" /> Message
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.map((g) => (
            <div key={g.id} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 flex flex-col gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#138808] dark:text-emerald-400">{g.category}</span>
                <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white mt-0.5">{g.name}</h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{g.description}</p>
              <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
                <span className="text-xs text-slate-500 inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {g.membersCount} members</span>
                <button onClick={() => handleJoinGroup(g.id)} className="btn-navaras btn-navaras-green px-3.5 py-1.5 text-xs">Join Group</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {dmPeer && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0D1326] border border-slate-200 dark:border-slate-700 flex flex-col max-h-[80vh] shadow-2xl">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">{dmPeer.displayName}</h3>
                <p className="text-[11px] text-slate-500">Private 1:1 Direct Message</p>
              </div>
              <button onClick={() => setDmPeer(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-8">Start the conversation with {dmPeer.displayName}.</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`rounded-xl p-3 text-xs ${m.senderUid === user?.uid ? 'bg-[#000080]/10 dark:bg-[#FF9933]/15 ml-8' : 'bg-slate-100 dark:bg-[#080B16]/70 mr-8'}`}>
                    <p className="font-bold mb-0.5">{m.senderName}</p>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendDm} className="p-3 border-t border-slate-200 dark:border-slate-700 flex gap-2">
              <input className={inputCls} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a message..." />
              <button type="submit" className="btn-navaras btn-navaras-primary px-4 py-2 text-xs shrink-0"><Send className="w-4 h-4" /></button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
