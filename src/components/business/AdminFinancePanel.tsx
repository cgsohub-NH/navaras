import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  GraduationCap,
  Handshake,
  IndianRupee,
  Megaphone,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  fetchFinancialSummaryApi,
  formatInr,
  recordTransactionApi,
  verifyTransactionApi,
  type BusinessTransactionDTO,
  type FinancialSummaryDTO,
} from '../../lib/businessClient';
import { useToast } from '../../contexts/ToastContext';

const inputCls =
  'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none';

const CAT_LABELS: Record<BusinessTransactionDTO['category'], string> = {
  sponsorship: 'Sponsorship',
  job_partnership: 'Job Partnership',
  college_partnership: 'College Partnership',
  advertising: 'Advertising',
};

export function AdminFinancePanel() {
  const { showToast } = useToast();
  const [summary, setSummary] = useState<FinancialSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'verified' | 'pending' | 'rejected'>('all');

  // Record payment form
  const [category, setCategory] = useState<BusinessTransactionDTO['category']>('sponsorship');
  const [entityName, setEntityName] = useState('');
  const [amountInr, setAmountInr] = useState(25000);
  const [paymentReference, setPaymentReference] = useState('');
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchFinancialSummaryApi();
      setSummary(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load financial dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRecord = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await recordTransactionApi({
        category,
        entityName,
        amountInr,
        paymentReference,
        paidDate,
        description,
      });
      setEntityName('');
      setPaymentReference('');
      setDescription('');
      showToast('Pending transaction recorded. Verify it to include in official revenue totals.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not record transaction.', 'error');
    }
  };

  const handleVerify = async (id: number, paymentStatus: 'verified' | 'rejected' | 'pending') => {
    try {
      await verifyTransactionApi(id, paymentStatus);
      showToast(`Transaction marked as ${paymentStatus}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update transaction status.', 'error');
    }
  };

  const visibleTxs = (summary?.transactions || []).filter((t) =>
    filter === 'all' ? true : t.paymentStatus === filter
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
          <IndianRupee className="w-5 h-5 text-[#FF9933]" />
          Business Financial Dashboard
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          All revenue totals are computed strictly from verified PostgreSQL transactions across the four authorized B2B modules. Student access remains 100% free.
        </p>
      </div>

      {/* Revenue KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Verified Revenue', value: summary?.totalRevenue || 0, icon: IndianRupee, color: '#FF9933' },
          { label: 'Sponsorship Revenue', value: summary?.sponsorshipRevenue || 0, icon: Handshake, color: '#F59E0B' },
          { label: 'Job Partnership Revenue', value: summary?.jobPartnershipRevenue || 0, icon: Briefcase, color: '#06B6D4' },
          { label: 'College Partnership Revenue', value: summary?.collegePartnershipRevenue || 0, icon: GraduationCap, color: '#138808' },
          { label: 'Advertising Revenue', value: summary?.advertisingRevenue || 0, icon: Megaphone, color: '#8B5CF6' },
          {
            label: `Verified Payments (${summary?.verifiedPaymentsCount || 0})`,
            value: summary?.verifiedPaymentsTotal || 0,
            icon: CheckCircle2,
            color: '#10B981',
          },
          {
            label: `Pending Payments (${summary?.pendingPaymentsCount || 0})`,
            value: summary?.pendingPaymentsTotal || 0,
            icon: Clock,
            color: '#FBBF24',
          },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-400 leading-snug">{k.label}</span>
                <div
                  className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${k.color}1A`, color: k.color }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-white">{formatInr(k.value)}</p>
            </div>
          );
        })}
      </div>

      {/* Monthly Verified Revenue Chart */}
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
        <h3 className="text-sm font-semibold text-white mb-4">Monthly Verified Revenue Breakdown (INR)</h3>
        <div className="h-64">
          {!summary || summary.monthlyRevenue.length === 0 ? (
            <p className="text-xs text-slate-500 pt-20 text-center">
              No verified transactions yet. Record and verify a payment below to populate monthly revenue analytics.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip
                  formatter={(v) => formatInr(Number(v))}
                  contentStyle={{ backgroundColor: '#080B16', border: '1px solid #1E293B', borderRadius: '10px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="sponsorship" name="Sponsorship" stackId="a" fill="#FF9933" />
                <Bar dataKey="job_partnership" name="Job Partnerships" stackId="a" fill="#06B6D4" />
                <Bar dataKey="college_partnership" name="Colleges" stackId="a" fill="#138808" />
                <Bar dataKey="advertising" name="Advertising" stackId="a" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Record Incoming Transaction */}
      <form onSubmit={handleRecord} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#FF9933]" /> Record Business Transaction (Starts as Pending)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <select value={category} onChange={(e) => setCategory(e.target.value as BusinessTransactionDTO['category'])} className={inputCls}>
            <option value="sponsorship">Company Sponsorship</option>
            <option value="job_partnership">Internship &amp; Job Partnership</option>
            <option value="college_partnership">College Partnership</option>
            <option value="advertising">Advertising &amp; Promotions</option>
          </select>
          <input required placeholder="Partner / Entity Name" value={entityName} onChange={(e) => setEntityName(e.target.value)} className={inputCls} />
          <input required type="number" min={1} placeholder="Amount (INR)" value={amountInr} onChange={(e) => setAmountInr(Number(e.target.value))} className={`${inputCls} font-mono`} />
          <input placeholder="Bank / UTR / Invoice Reference" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} className={inputCls} />
          <input type="date" aria-label="Payment date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} className={inputCls} />
          <input placeholder="Short description" value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
        </div>
        <button type="submit" className="rounded-lg bg-[#FF9933] hover:bg-[#f08b24] px-5 py-2 text-xs font-semibold text-[#080B16]">
          Record Transaction
        </button>
      </form>

      {/* Transaction Ledger */}
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Transaction History</h3>
          <div className="flex gap-1.5">
            {(['all', 'pending', 'verified', 'rejected'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize ${
                  filter === f ? 'bg-[#FF9933] text-[#080B16]' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-xs text-slate-400">Loading financial ledger...</p>
        ) : visibleTxs.length === 0 ? (
          <p className="p-8 text-xs text-slate-400">No transactions match this filter.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Partner / Description</th>
                <th className="px-5 py-3 font-medium">Stream</th>
                <th className="px-5 py-3 font-medium">Reference</th>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Amount</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {visibleTxs.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-800/20">
                  <td className="px-5 py-3">
                    <p className="font-medium text-white">{tx.entityName}</p>
                    <p className="text-[11px] text-slate-400">{tx.description || '—'}</p>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-300 whitespace-nowrap">{CAT_LABELS[tx.category]}</td>
                  <td className="px-5 py-3 font-mono text-[11px] text-slate-400">{tx.paymentReference || '—'}</td>
                  <td className="px-5 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">{tx.paidDate || '—'}</td>
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-white">{formatInr(tx.amountInr)}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        tx.paymentStatus === 'verified'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : tx.paymentStatus === 'pending'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {tx.paymentStatus}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {tx.paymentStatus !== 'verified' && (
                        <button
                          onClick={() => handleVerify(tx.id, 'verified')}
                          title="Verify payment"
                          className="rounded-md bg-emerald-500/15 p-1.5 text-emerald-400 hover:bg-emerald-500/25"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {tx.paymentStatus !== 'rejected' && (
                        <button
                          onClick={() => handleVerify(tx.id, 'rejected')}
                          title="Reject payment"
                          className="rounded-md bg-rose-500/15 p-1.5 text-rose-400 hover:bg-rose-500/25"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
