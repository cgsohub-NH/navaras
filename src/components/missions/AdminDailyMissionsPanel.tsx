import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GitBranch,
  Github,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Star,
  Target,
  Trash2,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useToast } from '../../contexts/ToastContext';
import {
  broadcastMissionAlertApi,
  createDailyTaskApi,
  createMissionBadgeApi,
  deleteDailyTaskApi,
  downloadProtectedSubmissionFile,
  duplicateDailyTaskApi,
  exportMissionsCsvApi,
  fetchAdminMissionsOverview,
  reviewMissionSubmissionApi,
  searchAdminStudents,
  setDailyTaskStatusApi,
  updateDailyTaskApi,
  type AdminMissionsOverviewDTO,
  type AdminStudentPickerDTO,
  type AdminSubmissionDTO,
  type DailyTaskDTO,
  type TaskAttachmentRefDTO,
} from '../../lib/dailyMissionsClient';
import {
  DIFFICULTY_LABEL_MAP,
  DIFFICULTY_XP_MAP,
  MISSION_CATEGORIES,
  MISSION_DIFFICULTIES,
  WEEKLY_SPECIALS,
  getTodayIstKey,
  type MissionDifficulty,
} from '../../lib/dailyMissionsConstants';
import {
  ACADEMIC_YEAR_OPTIONS,
  ALLOWED_FILE_CATEGORY_OPTIONS,
  SCHEDULE_MODE_OPTIONS,
  SEMESTER_OPTIONS,
  TARGET_SCOPE_OPTIONS,
  formatIstDateTime,
  type ScheduleMode,
  type TargetScope,
} from '../../lib/taskScheduling';
import { LiveCountdown } from './LiveCountdown';
import { AdminBranchesAndGroupsTab } from './AdminBranchesAndGroupsTab';

type AdminSubTab = 'review' | 'tasks' | 'branches' | 'analytics' | 'badges';

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function AdminDailyMissionsPanel() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<AdminSubTab>('review');
  const [overview, setOverview] = useState<AdminMissionsOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  // Review queue filters & evaluation maps
  const [reviewFilter, setReviewFilter] = useState<'submitted' | 'approved' | 'rejected' | 'all'>('submitted');
  const [reviewBranchFilter, setReviewBranchFilter] = useState('');
  const [reviewCollegeFilter, setReviewCollegeFilter] = useState('');
  const [reviewDateFilter, setReviewDateFilter] = useState('');
  const [reviewLateOnly, setReviewLateOnly] = useState(false);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});
  const [marksMap, setMarksMap] = useState<Record<number, string>>({});
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  // Task CRUD form state
  const todayKey = useMemo(() => getTodayIstKey(), []);
  const defaultDeadline = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return getTodayIstKey(d);
  }, []);

  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [category, setCategory] = useState<string>(MISSION_CATEGORIES[0]);
  const [difficulty, setDifficulty] = useState<MissionDifficulty>('Intermediate');
  const [xpReward, setXpReward] = useState<number>(DIFFICULTY_XP_MAP.Intermediate);
  const [starReward, setStarReward] = useState<number>(1);
  const [maxAttempts, setMaxAttempts] = useState<number>(2);
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('daily');
  const [weeklyDayKey, setWeeklyDayKey] = useState<string>('monday');
  const [targetScope, setTargetScope] = useState<TargetScope>('all');
  const [targetBranches, setTargetBranches] = useState<string[]>([]);
  const [targetCollegeIds, setTargetCollegeIds] = useState<number[]>([]);
  const [targetYears, setTargetYears] = useState<string[]>([]);
  const [targetSemesters, setTargetSemesters] = useState<string[]>([]);
  const [targetGroupIds, setTargetGroupIds] = useState<number[]>([]);
  const [targetStudentUids, setTargetStudentUids] = useState<string[]>([]);
  const [studentPicker, setStudentPicker] = useState<AdminStudentPickerDTO[]>([]);
  const [startDate, setStartDate] = useState(todayKey);
  const [startTimeIst, setStartTimeIst] = useState('09:00');
  const [deadlineDate, setDeadlineDate] = useState(defaultDeadline);
  const [deadlineTimeIst, setDeadlineTimeIst] = useState('23:59');
  const [allowLateSubmission, setAllowLateSubmission] = useState(true);
  const [lateGraceMinutes, setLateGraceMinutes] = useState(180);
  const [allowedFileTypes, setAllowedFileTypes] = useState<string[]>(['pdf', 'image', 'doc', 'zip']);
  const [maxFileSizeKb, setMaxFileSizeKb] = useState(2048);
  const [refAttName, setRefAttName] = useState('');
  const [refAttUrl, setRefAttUrl] = useState('');
  const [attachments, setAttachments] = useState<TaskAttachmentRefDTO[]>([]);
  const [lifecycleStatus, setLifecycleStatus] = useState<'draft' | 'scheduled' | 'published' | 'paused'>('published');
  const [isFeatured, setIsFeatured] = useState(false);
  const [notifyStudents, setNotifyStudents] = useState(true);
  const [savingTask, setSavingTask] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Badge form state
  const [badgeTitle, setBadgeTitle] = useState('');
  const [badgeCode, setBadgeCode] = useState('');
  const [badgeCategory, setBadgeCategory] = useState('Daily Missions');
  const [badgeColor, setBadgeColor] = useState('#06B6D4');
  const [badgeXpBonus, setBadgeXpBonus] = useState(25);
  const [badgeDesc, setBadgeDesc] = useState('');
  const [badgeCriteria, setBadgeCriteria] = useState('');
  const [savingBadge, setSavingBadge] = useState(false);

  // Broadcast form state
  const [alertType, setAlertType] = useState<'daily_mission' | 'competition' | 'weekly_result' | 'streak_reminder'>('daily_mission');
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminMissionsOverview();
      setOverview(data);
      if (data.serverNowIso) {
        const srvMs = new Date(data.serverNowIso).getTime();
        if (Number.isFinite(srvMs)) setServerOffsetMs(srvMs - Date.now());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load task management console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if ((targetScope === 'student' || targetScope === 'combined') && overview?.canManageTasks) {
      searchAdminStudents('').then(setStudentPicker).catch(() => setStudentPicker([]));
    }
  }, [targetScope, overview?.canManageTasks]);

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTitle('');
    setDescription('');
    setInstructions('');
    setCategory(MISSION_CATEGORIES[0]);
    setDifficulty('Intermediate');
    setXpReward(DIFFICULTY_XP_MAP.Intermediate);
    setStarReward(1);
    setMaxAttempts(2);
    setScheduleMode('daily');
    setWeeklyDayKey('monday');
    setTargetScope('all');
    setTargetBranches([]);
    setTargetCollegeIds([]);
    setTargetYears([]);
    setTargetSemesters([]);
    setTargetGroupIds([]);
    setTargetStudentUids([]);
    setStartDate(todayKey);
    setStartTimeIst('09:00');
    setDeadlineDate(defaultDeadline);
    setDeadlineTimeIst('23:59');
    setAllowLateSubmission(true);
    setLateGraceMinutes(180);
    setAllowedFileTypes(['pdf', 'image', 'doc', 'zip']);
    setMaxFileSizeKb(2048);
    setAttachments([]);
    setLifecycleStatus('published');
    setIsFeatured(false);
    setNotifyStudents(true);
  };

  const handleEditTask = (task: DailyTaskDTO) => {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    setInstructions(task.instructions);
    setCategory(task.category);
    setDifficulty(task.difficulty);
    setXpReward(task.xpReward);
    setStarReward(task.starReward || 0);
    setMaxAttempts(task.maxAttempts || 1);
    setScheduleMode(task.scheduleMode || 'daily');
    setWeeklyDayKey(task.weeklyDayKey || 'monday');
    setTargetScope(task.targetScope || 'all');
    setTargetBranches(task.targetBranches || []);
    setTargetCollegeIds(task.targetCollegeIds || []);
    setTargetYears(task.targetYears || []);
    setTargetSemesters(task.targetSemesters || []);
    setTargetGroupIds(task.targetGroupIds || []);
    setTargetStudentUids(task.targetStudentUids || []);
    setStartDate(task.startDate || todayKey);
    setStartTimeIst(task.startTimeIst || '00:00');
    setDeadlineDate(task.deadlineDate || defaultDeadline);
    setDeadlineTimeIst(task.deadlineTimeIst || '23:59');
    setAllowLateSubmission(Boolean(task.allowLateSubmission));
    setLateGraceMinutes(task.lateGraceMinutes || 0);
    setAllowedFileTypes(task.allowedFileTypes?.length ? task.allowedFileTypes : ['pdf', 'image', 'doc', 'zip']);
    setMaxFileSizeKb(task.maxFileSizeKb || 2048);
    setAttachments(task.attachments || []);
    setLifecycleStatus(
      task.lifecycleStatus === 'expired' ? 'published' : (task.lifecycleStatus as 'draft' | 'scheduled' | 'published' | 'paused')
    );
    setIsFeatured(task.isFeatured);
    setNotifyStudents(false);
    setSubTab('tasks');
  };

  const handleAddAttachment = () => {
    if (!refAttName.trim() || !isSafeHttpUrl(refAttUrl.trim())) {
      showToast('Enter a valid attachment title and https:// URL.', 'error');
      return;
    }
    setAttachments((prev) => [...prev, { name: refAttName.trim(), url: refAttUrl.trim(), type: 'resource' }]);
    setRefAttName('');
    setRefAttUrl('');
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showToast('Please enter a task title and description.', 'error');
      return;
    }
    setSavingTask(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        instructions: instructions.trim(),
        category,
        difficulty,
        xpReward: Number(xpReward) || DIFFICULTY_XP_MAP[difficulty],
        starReward: Number(starReward) || 0,
        maxAttempts: Math.max(1, Number(maxAttempts) || 1),
        taskType: (scheduleMode === 'weekly' ? 'weekly' : scheduleMode === 'emergency' ? 'special' : 'daily') as
          | 'daily'
          | 'weekly'
          | 'special',
        scheduleMode,
        weeklyDayKey: scheduleMode === 'weekly' ? weeklyDayKey : '',
        targetScope,
        targetBranches,
        targetCollegeIds,
        targetYears,
        targetSemesters,
        targetGroupIds,
        targetStudentUids,
        submissionTypes: ['text', 'link', 'github', 'video', ...allowedFileTypes],
        allowedFileTypes,
        maxFileSizeKb: Number(maxFileSizeKb) || 2048,
        attachments,
        startDate,
        startTimeIst,
        deadlineDate,
        deadlineTimeIst,
        allowLateSubmission,
        lateGraceMinutes: allowLateSubmission ? Number(lateGraceMinutes) || 0 : 0,
        lifecycleStatus,
        isActive: lifecycleStatus !== 'draft' && lifecycleStatus !== 'paused',
        isFeatured,
        notifyStudents,
      };
      if (editingTaskId) {
        await updateDailyTaskApi(editingTaskId, payload);
        showToast('Task schedule updated.', 'success');
      } else {
        await createDailyTaskApi(payload);
        showToast('Task created & scheduled!', 'success');
      }
      resetTaskForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save task.', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDuplicateTask = async (task: DailyTaskDTO) => {
    try {
      await duplicateDailyTaskApi(task.id);
      showToast(`Duplicated "${task.title}" as draft.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Duplicate failed.', 'error');
    }
  };

  const handleTaskStatus = async (task: DailyTaskDTO, nextStatus: 'published' | 'paused') => {
    try {
      await setDailyTaskStatusApi(task.id, nextStatus);
      showToast(nextStatus === 'paused' ? 'Task paused.' : 'Task published.', 'info');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  const handleDeleteTask = async (id: number) => {
    try {
      await deleteDailyTaskApi(id);
      setConfirmDeleteId(null);
      if (editingTaskId === id) resetTaskForm();
      showToast('Task deleted.', 'info');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete task.', 'error');
    }
  };

  const handleReview = async (sub: AdminSubmissionDTO, decision: 'approved' | 'rejected') => {
    const feedback = (feedbackMap[sub.id] || '').trim();
    const rawMarks = marksMap[sub.id];
    const marksAwarded = rawMarks !== undefined && rawMarks !== '' ? Number(rawMarks) : null;
    if (decision === 'rejected' && feedback.length < 4) {
      showToast('Add brief feedback explaining what to fix before returning.', 'error');
      return;
    }
    setReviewingId(sub.id);
    try {
      const res = await reviewMissionSubmissionApi(sub.id, decision, feedback, marksAwarded);
      if (decision === 'approved') {
        const starText = res.starsAwarded > 0 ? ` · +${res.starsAwarded}★` : '';
        const badgeText = res.streak?.unlockedTitles?.length
          ? ` · Unlocked: ${res.streak.unlockedTitles.join(', ')}`
          : '';
        showToast(`Approved! +${res.xpAwarded} XP${starText}${badgeText}`, 'success');
      } else {
        showToast('Submission returned with feedback.', 'info');
      }
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review action failed.', 'error');
    } finally {
      setReviewingId(null);
    }
  };

  const handleCreateBadge = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBadge(true);
    try {
      await createMissionBadgeApi({
        title: badgeTitle.trim(),
        code: badgeCode.trim().toUpperCase().replace(/\s+/g, '_'),
        description: badgeDesc.trim(),
        category: badgeCategory.trim(),
        colorHex: badgeColor,
        xpBonus: Number(badgeXpBonus) || 0,
        criteriaText: badgeCriteria.trim(),
      });
      setBadgeTitle('');
      setBadgeCode('');
      setBadgeDesc('');
      setBadgeCriteria('');
      setBadgeXpBonus(25);
      showToast('Achievement badge created.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create badge.', 'error');
    } finally {
      setSavingBadge(false);
    }
  };

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (!alertTitle.trim() || !alertMessage.trim()) {
      showToast('Fill in both alert title and message.', 'error');
      return;
    }
    setBroadcasting(true);
    try {
      const res = await broadcastMissionAlertApi({
        notifType: alertType,
        title: alertTitle.trim(),
        message: alertMessage.trim(),
      });
      setAlertTitle('');
      setAlertMessage('');
      showToast(`Alert delivered to ${res.sent} active learner${res.sent === 1 ? '' : 's'}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not broadcast alert.', 'error');
    } finally {
      setBroadcasting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await exportMissionsCsvApi({
        branch: reviewBranchFilter || undefined,
        collegeId: reviewCollegeFilter || undefined,
        status: reviewFilter,
        lateOnly: reviewLateOnly,
      });
      showToast('Filtered submission report downloaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const filteredSubmissions = useMemo(() => {
    return (overview?.submissions || []).filter((s) => {
      if (reviewFilter !== 'all' && s.status !== reviewFilter) return false;
      if (reviewLateOnly && !s.isLate) return false;
      if (reviewBranchFilter && !s.userBranch.toLowerCase().includes(reviewBranchFilter.toLowerCase())) return false;
      if (reviewCollegeFilter && String(s.userCollegeId || '') !== reviewCollegeFilter) return false;
      if (reviewDateFilter && s.submittedAt) {
        const subDay = new Date(s.submittedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        if (subDay !== reviewDateFilter) return false;
      }
      return true;
    });
  }, [overview, reviewFilter, reviewLateOnly, reviewBranchFilter, reviewCollegeFilter, reviewDateFilter]);

  const inputCls =
    'w-full rounded-xl border border-slate-700/80 bg-[#070D1F] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-[#06B6D4] focus:outline-none';

  const showBranchPicker = targetScope === 'branch' || targetScope === 'combined';
  const showCollegePicker = targetScope === 'college' || targetScope === 'combined';
  const showYearPicker = targetScope === 'year' || targetScope === 'combined';
  const showSemesterPicker = targetScope === 'semester' || targetScope === 'combined';
  const showGroupPicker = targetScope === 'group' || targetScope === 'combined';
  const showStudentPicker = targetScope === 'student' || targetScope === 'combined';

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-2xl mission-glass-card animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-2xl mission-glass-card animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-8 text-center">
        <XCircle className="w-8 h-8 text-rose-400 mx-auto mb-2" />
        <p className="text-sm font-semibold text-white">{error}</p>
        <button onClick={load} className="btn-secondary mt-4 px-5 py-2 text-xs">
          Retry
        </button>
      </div>
    );
  }

  if (!overview) return null;

  const { summary, analytics, activeLearners, badges, colleges, tasks, branches, groups } = overview;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl mission-glass-card p-6 border border-[#06B6D4]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#06B6D4] inline-flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-[#FF9933]" />
            Branch-Wise Task &amp; Submission Command Center
          </p>
          <h2 className="mt-1 text-2xl font-bold text-white">
            Smart Scheduling, Branch Targeting, Evaluation &amp; Reports
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            All schedules and deadlines enforce <strong className="text-slate-200">Asia/Kolkata (IST)</strong> on the server. XP and rank stars are awarded only once per approved task.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button onClick={load} disabled={loading} className="btn-secondary px-4 py-2 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button onClick={handleExportCsv} disabled={exporting} className="btn-mission-cyan px-4 py-2 text-xs">
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting...' : 'Export CSV Report'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        {[
          { label: 'Total Tasks', value: summary.totalTasks, accent: 'text-white' },
          { label: 'Active Now', value: summary.activeTasks, accent: 'text-[#10B981]' },
          { label: 'Scheduled', value: summary.scheduledTasks, accent: 'text-sky-300' },
          { label: 'Pending Review', value: summary.pendingReview, accent: 'text-[#FF9933]' },
          { label: 'Approved', value: summary.approved, accent: 'text-[#10B981]' },
          { label: 'Late Subs', value: summary.lateSubmissions, accent: 'text-amber-300' },
          { label: 'Avg Marks', value: `${summary.avgMarks}%`, accent: 'text-[#06B6D4]' },
          { label: 'Stars Issued', value: summary.totalStarsDistributed, accent: 'text-amber-300' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl mission-glass-card p-3.5">
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400 truncate">{kpi.label}</p>
            <p className={`mt-1 font-mono tabular-nums text-xl font-bold ${kpi.accent}`}>
              {typeof kpi.value === 'number' ? kpi.value.toLocaleString('en-IN') : kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
        {(
          [
            { id: 'review' as const, label: `Review Queue (${summary.pendingReview})`, icon: ClipboardCheck },
            ...(overview.canManageTasks
              ? [
                  { id: 'tasks' as const, label: `Task Scheduler (${tasks.length})`, icon: Target },
                  { id: 'branches' as const, label: `Branches & Groups (${branches.length})`, icon: GitBranch },
                ]
              : []),
            { id: 'analytics' as const, label: 'Branch Analytics', icon: BarChart3 },
            ...(overview.canManageTasks
              ? [{ id: 'badges' as const, label: 'Badges & Alerts', icon: Award }]
              : []),
          ]
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSubTab(item.id)}
              data-active={active ? 'true' : 'false'}
              className={`btn-chip px-4 py-2 text-xs inline-flex items-center gap-2 ${
                active ? '!border-[#06B6D4]/70 !text-white' : ''
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#06B6D4]' : 'text-slate-400'}`} />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: REVIEW & EVALUATION QUEUE */}
      {subTab === 'review' && (
        <div className="space-y-4">
          <div className="rounded-2xl mission-glass-card p-4 flex flex-wrap items-center gap-2.5">
            {(
              [
                { id: 'submitted', label: `Pending (${summary.pendingReview})` },
                { id: 'approved', label: `Approved (${summary.approved})` },
                { id: 'rejected', label: `Rejected (${summary.rejected})` },
                { id: 'all', label: `All (${overview.submissions.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setReviewFilter(f.id)}
                data-active={reviewFilter === f.id ? 'true' : 'false'}
                className="btn-chip px-3 py-1.5 text-xs"
              >
                {f.label}
              </button>
            ))}

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <select
                value={reviewBranchFilter}
                onChange={(e) => setReviewBranchFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#070D1F] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.shortName}>{b.shortName}</option>
                ))}
              </select>
              <select
                value={reviewCollegeFilter}
                onChange={(e) => setReviewCollegeFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#070D1F] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="">All Colleges</option>
                {colleges.map((c) => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
              <input
                type="date"
                value={reviewDateFilter}
                onChange={(e) => setReviewDateFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#070D1F] px-2.5 py-1.5 text-xs text-slate-200"
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={reviewLateOnly}
                  onChange={(e) => setReviewLateOnly(e.target.checked)}
                  className="accent-[#FF9933]"
                />
                Late only
              </label>
            </div>
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="rounded-2xl mission-glass-card p-10 text-center text-sm text-slate-400">
              No submissions match your current filters.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSubmissions.map((sub) => (
                <div key={sub.id} className="rounded-2xl mission-glass-card p-5 space-y-4 border border-slate-700/60">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {sub.userPhotoUrl ? (
                        <img
                          src={sub.userPhotoUrl}
                          alt={sub.userName}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded-full object-cover ring-1 ring-[#06B6D4]/40 shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-[#0F1B35] border border-[#06B6D4]/40 flex items-center justify-center text-xs font-bold text-[#06B6D4] shrink-0">
                          {sub.userName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {sub.userName}{' '}
                          <span className="text-xs font-normal text-slate-400">
                            · {sub.userBranch || 'General'}
                            {sub.userYear ? ` · ${sub.userYear}` : ''}
                            {sub.userSemester ? ` · ${sub.userSemester}` : ''} · {sub.userCollegeName || 'Campus'}
                          </span>
                        </p>
                        <p className="mt-0.5 text-base font-bold text-[#FF9933]">{sub.taskTitle}</p>
                        <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                          ID: {sub.submissionCode} · Attempt #{sub.attemptCount} · {formatIstDateTime(sub.submittedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <div className="flex items-center justify-end gap-2">
                        {sub.isLate && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF9933]">
                            <AlertTriangle className="w-3.5 h-3.5" /> Late +{sub.lateByMinutes}m
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold uppercase tracking-wide ${
                            sub.status === 'approved'
                              ? 'text-[#10B981]'
                              : sub.status === 'rejected'
                              ? 'text-rose-400'
                              : 'text-[#FF9933]'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <p className="font-mono tabular-nums text-[11px] text-slate-300">
                        {sub.xpAwarded > 0 ? `+${sub.xpAwarded} XP` : `Reward: +${sub.taskXpReward} XP`}
                        {sub.starsAwarded > 0
                          ? ` · +${sub.starsAwarded}★`
                          : sub.taskStarReward > 0
                          ? ` · +${sub.taskStarReward}★`
                          : ''}
                        {typeof sub.marksAwarded === 'number' ? ` · ${sub.marksAwarded}/${sub.maxMarks}` : ''}
                      </p>
                    </div>
                  </div>

                  {sub.submissionText && (
                    <div className="rounded-xl border border-slate-800 bg-[#070D1F]/80 p-3.5 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {sub.submissionText}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {sub.projectLink && isSafeHttpUrl(sub.projectLink) && (
                      <a href={sub.projectLink} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3 py-1.5 text-xs">
                        <ExternalLink className="w-3.5 h-3.5 text-[#06B6D4]" /> Project Link
                      </a>
                    )}
                    {sub.githubUrl && isSafeHttpUrl(sub.githubUrl) && (
                      <a href={sub.githubUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3 py-1.5 text-xs">
                        <Github className="w-3.5 h-3.5 text-white" /> GitHub
                      </a>
                    )}
                    {sub.videoUrl && isSafeHttpUrl(sub.videoUrl) && (
                      <a href={sub.videoUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3 py-1.5 text-xs">
                        <Video className="w-3.5 h-3.5 text-[#FF9933]" /> Video
                      </a>
                    )}
                    {sub.hasProtectedFile && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadProtectedSubmissionFile(sub.id, sub.attachmentName || 'submission-file').catch((e) =>
                            showToast(e instanceof Error ? e.message : 'Download failed.', 'error')
                          )
                        }
                        className="btn-mission-cyan px-3 py-1.5 text-xs"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Download {sub.attachmentName || 'File'}
                        {sub.attachmentSizeBytes ? ` (${Math.round(sub.attachmentSizeBytes / 1024)} KB)` : ''}
                      </button>
                    )}
                  </div>

                  {sub.status === 'submitted' ? (
                    <div className="pt-3 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center gap-2.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={marksMap[sub.id] ?? ''}
                        onChange={(e) => setMarksMap((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                        placeholder="Marks /100"
                        className="w-full lg:w-28 rounded-xl border border-slate-700/80 bg-[#070D1F] px-3 py-2 text-xs text-white font-mono focus:border-[#06B6D4] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={feedbackMap[sub.id] || ''}
                        onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                        placeholder="Evaluation feedback (required when rejecting)..."
                        className={`${inputCls} flex-1`}
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleReview(sub, 'approved')}
                          disabled={reviewingId === sub.id}
                          className="btn-mission-green px-4 py-2 text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {reviewingId === sub.id
                            ? 'Saving...'
                            : `Approve (+${sub.taskXpReward} XP${sub.taskStarReward ? ` +${sub.taskStarReward}★` : ''})`}
                        </button>
                        <button
                          onClick={() => handleReview(sub, 'rejected')}
                          disabled={reviewingId === sub.id}
                          className="btn-secondary px-4 py-2 text-xs !border-rose-500/40 !text-rose-300"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  ) : (
                    sub.reviewFeedback && (
                      <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                        <span className="font-semibold text-slate-200">{sub.reviewedByName || 'Reviewer'}</span>
                        {sub.reviewedAt ? ` · ${formatIstDateTime(sub.reviewedAt)}` : ''}:{' '}
                        <span className="text-slate-300">{sub.reviewFeedback}</span>
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ADVANCED TASK CREATION & SCHEDULING PANEL */}
      {subTab === 'tasks' && overview.canManageTasks && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveTask} className="xl:col-span-6 rounded-2xl mission-glass-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
                {editingTaskId ? (
                  <>
                    <Pencil className="w-4 h-4 text-[#06B6D4]" /> Edit Task #{editingTaskId}
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-[#FF9933]" /> Create &amp; Schedule Branch Task
                  </>
                )}
              </h3>
              {editingTaskId && (
                <button type="button" onClick={resetTaskForm} className="text-xs text-slate-400 hover:text-white">
                  Cancel edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Task Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. REST API Rate Limiter Design"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                  {MISSION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => {
                    const next = e.target.value as MissionDifficulty;
                    setDifficulty(next);
                    setXpReward(DIFFICULTY_XP_MAP[next]);
                  }}
                  className={inputCls}
                >
                  {MISSION_DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>{d} ({DIFFICULTY_LABEL_MAP[d]})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">XP Reward</label>
                <input type="number" min={5} max={1000} value={xpReward} onChange={(e) => setXpReward(Number(e.target.value))} className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Rank Stars</label>
                <input type="number" min={0} max={25} value={starReward} onChange={(e) => setStarReward(Number(e.target.value))} className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Max Attempts</label>
                <input type="number" min={1} max={10} value={maxAttempts} onChange={(e) => setMaxAttempts(Number(e.target.value))} className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Status</label>
                <select
                  value={lifecycleStatus}
                  onChange={(e) => setLifecycleStatus(e.target.value as 'draft' | 'scheduled' | 'published' | 'paused')}
                  className={inputCls}
                >
                  <option value="published">Publish</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="draft">Draft</option>
                  <option value="paused">Paused</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Schedule Mode</label>
                <select value={scheduleMode} onChange={(e) => setScheduleMode(e.target.value as ScheduleMode)} className={inputCls}>
                  {SCHEDULE_MODE_OPTIONS.map((m) => (
                    <option key={m.key} value={m.key}>{m.label}</option>
                  ))}
                </select>
              </div>
              {scheduleMode === 'weekly' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Weekday Theme</label>
                  <select value={weeklyDayKey} onChange={(e) => setWeeklyDayKey(e.target.value)} className={inputCls}>
                    {WEEKLY_SPECIALS.map((w) => (
                      <option key={w.key} value={w.key}>{w.day}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* IST Scheduling Window */}
            <div className="rounded-xl border border-cyan-500/20 bg-[#060B19]/70 p-3.5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#06B6D4]">
                Task Schedule &amp; Deadline (Asia/Kolkata IST)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Start Date</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Start Time</label>
                  <input type="time" value={startTimeIst} onChange={(e) => setStartTimeIst(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Deadline Date</label>
                  <input type="date" value={deadlineDate} onChange={(e) => setDeadlineDate(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Deadline Time</label>
                  <input type="time" value={deadlineTimeIst} onChange={(e) => setDeadlineTimeIst(e.target.value)} className={inputCls} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowLateSubmission}
                    onChange={(e) => setAllowLateSubmission(e.target.checked)}
                    className="accent-[#FF9933]"
                  />
                  Allow Late Submission
                </label>
                {allowLateSubmission && (
                  <label className="inline-flex items-center gap-2 text-slate-300">
                    <span>Grace (min):</span>
                    <input
                      type="number"
                      min={0}
                      max={10080}
                      value={lateGraceMinutes}
                      onChange={(e) => setLateGraceMinutes(Number(e.target.value))}
                      className="w-24 rounded-lg border border-slate-700 bg-[#070D1F] px-2.5 py-1 text-xs font-mono text-white"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Target Assignment */}
            <div className="space-y-2.5">
              <label className="block text-xs text-slate-400">Assign Task To</label>
              <select value={targetScope} onChange={(e) => setTargetScope(e.target.value as TargetScope)} className={inputCls}>
                {TARGET_SCOPE_OPTIONS.map((o) => (
                  <option key={o.key} value={o.key}>{o.label}</option>
                ))}
              </select>

              {showBranchPicker && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-[#060B19]/70 p-3 max-h-36 overflow-y-auto">
                  {branches.map((b) => {
                    const checked = targetBranches.includes(b.code) || targetBranches.includes(b.name);
                    return (
                      <label key={b.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setTargetBranches((prev) =>
                              checked ? prev.filter((x) => x !== b.code && x !== b.name) : [...prev, b.code]
                            )
                          }
                          className="accent-[#06B6D4]"
                        />
                        <span className="truncate">{b.shortName} ({b.code})</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {showCollegePicker && (
                <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-800 bg-[#060B19]/70 p-3 max-h-32 overflow-y-auto">
                  {colleges.length === 0 ? (
                    <p className="text-xs text-slate-500">No partner colleges registered yet.</p>
                  ) : (
                    colleges.map((c) => {
                      const checked = targetCollegeIds.includes(c.id);
                      return (
                        <label key={c.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setTargetCollegeIds((prev) => (checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                            }
                            className="accent-[#06B6D4]"
                          />
                          <span className="truncate">{c.name}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}

              {showYearPicker && (
                <div className="flex flex-wrap gap-2 rounded-xl border border-slate-800 bg-[#060B19]/70 p-3">
                  {ACADEMIC_YEAR_OPTIONS.map((y) => {
                    const checked = targetYears.includes(y);
                    return (
                      <label key={y} className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setTargetYears((prev) => (checked ? prev.filter((x) => x !== y) : [...prev, y]))}
                          className="accent-[#06B6D4]"
                        />
                        {y}
                      </label>
                    );
                  })}
                </div>
              )}

              {showSemesterPicker && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-slate-800 bg-[#060B19]/70 p-3">
                  {SEMESTER_OPTIONS.map((s) => {
                    const checked = targetSemesters.includes(s);
                    return (
                      <label key={s} className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setTargetSemesters((prev) => (checked ? prev.filter((x) => x !== s) : [...prev, s]))}
                          className="accent-[#06B6D4]"
                        />
                        {s}
                      </label>
                    );
                  })}
                </div>
              )}

              {showGroupPicker && (
                <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-800 bg-[#060B19]/70 p-3 max-h-32 overflow-y-auto">
                  {groups.length === 0 ? (
                    <p className="text-xs text-slate-500">Create a group in the Branches &amp; Groups tab first.</p>
                  ) : (
                    groups.map((g) => {
                      const checked = targetGroupIds.includes(g.id);
                      return (
                        <label key={g.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => setTargetGroupIds((prev) => (checked ? prev.filter((x) => x !== g.id) : [...prev, g.id]))}
                            className="accent-[#FF9933]"
                          />
                          <span>{g.name} ({g.memberUids.length} members)</span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}

              {showStudentPicker && (
                <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-800 bg-[#060B19]/70 p-3 max-h-36 overflow-y-auto">
                  {studentPicker.map((st) => {
                    const checked = targetStudentUids.includes(st.uid);
                    return (
                      <label key={st.uid} className="flex items-center justify-between gap-2 text-xs text-slate-300 cursor-pointer">
                        <span className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setTargetStudentUids((prev) => (checked ? prev.filter((u) => u !== st.uid) : [...prev, st.uid]))
                            }
                            className="accent-[#FF9933]"
                          />
                          <span className="truncate">{st.displayName}</span>
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0">{st.branch || 'General'}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Description</label>
              <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Instructions</label>
              <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} className={inputCls} />
            </div>

            {/* File Format Restrictions & Reference Attachments */}
            <div className="rounded-xl border border-slate-800 bg-[#060B19]/65 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-slate-300">Allowed Upload Types &amp; Size</p>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                  Max KB:
                  <input
                    type="number"
                    min={64}
                    max={4096}
                    value={maxFileSizeKb}
                    onChange={(e) => setMaxFileSizeKb(Number(e.target.value))}
                    className="w-20 rounded-lg border border-slate-700 bg-[#070D1F] px-2 py-0.5 font-mono text-white"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-slate-300">
                {ALLOWED_FILE_CATEGORY_OPTIONS.map((opt) => {
                  const checked = allowedFileTypes.includes(opt.key);
                  return (
                    <label key={opt.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setAllowedFileTypes((prev) =>
                            checked ? prev.filter((x) => x !== opt.key) : [...prev, opt.key]
                          )
                        }
                        className="accent-[#10B981]"
                      />
                      {opt.key.toUpperCase()}
                    </label>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                <input
                  value={refAttName}
                  onChange={(e) => setRefAttName(e.target.value)}
                  placeholder="Reference doc name"
                  className="sm:col-span-4 rounded-lg border border-slate-700 bg-[#070D1F] px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  value={refAttUrl}
                  onChange={(e) => setRefAttUrl(e.target.value)}
                  placeholder="https://... (PDF/Figma/Dataset)"
                  className="sm:col-span-6 rounded-lg border border-slate-700 bg-[#070D1F] px-2.5 py-1.5 text-xs text-white"
                />
                <button type="button" onClick={handleAddAttachment} className="sm:col-span-2 btn-secondary py-1.5 text-xs">
                  Add
                </button>
              </div>
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((a, idx) => (
                    <span key={`${a.name}-${idx}`} className="inline-flex items-center gap-1.5 text-[11px] text-[#06B6D4] bg-white/5 px-2.5 py-1 rounded-full">
                      {a.name}
                      <button type="button" onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-400">×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="accent-[#FF9933]" />
                Featured
              </label>
              {!editingTaskId && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={notifyStudents} onChange={(e) => setNotifyStudents(e.target.checked)} className="accent-[#06B6D4]" />
                  Notify eligible students
                </label>
              )}
            </div>

            <button type="submit" disabled={savingTask} className="btn-primary w-full py-2.5 text-sm">
              {savingTask ? 'Saving...' : editingTaskId ? 'Update Scheduled Task' : 'Create & Schedule Task'}
            </button>
          </form>

          {/* Task List */}
          <div className="xl:col-span-6 space-y-3">
            {tasks.map((task) => (
              <div key={task.id} className="rounded-2xl mission-glass-card p-5 space-y-3 border border-slate-700/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                      <span
                        className={
                          task.windowState === 'active'
                            ? 'text-[#10B981] font-semibold'
                            : task.windowState === 'scheduled'
                            ? 'text-sky-300 font-semibold'
                            : task.windowState === 'late_window'
                            ? 'text-[#FF9933] font-semibold'
                            : 'text-slate-400 font-semibold'
                        }
                      >
                        {task.windowState.replace('_', ' ').toUpperCase()}
                      </span>
                      <span>· {task.category}</span>
                      <span className="font-mono text-[#FF9933]">+{task.xpReward} XP</span>
                      {task.starReward > 0 && (
                        <span className="font-mono text-amber-300 inline-flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-300" />+{task.starReward}
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 text-base font-bold text-white">{task.title}</h4>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">{task.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button onClick={() => handleEditTask(task)} className="btn-icon h-8 w-8" title="Edit task">
                      <Pencil className="w-3.5 h-3.5 text-[#06B6D4]" />
                    </button>
                    <button onClick={() => handleDuplicateTask(task)} className="btn-icon h-8 w-8" title="Duplicate task">
                      <Copy className="w-3.5 h-3.5 text-amber-300" />
                    </button>
                    {confirmDeleteId === task.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="rounded-full bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Delete
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)} className="text-[11px] text-slate-400 px-1">
                          No
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDeleteId(task.id)} className="btn-icon h-8 w-8 text-rose-400" title="Delete task">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70 text-[11px] text-slate-400">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
                    <span>{task.submissionsCount} sent</span>
                    <span className="text-[#10B981]">{task.approvalsCount} approved</span>
                    <span className="font-sans capitalize text-slate-300">
                      Target: {task.targetBranches.length ? task.targetBranches.join(', ') : task.targetScope}
                    </span>
                    <LiveCountdown task={task} serverOffsetMs={serverOffsetMs} compact />
                  </div>
                  <button
                    onClick={() => handleTaskStatus(task, task.isActive ? 'paused' : 'published')}
                    className="btn-secondary px-3 py-1 text-[11px]"
                  >
                    {task.isActive ? 'Pause' : 'Publish'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DYNAMIC BRANCHES & STUDENT GROUPS */}
      {subTab === 'branches' && overview.canManageTasks && (
        <AdminBranchesAndGroupsTab
          branches={branches}
          groups={groups}
          canManageGlobal={overview.canManageGlobal}
          onRefresh={load}
        />
      )}

      {/* TAB 4: BRANCH ANALYTICS & ACTIVITY */}
      {subTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-2xl mission-glass-card p-6">
              <h3 className="text-sm font-bold text-white mb-4">Submissions &amp; Approvals by Category</h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.byCategory} margin={{ top: 8, right: 12, left: -12, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis
                      dataKey="category"
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      angle={-18}
                      textAnchor="end"
                      interval={0}
                      tickFormatter={(v: string) => v.replace(' Challenge', '')}
                    />
                    <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0A1124', borderColor: 'rgba(6,182,212,0.35)', borderRadius: '12px', color: '#F8FAFC', fontSize: '12px' }} />
                    <Bar dataKey="submissions" name="Submissions" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="approvals" name="Approvals" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl mission-glass-card p-6 flex flex-col">
              <h3 className="text-sm font-bold text-white mb-4">Submission Breakdown</h3>
              <div className="h-56 w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analytics.statusBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={3}>
                      {analytics.statusBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#0A1124', borderColor: 'rgba(255,153,51,0.35)', borderRadius: '12px', color: '#F8FAFC', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 mt-3">
                {analytics.statusBreakdown.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.name}
                    </span>
                    <span className="font-mono tabular-nums text-white">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Branch-Wise Completion Rate & Top Colleges */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl mission-glass-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-white">Branch-Wise Completion Rate</h3>
              {analytics.branchCompletion.length === 0 ? (
                <p className="text-xs text-slate-400">Branch completion metrics populate once students submit tasks.</p>
              ) : (
                <div className="space-y-3">
                  {analytics.branchCompletion.map((b) => (
                    <div key={b.branch} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-200 font-medium truncate">{b.branch}</span>
                        <span className="font-mono tabular-nums text-[#06B6D4] shrink-0">
                          {b.completionRate}% ({b.approved}/{b.submitted}) · Avg {b.avgMarks}/100
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full mission-xp-fill rounded-full" style={{ width: `${Math.max(4, b.completionRate)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl mission-glass-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-white">Top Performing Colleges</h3>
              {analytics.topColleges.length === 0 ? (
                <p className="text-xs text-slate-400">No college submission activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-800/70">
                  {analytics.topColleges.map((c, idx) => (
                    <div key={c.collegeName} className="py-2.5 flex items-center justify-between text-xs gap-3">
                      <span className="text-slate-200 truncate">
                        <span className="font-mono text-[#FF9933] mr-2">#{idx + 1}</span>
                        {c.collegeName}
                      </span>
                      <span className="font-mono tabular-nums text-[#10B981] shrink-0">
                        {c.approved} approved · {c.totalXp} XP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Active Learners Monitor */}
          <div className="rounded-2xl mission-glass-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white inline-flex items-center gap-2">
                <Users className="w-4 h-4 text-[#06B6D4]" /> Active Learners ({activeLearners.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#070D1F]/80 text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-4 py-3">Branch &amp; College</th>
                    <th className="px-4 py-3 text-right">XP</th>
                    <th className="px-4 py-3 text-right">Streak</th>
                    <th className="px-5 py-3 text-right">Approved / Sent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {activeLearners.map((l) => (
                    <tr key={l.uid} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3 font-medium text-white">{l.displayName}</td>
                      <td className="px-4 py-3 text-slate-400">{l.branch} · {l.collegeName}</td>
                      <td className="px-4 py-3 text-right font-mono text-[#FF9933]">{l.xpTotal}</td>
                      <td className="px-4 py-3 text-right font-mono text-amber-300">{l.currentStreak}d</td>
                      <td className="px-5 py-3 text-right font-mono text-[#10B981]">{l.totalApproved} / {l.totalSubmissions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: BADGES & BROADCAST ALERTS */}
      {subTab === 'badges' && overview.canManageTasks && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form onSubmit={handleCreateBadge} className="rounded-2xl mission-glass-card p-6 space-y-4">
            <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-[#FF9933]" /> Create Achievement Badge
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={badgeTitle} onChange={(e) => setBadgeTitle(e.target.value)} placeholder="Badge Title" className={inputCls} />
              <input value={badgeCode} onChange={(e) => setBadgeCode(e.target.value)} placeholder="CODE (e.g. CSE_ACE)" className={`${inputCls} font-mono uppercase`} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input value={badgeCategory} onChange={(e) => setBadgeCategory(e.target.value)} placeholder="Category" className={inputCls} />
              <input type="number" min={0} max={500} value={badgeXpBonus} onChange={(e) => setBadgeXpBonus(Number(e.target.value))} className={`${inputCls} font-mono`} />
              <input type="color" value={badgeColor} onChange={(e) => setBadgeColor(e.target.value)} className="h-10 w-full rounded-xl border border-slate-700 bg-[#070D1F] p-1" />
            </div>
            <input value={badgeCriteria} onChange={(e) => setBadgeCriteria(e.target.value)} placeholder="Unlock criteria" className={inputCls} />
            <textarea rows={2} value={badgeDesc} onChange={(e) => setBadgeDesc(e.target.value)} placeholder="Badge description" className={inputCls} />
            <button type="submit" disabled={savingBadge} className="btn-mission-cyan w-full py-2.5 text-xs">
              {savingBadge ? 'Creating...' : 'Create Badge'}
            </button>

            <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto">
              {badges.map((b) => (
                <div key={b.id} className="rounded-xl border border-slate-800 bg-[#060B19]/70 p-2.5 text-xs">
                  <p className="font-semibold text-white truncate" style={{ color: b.colorHex }}>{b.title}</p>
                  <p className="text-[11px] text-slate-400 font-mono">{b.code} · +{b.xpBonus} XP</p>
                </div>
              ))}
            </div>
          </form>

          <form onSubmit={handleBroadcast} className="rounded-2xl mission-glass-card p-6 space-y-4">
            <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#06B6D4]" /> Broadcast Student Alert
            </h3>
            <select value={alertType} onChange={(e) => setAlertType(e.target.value as 'daily_mission' | 'competition' | 'weekly_result' | 'streak_reminder')} className={inputCls}>
              <option value="daily_mission">New Daily Task Alert</option>
              <option value="weekly_result">Weekly Challenge Alert</option>
              <option value="competition">Competition Announcement</option>
              <option value="streak_reminder">Streak Reminder</option>
            </select>
            <input required value={alertTitle} onChange={(e) => setAlertTitle(e.target.value)} placeholder="Alert headline" className={inputCls} />
            <textarea required rows={3} value={alertMessage} onChange={(e) => setAlertMessage(e.target.value)} placeholder="Message shown in student notifications..." className={inputCls} />
            <button type="submit" disabled={broadcasting} className="btn-primary w-full py-2.5 text-xs">
              <Send className="w-3.5 h-3.5" /> {broadcasting ? 'Sending...' : 'Send Notification'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
