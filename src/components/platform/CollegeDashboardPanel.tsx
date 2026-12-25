import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  GraduationCap,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  downloadCollegeCsvExport,
  fetchCollegeOptions,
  fetchCollegeOverview,
  fetchCollegeProjects,
  fetchCollegeStudents,
  verifyCollegeStudent,
  type CollegeOptionDTO,
  type CollegeOverviewDTO,
  type PlatformProfileDTO,
  type StudentProjectDTO,
} from '../../lib/platformClient';
import { useAppearance } from '../../contexts/AppearanceContext';
import { useToast } from '../../contexts/ToastContext';

export function CollegeDashboardPanel() {
  const { myRbac } = useAppearance();
  const { showToast } = useToast();
  const isGlobal = myRbac?.roleKey === 'super_admin' || myRbac?.roleKey === 'admin';

  const [colleges, setColleges] = useState<CollegeOptionDTO[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<number | null>(null);
  const [overview, setOverview] = useState<CollegeOverviewDTO | null>(null);
  const [students, setStudents] = useState<PlatformProfileDTO[]>([]);
  const [projects, setProjects] = useState<StudentProjectDTO[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [view, setView] = useState<'students' | 'projects'>('students');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isGlobal) {
      fetchCollegeOptions()
        .then((list) => {
          setColleges(list);
          if (list.length > 0 && !selectedCollegeId) setSelectedCollegeId(list[0].id);
        })
        .catch(() => undefined);
    }
  }, [isGlobal, selectedCollegeId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, stu, prj] = await Promise.all([
        fetchCollegeOverview(isGlobal ? selectedCollegeId : undefined),
        fetchCollegeStudents({
          collegeId: isGlobal ? selectedCollegeId : undefined,
          search,
          page,
        }),
        fetchCollegeProjects({
          collegeId: isGlobal ? selectedCollegeId : undefined,
          search,
          page: 1,
        }),
      ]);
      setOverview(ov);
      setStudents(stu.items);
      setTotalPages(stu.totalPages);
      setProjects(prj.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load college dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isGlobal, selectedCollegeId, search, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleVerify = async (stu: PlatformProfileDTO) => {
    try {
      await verifyCollegeStudent(stu.uid, !stu.verified);
      showToast(`${stu.displayName} ${!stu.verified ? 'verified' : 'unverified'}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update verification.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#080B16] dark:text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-[#000080] dark:text-[#FF9933]" />
            College Management Dashboard
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {overview?.college
              ? `${overview.college.name} · ${[overview.college.city, overview.college.state].filter(Boolean).join(', ')}`
              : 'Manage your assigned campus chapter, verify students, and review chapter innovation metrics.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isGlobal && colleges.length > 0 && (
            <select
              value={selectedCollegeId || ''}
              onChange={(e) => {
                setSelectedCollegeId(Number(e.target.value) || null);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3 py-2 text-xs font-semibold"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
          {overview?.assigned && (
            <button
              onClick={() =>
                downloadCollegeCsvExport(isGlobal ? selectedCollegeId : undefined).catch((err) =>
                  showToast(err.message, 'error')
                )
              }
              className="btn-navaras btn-navaras-outline px-3.5 py-2 text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {!loading && !overview?.assigned ? (
        <div className="rounded-2xl navaras-flag-card border border-dashed border-amber-400/60 p-10 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-[#FF9933] mx-auto" />
          <p className="text-sm font-bold text-[#080B16] dark:text-white">No Partner College Assigned Yet</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Ask a Super Admin to register a partner college in the Business Hub and assign your account to that chapter to unlock student verification and chapter analytics.
          </p>
        </div>
      ) : (
        <>
          {overview?.stats && (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: 'Students', value: overview.stats.totalStudents },
                { label: 'Verified', value: overview.stats.verifiedStudents },
                { label: 'Consented', value: overview.stats.consentedStudents },
                { label: 'Projects', value: overview.stats.totalProjects },
                { label: 'Certificates', value: overview.stats.issuedCertificates },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                  <p className="font-display text-2xl font-extrabold text-[#080B16] dark:text-white mt-1 tabular-nums">{k.value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-1">
              <button
                onClick={() => setView('students')}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
                  view === 'students' ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Chapter Students
              </button>
              <button
                onClick={() => setView('projects')}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
                  view === 'projects' ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Chapter Projects ({projects.length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search students or projects..."
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-[#080B16] pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          {view === 'students' ? (
            <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100/80 dark:bg-white/5 text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Branch / Year</th>
                      <th className="px-4 py-3">Roll No</th>
                      <th className="px-4 py-3">Consent</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {students.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No students registered under this chapter yet.</td></tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.uid} className="hover:bg-white/40 dark:hover:bg-white/5">
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#080B16] dark:text-white">{s.displayName}</p>
                            <p className="text-[11px] text-slate-500">{s.email}</p>
                          </td>
                          <td className="px-4 py-3">{s.branch || '—'} · {s.yearOfStudy || '—'}</td>
                          <td className="px-4 py-3 font-mono">{s.rollNumber || '—'}</td>
                          <td className="px-4 py-3">
                            {s.consentPrivacyAccepted ? (
                              <span className="text-[#138808] dark:text-emerald-400 font-semibold">Accepted</span>
                            ) : (
                              <span className="text-amber-600 font-semibold">Pending</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {s.verified ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-[#138808] dark:text-emerald-300 px-2.5 py-0.5 font-bold">
                                <CheckCircle2 className="w-3 h-3" /> Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2.5 py-0.5 font-bold">
                                <XCircle className="w-3 h-3" /> Pending
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => toggleVerify(s)}
                              className={`rounded-lg px-3 py-1.5 font-bold text-[11px] ${
                                s.verified ? 'border border-slate-300 dark:border-slate-600' : 'bg-[#138808] text-white'
                              }`}
                            >
                              {s.verified ? 'Unverify' : 'Verify Student'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="p-3 border-t border-slate-200/70 dark:border-slate-800 flex justify-center gap-2">
                  <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-navaras btn-navaras-outline px-3 py-1 text-xs disabled:opacity-50">Prev</button>
                  <span className="text-xs font-semibold py-1">Page {page} / {totalPages}</span>
                  <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-navaras btn-navaras-outline px-3 py-1 text-xs disabled:opacity-50">Next</button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {projects.length === 0 ? (
                <div className="md:col-span-2 rounded-2xl navaras-flag-card p-8 text-center text-xs text-slate-500">
                  No projects submitted from this college yet.
                </div>
              ) : (
                projects.map((p) => (
                  <div key={p.id} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[11px] text-slate-500">{p.projectCode} · {p.category}</p>
                        <h4 className="font-display text-sm font-bold text-[#080B16] dark:text-white">{p.title}</h4>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-[10px] font-bold uppercase">
                        {p.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{p.summary}</p>
                    <p className="text-[11px] text-slate-500">By {p.ownerName} · Score: {p.reviewScore}/30</p>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
