import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { GraduationCap, IndianRupee, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createCollegeApi,
  deleteCollegeApi,
  fetchAdminColleges,
  formatInr,
  recordTransactionApi,
  updateCollegeApi,
  type PartnerCollegeDTO,
} from '../../lib/businessClient';
import { useToast } from '../../contexts/ToastContext';

const inputCls =
  'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none';

export function AdminCollegesPanel() {
  const { showToast } = useToast();
  const [colleges, setColleges] = useState<PartnerCollegeDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingCollegeId, setEditingCollegeId] = useState<number | null>(null);

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [chapterName, setChapterName] = useState('');
  const [coordinatorName, setCoordinatorName] = useState('');
  const [coordinatorEmail, setCoordinatorEmail] = useState('');
  const [coordinatorPhone, setCoordinatorPhone] = useState('');
  const [agreementRef, setAgreementRef] = useState('');
  const [agreementUrl, setAgreementUrl] = useState('');
  const [annualFeeInr, setAnnualFeeInr] = useState(30000);
  const [activeStudentsCount, setActiveStudentsCount] = useState(0);
  const [eventsHostedCount, setEventsHostedCount] = useState(0);
  const [projectsSubmittedCount, setProjectsSubmittedCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminColleges();
      setColleges(data.colleges);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load partner colleges.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditingCollegeId(null);
    setName('');
    setCity('');
    setStateName('');
    setChapterName('');
    setCoordinatorName('');
    setCoordinatorEmail('');
    setCoordinatorPhone('');
    setAgreementRef('');
    setAgreementUrl('');
    setAnnualFeeInr(30000);
    setActiveStudentsCount(0);
    setEventsHostedCount(0);
    setProjectsSubmittedCount(0);
  };

  const handleEdit = (c: PartnerCollegeDTO) => {
    setEditingCollegeId(c.id);
    setName(c.name);
    setCity(c.city || '');
    setStateName(c.state || '');
    setChapterName(c.chapterName || '');
    setCoordinatorName(c.coordinatorName || '');
    setCoordinatorEmail(c.coordinatorEmail || '');
    setCoordinatorPhone(c.coordinatorPhone || '');
    setAgreementRef(c.agreementRef || '');
    setAgreementUrl(c.agreementUrl || '');
    setAnnualFeeInr(c.annualFeeInr || 0);
    setActiveStudentsCount(c.activeStudentsCount || 0);
    setEventsHostedCount(c.eventsHostedCount || 0);
    setProjectsSubmittedCount(c.projectsSubmittedCount || 0);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name,
        city,
        state: stateName,
        chapterName,
        coordinatorName,
        coordinatorEmail,
        coordinatorPhone,
        agreementRef,
        agreementUrl,
        annualFeeInr,
        activeStudentsCount,
        eventsHostedCount,
        projectsSubmittedCount,
      };
      if (editingCollegeId) {
        await updateCollegeApi(editingCollegeId, payload);
        showToast('Partner college updated.', 'success');
      } else {
        await createCollegeApi({ ...payload, partnershipStatus: 'active' });
        showToast('Partner college & campus chapter created.', 'success');
      }
      resetForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save college.', 'error');
    }
  };

  const handleLogFee = async (c: PartnerCollegeDTO) => {
    try {
      await recordTransactionApi({
        category: 'college_partnership',
        entityId: c.id,
        entityName: c.name,
        description: `Annual institutional partnership for ${c.chapterName || c.name}`,
        amountInr: c.annualFeeInr || 0,
      });
      showToast(`Pending payment recorded for ${c.name}. Verify in Financial Dashboard.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log payment.', 'error');
    }
  };

  const chartData = colleges.slice(0, 8).map((c) => ({
    name: c.name.length > 14 ? `${c.name.slice(0, 14)}…` : c.name,
    students: c.activeStudentsCount,
    projects: c.projectsSubmittedCount,
    events: c.eventsHostedCount,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-[#138808]" />
          College Partnerships &amp; Campus Chapters
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Register partner colleges, launch NAVARAS campus chapters, assign coordinators, manage MoUs, and view participation analytics.
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#138808]" /> {editingCollegeId ? 'Edit Partner College / Chapter' : 'Register Partner College / Chapter'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <input required placeholder="College / University Name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          <input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
          <input placeholder="State" value={stateName} onChange={(e) => setStateName(e.target.value)} className={inputCls} />
          <input placeholder="NAVARAS Chapter Name" value={chapterName} onChange={(e) => setChapterName(e.target.value)} className={inputCls} />
          <input placeholder="Coordinator Name" value={coordinatorName} onChange={(e) => setCoordinatorName(e.target.value)} className={inputCls} />
          <input type="email" placeholder="Coordinator Email" value={coordinatorEmail} onChange={(e) => setCoordinatorEmail(e.target.value)} className={inputCls} />
          <input placeholder="Coordinator Phone" value={coordinatorPhone} onChange={(e) => setCoordinatorPhone(e.target.value)} className={inputCls} />
          <input placeholder="Agreement / MoU Ref" value={agreementRef} onChange={(e) => setAgreementRef(e.target.value)} className={inputCls} />
          <input placeholder="Agreement URL (https://...)" value={agreementUrl} onChange={(e) => setAgreementUrl(e.target.value)} className={inputCls} />
          <input type="number" min={0} placeholder="Annual Partnership Fee (INR)" value={annualFeeInr} onChange={(e) => setAnnualFeeInr(Number(e.target.value))} className={`${inputCls} font-mono`} />
          <input type="number" min={0} placeholder="Active Students" value={activeStudentsCount} onChange={(e) => setActiveStudentsCount(Number(e.target.value))} className={`${inputCls} font-mono`} />
          <input type="number" min={0} placeholder="Events Hosted" value={eventsHostedCount} onChange={(e) => setEventsHostedCount(Number(e.target.value))} className={`${inputCls} font-mono`} />
          <input type="number" min={0} placeholder="Projects Submitted" value={projectsSubmittedCount} onChange={(e) => setProjectsSubmittedCount(Number(e.target.value))} className={`${inputCls} font-mono`} />
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className="rounded-lg bg-[#138808] hover:bg-[#117607] px-5 py-2 text-xs font-semibold text-white">
            {editingCollegeId ? 'Update College Partner' : 'Register College Partner'}
          </button>
          {editingCollegeId && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800">
              Cancel
            </button>
          )}
        </div>
      </form>

      {chartData.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
          <h3 className="text-sm font-semibold text-white mb-4">College-wise Participation Analytics</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ backgroundColor: '#080B16', border: '1px solid #1E293B', borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="students" name="Students" fill="#138808" radius={[4, 4, 0, 0]} />
                <Bar dataKey="projects" name="Projects" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="events" name="Events" fill="#FF9933" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
        {loading ? (
          <p className="p-8 text-xs text-slate-400">Loading partner colleges...</p>
        ) : colleges.length === 0 ? (
          <p className="p-8 text-xs text-slate-400">No partner colleges registered yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-800 bg-[#080B16]/70 text-left text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">College &amp; Chapter</th>
                <th className="px-5 py-3 font-medium">Coordinator</th>
                <th className="px-5 py-3 font-medium">Participation</th>
                <th className="px-5 py-3 font-medium">Annual Fee</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {colleges.map((c) => (
                <tr key={c.id} className="hover:bg-slate-800/20">
                  <td className="px-5 py-3">
                    <p className="font-medium text-white">{c.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {c.chapterName || 'NAVARAS Chapter'} · {[c.city, c.state].filter(Boolean).join(', ') || 'India'}
                    </p>
                    {c.agreementUrl && (
                      <a href={c.agreementUrl} target="_blank" rel="noreferrer" className="inline-block text-[11px] text-[#06B6D4] underline mt-0.5">
                        View MoU {c.agreementRef ? `(${c.agreementRef})` : ''}
                      </a>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-300">
                    <p>{c.coordinatorName || '—'}</p>
                    <p className="text-[11px] text-slate-500">{c.coordinatorEmail || ''}</p>
                  </td>
                  <td className="px-5 py-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                    {c.activeStudentsCount} students · {c.projectsSubmittedCount} proj · {c.eventsHostedCount} ev
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-white">{formatInr(c.annualFeeInr || 0)}</td>
                  <td className="px-5 py-3">
                    <select
                      value={c.partnershipStatus}
                      onChange={async (e) => {
                        await updateCollegeApi(c.id, { partnershipStatus: e.target.value });
                        await load();
                      }}
                      className="rounded border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-slate-200"
                    >
                      <option value="pending">Pending</option>
                      <option value="active">Active</option>
                      <option value="mou_signed">MoU Signed</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {(c.annualFeeInr || 0) > 0 && (
                        <button
                          onClick={() => handleLogFee(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400"
                        >
                          <IndianRupee className="w-3 h-3" /> Log Fee
                        </button>
                      )}
                      <button
                        onClick={() => handleEdit(c)}
                        title="Edit college & participation metrics"
                        className="p-1.5 text-slate-400 hover:text-[#06B6D4]"
                        aria-label="Edit college"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={async () => {
                          await deleteCollegeApi(c.id);
                          await load();
                        }}
                        className="p-1.5 text-slate-500 hover:text-rose-400"
                        aria-label="Delete college"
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
    </div>
  );
}
