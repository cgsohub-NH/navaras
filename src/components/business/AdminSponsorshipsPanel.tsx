import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FileSignature, Handshake, History, Pencil, Plus, Trash2, IndianRupee } from 'lucide-react';
import {
  createAgreementApi,
  createSponsorApi,
  deleteAgreementApi,
  deleteSponsorApi,
  fetchAdminSponsors,
  formatInr,
  recordTransactionApi,
  updateAgreementStatusApi,
  updateSponsorApi,
  type BusinessTransactionDTO,
  type SponsorAgreementDTO,
  type SponsorDTO,
} from '../../lib/businessClient';
import { useToast } from '../../contexts/ToastContext';

const inputCls =
  'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none';

const PACKAGES = ['Title', 'Platinum', 'Gold', 'Silver', 'Partner'];

export function AdminSponsorshipsPanel() {
  const { showToast } = useToast();
  const [sponsors, setSponsors] = useState<SponsorDTO[]>([]);
  const [agreements, setAgreements] = useState<SponsorAgreementDTO[]>([]);
  const [transactions, setTransactions] = useState<BusinessTransactionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'sponsors' | 'agreements' | 'history'>('sponsors');
  const [editingSponsorId, setEditingSponsorId] = useState<number | null>(null);

  // Sponsor form
  const [name, setName] = useState('');
  const [tier, setTier] = useState('Gold');
  const [industry, setIndustry] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [amountInr, setAmountInr] = useState(50000);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

  // Agreement form
  const [agSponsorId, setAgSponsorId] = useState('');
  const [agTitle, setAgTitle] = useState('');
  const [agRef, setAgRef] = useState('');
  const [agUrl, setAgUrl] = useState('');
  const [agSigned, setAgSigned] = useState('');
  const [agValid, setAgValid] = useState('');
  const [agDeliverables, setAgDeliverables] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminSponsors();
      setSponsors(data.sponsors);
      setAgreements(data.agreements);
      setTransactions(data.transactions || []);
      if (!agSponsorId && data.sponsors.length > 0) {
        setAgSponsorId(String(data.sponsors[0].id));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load sponsors.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, agSponsorId]);

  useEffect(() => {
    load();
  }, [load]);

  const resetSponsorForm = () => {
    setEditingSponsorId(null);
    setName('');
    setTier('Gold');
    setIndustry('');
    setContactName('');
    setContactEmail('');
    setWebsiteUrl('');
    setLogoUrl('');
    setBannerUrl('');
    setAmountInr(50000);
    setStartDate('');
    setEndDate('');
    setNotes('');
  };

  const handleEditSponsor = (s: SponsorDTO) => {
    setEditingSponsorId(s.id);
    setName(s.name);
    setTier(s.packageTier || 'Gold');
    setIndustry(s.industry || '');
    setContactName(s.contactName || '');
    setContactEmail(s.contactEmail || '');
    setWebsiteUrl(s.websiteUrl || '');
    setLogoUrl(s.logoUrl || '');
    setBannerUrl(s.bannerUrl || '');
    setAmountInr(s.amountInr || 0);
    setStartDate(s.startDate || '');
    setEndDate(s.endDate || '');
    setNotes(s.notes || '');
  };

  const handleAddSponsor = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name,
        packageTier: tier,
        industry,
        contactName,
        contactEmail,
        websiteUrl,
        logoUrl,
        bannerUrl,
        amountInr,
        startDate,
        endDate,
        notes,
      };
      if (editingSponsorId) {
        await updateSponsorApi(editingSponsorId, payload);
        showToast('Sponsor updated successfully.', 'success');
      } else {
        await createSponsorApi({ ...payload, status: 'active', paymentStatus: 'pending' });
        showToast('Sponsor added successfully.', 'success');
      }
      resetSponsorForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save sponsor.', 'error');
    }
  };

  const handleLogPayment = async (s: SponsorDTO) => {
    try {
      await recordTransactionApi({
        category: 'sponsorship',
        entityId: s.id,
        entityName: s.name,
        description: `${s.packageTier} sponsorship package payment`,
        amountInr: s.amountInr || 0,
      });
      showToast(`Pending payment recorded for ${s.name}. Verify in Financial Dashboard.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment.', 'error');
    }
  };

  const handleAddAgreement = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createAgreementApi({
        sponsorId: Number(agSponsorId),
        title: agTitle,
        referenceCode: agRef,
        agreementUrl: agUrl,
        signedDate: agSigned,
        validUntil: agValid,
        deliverables: agDeliverables,
        status: agSigned ? 'signed' : 'draft',
      });
      setAgTitle('');
      setAgRef('');
      setAgUrl('');
      setAgSigned('');
      setAgValid('');
      setAgDeliverables('');
      showToast('Sponsorship agreement saved.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add agreement.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
            <Handshake className="w-5 h-5 text-[#FF9933]" />
            Company Sponsorship Management
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Manage sponsors, packages, logos, banners, agreements, and payment history.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSubTab('sponsors')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              subTab === 'sponsors'
                ? 'bg-[#FF9933] text-[#080B16]'
                : 'border border-slate-700 bg-[#0C1224] text-slate-300'
            }`}
          >
            Sponsors ({sponsors.length})
          </button>
          <button
            onClick={() => setSubTab('agreements')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              subTab === 'agreements'
                ? 'bg-[#FF9933] text-[#080B16]'
                : 'border border-slate-700 bg-[#0C1224] text-slate-300'
            }`}
          >
            Agreements ({agreements.length})
          </button>
          <button
            onClick={() => setSubTab('history')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              subTab === 'history'
                ? 'bg-[#FF9933] text-[#080B16]'
                : 'border border-slate-700 bg-[#0C1224] text-slate-300'
            }`}
          >
            History ({transactions.length})
          </button>
        </div>
      </div>

      {subTab === 'sponsors' ? (
        <>
          <form onSubmit={handleAddSponsor} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#FF9933]" /> {editingSponsorId ? 'Edit Sponsor & Package' : 'Add Sponsor & Package'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <input required placeholder="Sponsor / Company Name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
              <select value={tier} onChange={(e) => setTier(e.target.value)} className={inputCls}>
                {PACKAGES.map((p) => (
                  <option key={p} value={p}>{p} Package</option>
                ))}
              </select>
              <input placeholder="Industry (e.g., FinTech, Cloud)" value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls} />
              <input placeholder="Contact Person" value={contactName} onChange={(e) => setContactName(e.target.value)} className={inputCls} />
              <input type="email" placeholder="Contact Email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={inputCls} />
              <input type="number" min={0} placeholder="Package Value (INR)" value={amountInr} onChange={(e) => setAmountInr(Number(e.target.value))} className={`${inputCls} font-mono`} />
              <input placeholder="Website URL (https://...)" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} className={inputCls} />
              <input placeholder="Logo URL (https://...)" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} className={inputCls} />
              <input placeholder="Banner URL (https://...)" value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} className={inputCls} />
              <input type="date" aria-label="Start date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
              <input type="date" aria-label="End date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
              <input placeholder="Notes / deliverables summary" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" className="rounded-lg bg-[#FF9933] hover:bg-[#f08b24] px-5 py-2 text-xs font-semibold text-[#080B16]">
                {editingSponsorId ? 'Update Sponsor' : 'Save Sponsor'}
              </button>
              {editingSponsorId && (
                <button type="button" onClick={resetSponsorForm} className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800">
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
            {loading ? (
              <p className="p-8 text-xs text-slate-400">Loading sponsors...</p>
            ) : sponsors.length === 0 ? (
              <p className="p-8 text-xs text-slate-400">No sponsors registered yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Sponsor</th>
                    <th className="px-5 py-3 font-medium">Package</th>
                    <th className="px-5 py-3 font-medium">Value</th>
                    <th className="px-5 py-3 font-medium">Duration</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Payment</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {sponsors.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-800/20">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {s.logoUrl ? (
                            <img src={s.logoUrl} alt={s.name} className="h-8 w-8 rounded-md object-contain bg-white/95 p-0.5 shrink-0" />
                          ) : (
                            <div className="h-8 w-8 rounded-md bg-slate-800 text-xs font-bold text-[#FF9933] flex items-center justify-center shrink-0">
                              {s.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-white">{s.name}</p>
                            <p className="text-[11px] text-slate-400">{s.industry || 'Partner'}</p>
                            {s.bannerUrl && (
                              <img src={s.bannerUrl} alt={`${s.name} banner`} className="mt-1.5 h-8 w-24 rounded object-cover border border-slate-700" />
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#FF9933] font-semibold">{s.packageTier}</td>
                      <td className="px-5 py-3 font-mono text-xs text-white">{formatInr(s.amountInr || 0)}</td>
                      <td className="px-5 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {s.startDate || '—'} → {s.endDate || '—'}
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={s.status || 'active'}
                          onChange={async (e) => {
                            await updateSponsorApi(s.id, { status: e.target.value });
                            await load();
                          }}
                          className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                        >
                          <option value="active">Active</option>
                          <option value="negotiating">Negotiating</option>
                          <option value="expired">Expired</option>
                          <option value="archived">Archived</option>
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={s.paymentStatus || 'pending'}
                          onChange={async (e) => {
                            await updateSponsorApi(s.id, { paymentStatus: e.target.value });
                            await load();
                          }}
                          className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                        >
                          <option value="pending">Pending</option>
                          <option value="verified">Verified</option>
                          <option value="overdue">Overdue</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {(s.amountInr || 0) > 0 && (
                            <button
                              onClick={() => handleLogPayment(s)}
                              title="Log payment to Financial Ledger"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/20"
                            >
                              <IndianRupee className="w-3 h-3" /> Log Payment
                            </button>
                          )}
                          <button
                            onClick={() => handleEditSponsor(s)}
                            title="Edit sponsor"
                            className="p-1.5 text-slate-400 hover:text-[#06B6D4]"
                            aria-label="Edit sponsor"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={async () => {
                              await deleteSponsorApi(s.id);
                              showToast('Sponsor removed.', 'info');
                              await load();
                            }}
                            className="p-1.5 text-slate-500 hover:text-rose-400"
                            aria-label="Delete sponsor"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : subTab === 'agreements' ? (
        <>
          <form onSubmit={handleAddAgreement} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <FileSignature className="w-4 h-4 text-[#06B6D4]" /> Add Sponsorship Agreement
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <select required value={agSponsorId} onChange={(e) => setAgSponsorId(e.target.value)} className={inputCls}>
                <option value="">Select Sponsor...</option>
                {sponsors.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <input required placeholder="Agreement Title" value={agTitle} onChange={(e) => setAgTitle(e.target.value)} className={inputCls} />
              <input placeholder="Reference Code (e.g., NVR-SP-2026-01)" value={agRef} onChange={(e) => setAgRef(e.target.value)} className={inputCls} />
              <input placeholder="Agreement PDF URL (https://...)" value={agUrl} onChange={(e) => setAgUrl(e.target.value)} className={inputCls} />
              <input type="date" aria-label="Signed date" value={agSigned} onChange={(e) => setAgSigned(e.target.value)} className={inputCls} />
              <input type="date" aria-label="Valid until" value={agValid} onChange={(e) => setAgValid(e.target.value)} className={inputCls} />
              <textarea rows={2} placeholder="Deliverables & obligations" value={agDeliverables} onChange={(e) => setAgDeliverables(e.target.value)} className={`sm:col-span-3 ${inputCls}`} />
            </div>
            <button type="submit" disabled={sponsors.length === 0} className="rounded-lg bg-[#06B6D4] hover:bg-[#0891b2] px-5 py-2 text-xs font-semibold text-[#080B16] disabled:opacity-50">
              Save Agreement
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
            {agreements.length === 0 ? (
              <p className="p-8 text-xs text-slate-400">No sponsorship agreements recorded yet.</p>
            ) : (
              agreements.map((ag) => {
                const sp = sponsors.find((s) => s.id === ag.sponsorId);
                return (
                  <div key={ag.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-white">{ag.title}</p>
                      <p className="text-xs text-slate-400">
                        {sp?.name || `Sponsor #${ag.sponsorId}`} · Ref: <span className="font-mono">{ag.referenceCode || '—'}</span> · Valid: {ag.validUntil || '—'}
                      </p>
                      {ag.deliverables && <p className="text-xs text-slate-300 mt-1">{ag.deliverables}</p>}
                      {ag.agreementUrl && (
                        <a href={ag.agreementUrl} target="_blank" rel="noreferrer" className="inline-block text-xs text-[#06B6D4] underline mt-1">
                          View Agreement Document
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={ag.status}
                        onChange={async (e) => {
                          await updateAgreementStatusApi(ag.id, e.target.value);
                          await load();
                        }}
                        className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                      >
                        <option value="draft">Draft</option>
                        <option value="signed">Signed</option>
                        <option value="expired">Expired</option>
                      </select>
                      <button
                        onClick={async () => {
                          await deleteAgreementApi(ag.id);
                          await load();
                        }}
                        className="p-1.5 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
              <p className="text-xs text-slate-400">Verified Sponsorship Revenue</p>
              <p className="font-mono text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
                {formatInr(transactions.filter((t) => t.paymentStatus === 'verified').reduce((a, t) => a + t.amountInr, 0))}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
              <p className="text-xs text-slate-400">Pending Sponsorship Payments</p>
              <p className="font-mono text-2xl font-bold text-amber-300 mt-1 tabular-nums">
                {formatInr(transactions.filter((t) => t.paymentStatus === 'pending').reduce((a, t) => a + t.amountInr, 0))}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5">
              <p className="text-xs text-slate-400">Past / Expired Sponsors</p>
              <p className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">
                {sponsors.filter((s) => s.status === 'expired' || s.status === 'archived').length}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
              <History className="w-4 h-4 text-[#FF9933]" />
              <h3 className="text-sm font-semibold text-white">Sponsorship Payment History</h3>
            </div>
            {transactions.length === 0 ? (
              <p className="p-8 text-xs text-slate-400">No sponsorship payments logged yet. Use &ldquo;Log Payment&rdquo; on any sponsor row.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Sponsor</th>
                    <th className="px-5 py-3 font-medium">Description</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 font-medium text-white">{t.entityName}</td>
                      <td className="px-5 py-3 text-xs text-slate-400">{t.description || '—'}</td>
                      <td className="px-5 py-3 font-mono text-[11px] text-slate-400">{t.paidDate || '—'}</td>
                      <td className="px-5 py-3 font-mono text-xs text-white">{formatInr(t.amountInr)}</td>
                      <td className="px-5 py-3">
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          t.paymentStatus === 'verified' ? 'bg-emerald-500/15 text-emerald-400' :
                          t.paymentStatus === 'pending' ? 'bg-amber-500/15 text-amber-300' :
                          'bg-rose-500/15 text-rose-400'
                        }`}>
                          {t.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
