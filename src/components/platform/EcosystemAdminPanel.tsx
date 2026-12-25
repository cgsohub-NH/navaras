import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CreditCard,
  Flag,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import {
  createAdminCompetition,
  fetchAdminEcosystemOverview,
  resolveContentReport,
  updateMonetizationPlan,
  type CompetitionDTO,
  type ContentReportDTO,
  type LearningCourseDTO,
  type MonetizationPlanDTO,
} from '../../lib/ecosystemClient';

type SubTab = 'courses' | 'competitions' | 'plans' | 'reports';

export function EcosystemAdminPanel() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<SubTab>('courses');
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<LearningCourseDTO[]>([]);
  const [competitions, setCompetitions] = useState<CompetitionDTO[]>([]);
  const [plans, setPlans] = useState<MonetizationPlanDTO[]>([]);
  const [reports, setReports] = useState<ContentReportDTO[]>([]);

  // New competition state
  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('NAVARAS National');
  const [category, setCategory] = useState('Innovation');
  const [prizeLabel, setPrizeLabel] = useState('₹25,000 + Certificates');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [description, setDescription] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [isSponsored, setIsSponsored] = useState(false);
  const [creating, setCreating] = useState(false);

  // Plan price drafts
  const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminEcosystemOverview();
      setCourses(res.courses);
      setCompetitions(res.competitions);
      setPlans(res.plans);
      setReports(res.reports);
      const drafts: Record<number, string> = {};
      res.plans.forEach((p) => {
        drafts[p.id] = String(p.priceInr);
      });
      setPriceDrafts(drafts);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load ecosystem overview.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateCompetition = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await createAdminCompetition({
        title: title.trim(),
        organizer: organizer.trim(),
        category: category.trim(),
        prizeLabel: prizeLabel.trim(),
        deadlineDate: deadlineDate.trim(),
        description: description.trim(),
        rulesText: rulesText.trim(),
        isSponsored,
      });
      showToast('Competition published.', 'success');
      setTitle('');
      setDeadlineDate('');
      setDescription('');
      setRulesText('');
      setIsSponsored(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create competition.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handlePlanPatch = async (
    id: number,
    patch: Partial<{ priceInr: number; paymentEnabled: boolean; active: boolean }>
  ) => {
    try {
      await updateMonetizationPlan(id, patch);
      showToast('Monetization plan updated.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update plan.', 'error');
    }
  };

  const handleResolveReport = async (id: number, status: 'resolved' | 'dismissed') => {
    try {
      await resolveContentReport(id, status, resolutionNotes[id] || '');
      showToast(`Report marked ${status}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update report.', 'error');
    }
  };

  const openReportsCount = reports.filter((r) => r.status === 'open').length;
  const darkInput =
    'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Published Courses', value: courses.length, icon: BookOpen, color: 'text-[#FF9933]' },
          { label: 'Active Competitions', value: competitions.length, icon: Trophy, color: 'text-amber-400' },
          { label: 'Monetization Plans', value: plans.length, icon: CreditCard, color: 'text-[#06B6D4]' },
          { label: 'Open Reports', value: openReportsCount, icon: Flag, color: openReportsCount > 0 ? 'text-rose-400' : 'text-emerald-400' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
              <Icon className={`w-4 h-4 ${kpi.color} mb-2.5`} />
              <p className="font-mono tabular-nums text-2xl font-bold text-white">{kpi.value}</p>
              <p className="text-xs text-slate-400 mt-1">{kpi.label}</p>
            </div>
          );
        })}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'courses', label: `Courses (${courses.length})` },
              { id: 'competitions', label: `Competitions (${competitions.length})` },
              { id: 'plans', label: `Monetization Plans (${plans.length})` },
              { id: 'reports', label: `Moderation Reports (${openReportsCount} open)` },
            ] as { id: SubTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                subTab === t.id
                  ? 'bg-[#FF9933] text-[#080B16]'
                  : 'border border-slate-800 bg-[#0C1224] text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-10 flex items-center justify-center gap-2 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#FF9933]" /> Loading ecosystem records...
        </div>
      ) : null}

      {/* Courses Tab */}
      {!loading && subTab === 'courses' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Learning Hub Catalog</h2>
              <p className="text-xs text-slate-400">Live courses, notes, videos, and resources with enrollment metrics.</p>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-800 text-left text-xs text-slate-400">
              <tr>
                <th className="px-6 py-3 font-medium">Title</th>
                <th className="px-6 py-3 font-medium">Category</th>
                <th className="px-6 py-3 font-medium">Format</th>
                <th className="px-6 py-3 font-medium">Pricing</th>
                <th className="px-6 py-3 font-medium">Enrollments</th>
                <th className="px-6 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {courses.map((c) => (
                <tr key={c.id} className="hover:bg-slate-800/20">
                  <td className="px-6 py-3">
                    <p className="font-medium text-white">{c.title}</p>
                    <p className="text-xs text-slate-400">{c.instructorName}</p>
                  </td>
                  <td className="px-6 py-3 text-slate-300 text-xs">{c.category}</td>
                  <td className="px-6 py-3 uppercase text-[11px] font-semibold text-[#06B6D4]">{c.format}</td>
                  <td className="px-6 py-3 font-mono text-xs text-slate-200">{c.priceInr > 0 ? `₹${c.priceInr}` : 'Free'}</td>
                  <td className="px-6 py-3 font-mono text-xs text-slate-200">{c.enrollmentsCount}</td>
                  <td className="px-6 py-3 capitalize text-xs text-emerald-400">{c.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Competitions Tab */}
      {!loading && subTab === 'competitions' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateCompetition} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#FF9933]" /> Publish Competition or Innovation Challenge
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <input required placeholder="Competition Title" value={title} onChange={(e) => setTitle(e.target.value)} className={`sm:col-span-2 ${darkInput}`} />
              <input required placeholder="Organizer" value={organizer} onChange={(e) => setOrganizer(e.target.value)} className={darkInput} />
              <input required placeholder="Category (e.g., AI, Climate)" value={category} onChange={(e) => setCategory(e.target.value)} className={darkInput} />
              <input required placeholder="Prize Label" value={prizeLabel} onChange={(e) => setPrizeLabel(e.target.value)} className={darkInput} />
              <input required type="date" value={deadlineDate} onChange={(e) => setDeadlineDate(e.target.value)} className={darkInput} />
              <textarea required rows={2} placeholder="Challenge description & evaluation focus" value={description} onChange={(e) => setDescription(e.target.value)} className={`sm:col-span-3 ${darkInput}`} />
              <textarea rows={2} placeholder="Rules & submission guidelines (optional)" value={rulesText} onChange={(e) => setRulesText(e.target.value)} className={`sm:col-span-3 ${darkInput}`} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                <input type="checkbox" checked={isSponsored} onChange={(e) => setIsSponsored(e.target.checked)} className="accent-[#FF9933]" />
                Mark as sponsored challenge
              </label>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-[#FF9933] hover:bg-[#f08b24] text-[#080B16] px-5 py-2 text-xs font-bold disabled:opacity-60"
              >
                {creating ? 'Publishing...' : 'Publish Competition'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
            {competitions.map((comp) => (
              <div key={comp.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    {comp.title}{' '}
                    {comp.isSponsored && <span className="text-[10px] font-bold uppercase text-[#FF9933] ml-1">Sponsored</span>}
                  </p>
                  <p className="text-xs text-slate-400">
                    {comp.organizer} · {comp.category} · Deadline: {comp.deadlineDate || 'Open'}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs shrink-0">
                  <span className="font-mono text-emerald-400">{comp.prizeLabel}</span>
                  <span className="font-mono text-slate-300">{comp.entriesCount} entries</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monetization Plans Tab */}
      {!loading && subTab === 'plans' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0C1224] p-4 flex items-start gap-3 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
            <p>
              Payment gateway activation is safely toggleable per plan. Leave <strong className="text-white">Payment Enabled</strong> off until your production Razorpay/Stripe checkout keys are configured server-side.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plans.map((plan) => (
              <div key={plan.id} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#FF9933]">{plan.category}</p>
                    <h3 className="text-base font-bold text-white">{plan.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{plan.description}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-400 uppercase">{plan.billingCycle}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={priceDrafts[plan.id] ?? String(plan.priceInr)}
                    onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [plan.id]: e.target.value }))}
                    className="w-28 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-1.5 font-mono text-xs text-white"
                  />
                  <button
                    onClick={() => handlePlanPatch(plan.id, { priceInr: Math.max(0, Number(priceDrafts[plan.id] || 0)) })}
                    className="rounded-lg bg-slate-800 hover:bg-slate-700 text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    Save INR Price
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-800/70 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={plan.active}
                      onChange={(e) => handlePlanPatch(plan.id, { active: e.target.checked })}
                      className="accent-emerald-500"
                    />
                    Visible on /plans
                  </label>
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={plan.paymentEnabled}
                      onChange={(e) => handlePlanPatch(plan.id, { paymentEnabled: e.target.checked })}
                      className="accent-[#FF9933]"
                    />
                    Payment Gateway Enabled
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Moderation Reports Tab */}
      {!loading && subTab === 'reports' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
          {reports.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No content reports submitted. Community moderation queue is clean.
            </div>
          ) : (
            reports.map((report) => (
              <div key={report.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`px-2 py-0.5 rounded font-semibold uppercase ${report.status === 'open' ? 'bg-rose-500/15 text-rose-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                        {report.status}
                      </span>
                      <span className="text-slate-400 font-mono">{report.entityType} #{report.entityId}</span>
                    </div>
                    <p className="text-sm text-white">{report.reason}</p>
                    <p className="text-xs text-slate-400">Reported by {report.reporterName}</p>
                  </div>
                </div>
                {report.status === 'open' ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      placeholder="Resolution note (optional)"
                      value={resolutionNotes[report.id] || ''}
                      onChange={(e) => setResolutionNotes((prev) => ({ ...prev, [report.id]: e.target.value }))}
                      className={`flex-1 ${darkInput}`}
                    />
                    <button
                      onClick={() => handleResolveReport(report.id, 'resolved')}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 text-xs font-semibold shrink-0"
                    >
                      Mark Resolved
                    </button>
                    <button
                      onClick={() => handleResolveReport(report.id, 'dismissed')}
                      className="rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 px-4 py-2 text-xs font-semibold shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : (
                  report.resolutionNote && (
                    <p className="text-xs text-slate-400">Note: {report.resolutionNote}</p>
                  )
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
