import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  IndianRupee,
  Lock,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ENGAGEMENT_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TYPE_LABELS,
  createCompensationAgreement,
  createPaymentRecord,
  fetchAdminPayrollOverview,
  issuePaymentReceipt,
  updateAgreementStatus,
  updatePaymentStatus,
  type AdminPayrollOverviewResponse,
  type EngagementType,
  type PaymentRecordDTO,
  type PaymentStatus,
  type PaymentType,
} from '../../lib/workforceClient';
import { useToast } from '../../contexts/ToastContext';

const BADGE_CLASS: Record<PaymentStatus, string> = {
  not_due: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
  pending_approval: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  approved: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  processing: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  paid: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  cancelled: 'bg-slate-800 text-slate-400 border-slate-700',
};

export function AdminPayrollPanel() {
  const { showToast } = useToast();
  const [data, setData] = useState<AdminPayrollOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Create agreement form
  const [agMemberId, setAgMemberId] = useState('');
  const [agEngType, setAgEngType] = useState<EngagementType>('internship');
  const [agPayType, setAgPayType] = useState<PaymentType>('monthly');
  const [agAmt, setAgAmt] = useState('3000');
  const [agTerms, setAgTerms] = useState('');

  // Create payment form
  const [payMemberId, setPayMemberId] = useState('');
  const [payPeriod, setPayPeriod] = useState('');
  const [payAmt, setPayAmt] = useState('');
  const [payType, setPayType] = useState<PaymentType>('monthly');
  const [payMethodLabel, setPayMethodLabel] = useState('Bank Transfer / UPI (verified externally)');
  const [payNotes, setPayNotes] = useState('');

  // Mark Paid confirmation modal
  const [confirmPay, setConfirmPay] = useState<PaymentRecordDTO | null>(null);
  const [txId, setTxId] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txMethod, setTxMethod] = useState('');

  // Issue Receipt modal
  const [receiptPay, setReceiptPay] = useState<PaymentRecordDTO | null>(null);
  const [rcCode, setRcCode] = useState('');
  const [rcUrl, setRcUrl] = useState('');
  const [rcNotes, setRcNotes] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const overview = await fetchAdminPayrollOverview();
      setData(overview);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load payroll console.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateAgreement = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createCompensationAgreement({
        teamMemberId: Number(agMemberId),
        engagementType: agEngType,
        paymentType: agPayType,
        amountInr: Number(agAmt),
        termsSummary: agTerms,
      });
      showToast('Compensation agreement recorded.', 'success');
      setAgTerms('');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create agreement.', 'error');
    }
  };

  const handleCreatePayment = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createPaymentRecord({
        teamMemberId: Number(payMemberId),
        periodLabel: payPeriod,
        amountInr: Number(payAmt),
        paymentType: payType,
        status: 'pending_approval',
        paymentMethodLabel: payMethodLabel,
        notes: payNotes,
      });
      showToast('Payment record queued as Pending Approval.', 'success');
      setPayPeriod('');
      setPayAmt('');
      setPayNotes('');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create payment record.', 'error');
    }
  };

  const handleQuickStatus = async (p: PaymentRecordDTO, status: PaymentStatus) => {
    if (status === 'paid') {
      setConfirmPay(p);
      setTxId(p.transactionId || '');
      setTxDate(p.paymentDate || new Date().toISOString().slice(0, 10));
      setTxMethod(p.paymentMethodLabel || 'Bank Transfer / UPI (verified externally)');
      return;
    }
    try {
      await updatePaymentStatus(p.id, { status });
      showToast(`Payment #${p.id} marked ${PAYMENT_STATUS_LABELS[status]}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handleConfirmPaid = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmPay) return;
    try {
      await updatePaymentStatus(confirmPay.id, {
        status: 'paid',
        transactionId: txId.trim(),
        paymentDate: txDate,
        paymentMethodLabel: txMethod,
      });
      showToast(`Payment #${confirmPay.id} confirmed Paid.`, 'success');
      setConfirmPay(null);
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to confirm payment.', 'error');
    }
  };

  const handleIssueReceipt = async (e: FormEvent) => {
    e.preventDefault();
    if (!receiptPay) return;
    try {
      await issuePaymentReceipt(receiptPay.id, {
        receiptCode: rcCode.trim() || undefined,
        receiptUrl: rcUrl.trim(),
        notes: rcNotes.trim(),
      });
      showToast('Payment receipt issued.', 'success');
      setReceiptPay(null);
      setRcCode('');
      setRcUrl('');
      setRcNotes('');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to issue receipt.', 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-10 text-center text-sm text-slate-400">
        Loading NAVARAS Team Payroll & Payments...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Finance & Payroll Authority
          </p>
          <h1 className="text-2xl font-bold text-white">NAVARAS Team Payroll & Payments</h1>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-cyan-400" />
            Separated from hiring permissions. No bank passwords, UPI PINs, or card credentials are ever stored.
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0C1224] hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white print:hidden"
        >
          <Printer className="w-4 h-4" /> Print Payroll Statement
        </button>
      </div>

      {/* KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-amber-500/30 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Pending Approval ({data?.summary.pendingApprovalCount || 0})</p>
          <p className="text-2xl font-bold text-amber-300 mt-1">
            ₹{(data?.summary.pendingApprovalInr || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Approved / Processing</p>
          <p className="text-2xl font-bold text-cyan-300 mt-1">
            ₹{(data?.summary.approvedOrProcessingInr || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Confirmed Paid ({data?.summary.paidCount || 0})</p>
          <p className="text-2xl font-bold text-emerald-300 mt-1">
            ₹{(data?.summary.paidTotalInr || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-700 bg-[#0C1224] p-5">
          <p className="text-xs text-slate-400">Cancelled / Failed</p>
          <p className="text-2xl font-bold text-slate-300 mt-1">
            ₹{(data?.summary.cancelledOrFailedInr || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Create forms */}
      {data?.capabilities.manage_workforce_payroll && (
        <div className="grid gap-4 lg:grid-cols-2 print:hidden">
          <form onSubmit={handleCreateAgreement} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-cyan-300" /> New Compensation Agreement
            </h3>
            <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
              <select required value={agMemberId} onChange={(e) => setAgMemberId(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="">Select Team Member</option>
                {data.teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>{m.displayName} ({m.roleTitle})</option>
                ))}
              </select>
              <select value={agEngType} onChange={(e) => setAgEngType(e.target.value as EngagementType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="internship">Internship</option>
                <option value="employment">Employment</option>
                <option value="freelance">Freelance</option>
                <option value="project_contract">Project Contract</option>
              </select>
              <select value={agPayType} onChange={(e) => setAgPayType(e.target.value as PaymentType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="monthly">Monthly</option>
                <option value="fixed">Fixed</option>
                <option value="milestone">Milestone</option>
                <option value="hourly">Hourly</option>
              </select>
              <input required type="number" min={1} value={agAmt} onChange={(e) => setAgAmt(e.target.value)} placeholder="Amount (INR)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={agTerms} onChange={(e) => setAgTerms(e.target.value)} placeholder="Written terms summary" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
            </div>
            <button type="submit" className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-[#05101A]">Save Agreement</button>
          </form>

          <form onSubmit={handleCreatePayment} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <IndianRupee className="w-4 h-4 text-emerald-300" /> Queue Payment Record
            </h3>
            <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
              <select required value={payMemberId} onChange={(e) => setPayMemberId(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="">Select Team Member</option>
                {data.teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>{m.displayName} ({m.roleTitle})</option>
                ))}
              </select>
              <input required value={payPeriod} onChange={(e) => setPayPeriod(e.target.value)} placeholder="Period / Milestone Label" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input required type="number" min={1} value={payAmt} onChange={(e) => setPayAmt(e.target.value)} placeholder="Amount (INR)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <select value={payType} onChange={(e) => setPayType(e.target.value as PaymentType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="monthly">Monthly</option>
                <option value="fixed">Fixed</option>
                <option value="milestone">Milestone</option>
                <option value="hourly">Hourly</option>
              </select>
              <input value={payMethodLabel} onChange={(e) => setPayMethodLabel(e.target.value)} placeholder="Method label (no secrets!)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder="Notes (optional)" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
            </div>
            <button type="submit" className="rounded-lg bg-[#FF9933] px-4 py-2 text-xs font-bold text-[#080B16]">Queue Pending Approval</button>
          </form>
        </div>
      )}

      {/* Payment Records Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
        <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Payment Records ({data?.payments.length || 0})</h3>
          <span className="text-[11px] text-slate-400">Never auto-marked Paid on submission</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Period / Work</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">TXN / Date</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-slate-200">
            {(data?.payments || []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No payment records yet. Approved work deliverables or manually queued payouts appear here.
                </td>
              </tr>
            ) : (
              data!.payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">{p.memberName}</p>
                    <p className="text-[11px] text-slate-400">{p.memberEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-white">{p.periodLabel}</p>
                    {p.assignmentTitle && <p className="text-[11px] text-cyan-300">{p.assignmentTitle}</p>}
                  </td>
                  <td className="px-4 py-3 font-bold text-emerald-300">
                    ₹{p.amountInr.toLocaleString('en-IN')}
                    <div className="text-[10px] font-normal text-slate-400">{PAYMENT_TYPE_LABELS[p.paymentType]}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-md border text-[11px] font-semibold ${BADGE_CLASS[p.status]}`}>
                      {PAYMENT_STATUS_LABELS[p.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11px]">
                    {p.transactionId ? <div className="font-mono text-white">{p.transactionId}</div> : <span className="text-slate-500">—</span>}
                    {p.paymentDate && <div className="text-slate-400">{p.paymentDate}</div>}
                    {p.receipts.length > 0 && (
                      <div className="text-cyan-300 font-mono mt-0.5">{p.receipts[0].receiptCode}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {data?.capabilities.approve_workforce_payments && p.status === 'pending_approval' && (
                        <button onClick={() => handleQuickStatus(p, 'approved')} className="rounded bg-sky-500/20 border border-sky-500/40 px-2 py-1 text-[11px] text-sky-200">
                          Approve
                        </button>
                      )}
                      {data?.capabilities.approve_workforce_payments && p.status === 'approved' && (
                        <button onClick={() => handleQuickStatus(p, 'processing')} className="rounded bg-cyan-500/20 border border-cyan-500/40 px-2 py-1 text-[11px] text-cyan-200">
                          Processing
                        </button>
                      )}
                      {data?.capabilities.approve_workforce_payments &&
                        (p.status === 'approved' || p.status === 'processing' || p.status === 'pending_approval') && (
                          <button onClick={() => handleQuickStatus(p, 'paid')} className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-1 text-[11px] font-semibold text-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> Mark Paid
                          </button>
                        )}
                      {data?.capabilities.approve_workforce_payments && p.status !== 'paid' && p.status !== 'cancelled' && (
                        <button onClick={() => handleQuickStatus(p, 'cancelled')} className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-[11px] text-slate-300">
                          Cancel
                        </button>
                      )}
                      {p.status === 'paid' && (
                        <button
                          onClick={() => {
                            setReceiptPay(p);
                            setRcCode(`NVR-PAY-${p.id}-${Date.now().toString().slice(-4)}`);
                          }}
                          className="inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-500/35 px-2 py-1 text-[11px] text-amber-200"
                        >
                          <Receipt className="w-3 h-3" /> Receipt
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Agreements Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
        <div className="px-5 py-3 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white">Active & Past Compensation Agreements ({data?.agreements.length || 0})</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-slate-200">
            {(data?.agreements || []).map((ag) => (
              <tr key={ag.id}>
                <td className="px-4 py-3 font-semibold text-white">{ag.memberName}</td>
                <td className="px-4 py-3">{ENGAGEMENT_LABELS[ag.engagementType]} · {PAYMENT_TYPE_LABELS[ag.paymentType]}</td>
                <td className="px-4 py-3 font-bold text-emerald-300">₹{ag.amountInr.toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 capitalize">{ag.status}</td>
                <td className="px-4 py-3">
                  {data?.capabilities.manage_workforce_payroll && ag.status === 'active' && (
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          await updateAgreementStatus(ag.id, 'completed');
                          loadAll();
                        }}
                        className="text-cyan-300 hover:underline"
                      >
                        Complete
                      </button>
                      <button
                        onClick={async () => {
                          await updateAgreementStatus(ag.id, 'terminated');
                          loadAll();
                        }}
                        className="text-rose-300 hover:underline"
                      >
                        Terminate
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* MARK PAID MODAL */}
      {confirmPay && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/35 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Confirm Payment — ₹{confirmPay.amountInr.toLocaleString('en-IN')}</h3>
              <button onClick={() => setConfirmPay(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-slate-400">
              Recipient: <strong className="text-white">{confirmPay.memberName}</strong>. Enter the verified external transaction reference and date.
            </p>
            <form onSubmit={handleConfirmPaid} className="space-y-3 text-xs">
              <input required value={txId} onChange={(e) => setTxId(e.target.value)} placeholder="Verified Transaction ID / UTR" className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input required type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={txMethod} onChange={(e) => setTxMethod(e.target.value)} placeholder="Method Label (e.g. UPI / NEFT — no PINs!)" className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setConfirmPay(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300">Cancel</button>
                <button type="submit" className="rounded-lg bg-emerald-500 px-5 py-2 font-bold text-[#05101A]">Confirm Paid</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECEIPT MODAL */}
      {receiptPay && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Issue Payment Receipt</h3>
              <button onClick={() => setReceiptPay(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleIssueReceipt} className="space-y-3 text-xs">
              <input required value={rcCode} onChange={(e) => setRcCode(e.target.value)} placeholder="Receipt Code" className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white font-mono" />
              <input type="url" value={rcUrl} onChange={(e) => setRcUrl(e.target.value)} placeholder="Receipt PDF / Drive URL (optional)" className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <textarea rows={2} value={rcNotes} onChange={(e) => setRcNotes(e.target.value)} placeholder="Notes (optional)" className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReceiptPay(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300">Cancel</button>
                <button type="submit" className="rounded-lg bg-amber-500 px-5 py-2 font-bold text-[#080B16]">Issue Receipt</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
