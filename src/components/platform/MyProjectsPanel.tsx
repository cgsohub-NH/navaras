import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  Github,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  createPlatformProject,
  deletePlatformProject,
  fetchMyPlatformProjects,
  fetchPlatformMeta,
  updatePlatformProject,
  type StudentProjectDTO,
} from '../../lib/platformClient';
import { useToast } from '../../contexts/ToastContext';

const STATUS_BADGE: Record<string, string> = {
  draft: 'bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  submitted: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  under_review: 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300',
  approved: 'bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300',
  featured: 'bg-[#FF9933]/20 text-[#9a4d00] dark:text-[#FF9933]',
  revision_requested: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300',
  rejected: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
};

export function MyProjectsPanel() {
  const { showToast } = useToast();
  const [projects, setProjects] = useState<StudentProjectDTO[]>([]);
  const [categories, setCategories] = useState<string[]>(['AI & ML', 'AgriTech', 'HealthTech', 'Clean Energy', 'EdTech', 'Web & Mobile']);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentProjectDTO | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [solutionOverview, setSolutionOverview] = useState('');
  const [category, setCategory] = useState('AI & ML');
  const [techStackCsv, setTechStackCsv] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [status, setStatus] = useState<'draft' | 'submitted'>('submitted');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, meta] = await Promise.all([
        fetchMyPlatformProjects(),
        fetchPlatformMeta().catch(() => null),
      ]);
      setProjects(list);
      if (meta?.categories?.length) setCategories(meta.categories);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load projects.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSummary('');
    setProblemStatement('');
    setSolutionOverview('');
    setCategory(categories[0] || 'AI & ML');
    setTechStackCsv('');
    setRepositoryUrl('');
    setDemoUrl('');
    setStatus('submitted');
    setFormOpen(true);
  };

  const openEdit = (p: StudentProjectDTO) => {
    setEditing(p);
    setTitle(p.title);
    setSummary(p.summary);
    setProblemStatement(p.problemStatement);
    setSolutionOverview(p.solutionOverview);
    setCategory(p.category);
    setTechStackCsv(p.techStack.join(', '));
    setRepositoryUrl(p.repositoryUrl);
    setDemoUrl(p.demoUrl);
    setStatus(p.status === 'draft' ? 'draft' : 'submitted');
    setFormOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        summary,
        problemStatement,
        solutionOverview,
        category,
        techStack: techStackCsv.split(',').map((s) => s.trim()).filter(Boolean),
        repositoryUrl,
        demoUrl,
        status,
      };
      if (editing) {
        await updatePlatformProject(editing.id, payload);
        showToast('Project updated successfully.', 'success');
      } else {
        await createPlatformProject(payload);
        showToast(
          status === 'submitted' ? 'Project submitted for mentor review!' : 'Project saved as draft.',
          'success'
        );
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deletePlatformProject(id);
      showToast('Project deleted.', 'info');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete project.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#080B16]/90 px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]/50';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5">
        <div>
          <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
            <FolderGit2 className="w-5 h-5 text-[#FF9933]" />
            Project Upload &amp; Management Hub
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Upload prototypes, save drafts, submit for mentor evaluation, and track live review scores.
          </p>
        </div>
        <button onClick={openCreate} className="btn-navaras btn-navaras-saffron px-4 py-2.5 text-xs">
          <Plus className="w-4 h-4" />
          Upload New Project
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl navaras-flag-card border border-[#FF9933]/50 p-6 space-y-4 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base font-bold text-[#080B16] dark:text-white">
              {editing ? `Edit Project (${editing.projectCode})` : 'Upload Student Innovation Project'}
            </h4>
            <button type="button" onClick={() => setFormOpen(false)} className="text-slate-500 hover:text-[#080B16] dark:hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Project Title *</label>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Solar Irrigation Controller for Small Farms" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Category</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Submission Status</label>
              <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'submitted')}>
                <option value="submitted">Submit for Mentor Review</option>
                <option value="draft">Save as Draft</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Executive Summary *</label>
              <textarea className={inputCls} rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} required placeholder="Concise overview of what your project accomplishes..." />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Problem Statement</label>
              <textarea className={inputCls} rows={3} value={problemStatement} onChange={(e) => setProblemStatement(e.target.value)} placeholder="What real-world problem does this solve?" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Solution Overview</label>
              <textarea className={inputCls} rows={3} value={solutionOverview} onChange={(e) => setSolutionOverview(e.target.value)} placeholder="How does your architecture or prototype work?" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tech Stack (comma separated)</label>
              <input className={inputCls} value={techStackCsv} onChange={(e) => setTechStackCsv(e.target.value)} placeholder="TypeScript, React, ESP32, PostgreSQL" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Repository URL (https://)</label>
              <input className={inputCls} value={repositoryUrl} onChange={(e) => setRepositoryUrl(e.target.value)} placeholder="https://github.com/..." />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Live Demo / Video URL (https://)</label>
              <input className={inputCls} value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} placeholder="https://..." />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-navaras btn-navaras-primary px-5 py-2 text-xs disabled:opacity-60">
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Project'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-500">
          Loading your innovation projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl navaras-flag-card border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
          <FolderGit2 className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-[#080B16] dark:text-white">No projects uploaded yet</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Upload your first campus innovation project to earn the First Project Shipped digital badge and receive structured mentor feedback.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((p) => (
            <div key={p.id} className="rounded-2xl navaras-flag-card navaras-card-interactive border border-white/75 dark:border-slate-700/70 p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {p.projectCode} · {p.category}
                  </span>
                  <h4 className="font-display text-base font-bold text-[#080B16] dark:text-white mt-0.5">
                    {p.title}
                  </h4>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shrink-0 ${STATUS_BADGE[p.status] || STATUS_BADGE.draft}`}>
                  {p.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{p.summary}</p>
              {p.techStack.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {p.techStack.slice(0, 6).map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded-md bg-slate-100/90 dark:bg-white/10 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      {t}
                    </span>
                  ))}
                </div>
              )}
              {p.reviewScore > 0 && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs">
                  <p className="font-bold text-[#138808] dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mentor Evaluation: {p.reviewScore}/30 {p.mentorName ? `· by ${p.mentorName}` : ''}
                  </p>
                  {p.mentorFeedback && (
                    <p className="text-slate-700 dark:text-slate-200 mt-1 flex items-start gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      {p.mentorFeedback}
                    </p>
                  )}
                </div>
              )}
              <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-xs">
                  {p.repositoryUrl && (
                    <a href={p.repositoryUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#000080] dark:text-[#FF9933] hover:underline">
                      <Github className="w-3.5 h-3.5" /> Code
                    </a>
                  )}
                  {p.demoUrl && (
                    <a href={p.demoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#138808] dark:text-emerald-400 hover:underline">
                      <ExternalLink className="w-3.5 h-3.5" /> Demo
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => openEdit(p)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-[#FF9933]">
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                  <button onClick={() => handleDelete(p.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 px-2.5 py-1 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-500/10">
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
