import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Plus,
  Square,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { DailyMissionsHub } from '../components/missions/DailyMissionsHub';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  createTask,
  deleteTask,
  fetchUserTasks,
  updateTask,
} from '../lib/campusModulesService';
import type { PageRoute, SubtaskItem, TaskItem, TaskPriority, TaskStatus } from '../types';

interface TasksPageProps {
  onNavigate: (route: PageRoute) => void;
}

function parseSubtasks(json?: string): SubtaskItem[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.text === 'string')
      .slice(0, 15)
      .map((x) => ({
        id: String(x.id || Math.random()),
        text: String(x.text).slice(0, 120),
        done: Boolean(x.done),
      }));
  } catch {
    return [];
  }
}

export function TasksPage({ onNavigate }: TasksPageProps) {
  const { user, profile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [workspaceMode, setWorkspaceMode] = useState<'missions' | 'personal'>(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      return qs.get('mode') === 'personal' ? 'personal' : 'missions';
    } catch {
      return 'missions';
    }
  });
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [xpReward, setXpReward] = useState(25);
  const [subtaskInput, setSubtaskInput] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchUserTasks(user.uid);
      setTasks(list);
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => (statusFilter === 'all' ? tasks : tasks.filter((t) => t.status === statusFilter)),
    [tasks, statusFilter]
  );

  const counts = useMemo(
    () => ({
      todo: tasks.filter((t) => t.status === 'todo').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      done: tasks.filter((t) => t.status === 'done').length,
    }),
    [tasks]
  );

  const modeSwitcher = (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#091124]/85 p-1 backdrop-blur-xl shadow-lg">
        <button
          onClick={() => setWorkspaceMode('missions')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
            workspaceMode === 'missions'
              ? 'bg-gradient-to-r from-[#FF9933] via-[#F59E0B] to-[#FFE8B6] text-[#0B1020] shadow-[0_0_18px_rgba(255,153,51,0.35)]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          Daily Missions &amp; Challenges
        </button>
        <button
          onClick={() => setWorkspaceMode('personal')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
            workspaceMode === 'personal'
              ? 'bg-gradient-to-r from-[#06B6D4] to-[#10B981] text-[#06101B] shadow-[0_0_18px_rgba(6,182,212,0.35)]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5" />
          Personal Checklist
        </button>
      </div>
    </div>
  );

  if (workspaceMode === 'missions') {
    return (
      <div>
        {modeSwitcher}
        <DailyMissionsHub onNavigate={onNavigate} />
      </div>
    );
  }

  if (!user) {
    return (
      <div>
        {modeSwitcher}
        <div className="mx-auto max-w-lg px-4 py-24 text-center">
          <CheckSquare className="w-10 h-10 mx-auto text-[#8B5CF6] mb-4" />
          <h1 className="text-2xl font-bold text-[#080B16] dark:text-white mb-2">
            Sign in to manage tasks
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8] mb-6">
            Track sprint milestones, checklists, due dates, and earn XP toward the campus leaderboard.
          </p>
          <button
            onClick={() => onNavigate('/auth')}
            className="btn-primary px-6 py-2.5 text-sm"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.emailVerified) {
      showToast('Please verify your email to save tasks.', 'error');
      return;
    }
    const subtasks: SubtaskItem[] = subtaskInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12)
      .map((text, idx) => ({ id: `${Date.now()}_${idx}`, text: text.slice(0, 120), done: false }));

    setCreating(true);
    try {
      await createTask(
        {
          title,
          description,
          priority,
          dueDate,
          xpReward,
          subtasksJson: JSON.stringify(subtasks),
        },
        user.uid
      );
      setTitle('');
      setDescription('');
      setDueDate('');
      setSubtaskInput('');
      showToast('Task added to your workspace.', 'success');
      await load();
    } catch {
      showToast('Could not create task.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (task: TaskItem, nextStatus: TaskStatus) => {
    try {
      const { awardedXp } = await updateTask(task, { status: nextStatus }, user.uid);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: nextStatus, xpAwarded: t.xpAwarded || awardedXp > 0 }
            : t
        )
      );
      if (awardedXp > 0) {
        await refreshProfile();
        showToast(`Task completed! +${awardedXp} XP earned.`, 'success');
      }
    } catch {
      showToast('Could not update task status.', 'error');
    }
  };

  const handleToggleSubtask = async (task: TaskItem, subId: string) => {
    const subs = parseSubtasks(task.subtasksJson).map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    const json = JSON.stringify(subs);
    try {
      await updateTask(task, { subtasksJson: json }, user.uid);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, subtasksJson: json } : t)));
    } catch {
      showToast('Could not update subtask.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      showToast('Task deleted.', 'info');
    } catch {
      showToast('Could not delete task.', 'error');
    }
  };

  return (
    <div>
      {modeSwitcher}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div>
          <p className="text-xs font-medium text-[#8B5CF6] dark:text-[#06B6D4] mb-2">
            Task Workspace
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-[#F8FAFC]">
            Ship milestones and earn XP
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] max-w-2xl">
            Organize project tasks, subtasks, and deadlines privately. Completing a task awards its XP reward once toward the campus leaderboard.
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#080B16] dark:text-white">
              {profile?.xpTotal || 0}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-[#EC4899]" /> Total XP
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#080B16] dark:text-white">
              {counts.done}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Completed</p>
          </div>
        </div>
      </div>

      {/* Create Task Card */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 space-y-4 shadow-xl"
      >
        <h2 className="text-sm font-semibold text-[#080B16] dark:text-white">New Task</h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            required
            minLength={2}
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title (e.g. Finish PCB schematic review)"
            className="md:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2.5 text-sm text-[#080B16] dark:text-white"
          >
            <option value="low">Low Priority</option>
            <option value="medium">Medium</option>
            <option value="high">High Priority</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2.5 text-sm text-[#080B16] dark:text-white"
          />
          <select
            value={xpReward}
            onChange={(e) => setXpReward(Number(e.target.value))}
            className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3 py-2.5 text-sm font-mono text-[#080B16] dark:text-white"
          >
            <option value={15}>15 XP</option>
            <option value={25}>25 XP</option>
            <option value={50}>50 XP</option>
            <option value={75}>75 XP</option>
            <option value={100}>100 XP</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="md:col-span-1 btn-primary py-2.5 text-sm"
            aria-label="Add task"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            maxLength={1200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes or links"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
          />
          <input
            value={subtaskInput}
            onChange={(e) => setSubtaskInput(e.target.value)}
            placeholder="Subtasks (comma-separated, optional)"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
          />
        </div>
      </form>

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All (${tasks.length})` },
            { id: 'todo', label: `To Do (${counts.todo})` },
            { id: 'in_progress', label: `In Progress (${counts.in_progress})` },
            { id: 'done', label: `Done (${counts.done})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            data-active={statusFilter === tab.id ? 'true' : 'false'}
            className="btn-chip px-3.5 py-1.5 text-xs whitespace-nowrap"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tasks List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#101629]/60"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
          No tasks in this view yet. Add a milestone above to get started.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((task) => {
            const subs = parseSubtasks(task.subtasksJson);
            return (
              <div
                key={task.id}
                className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-5 space-y-3 shadow-lg"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
                      <span
                        className={`font-medium capitalize ${
                          task.priority === 'high'
                            ? 'text-rose-600 dark:text-rose-400'
                            : task.priority === 'medium'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {task.priority} priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{task.xpReward} XP</span>
                      {task.xpAwarded && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Awarded
                          </span>
                        </>
                      )}
                      {task.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Due {task.dueDate}</span>
                        </>
                      )}
                    </div>
                    <h3
                      className={`text-base font-semibold ${
                        task.status === 'done'
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-[#080B16] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1">
                        {task.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={task.status}
                      onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                      aria-label="Task status"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-2.5 py-1.5 text-xs font-medium text-[#080B16] dark:text-white"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="done">Done</option>
                    </select>
                    <button
                      onClick={() => handleDelete(task.id)}
                      className="btn-icon h-8 w-8 text-rose-500 hover:text-rose-400"
                      aria-label="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {subs.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    {subs.map((sub) => (
                      <button
                        key={sub.id}
                        onClick={() => handleToggleSubtask(task, sub.id)}
                        className="flex items-center gap-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:text-[#8B5CF6] dark:hover:text-[#06B6D4]"
                      >
                        {sub.done ? (
                          <CheckSquare className="w-4 h-4 text-[#8B5CF6] shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className={sub.done ? 'line-through text-slate-400' : ''}>
                          {sub.text}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
