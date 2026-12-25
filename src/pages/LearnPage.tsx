import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Map as MapIcon,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  createCourse,
  enrollInCourse,
  fetchCourses,
  fetchMyEnrollments,
  updateCourseProgress,
  type EnrollmentDTO,
  type LearningCourseDTO,
} from '../lib/ecosystemClient';
import {
  fetchSavedLearningState,
  saveRoadmapProgress,
  SKILL_ROADMAPS,
  toggleSavedCourse,
} from '../lib/mentorHubClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { PageRoute } from '../types';

const FORMAT_LABELS: Record<string, { label: string; icon: typeof BookOpen }> = {
  course: { label: 'Online Course', icon: BookOpen },
  notes: { label: 'Study Notes', icon: FileText },
  video: { label: 'Educational Video', icon: PlayCircle },
  resource: { label: 'Learning Resource', icon: Sparkles },
};

export function LearnPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [viewMode, setViewMode] = useState<'resources' | 'roadmaps'>('resources');
  const [courses, setCourses] = useState<LearningCourseDTO[]>([]);
  const [enrollments, setEnrollments] = useState<Record<number, EnrollmentDTO>>({});
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [roadmapProgress, setRoadmapProgress] = useState<Record<string, string[]>>({});
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [format, setFormat] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Technology');
  const [level, setLevel] = useState('Beginner');
  const [newFormat, setNewFormat] = useState('course');
  const [description, setDescription] = useState('');
  const [modulesCsv, setModulesCsv] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(90);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchCourses({ format, search });
      setCourses(list);
      if (user) {
        const [ens, savedState] = await Promise.all([
          fetchMyEnrollments().catch(() => []),
          fetchSavedLearningState().catch(() => ({ savedCourseIds: [], roadmaps: {} })),
        ]);
        const map: Record<number, EnrollmentDTO> = {};
        for (const e of ens) map[e.courseId] = e;
        setEnrollments(map);
        setSavedIds(savedState.savedCourseIds);
        setRoadmapProgress(savedState.roadmaps);
      } else {
        setSavedIds([]);
        setRoadmapProgress({});
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load courses.', 'error');
    } finally {
      setLoading(false);
    }
  }, [format, search, user, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleEnroll = async (courseId: number) => {
    if (!user) {
      showToast('Please sign in to enroll and track progress.', 'info');
      onNavigate('/auth');
      return;
    }
    try {
      await enrollInCourse(courseId);
      showToast('Enrolled! Track your completion progress anytime.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Enrollment failed.', 'error');
    }
  };

  const handleProgress = async (courseId: number, pct: number) => {
    setEnrollments((prev) => ({
      ...prev,
      [courseId]: { ...(prev[courseId] || { id: 0, courseId, completed: false }), progressPct: pct, completed: pct >= 100 },
    }));
    try {
      await updateCourseProgress(courseId, pct);
      if (pct >= 100) showToast('Course completed! Keep building momentum.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update progress.', 'error');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createCourse({
        title,
        category,
        level,
        format: newFormat,
        description,
        modules: modulesCsv.split(',').map((s) => s.trim()).filter(Boolean),
        resourceUrl,
        durationMinutes,
      });
      showToast('Learning resource published!', 'success');
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setModulesCsv('');
      setResourceUrl('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish resource.', 'error');
    }
  };

  const handleToggleSave = async (courseId: number) => {
    if (!user) {
      showToast('Sign in to bookmark favorite resources.', 'info');
      onNavigate('/auth');
      return;
    }
    try {
      const res = await toggleSavedCourse(courseId);
      setSavedIds((prev) =>
        res.saved ? Array.from(new Set([...prev, courseId])) : prev.filter((id) => id !== courseId)
      );
      showToast(res.saved ? 'Saved to favorites.' : 'Removed from favorites.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update bookmark.', 'error');
    }
  };

  const handleToggleRoadmapStep = async (roadmapKey: string, stepId: string) => {
    if (!user) {
      showToast('Sign in to save your roadmap progress.', 'info');
      onNavigate('/auth');
      return;
    }
    const current = roadmapProgress[roadmapKey] || [];
    const next = current.includes(stepId)
      ? current.filter((id) => id !== stepId)
      : [...current, stepId];
    setRoadmapProgress((prev) => ({ ...prev, [roadmapKey]: next }));
    try {
      await saveRoadmapProgress(roadmapKey, next);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save roadmap step.', 'error');
    }
  };

  const visibleCourses = showSavedOnly
    ? courses.filter((c) => savedIds.includes(c.id))
    : courses;

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#FF9933]">Skill &amp; Learning Hub</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white mt-1">
            Learn Skills That Open Opportunities
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Explore 8 guided skill roadmaps, bookmark free resources, track course progress, and master AI, coding, robotics, web, mobile, UI/UX, and marketing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onNavigate('/skills')} className="btn-secondary px-4 py-2.5 text-xs">
            Personal Skill Log
          </button>
          <button
            onClick={() => {
              if (!user) {
                showToast('Sign in to publish courses or study notes.', 'info');
                onNavigate('/auth');
                return;
              }
              setCreateOpen(true);
            }}
            className="btn-primary px-5 py-2.5 text-xs"
          >
            <Plus className="w-4 h-4" />
            Share Course / Notes
          </button>
        </div>
      </div>

      {/* Mode Switch */}
      <div className="inline-flex flex-wrap rounded-xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-1 gap-1">
        <button
          type="button"
          onClick={() => setViewMode('resources')}
          className={`rounded-lg px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${
            viewMode === 'resources'
              ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" /> Resources &amp; Courses ({courses.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('roadmaps')}
          className={`rounded-lg px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${
            viewMode === 'roadmaps'
              ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" /> Skill Roadmaps (8 Tracks)
        </button>
      </div>

      {/* Filters */}
      {viewMode === 'resources' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All Formats' },
              { id: 'course', label: 'Courses' },
              { id: 'notes', label: 'Study Notes' },
              { id: 'video', label: 'Videos' },
              { id: 'resource', label: 'Resources' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  setShowSavedOnly(false);
                  setFormat(f.id);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors ${
                  !showSavedOnly && format === f.id
                    ? 'bg-[#080B16] text-white border-[#080B16] dark:bg-[#FF9933] dark:text-[#080B16] dark:border-[#FF9933]'
                    : 'navaras-flag-card border-white/75 dark:border-slate-700/70 text-slate-700 dark:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowSavedOnly((v) => !v)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                showSavedOnly
                  ? 'bg-cyan-500 text-[#080B16] border-cyan-400'
                  : 'navaras-flag-card border-white/75 dark:border-slate-700/70 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" /> Saved ({savedIds.length})
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses or topics..."
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>
      )}

      {createOpen && (
        <form onSubmit={handleCreate} className="rounded-2xl navaras-flag-card border border-[#FF9933]/50 p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Publish Learning Material</h3>
            <button type="button" onClick={() => setCreateOpen(false)}><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Title *</label>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Introduction to Renewable Microgrids" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Format</label>
              <select className={inputCls} value={newFormat} onChange={(e) => setNewFormat(e.target.value)}>
                <option value="course">Online Course</option>
                <option value="notes">Study Notes</option>
                <option value="video">Educational Video</option>
                <option value="resource">Resource Pack</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Level</label>
              <select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value)}>
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Duration (minutes)</label>
              <input type="number" className={inputCls} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">Description *</label>
              <textarea rows={2} className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Key Topics (comma separated)</label>
              <input className={inputCls} value={modulesCsv} onChange={(e) => setModulesCsv(e.target.value)} placeholder="Basics, Architecture, Case Study" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">External Resource / Video URL (https://)</label>
              <input className={inputCls} value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} placeholder="https://..." />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="btn-navaras btn-navaras-primary px-5 py-2 text-xs">Publish Now</button>
          </div>
        </form>
      )}

      {viewMode === 'roadmaps' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SKILL_ROADMAPS.map((rm) => {
            const done = roadmapProgress[rm.key] || [];
            const pct = Math.round((done.length / rm.steps.length) * 100);
            return (
              <section
                key={rm.key}
                className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 flex flex-col gap-4 shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#080B16] dark:text-white">
                      {rm.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{rm.summary}</p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#138808] dark:text-emerald-400 shrink-0">
                    {pct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#080B16] overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${rm.accent} transition-all duration-300`}
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
                <ul className="space-y-2">
                  {rm.steps.map((step) => {
                    const checked = done.includes(step.id);
                    return (
                      <li key={step.id}>
                        <button
                          type="button"
                          onClick={() => handleToggleRoadmapStep(rm.key, step.id)}
                          className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                            checked
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                              : 'border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#080B16]/60 text-slate-700 dark:text-slate-200 hover:border-[#FF9933]/60'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <CheckCircle2
                              className={`w-4 h-4 shrink-0 ${checked ? 'text-emerald-500' : 'text-slate-400'}`}
                            />
                            <span className={checked ? 'line-through opacity-85' : ''}>{step.label}</span>
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                            {step.level}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                  <a
                    href={rm.freeResourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#000080] dark:text-cyan-300 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> {rm.freeResourceLabel}
                  </a>
                  <span className="text-[11px] text-slate-500">
                    {done.length}/{rm.steps.length} done
                  </span>
                </div>
              </section>
            );
          })}
        </div>
      ) : loading ? (
        <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-500">Loading learning catalog...</div>
      ) : visibleCourses.length === 0 ? (
        <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-500">
          {showSavedOnly
            ? 'No saved favorite resources yet. Tap the bookmark icon on any resource to save it.'
            : 'No matching learning resources found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleCourses.map((c) => {
            const meta = FORMAT_LABELS[c.format] || FORMAT_LABELS.course;
            const Icon = meta.icon;
            const enrolled = enrollments[c.id];
            const isSaved = savedIds.includes(c.id);
            return (
              <div key={c.id} className="rounded-2xl navaras-flag-card navaras-card-interactive border border-white/75 dark:border-slate-700/70 p-6 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-xl bg-[#000080]/10 dark:bg-[#FF9933]/15 text-[#000080] dark:text-[#FF9933] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{meta.label} · {c.level}</p>
                      <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white leading-snug">{c.title}</h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleSave(c.id)}
                      className={`btn-icon h-8 w-8 ${isSaved ? 'text-cyan-500 border-cyan-400/50' : ''}`}
                      aria-label={isSaved ? 'Remove bookmark' : 'Save resource'}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-cyan-400' : ''}`} />
                    </button>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${c.isPremium ? 'bg-[#FF9933]/20 text-[#9a4d00] dark:text-[#FF9933]' : 'bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300'}`}>
                      {c.isPremium ? `₹${c.priceInr}` : 'Free'}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{c.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {c.modules.map((m) => (
                    <span key={m} className="px-2 py-0.5 rounded-md bg-slate-100/90 dark:bg-white/10 text-[11px] font-medium">{m}</span>
                  ))}
                </div>
                <div className="flex items-center gap-4 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {c.durationMinutes} min</span>
                  <span>By {c.instructorName}</span>
                  <span>{c.enrollmentsCount} enrolled</span>
                </div>

                {enrolled ? (
                  <div className="mt-1 rounded-xl bg-white/60 dark:bg-[#080B16]/55 border border-slate-200/70 dark:border-slate-700/70 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="inline-flex items-center gap-1 text-[#138808] dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {enrolled.completed ? 'Completed' : 'In Progress'}
                      </span>
                      <span className="tabular-nums">{enrolled.progressPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={enrolled.progressPct}
                      onChange={(e) => handleProgress(c.id, Number(e.target.value))}
                      className="w-full accent-[#138808]"
                    />
                  </div>
                ) : null}

                <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
                  {c.resourceUrl ? (
                    <a href={c.resourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#000080] dark:text-[#FF9933] hover:underline">
                      <ExternalLink className="w-3.5 h-3.5" /> Open Material
                    </a>
                  ) : <span />}
                  {!enrolled ? (
                    <button onClick={() => handleEnroll(c.id)} className="btn-navaras btn-navaras-primary px-4 py-1.5 text-xs">
                      Enroll Free
                    </button>
                  ) : (
                    <button onClick={() => handleProgress(c.id, 100)} className="btn-navaras btn-navaras-green px-4 py-1.5 text-xs">
                      Mark Complete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
