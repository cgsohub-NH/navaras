import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Briefcase, Building2, CheckCircle2, IndianRupee, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createCompanyApi,
  createOpportunityApi,
  deleteCompanyApi,
  deleteOpportunityApi,
  fetchAdminJobsHub,
  formatInr,
  recordTransactionApi,
  updateApplicationStatusApi,
  updateCompanyApi,
  updateOpportunityApi,
  type OpportunityApplicationDTO,
  type PartnerCompanyDTO,
  type PartnerOpportunityDTO,
} from '../../lib/businessClient';
import { useToast } from '../../contexts/ToastContext';

const inputCls =
  'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none';

export function AdminJobsHubPanel() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<'companies' | 'opportunities' | 'applications'>('companies');
  const [companies, setCompanies] = useState<PartnerCompanyDTO[]>([]);
  const [opportunities, setOpportunities] = useState<PartnerOpportunityDTO[]>([]);
  const [applications, setApplications] = useState<OpportunityApplicationDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingCompanyId, setEditingCompanyId] = useState<number | null>(null);
  const [editingOppId, setEditingOppId] = useState<number | null>(null);

  // Company form
  const [cName, setCName] = useState('');
  const [cIndustry, setCIndustry] = useState('');
  const [cWebsite, setCWebsite] = useState('');
  const [cLogo, setCLogo] = useState('');
  const [cContact, setCContact] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cTier, setCTier] = useState('Hiring Partner');
  const [cFee, setCFee] = useState(25000);
  const [cDesc, setCDesc] = useState('');

  // Opportunity form
  const [oCompanyId, setOCompanyId] = useState('');
  const [oTitle, setOTitle] = useState('');
  const [oType, setOType] = useState<'internship' | 'job'>('internship');
  const [oLocation, setOLocation] = useState('Remote');
  const [oComp, setOComp] = useState('');
  const [oUrl, setOUrl] = useState('');
  const [oDeadline, setODeadline] = useState('');
  const [oDesc, setODesc] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminJobsHub();
      setCompanies(data.companies);
      setOpportunities(data.opportunities);
      setApplications(data.applications);
      if (!oCompanyId && data.companies.length > 0) {
        setOCompanyId(String(data.companies[0].id));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load job partnerships.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, oCompanyId]);

  useEffect(() => {
    load();
  }, [load]);

  const resetCompanyForm = () => {
    setEditingCompanyId(null);
    setCName('');
    setCIndustry('');
    setCWebsite('');
    setCLogo('');
    setCContact('');
    setCEmail('');
    setCTier('Hiring Partner');
    setCFee(25000);
    setCDesc('');
  };

  const handleEditCompany = (c: PartnerCompanyDTO) => {
    setEditingCompanyId(c.id);
    setCName(c.name);
    setCIndustry(c.industry || '');
    setCWebsite(c.websiteUrl || '');
    setCLogo(c.logoUrl || '');
    setCContact(c.contactName || '');
    setCEmail(c.contactEmail || '');
    setCTier(c.partnershipTier || 'Hiring Partner');
    setCFee(c.partnershipFeeInr || 0);
    setCDesc(c.description || '');
  };

  const handleAddCompany = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: cName,
        industry: cIndustry,
        websiteUrl: cWebsite,
        logoUrl: cLogo,
        contactName: cContact,
        contactEmail: cEmail,
        partnershipTier: cTier,
        partnershipFeeInr: cFee,
        description: cDesc,
      };
      if (editingCompanyId) {
        await updateCompanyApi(editingCompanyId, payload);
        showToast('Partner company updated.', 'success');
      } else {
        await createCompanyApi({ ...payload, partnershipStatus: 'active', verified: false });
        showToast('Partner company added.', 'success');
      }
      resetCompanyForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save company.', 'error');
    }
  };

  const resetOppForm = () => {
    setEditingOppId(null);
    setOTitle('');
    setOType('internship');
    setOLocation('Remote');
    setOComp('');
    setOUrl('');
    setODeadline('');
    setODesc('');
  };

  const handleEditOpportunity = (o: PartnerOpportunityDTO) => {
    setEditingOppId(o.id);
    setOCompanyId(String(o.companyId));
    setOTitle(o.title);
    setOType(o.opportunityType);
    setOLocation(o.location || 'Remote');
    setOComp(o.compensation || '');
    setOUrl(o.applicationUrl || '');
    setODeadline(o.deadline || '');
    setODesc(o.description || '');
  };

  const handleAddOpportunity = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        companyId: Number(oCompanyId),
        title: oTitle,
        opportunityType: oType,
        location: oLocation,
        compensation: oComp,
        applicationUrl: oUrl,
        deadline: oDeadline,
        description: oDesc,
      };
      if (editingOppId) {
        await updateOpportunityApi(editingOppId, payload);
        showToast('Opportunity updated.', 'success');
      } else {
        await createOpportunityApi({ ...payload, verified: false, status: 'open' });
        showToast('Opportunity created.', 'success');
      }
      resetOppForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save opportunity.', 'error');
    }
  };

  const handleLogFee = async (c: PartnerCompanyDTO) => {
    try {
      await recordTransactionApi({
        category: 'job_partnership',
        entityId: c.id,
        entityName: c.name,
        description: `${c.partnershipTier} internship/job partnership fee`,
        amountInr: c.partnershipFeeInr || 0,
      });
      showToast(`Pending payment recorded for ${c.name}. Verify in Financial Dashboard.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[#06B6D4]" />
            Internship &amp; Job Partnerships
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Verify hiring partners, publish free student internships &amp; jobs, and track referrals &amp; applications.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'companies', label: `Companies (${companies.length})` },
              { id: 'opportunities', label: `Opportunities (${opportunities.length})` },
              { id: 'applications', label: `Applications (${applications.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                subTab === t.id
                  ? 'bg-[#06B6D4] text-[#080B16]'
                  : 'border border-slate-700 bg-[#0C1224] text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'companies' && (
        <>
          <form onSubmit={handleAddCompany} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#06B6D4]" /> {editingCompanyId ? 'Edit Partner Company' : 'Add Partner Company'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <input required placeholder="Company Name" value={cName} onChange={(e) => setCName(e.target.value)} className={inputCls} />
              <input placeholder="Industry" value={cIndustry} onChange={(e) => setCIndustry(e.target.value)} className={inputCls} />
              <select value={cTier} onChange={(e) => setCTier(e.target.value)} className={inputCls}>
                <option value="Enterprise">Enterprise Partner</option>
                <option value="Hiring Partner">Hiring Partner</option>
                <option value="Standard">Standard Partner</option>
              </select>
              <input placeholder="Contact Name" value={cContact} onChange={(e) => setCContact(e.target.value)} className={inputCls} />
              <input type="email" placeholder="Contact Email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} className={inputCls} />
              <input type="number" min={0} placeholder="Partnership Fee (INR)" value={cFee} onChange={(e) => setCFee(Number(e.target.value))} className={`${inputCls} font-mono`} />
              <input placeholder="Website URL (https://...)" value={cWebsite} onChange={(e) => setCWebsite(e.target.value)} className={inputCls} />
              <input placeholder="Logo URL (https://...)" value={cLogo} onChange={(e) => setCLogo(e.target.value)} className={inputCls} />
              <input placeholder="Short description" value={cDesc} onChange={(e) => setCDesc(e.target.value)} className={inputCls} />
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" className="rounded-lg bg-[#06B6D4] px-5 py-2 text-xs font-semibold text-[#080B16]">
                {editingCompanyId ? 'Update Company' : 'Save Company'}
              </button>
              {editingCompanyId && (
                <button type="button" onClick={resetCompanyForm} className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800">
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
            {loading ? (
              <p className="p-8 text-xs text-slate-400">Loading companies...</p>
            ) : companies.length === 0 ? (
              <p className="p-8 text-xs text-slate-400">No hiring partner companies added yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Company</th>
                    <th className="px-5 py-3 font-medium">Tier</th>
                    <th className="px-5 py-3 font-medium">Fee</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Verified</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {companies.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/20">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {c.logoUrl ? (
                            <img src={c.logoUrl} alt={c.name} className="h-8 w-8 rounded-md object-contain bg-white/95 p-0.5 shrink-0" />
                          ) : (
                            <div className="h-8 w-8 rounded-md bg-slate-800 text-xs font-bold text-[#06B6D4] flex items-center justify-center shrink-0">
                              {c.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-white">{c.name}</p>
                            <p className="text-[11px] text-slate-400">{c.industry || 'Tech Partner'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-300">{c.partnershipTier}</td>
                      <td className="px-5 py-3 font-mono text-xs text-white">{formatInr(c.partnershipFeeInr || 0)}</td>
                      <td className="px-5 py-3">
                        <select
                          value={c.partnershipStatus || 'active'}
                          onChange={async (e) => {
                            await updateCompanyApi(c.id, { partnershipStatus: e.target.value });
                            await load();
                          }}
                          className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                        >
                          <option value="pending">Pending</option>
                          <option value="active">Active</option>
                          <option value="paused">Paused</option>
                          <option value="ended">Ended</option>
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        <button
                          onClick={async () => {
                            await updateCompanyApi(c.id, { verified: !c.verified });
                            showToast(`${!c.verified ? 'Verified' : 'Unverified'} ${c.name}.`, 'success');
                            await load();
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${
                            c.verified ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {c.verified ? 'Verified' : 'Verify'}
                        </button>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {(c.partnershipFeeInr || 0) > 0 && (
                            <button
                              onClick={() => handleLogFee(c)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400"
                            >
                              <IndianRupee className="w-3 h-3" /> Log Fee
                            </button>
                          )}
                          <button
                            onClick={() => handleEditCompany(c)}
                            title="Edit company"
                            className="p-1.5 text-slate-400 hover:text-[#06B6D4]"
                            aria-label="Edit company"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={async () => {
                              await deleteCompanyApi(c.id);
                              await load();
                            }}
                            className="p-1.5 text-slate-500 hover:text-rose-400"
                            aria-label="Delete company"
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
      )}

      {subTab === 'opportunities' && (
        <>
          <form onSubmit={handleAddOpportunity} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#06B6D4]" /> {editingOppId ? 'Edit Internship or Job Opportunity' : 'Publish Internship or Job Opportunity'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <select required value={oCompanyId} onChange={(e) => setOCompanyId(e.target.value)} className={inputCls}>
                <option value="">Select Company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input required placeholder="Role Title (e.g., Frontend Intern)" value={oTitle} onChange={(e) => setOTitle(e.target.value)} className={inputCls} />
              <select value={oType} onChange={(e) => setOType(e.target.value as 'internship' | 'job')} className={inputCls}>
                <option value="internship">Internship</option>
                <option value="job">Full-Time Job</option>
              </select>
              <input placeholder="Location (e.g., Bengaluru / Remote)" value={oLocation} onChange={(e) => setOLocation(e.target.value)} className={inputCls} />
              <input placeholder="Stipend / CTC (e.g., ₹25,000/mo)" value={oComp} onChange={(e) => setOComp(e.target.value)} className={inputCls} />
              <input type="date" aria-label="Deadline" value={oDeadline} onChange={(e) => setODeadline(e.target.value)} className={inputCls} />
              <input placeholder="External Application URL (optional)" value={oUrl} onChange={(e) => setOUrl(e.target.value)} className={`sm:col-span-3 ${inputCls}`} />
              <textarea rows={2} placeholder="Role description & eligibility" value={oDesc} onChange={(e) => setODesc(e.target.value)} className={`sm:col-span-3 ${inputCls}`} />
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" disabled={companies.length === 0} className="rounded-lg bg-[#06B6D4] px-5 py-2 text-xs font-semibold text-[#080B16] disabled:opacity-50">
                {editingOppId ? 'Update Opportunity' : 'Publish Opportunity'}
              </button>
              {editingOppId && (
                <button type="button" onClick={resetOppForm} className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800">
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
            {opportunities.length === 0 ? (
              <p className="p-8 text-xs text-slate-400">No internship or job listings yet.</p>
            ) : (
              opportunities.map((o) => {
                const comp = companies.find((c) => c.id === o.companyId);
                return (
                  <div key={o.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {o.title}{' '}
                        <span className="ml-1 text-[11px] font-medium uppercase text-[#06B6D4]">
                          {o.opportunityType}
                        </span>
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {comp?.name || 'Partner'} · {o.location || 'Remote'} · {o.compensation || 'Undisclosed'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async () => {
                          await updateOpportunityApi(o.id, { verified: !o.verified });
                          await load();
                        }}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                          o.verified ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {o.verified ? 'Verified' : 'Verify'}
                      </button>
                      <select
                        value={o.status}
                        onChange={async (e) => {
                          await updateOpportunityApi(o.id, { status: e.target.value });
                          await load();
                        }}
                        className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                      >
                        <option value="open">Open</option>
                        <option value="closed">Closed</option>
                        <option value="draft">Draft</option>
                      </select>
                      <button
                        onClick={() => handleEditOpportunity(o)}
                        title="Edit opportunity"
                        className="p-1.5 text-slate-400 hover:text-[#06B6D4]"
                        aria-label="Edit opportunity"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={async () => {
                          await deleteOpportunityApi(o.id);
                          await load();
                        }}
                        className="p-1.5 text-slate-500 hover:text-rose-400"
                        aria-label="Delete opportunity"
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
      )}

      {subTab === 'applications' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
          {applications.length === 0 ? (
            <p className="p-8 text-xs text-slate-400">No student applications or referrals submitted yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Applicant</th>
                  <th className="px-5 py-3 font-medium">Opportunity</th>
                  <th className="px-5 py-3 font-medium">Referral</th>
                  <th className="px-5 py-3 font-medium">Resume</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {applications.map((a) => {
                  const opp = opportunities.find((o) => o.id === a.opportunityId);
                  return (
                    <tr key={a.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-white">{a.applicantName}</p>
                        <p className="text-[11px] text-slate-400">{a.applicantEmail} · {a.branch || '—'}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-300">
                        <p>{opp?.title || `#${a.opportunityId}`}</p>
                        {a.note && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{a.note}</p>}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-[#FF9933]">{a.referralCode || '—'}</td>
                      <td className="px-5 py-3 text-xs">
                        {a.resumeUrl ? (
                          <a href={a.resumeUrl} target="_blank" rel="noreferrer" className="text-[#06B6D4] underline">
                            View
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={a.status}
                          onChange={async (e) => {
                            await updateApplicationStatusApi(a.id, e.target.value);
                            await load();
                          }}
                          className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                        >
                          <option value="submitted">Submitted</option>
                          <option value="shortlisted">Shortlisted</option>
                          <option value="referred">Referred</option>
                          <option value="hired">Hired</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
