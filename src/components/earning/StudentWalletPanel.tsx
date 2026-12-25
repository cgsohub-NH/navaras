import { useCallback, useEffect, useState } from 'react';
import { IndianRupee, Lock, Printer, Receipt, ShieldCheck, Wallet } from 'lucide-react';
import { fetchWalletSummary, type WalletSummaryResponse } from '../../lib/ecosystemMasterClient';
import { PAYMENT_STATUS_LABELS, PAYMENT_TYPE_LABELS } from '../../lib/workforceClient';
import { useToast } from '../../contexts/ToastContext';
import type { PageRoute } from '../../types';

const STATUS_BADGE: Record<string, string> = {
  not_due: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
  pending_approval: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  approved: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  processing: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  paid: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  cancelled: 'bg-slate-800 text-slate-400 border-slate-700',
};

export function StudentWalletPanel({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { showToast } = useToast();
  const [data, setData] = useState<WalletSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWalletSummary();
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load wallet.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-10 text-center text-sm text-slate-400">
        Loading your verified wallet ledger...
      </div>
    );
  }

  const s = data?.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#071622] to-[#0C1528] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <Wallet className="w-4 h-4" /> NAVARAS Student Wallet
          </p>
          <h2 className="text-2xl font-bold text-white mt-1">Verified Earnings &amp; Payment Ledger</h2>
          <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-cyan-400" />
            Private to your account. XP points are experience metrics only and are <strong>never</strong> converted into cash.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            onClick={() => onNavigate('/earning')}
            className="rounded-xl bg-[#FF9933] hover:brightness-110 px-4 py-2 text-xs font-bold text-[#080B16]"
          >
            Browse Earning Hub
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-semibold text-white"
          >
            <Printer className="w-3.5 h-3.5" /> Print Statement
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-2xl border border-emerald-500/30 bg-[#0C1224] p-4">
          <p className="text-[11px] text-slate-400">Total Confirmed Earnings</p>
          <p className="text-xl font-bold text-emerald-300 mt-1">₹{(s?.totalEarningsInr || 0).toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0C1224] p-4">
          <p className="text-[11px] text-slate-400">Wallet Balance (In-Flight)</p>
          <p className="text-xl font-bold text-cyan-300 mt-1">₹{(s?.walletBalanceInr || 0).toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-2xl border border-amber-500/25 bg-[#0C1224] p-4">
          <p className="text-[11px] text-slate-400">Pending Approval</p>
          <p className="text-xl font-bold text-amber-300 mt-1">₹{(s?.pendingInr || 0).toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-2xl border border-sky-500/25 bg-[#0C1224] p-4">
          <p className="text-[11px] text-slate-400">Approved</p>
          <p className="text-xl font-bold text-sky-300 mt-1">₹{(s?.approvedInr || 0).toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-4">
          <p className="text-[11px] text-slate-400">Processing</p>
          <p className="text-xl font-bold text-slate-200 mt-1">₹{(s?.processingInr || 0).toLocaleString('en-IN')}</p>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-slate-300 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
        Payments are marked <strong className="text-emerald-300">Paid</strong> only after verified external transaction confirmation by Finance Admin. No bank passwords or UPI PINs are stored on NAVARAS.
      </div>

      {/* Payment History Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0C1224] overflow-x-auto">
        <div className="px-5 py-3 border-b border-white/10 flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-emerald-300" />
          <h3 className="text-sm font-bold text-white">Payment Records ({data?.payments.length || 0})</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Period / Description</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">TXN Ref / Date</th>
              <th className="px-4 py-3">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-slate-200">
            {(data?.payments || []).length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                  No verified payment records yet. Apply to paid opportunities in the Earning Hub or Work With NAVARAS.
                </td>
              </tr>
            ) : (
              data!.payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">{p.periodLabel}</p>
                    <p className="text-[11px] text-slate-400">{PAYMENT_TYPE_LABELS[p.paymentType] || p.paymentType}</p>
                  </td>
                  <td className="px-4 py-3 font-bold text-emerald-300">₹{p.amountInr.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-md border text-[11px] font-semibold ${STATUS_BADGE[p.status] || STATUS_BADGE.not_due}`}>
                      {PAYMENT_STATUS_LABELS[p.status] || p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11px]">
                    {p.transactionId ? <div className="font-mono text-white">{p.transactionId}</div> : '—'}
                    {p.paymentDate && <div className="text-slate-400">{p.paymentDate}</div>}
                  </td>
                  <td className="px-4 py-3">
                    {p.receipts.length > 0 ? (
                      p.receipts.map((rc) => (
                        <div key={rc.id} className="flex items-center gap-1.5 text-[11px]">
                          <Receipt className="w-3 h-3 text-cyan-300" />
                          <span className="font-mono text-cyan-300">{rc.receiptCode}</span>
                          {rc.receiptUrl && (
                            <a href={rc.receiptUrl} target="_blank" rel="noreferrer" className="text-amber-300 hover:underline">
                              PDF
                            </a>
                          )}
                        </div>
                      ))
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Standalone Wallet Adjustments (if any) */}
      {(data?.walletTransactions || []).length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#0C1224] divide-y divide-white/5">
          <div className="px-5 py-3">
            <h3 className="text-sm font-bold text-white">Wallet Ledger Entries ({data!.walletTransactions.length})</h3>
          </div>
          {data!.walletTransactions.map((tx) => (
            <div key={tx.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-white">{tx.description}</p>
                <p className="text-[11px] text-slate-400">
                  {tx.sourceType.replace('_', ' ')} {tx.referenceCode ? `· Ref: ${tx.referenceCode}` : ''}
                </p>
              </div>
              <div className="text-right">
                <p className={`font-bold ${tx.direction === 'debit' ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {tx.direction === 'debit' ? '-' : '+'}₹{tx.amountInr.toLocaleString('en-IN')}
                </p>
                <span className="text-[10px] uppercase text-slate-400">{PAYMENT_STATUS_LABELS[tx.status] || tx.status}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
