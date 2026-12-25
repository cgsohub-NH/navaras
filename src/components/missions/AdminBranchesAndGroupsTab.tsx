import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { GitBranch, Plus, Search, Trash2, Users } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import {
  createBranchApi,
  createStudentGroupApi,
  deleteBranchApi,
  deleteStudentGroupApi,
  searchAdminStudents,
  updateBranchApi,
  type AcademicBranchDTO,
  type AdminStudentPickerDTO,
  type TaskStudentGroupDTO,
} from '../../lib/dailyMissionsClient';

interface AdminBranchesAndGroupsTabProps {
  branches: AcademicBranchDTO[];
  groups: TaskStudentGroupDTO[];
  canManageGlobal: boolean;
  onRefresh: () => Promise<void>;
}

const inputCls =
  'w-full rounded-xl border border-slate-700/80 bg-[#070D1F] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-[#06B6D4] focus:outline-none';

export function AdminBranchesAndGroupsTab({
  branches,
  groups,
  canManageGlobal,
  onRefresh,
}: AdminBranchesAndGroupsTabProps) {
  const { showToast } = useToast();

  // Branch form
  const [brCode, setBrCode] = useState('');
  const [brName, setBrName] = useState('');
  const [brShort, setBrShort] = useState('');
  const [brColor, setBrColor] = useState('#06B6D4');
  const [brAliases, setBrAliases] = useState('');
  const [brDesc, setBrDesc] = useState('');
  const [savingBranch, setSavingBranch] = useState(false);

  // Student group form
  const [grpName, setGrpName] = useState('');
  const [grpBranch, setGrpBranch] = useState('');
  const [grpDesc, setGrpDesc] = useState('');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [studentQuery, setStudentQuery] = useState('');
  const [students, setStudents] = useState<AdminStudentPickerDTO[]>([]);
  const [savingGroup, setSavingGroup] = useState(false);

  const loadStudents = useCallback(async (q: string) => {
    try {
      const list = await searchAdminStudents(q);
      setStudents(list);
    } catch {
      setStudents([]);
    }
  }, []);

  useEffect(() => {
    loadStudents('');
  }, [loadStudents]);

  const handleCreateBranch = async (e: FormEvent) => {
    e.preventDefault();
    if (!brName.trim()) {
      showToast('Enter a branch name.', 'error');
      return;
    }
    setSavingBranch(true);
    try {
      await createBranchApi({
        code: brCode.trim().toUpperCase(),
        name: brName.trim(),
        shortName: brShort.trim() || brCode.trim().toUpperCase(),
        description: brDesc.trim(),
        colorHex: brColor,
        aliases: brAliases
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setBrCode('');
      setBrName('');
      setBrShort('');
      setBrAliases('');
      setBrDesc('');
      showToast('Academic branch added.', 'success');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add branch.', 'error');
    } finally {
      setSavingBranch(false);
    }
  };

  const handleToggleBranch = async (b: AcademicBranchDTO) => {
    try {
      await updateBranchApi(b.id, { isActive: !b.isActive });
      showToast(b.isActive ? `${b.shortName} paused.` : `${b.shortName} activated.`, 'info');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleDeleteBranch = async (b: AcademicBranchDTO) => {
    try {
      await deleteBranchApi(b.id);
      showToast(`Deleted branch ${b.shortName}.`, 'info');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cannot delete branch.', 'error');
    }
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!grpName.trim()) {
      showToast('Enter a student group name.', 'error');
      return;
    }
    setSavingGroup(true);
    try {
      await createStudentGroupApi({
        name: grpName.trim(),
        description: grpDesc.trim(),
        branchCode: grpBranch,
        memberUids: selectedUids,
      });
      setGrpName('');
      setGrpDesc('');
      setGrpBranch('');
      setSelectedUids([]);
      showToast('Student group created.', 'success');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create group.', 'error');
    } finally {
      setSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (id: number) => {
    try {
      await deleteStudentGroupApi(id);
      showToast('Student group removed.', 'info');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove group.', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
      {/* Dynamic Branch Management */}
      <div className="space-y-4">
        <form onSubmit={handleCreateBranch} className="rounded-2xl mission-glass-card p-6 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#06B6D4]" />
            Add Academic Branch
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Full Branch Name</label>
              <input
                required
                value={brName}
                onChange={(e) => setBrName(e.target.value)}
                placeholder="e.g. Biotechnology Engineering"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Code</label>
              <input
                value={brCode}
                onChange={(e) => setBrCode(e.target.value)}
                placeholder="e.g. BIOTECH"
                className={`${inputCls} font-mono uppercase`}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Short Label</label>
              <input
                value={brShort}
                onChange={(e) => setBrShort(e.target.value)}
                placeholder="Biotech"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Matching Aliases (comma-separated)</label>
              <input
                value={brAliases}
                onChange={(e) => setBrAliases(e.target.value)}
                placeholder="biotech, bio, biomedical"
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs text-slate-400 mb-1">Description</label>
              <input
                value={brDesc}
                onChange={(e) => setBrDesc(e.target.value)}
                placeholder="Typical tasks & domains for this branch"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Accent Color</label>
              <input
                type="color"
                value={brColor}
                onChange={(e) => setBrColor(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-700 bg-[#070D1F] p-1 cursor-pointer"
              />
            </div>
          </div>
          <button type="submit" disabled={savingBranch} className="btn-mission-cyan w-full py-2.5 text-xs">
            <Plus className="w-3.5 h-3.5" />
            {savingBranch ? 'Saving...' : 'Add Branch'}
          </button>
        </form>

        <div className="rounded-2xl mission-glass-card p-5 space-y-2.5">
          <h4 className="text-sm font-bold text-white">Active &amp; Registered Branches ({branches.length})</h4>
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {branches.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-800 bg-[#060B19]/75 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: b.colorHex }} />
                    <p className="text-sm font-semibold text-white truncate">{b.name}</p>
                    <span className="font-mono text-[10px] text-slate-400">{b.code}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {b.description || `Aliases: ${b.aliases.join(', ') || b.code}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleBranch(b)}
                    className="btn-secondary px-3 py-1 text-[11px]"
                  >
                    {b.isActive ? 'Pause' : 'Enable'}
                  </button>
                  {canManageGlobal && !b.isSystemDefault && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBranch(b)}
                      className="btn-icon h-8 w-8 text-rose-400"
                      title="Delete custom branch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Student Group Management */}
      <div className="space-y-4">
        <form onSubmit={handleCreateGroup} className="rounded-2xl mission-glass-card p-6 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FF9933]" />
            Create Student Group
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Group Name</label>
              <input
                required
                value={grpName}
                onChange={(e) => setGrpName(e.target.value)}
                placeholder="e.g. SIH 2026 Finalists"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Primary Branch (optional)</label>
              <select value={grpBranch} onChange={(e) => setGrpBranch(e.target.value)} className={inputCls}>
                <option value="">Cross-Branch Group</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.code}>{b.shortName} ({b.code})</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Description</label>
            <input
              value={grpDesc}
              onChange={(e) => setGrpDesc(e.target.value)}
              placeholder="Purpose or cohort label"
              className={inputCls}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Select Students ({selectedUids.length} selected)</span>
              <div className="relative w-44">
                <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={studentQuery}
                  onChange={(e) => {
                    setStudentQuery(e.target.value);
                    loadStudents(e.target.value);
                  }}
                  placeholder="Search students..."
                  className="w-full rounded-lg border border-slate-700 bg-[#060B19] pl-7 pr-2 py-1 text-[11px] text-white"
                />
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#060B19]/75 p-2.5 max-h-44 overflow-y-auto space-y-1.5">
              {students.length === 0 ? (
                <p className="text-xs text-slate-500 py-2 text-center">No matching students found.</p>
              ) : (
                students.map((st) => {
                  const checked = selectedUids.includes(st.uid);
                  return (
                    <label
                      key={st.uid}
                      className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer rounded-lg px-2 py-1 hover:bg-white/5"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedUids((prev) =>
                              checked ? prev.filter((u) => u !== st.uid) : [...prev, st.uid]
                            )
                          }
                          className="accent-[#FF9933]"
                        />
                        <span className="truncate">{st.displayName}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0 truncate max-w-[140px]">
                        {st.branch || 'General'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
          <button type="submit" disabled={savingGroup} className="btn-primary w-full py-2.5 text-xs">
            <Plus className="w-3.5 h-3.5" />
            {savingGroup ? 'Creating...' : 'Create Student Group'}
          </button>
        </form>

        <div className="rounded-2xl mission-glass-card p-5 space-y-2.5">
          <h4 className="text-sm font-bold text-white">Existing Groups ({groups.length})</h4>
          {groups.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No student groups created yet.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {groups.map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-slate-800 bg-[#060B19]/75 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{g.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {g.branchCode || 'Cross-Branch'} · {g.memberUids.length} member{g.memberUids.length === 1 ? '' : 's'}
                      {g.description ? ` · ${g.description}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(g.id)}
                    className="btn-icon h-8 w-8 text-rose-400 shrink-0"
                    title="Delete group"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
