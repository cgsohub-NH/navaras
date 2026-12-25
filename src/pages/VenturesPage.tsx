import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUp,
  ExternalLink,
  Plus,
  Rocket,
  Search,
  X,
} from 'lucide-react';
import {
  createVenture,
  fetchVentures,
  upvoteVenture,
  type BusinessVentureDTO,
} from '../lib/ecosystemClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { PageRoute } from '../types';

export function VenturesPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [ventures, setVentures] = useState<BusinessVentureDTO[]>([]);
  const [type, setType] = useState('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [ventureType, setVentureType] = useState('business_idea');
  const [stage, setStage] = useState('Idea');
  const [industry, setIndustry] = useState('Technology');
  const [investmentLabel, setInvestmentLabel] = useState('');
  const [rolesCsv, setRolesCsv] = useState('');
  const [summary, setSummary] = useState('');
  const [contactUrl, setContactUrl] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await fetchVentures(type, search);
      setVentures(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load ventures.', 'error');
    }
  }, [type, search, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createVenture({
        title,
        ventureType,
        stage,
        industry,
        investmentLabel,
        seekingRoles: rolesCsv.split(',').map((s) => s.trim()).filter(Boolean),
        summary,
        contactUrl,
      });
      showToast('Published to Money & Business Hub!', 'success');
      setCreateOpen(false);
      setTitle('');
      setSummary('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish.', 'error');
    }
  };

  const handleUpvote = async (id: number) => {
    if (!user) {
      showToast('Sign in to upvote business ideas.', 'info');
      onNavigate('/auth');
      return;
    }
    try {
      const res = await upvoteVenture(id);
      setVentures((prev) => prev.map((v) => (v.id === id ? { ...v, upvotes: res.venture.upvotes } : v)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upvote failed.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3.5 py-2 text-xs text-[#080B16] dark:text-white';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#138808] dark:text-emerald-400">Pillar 03 · Money &amp; Business</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white mt-1">
            Business Ideas, Startups &amp; Co-Founder Discovery
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Validate scalable business models, recruit technical or growth co-founders, discover earning opportunities, and connect with campus entrepreneurs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onNavigate('/business')} className="btn-navaras btn-navaras-outline px-4 py-2.5 text-xs">
            Sponsorships &amp; Partners
          </button>
          <button
            onClick={() => {
              if (!user) {
                showToast('Sign in to post a venture or co-founder call.', 'info');
                onNavigate('/auth');
                return;
              }
              setCreateOpen(true);
            }}
            className="btn-navaras btn-navaras-green px-5 py-2.5 text-xs"
          >
            <Plus className="w-4 h-4" /> Share Opportunity
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All Listings' },
            { id: 'business_idea', label: 'Business Ideas' },
            { id: 'startup', label: 'Startups' },
            { id: 'cofounder', label: 'Co-Founder Calls' },
            { id: 'earning', label: 'Earning Models' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setType(f.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                type === f.id
                  ? 'bg-[#080B16] text-white border-[#080B16] dark:bg-[#138808] dark:border-[#138808]'
                  : 'navaras-flag-card border-white/75 dark:border-slate-700/70'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ventures..." className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] pl-9 pr-3 py-2 text-xs" />
        </div>
      </div>

      {createOpen && (
        <form onSubmit={handleCreate} className="rounded-2xl navaras-flag-card border border-[#138808]/50 p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Publish Business Listing</h3>
            <button type="button" onClick={() => setCreateOpen(false)}><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Title" />
            <select className={inputCls} value={ventureType} onChange={(e) => setVentureType(e.target.value)}>
              <option value="business_idea">Business Idea</option>
              <option value="startup">Startup Opportunity</option>
              <option value="cofounder">Co-Founder Discovery</option>
              <option value="earning">Earning Opportunity</option>
            </select>
            <input className={inputCls} value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry (e.g. AgriTech)" />
            <input className={inputCls} value={stage} onChange={(e) => setStage(e.target.value)} placeholder="Stage (Idea / MVP / Revenue)" />
            <input className={inputCls} value={investmentLabel} onChange={(e) => setInvestmentLabel(e.target.value)} placeholder="Funding / Equity / Earning Info" />
            <input className={inputCls} value={rolesCsv} onChange={(e) => setRolesCsv(e.target.value)} placeholder="Seeking Roles (comma separated)" />
            <textarea rows={2} className={`${inputCls} md:col-span-3`} value={summary} onChange={(e) => setSummary(e.target.value)} required placeholder="Explain the opportunity and value proposition..." />
            <input className={`${inputCls} md:col-span-2`} value={contactUrl} onChange={(e) => setContactUrl(e.target.value)} placeholder="Deck / Contact Link (https://)" />
            <button type="submit" className="btn-navaras btn-navaras-green px-5 py-2 text-xs">Publish Listing</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {ventures.map((v) => (
          <div key={v.id} className="rounded-2xl navaras-flag-card navaras-card-interactive border border-white/75 dark:border-slate-700/70 p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#138808] dark:text-emerald-400">
                  {v.ventureType.replace('_', ' ')} · {v.stage}
                </span>
                <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white mt-0.5 leading-snug">{v.title}</h3>
              </div>
              <button
                onClick={() => handleUpvote(v.id)}
                className="flex flex-col items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[#080B16]/70 px-2.5 py-1.5 text-xs font-bold hover:border-[#FF9933] shrink-0"
              >
                <ArrowUp className="w-3.5 h-3.5 text-[#FF9933]" />
                <span className="tabular-nums">{v.upvotes}</span>
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{v.summary}</p>
            <p className="text-[11px] font-semibold text-slate-500">
              <Rocket className="w-3 h-3 inline mr-1" />
              {v.industry} {v.investmentLabel ? `· ${v.investmentLabel}` : ''}
            </p>
            {v.seekingRoles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {v.seekingRoles.map((r) => (
                  <span key={r} className="px-2 py-0.5 rounded-md bg-[#138808]/12 text-[#138808] dark:text-emerald-300 text-[10px] font-bold">{r}</span>
                ))}
              </div>
            )}
            <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-xs">
              <span className="text-slate-500">By {v.ownerName}</span>
              {v.contactUrl && (
                <a href={v.contactUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-[#000080] dark:text-[#FF9933] hover:underline">
                  Connect <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
