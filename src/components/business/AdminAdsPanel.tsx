import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { IndianRupee, Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createAdApi,
  deleteAdApi,
  fetchAdminAds,
  formatInr,
  recordTransactionApi,
  updateAdApi,
  type AdCampaignDTO,
} from '../../lib/businessClient';
import { useToast } from '../../contexts/ToastContext';

const inputCls =
  'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none';

const PLACEMENTS = [
  { value: 'business_hub_top', label: 'Business Hub Top Banner' },
  { value: 'homepage_partner_strip', label: 'Homepage Partner Strip' },
  { value: 'projects_banner', label: 'Projects Showcase Banner' },
  { value: 'events_banner', label: 'Events Page Banner' },
];

export function AdminAdsPanel() {
  const { showToast } = useToast();
  const [campaigns, setCampaigns] = useState<AdCampaignDTO[]>([]);
  const [verifiedRevenueInr, setVerifiedRevenueInr] = useState(0);
  const [pendingRevenueInr, setPendingRevenueInr] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editingAdId, setEditingAdId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [advertiserName, setAdvertiserName] = useState('');
  const [placement, setPlacement] = useState('business_hub_top');
  const [bannerUrl, setBannerUrl] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [budgetInr, setBudgetInr] = useState(15000);
  const [status, setStatus] = useState('active');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminAds();
      setCampaigns(data.campaigns);
      setVerifiedRevenueInr(data.verifiedRevenueInr || 0);
      setPendingRevenueInr(data.pendingRevenueInr || 0);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load ad campaigns.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditingAdId(null);
    setTitle('');
    setAdvertiserName('');
    setPlacement('business_hub_top');
    setBannerUrl('');
    setTargetUrl('');
    setStartDate('');
    setEndDate('');
    setBudgetInr(15000);
    setStatus('active');
  };

  const handleEdit = (c: AdCampaignDTO) => {
    setEditingAdId(c.id);
    setTitle(c.title);
    setAdvertiserName(c.advertiserName);
    setPlacement(c.placement);
    setBannerUrl(c.bannerUrl || '');
    setTargetUrl(c.targetUrl || '');
    setStartDate(c.startDate || '');
    setEndDate(c.endDate || '');
    setBudgetInr(c.budgetInr || 0);
    setStatus(c.status || 'active');
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title,
        advertiserName,
        placement,
        bannerUrl,
        targetUrl,
        startDate,
        endDate,
        budgetInr,
        status,
      };
      if (editingAdId) {
        await updateAdApi(editingAdId, payload);
        showToast('Promotional campaign updated.', 'success');
      } else {
        await createAdApi(payload);
        showToast('Promotional campaign created.', 'success');
      }
      resetForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save campaign.', 'error');
    }
  };

  const handleLogRevenue = async (c: AdCampaignDTO) => {
    try {
      await recordTransactionApi({
        category: 'advertising',
        entityId: c.id,
        entityName: c.advertiserName,
        description: `Campaign: ${c.title} (${c.placement})`,
        amountInr: c.budgetInr || 0,
      });
      showToast(`Pending ad revenue recorded for ${c.advertiserName}. Verify in Financial Dashboard.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log revenue.', 'error');
    }
  };

  const totalImpressions = campaigns.reduce((acc, c) => acc + (c.impressions || 0), 0);
  const totalClicks = campaigns.reduce((acc, c) => acc + (c.clicks || 0), 0);
  const avgCtr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : '0.00';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#8B5CF6]" />
          Advertising &amp; Promotions
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Manage sponsored banners, campaign schedules, placements, real impressions &amp; clicks, and advertising revenue.
        </p>
      </div>

      {/* Live Campaign Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Total Impressions</p>
          <p className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">{totalImpressions.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Total Clicks</p>
          <p className="font-mono text-2xl font-bold text-[#06B6D4] mt-1 tabular-nums">{totalClicks.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Average CTR</p>
          <p className="font-mono text-2xl font-bold text-[#FF9933] mt-1 tabular-nums">{avgCtr}%</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Verified Ad Revenue</p>
          <p className="font-mono text-2xl font-bold text-emerald-400 mt-1 tabular-nums">{formatInr(verifiedRevenueInr)}</p>
          {pendingRevenueInr > 0 && (
            <p className="text-[11px] text-amber-300 mt-0.5 font-mono">{formatInr(pendingRevenueInr)} pending</p>
          )}
        </div>
      </div>

      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#8B5CF6]" /> {editingAdId ? 'Edit Promotional Campaign' : 'Create Promotional Campaign'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <input required placeholder="Campaign Title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <input required placeholder="Advertiser Name" value={advertiserName} onChange={(e) => setAdvertiserName(e.target.value)} className={inputCls} />
          <select value={placement} onChange={(e) => setPlacement(e.target.value)} className={inputCls}>
            {PLACEMENTS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
          <input placeholder="Banner Image URL (https://...)" value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} className={inputCls} />
          <input placeholder="Target Click URL (https://...)" value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} className={inputCls} />
          <input type="number" min={0} placeholder="Campaign Budget (INR)" value={budgetInr} onChange={(e) => setBudgetInr(Number(e.target.value))} className={`${inputCls} font-mono`} />
          <input type="date" required aria-label="Start date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          <input type="date" required aria-label="End date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="ended">Ended</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className="rounded-lg bg-[#8B5CF6] hover:bg-[#7c3aed] px-5 py-2 text-xs font-semibold text-white">
            {editingAdId ? 'Update Campaign' : 'Launch Campaign'}
          </button>
          {editingAdId && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
        {loading ? (
          <p className="p-8 text-xs text-slate-400">Loading campaigns...</p>
        ) : campaigns.length === 0 ? (
          <p className="p-8 text-xs text-slate-400">No advertising campaigns created yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Campaign</th>
                <th className="px-5 py-3 font-medium">Placement</th>
                <th className="px-5 py-3 font-medium">Schedule</th>
                <th className="px-5 py-3 font-medium">Perf (Imp / Click / CTR)</th>
                <th className="px-5 py-3 font-medium">Budget</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {campaigns.map((c) => {
                const imp = c.impressions || 0;
                const clk = c.clicks || 0;
                const ctr = imp > 0 ? ((clk / imp) * 100).toFixed(1) : '0.0';
                return (
                  <tr key={c.id} className="hover:bg-slate-800/20">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{c.title}</p>
                      <p className="text-[11px] text-slate-400">{c.advertiserName}</p>
                      {c.bannerUrl && (
                        <img src={c.bannerUrl} alt={c.title} className="mt-1.5 h-8 w-24 rounded object-cover border border-slate-700" />
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-300">{c.placement.replace(/_/g, ' ')}</td>
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {c.startDate || '—'} → {c.endDate || '—'}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-200 whitespace-nowrap">
                      {imp} / {clk} / <span className="text-[#FF9933]">{ctr}%</span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-white">{formatInr(c.budgetInr || 0)}</td>
                    <td className="px-5 py-3">
                      <select
                        value={c.status || 'scheduled'}
                        onChange={async (e) => {
                          await updateAdApi(c.id, { status: e.target.value });
                          await load();
                        }}
                        className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="active">Active</option>
                        <option value="paused">Paused</option>
                        <option value="ended">Ended</option>
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {(c.budgetInr || 0) > 0 && (
                          <button
                            onClick={() => handleLogRevenue(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400"
                          >
                            <IndianRupee className="w-3 h-3" /> Log Fee
                          </button>
                        )}
                        <button
                          onClick={() => handleEdit(c)}
                          title="Edit campaign"
                          className="p-1.5 text-slate-400 hover:text-[#06B6D4]"
                          aria-label="Edit campaign"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            await deleteAdApi(c.id);
                            await load();
                          }}
                          className="p-1.5 text-slate-500 hover:text-rose-400"
                          aria-label="Delete campaign"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
