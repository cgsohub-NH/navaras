import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Award, BookOpen, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { SKILL_CATEGORIES } from '../lib/constants';
import {
  createSkill,
  deleteSkill,
  fetchUserSkills,
  updateSkill,
} from '../lib/campusModulesService';
import type { PageRoute, SkillCategory, SkillItem } from '../types';

interface SkillsPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function SkillsPage({ onNavigate }: SkillsPageProps) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'learning' | 'mastered'>('all');

  const [name, setName] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Frontend');
  const [status, setStatus] = useState<'learning' | 'mastered'>('learning');
  const [progress, setProgress] = useState(40);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchUserSkills(user.uid);
      setSkills(list);
    } catch {
      setSkills([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => (filter === 'all' ? skills : skills.filter((s) => s.status === filter)),
    [skills, filter]
  );

  const masteredCount = skills.filter((s) => s.status === 'mastered').length;
  const learningCount = skills.filter((s) => s.status === 'learning').length;

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <BookOpen className="w-10 h-10 mx-auto text-[#06B6D4] mb-4" />
        <h1 className="text-2xl font-bold text-[#080B16] dark:text-white mb-2">
          Sign in to track your skills
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] mb-6">
          Log tools you are learning, mark mastered capabilities, and monitor progress across engineering and design tracks.
        </p>
        <button
          onClick={() => onNavigate('/auth')}
          className="btn-primary px-6 py-2.5 text-sm"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.emailVerified) {
      showToast('Verify your email to save skills.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createSkill(
        {
          name,
          category,
          status,
          progress: status === 'mastered' ? 100 : progress,
          notes,
        },
        user.uid
      );
      setName('');
      setNotes('');
      setProgress(40);
      showToast('Skill added.', 'success');
      await load();
    } catch {
      showToast('Could not add skill.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleProgressCommit = async (skill: SkillItem, nextVal: number) => {
    const nextStatus = nextVal >= 100 ? 'mastered' : skill.status;
    try {
      await updateSkill(skill.id, { progress: nextVal, status: nextStatus });
      setSkills((prev) =>
        prev.map((s) => (s.id === skill.id ? { ...s, progress: nextVal, status: nextStatus } : s))
      );
    } catch {
      showToast('Could not save progress.', 'error');
    }
  };

  const handleToggleStatus = async (skill: SkillItem) => {
    const nextStatus = skill.status === 'mastered' ? 'learning' : 'mastered';
    const nextProg = nextStatus === 'mastered' ? 100 : Math.min(80, skill.progress);
    try {
      await updateSkill(skill.id, { status: nextStatus, progress: nextProg });
      setSkills((prev) =>
        prev.map((s) => (s.id === skill.id ? { ...s, status: nextStatus, progress: nextProg } : s))
      );
    } catch {
      showToast('Could not update skill.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSkill(id);
      setSkills((prev) => prev.filter((s) => s.id !== id));
      showToast('Skill removed.', 'info');
    } catch {
      showToast('Could not delete skill.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div>
          <p className="text-xs font-medium text-[#8B5CF6] dark:text-[#06B6D4] mb-2">
            Skills Tracker
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-[#F8FAFC]">
            Map what you know and build next
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] max-w-2xl">
            Keep a private log of technical and creative skills you are actively practicing or have already mastered.
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#080B16] dark:text-white">
              {masteredCount}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[#06B6D4]" /> Mastered
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#080B16] dark:text-white">
              {learningCount}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Learning</p>
          </div>
        </div>
      </div>

      {/* Add Skill Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 space-y-4 shadow-xl"
      >
        <h2 className="text-sm font-semibold text-[#080B16] dark:text-white">Add Skill</h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Skill name (e.g. ROS2, Figma, Rust)"
            className="md:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SkillCategory)}
            className="md:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2.5 text-sm text-[#080B16] dark:text-white"
          >
            {SKILL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'learning' | 'mastered')}
            className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2.5 text-sm text-[#080B16] dark:text-white"
          >
            <option value="learning">Learning</option>
            <option value="mastered">Mastered</option>
          </select>
          <div className="md:col-span-2 flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              value={status === 'mastered' ? 100 : progress}
              disabled={status === 'mastered'}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-[#8B5CF6]"
            />
            <span className="font-mono tabular-nums text-xs w-9 text-right text-slate-600 dark:text-[#94A3B8]">
              {status === 'mastered' ? 100 : progress}%
            </span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="md:col-span-1 btn-accent py-2.5 text-sm"
            aria-label="Add skill"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <input
          maxLength={400}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional resources or project notes"
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
        />
      </form>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All (${skills.length})` },
            { id: 'learning', label: `Learning (${learningCount})` },
            { id: 'mastered', label: `Mastered (${masteredCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            data-active={filter === tab.id ? 'true' : 'false'}
            className="btn-chip px-3.5 py-1.5 text-xs whitespace-nowrap"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Skills Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#101629]/60"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
          No skills tracked in this section yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((skill) => (
            <div
              key={skill.id}
              className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-5 space-y-3 shadow-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-0.5">
                    {skill.category} ·{' '}
                    <span
                      className={
                        skill.status === 'mastered'
                          ? 'text-[#06B6D4] font-medium'
                          : 'text-[#8B5CF6] font-medium'
                      }
                    >
                      {skill.status === 'mastered' ? 'Mastered' : 'Learning'}
                    </span>
                  </p>
                  <h3 className="text-base font-semibold text-[#080B16] dark:text-[#F8FAFC]">
                    {skill.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleStatus(skill)}
                    className="text-xs font-medium text-slate-600 dark:text-[#94A3B8] hover:text-[#06B6D4]"
                  >
                    {skill.status === 'mastered' ? 'Move to Learning' : 'Mark Mastered'}
                  </button>
                  <button
                    onClick={() => handleDelete(skill.id)}
                    className="btn-icon h-8 w-8 text-rose-500 hover:text-rose-400"
                    aria-label="Delete skill"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {skill.notes && (
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">{skill.notes}</p>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
                  <span>Progress</span>
                  <span className="font-mono tabular-nums font-semibold text-[#080B16] dark:text-white">
                    {skill.progress}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#080B16] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      skill.status === 'mastered'
                        ? 'bg-gradient-to-r from-[#06B6D4] to-[#8B5CF6]'
                        : 'bg-[#8B5CF6]'
                    }`}
                    style={{ width: `${skill.progress}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={skill.progress}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSkills((prev) =>
                      prev.map((s) => (s.id === skill.id ? { ...s, progress: val } : s))
                    );
                  }}
                  onMouseUp={(e) =>
                    handleProgressCommit(skill, Number((e.target as HTMLInputElement).value))
                  }
                  onTouchEnd={(e) =>
                    handleProgressCommit(skill, Number((e.target as HTMLInputElement).value))
                  }
                  aria-label={`Adjust progress for ${skill.name}`}
                  className="w-full accent-[#8B5CF6] opacity-75 hover:opacity-100"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
