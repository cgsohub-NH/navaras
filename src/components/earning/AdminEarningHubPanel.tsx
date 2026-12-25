import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, Plus, Trash2 } from 'lucide-react';
import {
  EARNING_CATEGORY_LABELS,
  createEarningOpportunity,
  deleteEarningOpportunity,
  fetchAdminEarningOverview,
  updateEarningApplicationStatus,
  updateEarningOpportunity,
  type EarningApplicationDTO,
  type EarningCategory,
  type EarningOpportunityDTO,
} from '../../lib/ecosystemMasterClient';
import { useToast } from '../../contexts/ToastContext';

export function AdminEarningHubPanel() {
  const { showToast } = useToast();
  const [opportunities, setOpportunities] = useState<EarningOpportunityDTO[]>([]);
  const [applications, setApplications] = useState<EarningApplicationDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [org, setOrg] = useState('NAVARAS');
  const [category, setCategory] = useState<EarningCategory>('freelance');
  const [amount, setAmount] = useState('2500');
  const [rewardType, setRewardType] = useState<'fixed' | 'monthly' | 'milestone' | 'hourly' | 'prize_pool'>('fixed');
  const [eligibility, setEligibility] = useState('Enrolled students');
  const [deadline, setDeadline] = useState('');
  const [desc, setDesc] = useState('');
  const [resp, setResp] = useState('');
  const [terms, setTerms] = useState('');
  const [payCond, setPayCond] = useState('Payable after verified deliverable approval and Finance confirmation.');
  const [skills, setSkills] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('published');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminEarningOverview();
      setOpportunities(res.opportunities);
      setApplications(res.applications);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load Earning Hub admin.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      showToast('Earning Hub requires a verified paid amount greater than ₹0.', 'error');
      return;
    }
    try {
      await createEarningOpportunity({
        title,
        organizationName: org,
        category,
        rewardAmountInr: numeric,
        rewardType,
        eligibility,
        deadline,
        description: desc,
        responsibilities: resp,
        termsConditions: terms,
        paymentConditions: payCond,
        skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        status,
      });
      showToast('Paid earning opportunity saved.', 'success');
      setTitle('');
      setDesc('');
      setResp('');
      setTerms('');
      setSkills('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create opportunity.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <BadgeCheck className="w-3.5 h-3.5" /> Verified Paid Opportunities
        </p>
        <h1 className="text-2xl font-bold text-white">Earning Hub Management</h1>
        <p className="text-xs text-slate-400 mt-1">
          Only genuine paid listings (₹ &gt; 0) with clear terms and payment conditions are accepted.
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-emerald-300" /> Create Verified Paid Opportunity
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Opportunity Title" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <input value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Organization" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <select value={category} onChange={(e) => setCategory(e.target.value as EarningCategory)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
            {(Object.entries(EARNING_CATEGORY_LABELS) as [EarningCategory, string][]).map(([k, lbl]) => (
              <option key={k} value={k}>{lbl}</option>
            ))}
          </select>
          <input required type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Paid Amount (INR)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <select value={rewardType} onChange={(e) => setRewardType(e.target.value as typeof rewardType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
            <option value="fixed">Fixed</option>
            <option value="monthly">Monthly</option>
            <option value="milestone">Milestone</option>
            <option value="hourly">Hourly</option>
            <option value="prize_pool">Prize Pool</option>
          </select>
          <input value={eligibility} onChange={(e) => setEligibility(e.target.value)} placeholder="Eligibility" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <textarea required rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" className="sm:col-span-3 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <input value={resp} onChange={(e) => setResp(e.target.value)} placeholder="Responsibilities" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Skills (comma-separated)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <input value={payCond} onChange={(e) => setPayCond(e.target.value)} placeholder="Payment Conditions" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
          <input value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Terms & Conditions" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
        </div>
        <button type="submit" className="rounded-xl bg-emerald-500 px-5 py-2 font-bold text-[#05101A]">
          Save Paid Opportunity
        </button>
      </form>

      {loading ? (
        <p className="text-xs text-slate-400">Loading listings...</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {opportunities.map((o) => (
            <div key={o.id} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-4 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-emerald-300">
                    {EARNING_CATEGORY_LABELS[o.category]} · {o.status}
                  </span>
                  <h3 className="text-sm font-bold text-white">{o.title}</h3>
                </div>
                <span className="font-bold text-emerald-300">₹{o.rewardAmountInr.toLocaleString('en-IN')}</span>
              </div>
              <p className="text-slate-400 line-clamp-2">{o.description}</p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={async () => {
                    const next = o.status === 'published' ? 'closed' : 'published';
                    await updateEarningOpportunity(o.id, { status: next });
                    load();
                  }}
                  className="rounded border border-slate-700 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
                >
                  {o.status === 'published' ? 'Close' : 'Publish'}
                </button>
                <button
                  onClick={async () => {
                    await deleteEarningOpportunity(o.id);
                    showToast('Deleted.', 'success');
                    load();
                  }}
                  className="ml-auto text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {applications.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
          <div className="px-5 py-3">
            <h3 className="text-sm font-bold text-white">Applications ({applications.length})</h3>
          </div>
          {applications.map((a) => (
            <div key={a.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-white">{a.studentName} → {a.opportunityTitle}</p>
                <p className="text-slate-400">{a.studentEmail} · {a.proposalNote.slice(0, 100)}</p>
              </div>
              <select
                value={a.status}
                onChange={async (e) => {
                  await updateEarningApplicationStatus(a.id, e.target.value as EarningApplicationDTO['status']);
                  showToast('Application status updated.', 'success');
                  load();
                }}
                className="rounded-lg border border-slate-700 bg-[#080B16] px-2.5 py-1 text-white"
              >
                <option value="applied">Applied</option>
                <option value="under_review">Under Review</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="selected">Selected</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
