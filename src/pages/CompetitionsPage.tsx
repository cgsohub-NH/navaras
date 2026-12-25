import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Calendar, Send, Sparkles, Trophy, Users, X } from 'lucide-react';
import { fetchCompetitions, submitCompetitionEntry, type CompetitionDTO } from '../lib/ecosystemClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { RankMedalCrest } from '../components/ranks/RankMedalCrest';
import type { PageRoute } from '../types';

export function CompetitionsPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [competitions, setCompetitions] = useState<CompetitionDTO[]>([]);
  const [active, setActive] = useState<CompetitionDTO | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [url, setUrl] = useState('');

  const load = useCallback(async () => {
    try {
      setCompetitions(await fetchCompetitions());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load competitions.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleEnter = async (e: FormEvent) => {
    e.preventDefault();
    if (!active) return;
    try {
      await submitCompetitionEntry(active.id, { title, summary, submissionUrl: url });
      showToast('Competition entry submitted!', 'success');
      setActive(null);
      setTitle('');
      setSummary('');
      setUrl('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3.5 py-2 text-xs text-[#080B16] dark:text-white';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#FF9933]">Pillar 05 · Creativity &amp; Innovation</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white mt-1">
            Innovation Challenges &amp; Competitions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Compete in national hackathons, research challenges, and sponsored product sprints to win prizes, mentorship, and verified recognition.
          </p>
        </div>
        <button onClick={() => onNavigate('/teams')} className="btn-navaras btn-navaras-outline px-5 py-2.5 text-xs">
          Find Teammates
        </button>
      </div>

      {/* Competition Rank Recognition Banner */}
      <div className="rounded-3xl border border-white/15 bg-[#080E20]/92 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-2xl">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#06B6D4]">
            Championship Recognition Tiers
          </p>
          <h2 className="text-xl font-bold text-white">
            Win Competitions. Advance Your 3D Rank Medal.
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Verified competition wins and top-5 placements count directly on your student profile card and accelerate your climb toward Master and Grand Master status.
          </p>
        </div>
        <div className="flex items-center justify-center gap-4 sm:gap-7 shrink-0">
          <RankMedalCrest tierId="heroic" stars={25} size="sm" showLabel floating />
          <RankMedalCrest tierId="master" stars={50} size="sm" showLabel floating />
          <RankMedalCrest tierId="grand_master" stars={100} size="md" showLabel floating />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {competitions.map((c) => (
          <div key={c.id} className="rounded-2xl navaras-flag-card navaras-card-interactive border border-white/75 dark:border-slate-700/70 p-6 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#000080] dark:text-[#FF9933]">{c.category}</span>
                  {c.isSponsored && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF9933]/20 text-[#9a4d00] dark:text-[#FF9933] text-[10px] font-bold">
                      <Sparkles className="w-3 h-3" /> Sponsored
                    </span>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold text-[#080B16] dark:text-white mt-1">{c.title}</h3>
                <p className="text-xs text-slate-500">By {c.organizer}</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300 text-[10px] font-bold uppercase">
                {c.status}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{c.description}</p>
            <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
              {c.prizeLabel && <span className="inline-flex items-center gap-1 text-[#FF9933]"><Trophy className="w-3.5 h-3.5" /> {c.prizeLabel}</span>}
              {c.deadlineDate && <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Due {c.deadlineDate}</span>}
              <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {c.entriesCount} entries</span>
            </div>
            {c.rulesText && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-white/10 rounded-xl px-3 py-2">
                {c.rulesText}
              </p>
            )}
            <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex justify-end">
              <button
                onClick={() => {
                  if (!user) {
                    showToast('Sign in to submit your entry.', 'info');
                    onNavigate('/auth');
                    return;
                  }
                  setActive(c);
                }}
                className="btn-navaras btn-navaras-saffron px-4 py-2 text-xs"
              >
                Submit Entry
              </button>
            </div>
          </div>
        ))}
      </div>

      {active && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleEnter} className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1326] border border-slate-200 dark:border-slate-700 p-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Enter: {active.title}</h3>
              <button type="button" onClick={() => setActive(null)}><X className="w-5 h-5" /></button>
            </div>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Your Solution / Project Title" />
            <textarea rows={3} className={inputCls} value={summary} onChange={(e) => setSummary(e.target.value)} required placeholder="Summarize your approach and impact..." />
            <input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Demo / Repo / Deck URL (https://)" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setActive(null)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-navaras btn-navaras-primary px-5 py-2 text-xs"><Send className="w-3.5 h-3.5" /> Submit</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
