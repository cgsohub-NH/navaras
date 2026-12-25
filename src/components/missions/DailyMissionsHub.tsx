import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchMissionCatalog,
  fetchMissionDashboard,
  fetchMissionLeaderboard,
  fetchMissionNotifications,
  markNotificationsRead,
  saveNotificationPrefs,
  startMissionTask,
  syncMissionReminders,
  type CollegeLeaderboardEntry,
  type DailyTaskDTO,
  type MissionCatalogResponse,
  type MissionDashboardResponse,
  type MissionLeaderboardEntry,
  type MissionNotificationDTO,
  type NotificationPrefsDTO,
} from '../../lib/dailyMissionsClient';
import {
  DIFFICULTY_LABEL_MAP,
  MISSION_CATEGORIES,
  MISSION_DIFFICULTIES,
  WEEKLY_SPECIALS,
} from '../../lib/dailyMissionsConstants';
import { getInitials } from '../../lib/constants';
import { computeRankFromXp, type RankTierId } from '../../lib/rankSystem';
import { RankMedalCrest } from '../ranks/RankMedalCrest';
import { RankUpRevealModal } from '../ranks/RankUpRevealModal';
import { LiveCountdown } from './LiveCountdown';
import { TaskSubmissionModal } from './TaskSubmissionModal';
import { formatIstDateTime } from '../../lib/taskScheduling';
import type { PageRoute } from '../../types';

type HubTab = 'missions' | 'weekly' | 'streak' | 'leaderboard' | 'performance' | 'notifications';
type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'college' | 'national';
type TaskStatusFilter = 'all' | 'today' | 'upcoming' | 'active' | 'submitted' | 'completed' | 'expired';

const DEFAULT_PREFS: NotificationPrefsDTO = {
  dailyMissionAlerts: true,
  pendingTaskReminders: true,
  deadlineApproachAlerts: true,
  taskExpiryAlerts: true,
  submissionApprovalAlerts: true,
  streakReminders: true,
  competitionAnnouncements: true,
  weeklyResults: true,
};

interface DailyMissionsHubProps {
  onNavigate: (route: PageRoute) => void;
}

export function DailyMissionsHub({ onNavigate }: DailyMissionsHubProps) {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<HubTab>('missions');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [catalog, setCatalog] = useState<MissionCatalogResponse | null>(null);
  const [dashboard, setDashboard] = useState<MissionDashboardResponse | null>(null);

  // Filters
  const [scopeFilter, setScopeFilter] = useState<'all' | 'personalized' | 'common'>('all');
  const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  // Leaderboard
  const [lbPeriod, setLbPeriod] = useState<LeaderboardPeriod>('national');
  const [lbEntries, setLbEntries] = useState<MissionLeaderboardEntry[]>([]);
  const [collegeRankings, setCollegeRankings] = useState<CollegeLeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<MissionNotificationDTO[]>([]);
  const [prefs, setPrefs] = useState<NotificationPrefsDTO>(DEFAULT_PREFS);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Active modal
  const [activeTask, setActiveTask] = useState<DailyTaskDTO | null>(null);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [rankUpReveal, setRankUpReveal] = useState<{
    tierId: RankTierId;
    divisionLabel: string;
    stars: number;
    xp: number;
    mode: 'unlock' | 'preview';
  } | null>(null);

  const loadCore = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const catData = await fetchMissionCatalog();
      setCatalog(catData);
      if (catData.serverNowIso) {
        const srvMs = new Date(catData.serverNowIso).getTime();
        if (Number.isFinite(srvMs)) setServerOffsetMs(srvMs - Date.now());
      }
      if (user) {
        const dashData = await fetchMissionDashboard();
        setDashboard(dashData);
        // Check if student earned a genuine new verified rank tier/division
        const r = dashData.xp.rankProfile || computeRankFromXp(dashData.xp.total);
        try {
          const storageKey = `navaras_seen_rank_${user.uid}`;
          const prevRaw = localStorage.getItem(storageKey);
          const currentScore = r.order * 100 + (r.stars || 0);
          if (prevRaw !== null) {
            const prevScore = Number(prevRaw);
            if (Number.isFinite(prevScore) && currentScore > prevScore) {
              setRankUpReveal({
                tierId: r.tierId,
                divisionLabel: r.divisionLabel,
                stars: r.stars,
                xp: r.totalXp,
                mode: 'unlock',
              });
            }
          }
          localStorage.setItem(storageKey, String(currentScore));
        } catch {
          // ignore storage errors
        }
      } else {
        setDashboard(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load daily missions.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadLeaderboard = useCallback(
    async (period: LeaderboardPeriod) => {
      setLbLoading(true);
      try {
        const res = await fetchMissionLeaderboard(
          period,
          period === 'college' ? dashboard?.user.collegeId || null : null
        );
        setLbEntries(res.entries);
        setCollegeRankings(res.collegeRankings);
      } catch {
        setLbEntries([]);
      } finally {
        setLbLoading(false);
      }
    },
    [dashboard?.user.collegeId]
  );

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetchMissionNotifications();
      setNotifications(res.notifications);
      if (res.preferences) setPrefs(res.preferences);
    } catch {
      // handled silently
    }
  }, [user]);

  useEffect(() => {
    loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (tab === 'leaderboard') loadLeaderboard(lbPeriod);
    if (tab === 'notifications' && user) loadNotifications();
  }, [tab, lbPeriod, user, loadLeaderboard, loadNotifications]);

  const filteredTasks = useMemo(() => {
    const all = catalog?.tasks || [];
    const todayKey = catalog?.todayKey || '';
    const q = searchQuery.trim().toLowerCase();
    return all.filter((t) => {
      const subStatus = t.mySubmission?.status;
      if (scopeFilter === 'personalized' && !t.isPersonalized) return false;
      if (scopeFilter === 'common' && t.targetScope !== 'all') return false;
      if (taskStatusFilter === 'today' && !(t.startDate === todayKey || t.isTodaySpecial || t.scheduleMode === 'daily')) return false;
      if (taskStatusFilter === 'upcoming' && t.windowState !== 'scheduled') return false;
      if (taskStatusFilter === 'active' && !(t.windowState === 'active' || t.windowState === 'late_window')) return false;
      if (taskStatusFilter === 'submitted' && subStatus !== 'submitted') return false;
      if (taskStatusFilter === 'completed' && subStatus !== 'approved') return false;
      if (taskStatusFilter === 'expired' && t.windowState !== 'expired') return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (difficultyFilter !== 'All' && t.difficulty !== difficultyFilter) return false;
      if (q && !`${t.title} ${t.description} ${t.category} ${t.targetBranches.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [catalog?.tasks, catalog?.todayKey, scopeFilter, taskStatusFilter, categoryFilter, difficultyFilter, searchQuery]);

  const todaySpecial = useMemo(() => {
    const key = catalog?.weekdayKey;
    return WEEKLY_SPECIALS.find((w) => w.key === key) || WEEKLY_SPECIALS[0];
  }, [catalog?.weekdayKey]);

  const handleStartAndOpen = async (task: DailyTaskDTO) => {
    if (!user) {
      setActiveTask(task);
      return;
    }
    if (!task.mySubmission) {
      setStartingId(task.id);
      try {
        await startMissionTask(task.id);
        await loadCore();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not start mission.', 'error');
      } finally {
        setStartingId(null);
      }
    }
    setActiveTask(task);
  };

  const handleOpenFirstMission = () => {
    const candidate =
      catalog?.tasks.find((t) => !t.mySubmission || t.mySubmission.status === 'pending' || t.mySubmission.status === 'rejected') ||
      catalog?.tasks[0];
    if (candidate) handleStartAndOpen(candidate);
  };

  const handleTogglePref = async (key: keyof NotificationPrefsDTO) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSavingPrefs(true);
    try {
      await saveNotificationPrefs(next);
      showToast('Notification settings saved.', 'success');
    } catch {
      setPrefs(prefs);
      showToast('Could not save settings.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSyncReminders = async () => {
    try {
      const items = await syncMissionReminders();
      setNotifications(items);
      showToast('Reminders checked and refreshed.', 'info');
    } catch {
      showToast('Could not refresh reminders.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      if (dashboard) {
        setDashboard({
          ...dashboard,
          stats: { ...dashboard.stats, unreadNotifications: 0 },
        });
      }
      showToast('All notifications marked read.', 'success');
    } catch {
      showToast('Could not update notifications.', 'error');
    }
  };

  const xpTotal = dashboard?.xp.total || 0;
  const bonusStars = dashboard?.xp.bonusStars || dashboard?.stats.bonusStars || 0;
  const computedRank = dashboard?.xp.rankProfile || computeRankFromXp(xpTotal);
  const rankInfo = dashboard?.xp.rank || { level: computedRank.order, title: computedRank.displayTitle, nextLevelXp: computedRank.nextRankXp ?? xpTotal, progressPct: computedRank.progressPct };
  const streakCount = dashboard?.streak.currentStreak || 0;
  const unreadCount = dashboard?.stats.unreadNotifications || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8 text-slate-100">
      {/* HERO COMMAND BANNER */}
      <section className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#080B16] shadow-2xl">
        <img
          src="/src/assets/images/daily_missions_banner_1798039583271.jpg"
          alt="NAVARAS futuristic innovation command studio"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#080B16]/95 via-[#080B16]/80 to-[#080B16]/45"
          aria-hidden="true"
        />

        <div className="relative p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium tracking-wide text-[#06B6D4]">
              Imagine. Innovate. Build. Inspire.
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-white leading-[1.12]">
              Every Day. One New Skill.{' '}
              <span className="bg-gradient-to-r from-[#FF9933] via-[#FDE68A] to-[#10B981] bg-clip-text text-transparent">
                One Step Ahead.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Learn Every Day. Build Every Day. Rise Every Day. Receive branch-specific challenges matched to your college, academic year, and semester with IST server-verified deadlines and XP rewards.
            </p>
            {catalog?.myAcademicProfile && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 pt-1">
                <span className="text-[#06B6D4] font-semibold">
                  {catalog.myAcademicProfile.branch || 'All Branches'}
                </span>
                {catalog.myAcademicProfile.collegeName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{catalog.myAcademicProfile.collegeName}</span>
                  </>
                )}
                {catalog.myAcademicProfile.yearOfStudy && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{catalog.myAcademicProfile.yearOfStudy}</span>
                  </>
                )}
                {catalog.myAcademicProfile.semester && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{catalog.myAcademicProfile.semester}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono text-amber-300 inline-flex items-center gap-1">
                  <Star className="w-3 h-3 fill-amber-300" /> {bonusStars} Task Stars
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="button" onClick={handleOpenFirstMission} className="btn-primary px-6 py-3 text-sm">
                <Play className="w-4 h-4" />
                Start Today&apos;s Mission
              </button>
              <button type="button" onClick={() => setTab('weekly')} className="btn-mission-cyan px-5 py-3 text-sm">
                <Calendar className="w-4 h-4" />
                {todaySpecial.theme}
              </button>
              {!user && (
                <button type="button" onClick={() => onNavigate('/auth')} className="btn-secondary px-5 py-3 text-sm">
                  Sign In to Track XP
                </button>
              )}
            </div>
          </div>

          {/* Right Level, 3D Rank Medal & Daily Progress Panel */}
          <div className="w-full lg:w-[22rem] rounded-2xl border border-white/15 bg-[#090F22]/88 backdrop-blur-xl p-5 space-y-3 shrink-0">
            <div className="flex items-center gap-4">
              <RankMedalCrest
                tierId={computedRank.tierId}
                divisionLabel={computedRank.divisionLabel}
                stars={computedRank.stars}
                size="md"
                floating
                interactive
                onClick={() =>
                  setRankUpReveal({
                    tierId: computedRank.tierId,
                    divisionLabel: computedRank.divisionLabel,
                    stars: computedRank.stars,
                    xp: xpTotal,
                    mode: 'preview',
                  })
                }
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#06B6D4]">
                  {computedRank.displayTitle}
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-white mt-0.5">
                  {xpTotal.toLocaleString('en-IN')} <span className="text-sm text-[#FF9933]">XP</span>
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5 flex items-center gap-2">
                  <span>{computedRank.starsDisplay}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FF9933] inline-flex items-center gap-0.5">
                    <Flame className="w-3 h-3" /> {streakCount}d
                  </span>
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                <span>{computedRank.nextRankName ? `Next: ${computedRank.nextRankName}` : 'Maximum Rank'}</span>
                <span className="font-mono tabular-nums">
                  {computedRank.nextRankXp ? `${xpTotal} / ${computedRank.nextRankXp} XP` : `${rankInfo.progressPct}%`}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full mission-xp-fill"
                  style={{ width: '100%', transform: `scaleX(${Math.max(0.03, computedRank.progressPct / 100)})` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>{dashboard ? `${dashboard.streak.graceCredits} grace credit${dashboard.streak.graceCredits === 1 ? '' : 's'}` : 'Fair missed-day policy'}</span>
              <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Server-verified XP
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* KPI STRIP */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Daily Progress', value: `${dashboard?.stats.dailyProgressPct || 0}%`, sub: `${dashboard?.stats.completedToday || 0}/${dashboard?.stats.dailyGoal || 3} today`, color: 'text-[#06B6D4]' },
          { label: 'Total Verified XP', value: xpTotal.toLocaleString('en-IN'), sub: 'Approved ledger', color: 'text-[#FF9933]' },
          { label: 'Daily Streak', value: `${streakCount}d`, sub: `Best ${dashboard?.streak.longestStreak || 0}d`, color: 'text-amber-300' },
          { label: 'Approved Tasks', value: String(dashboard?.stats.completedTasks || 0), sub: 'Verified work', color: 'text-emerald-400' },
          { label: 'Awaiting Review', value: String(dashboard?.stats.awaitingReview || 0), sub: `${dashboard?.stats.pendingTasks || catalog?.tasks.length || 0} pending`, color: 'text-sky-300' },
          { label: 'Approval Rate', value: `${dashboard?.stats.approvalRate || 0}%`, sub: `${dashboard?.badges.filter((b) => b.unlocked).length || 0} badges earned`, color: 'text-violet-300' },
        ].map((kpi) => (
          <div key={kpi.label} className="mission-glass-card rounded-2xl p-4">
            <p className="text-xs text-slate-400 truncate">{kpi.label}</p>
            <p className={`font-mono tabular-nums text-2xl font-bold mt-1 ${kpi.color}`}>{kpi.value}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">{kpi.sub}</p>
          </div>
        ))}
      </section>

      {/* NAVIGATION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'missions', label: "Today's Missions", icon: Target },
              { id: 'weekly', label: 'Weekly Specials', icon: Calendar },
              { id: 'streak', label: 'Streaks & Badges', icon: Flame },
              { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
              { id: 'performance', label: 'Performance', icon: Award },
              { id: 'notifications', label: unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts', icon: Bell },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                data-active={tab === item.id ? 'true' : 'false'}
                className="btn-chip px-4 py-2 text-xs whitespace-nowrap"
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            loadCore();
            if (tab === 'leaderboard') loadLeaderboard(lbPeriod);
            if (tab === 'notifications' && user) loadNotifications();
          }}
          className="btn-icon h-9 w-9"
          aria-label="Refresh missions"
          title="Refresh"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-4 text-sm text-rose-200 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button type="button" onClick={loadCore} className="btn-secondary px-4 py-1.5 text-xs">
            Retry
          </button>
        </div>
      )}

      {/* TAB 1: TODAY'S MISSIONS */}
      {tab === 'missions' && (
        <div className="space-y-5">
          {/* 7 Required Task Status Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Tasks' },
                { id: 'today', label: "Today's Tasks" },
                { id: 'upcoming', label: 'Upcoming Tasks' },
                { id: 'active', label: 'Active Tasks' },
                { id: 'submitted', label: 'Submitted Tasks' },
                { id: 'completed', label: 'Completed Tasks' },
                { id: 'expired', label: 'Expired Tasks' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTaskStatusFilter(f.id)}
                data-active={taskStatusFilter === f.id ? 'true' : 'false'}
                className="btn-chip px-3.5 py-1.5 text-xs whitespace-nowrap"
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="mission-glass-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search missions by title, skill, or category..."
                className="w-full rounded-xl border border-white/15 bg-[#060A18] pl-10 pr-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#06B6D4] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'personalized', label: 'For My Branch' },
                    { id: 'common', label: 'Common' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScopeFilter(s.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      scopeFilter === s.id
                        ? 'bg-[#FF9933] text-[#080B16]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="rounded-xl border border-white/15 bg-[#060A18] px-3 py-2 text-xs text-slate-200 focus:border-[#06B6D4] focus:outline-none"
              >
                <option value="All">All 10 Categories</option>
                {MISSION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                aria-label="Filter by difficulty"
                className="rounded-xl border border-white/15 bg-[#060A18] px-3 py-2 text-xs text-slate-200 focus:border-[#06B6D4] focus:outline-none"
              >
                <option value="All">All Levels</option>
                {MISSION_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>{DIFFICULTY_LABEL_MAP[d]} (+{d === 'Beginner' ? 10 : d === 'Intermediate' ? 20 : d === 'Advanced' ? 40 : d === 'Expert' ? 100 : 150} XP)</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-52 rounded-2xl border border-white/10 bg-[#0D1326]/60 animate-pulse" />
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="mission-glass-card rounded-2xl p-12 text-center space-y-3">
              <p className="text-base font-semibold text-white">No missions match these filters</p>
              <p className="text-sm text-slate-400">Clear your category or branch filter to explore all active challenges.</p>
              <button
                type="button"
                onClick={() => {
                  setScopeFilter('all');
                  setTaskStatusFilter('all');
                  setCategoryFilter('All');
                  setDifficultyFilter('All');
                  setSearchQuery('');
                }}
                className="btn-secondary px-5 py-2 text-xs"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTasks.map((task) => {
                const subStatus = task.mySubmission?.status;
                const branchLabel =
                  task.targetScope === 'all'
                    ? 'All Branches'
                    : task.targetBranches.length > 0
                    ? task.targetBranches.slice(0, 2).join(', ')
                    : task.targetScope === 'college'
                    ? 'College Assigned'
                    : task.targetScope === 'group'
                    ? 'Group Assigned'
                    : task.targetScope === 'student'
                    ? 'Personal Assignment'
                    : task.targetScope;

                return (
                  <article
                    key={task.id}
                    className="mission-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-400">
                          <span className="text-[#06B6D4] font-medium">{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{DIFFICULTY_LABEL_MAP[task.difficulty] || task.difficulty}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums font-semibold">
                          <span className="text-[#FF9933]">+{task.xpReward} XP</span>
                          {task.starReward > 0 && (
                            <span className="text-amber-300 inline-flex items-center gap-0.5">
                              <Star className="w-3 h-3 fill-amber-300" />+{task.starReward}
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="text-base font-semibold text-white leading-snug">
                        {task.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-300 line-clamp-3 leading-relaxed">
                        {task.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400 pt-0.5">
                        <span className="text-slate-200 font-medium">{branchLabel}</span>
                        {task.targetYears.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{task.targetYears.join(', ')}</span>
                          </>
                        )}
                        {task.scheduleMode !== 'once' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize text-emerald-400">{task.scheduleMode}</span>
                          </>
                        )}
                      </div>

                      <div className="rounded-xl border border-white/[0.08] bg-[#060A18]/65 px-3 py-2 space-y-1 text-[11px] text-slate-400">
                        <div className="flex items-center justify-between gap-2">
                          <span>Start: {formatIstDateTime(task.startAtIso || task.startDate)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>Due: {formatIstDateTime(task.deadlineAtIso || task.deadlineDate)}</span>
                        </div>
                        <div className="pt-0.5">
                          <LiveCountdown task={task} serverOffsetMs={serverOffsetMs} />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium">
                        {subStatus === 'approved' ? (
                          <span className="text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                            {typeof task.mySubmission?.marksAwarded === 'number'
                              ? ` (${task.mySubmission.marksAwarded}/100)`
                              : ''}
                          </span>
                        ) : subStatus === 'submitted' ? (
                          <span className="text-amber-300 inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {task.mySubmission?.isLate ? 'Submitted (Late)' : 'Submitted'}
                          </span>
                        ) : subStatus === 'rejected' ? (
                          <span className="text-rose-400">Needs Revision</span>
                        ) : task.windowState === 'expired' ? (
                          <span className="text-rose-400">Expired</span>
                        ) : task.windowState === 'scheduled' ? (
                          <span className="text-sky-300">Upcoming</span>
                        ) : subStatus === 'pending' ? (
                          <span className="text-sky-300">Started</span>
                        ) : (
                          <span className="text-slate-400">Not Started</span>
                        )}
                      </span>

                      <button
                        type="button"
                        disabled={startingId === task.id || task.windowState === 'scheduled'}
                        onClick={() => handleStartAndOpen(task)}
                        className={
                          subStatus === 'approved' || subStatus === 'submitted' || task.windowState === 'expired'
                            ? 'btn-secondary px-4 py-1.5 text-xs'
                            : subStatus === 'rejected' || task.windowState === 'late_window'
                            ? 'btn-accent px-4 py-1.5 text-xs'
                            : 'btn-mission-cyan px-4 py-1.5 text-xs'
                        }
                      >
                        {startingId === task.id
                          ? 'Starting...'
                          : subStatus === 'approved'
                          ? 'View Result'
                          : subStatus === 'submitted'
                          ? 'View Receipt'
                          : task.windowState === 'expired'
                          ? 'View Details'
                          : task.windowState === 'scheduled'
                          ? 'Scheduled'
                          : subStatus === 'rejected'
                          ? 'Resubmit'
                          : task.windowState === 'late_window'
                          ? 'Submit Late'
                          : subStatus === 'pending'
                          ? 'Submit Task'
                          : 'Start Task'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WEEKLY SPECIAL CHALLENGES */}
      {tab === 'weekly' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">Weekly Special Challenges</h2>
              <p className="text-sm text-slate-400 mt-1">
                Seven themed innovation days culminating in Sunday&apos;s 150 XP Weekly Championship.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {WEEKLY_SPECIALS.map((day) => {
              const isToday = catalog?.weekdayKey === day.key;
              const linkedTask = catalog?.tasks.find((t) => t.taskType === 'weekly' && t.weeklyDayKey === day.key);
              return (
                <div
                  key={day.key}
                  className={`mission-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                    isToday ? 'ring-1 ring-[#FF9933]/70' : ''
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: day.accent }}>
                        {day.day}{isToday ? ' · Active Today' : ''}
                      </span>
                      <span className="font-mono tabular-nums text-white font-semibold">
                        +{linkedTask?.xpReward || day.xp} XP
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">{day.theme}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{day.focus}</p>
                    {linkedTask && (
                      <p className="text-xs text-[#06B6D4] pt-1 font-medium truncate">
                        Mission: {linkedTask.title}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!linkedTask}
                    onClick={() => linkedTask && handleStartAndOpen(linkedTask)}
                    className={isToday ? 'btn-primary px-4 py-2 text-xs w-full' : 'btn-secondary px-4 py-2 text-xs w-full'}
                  >
                    {linkedTask ? 'Open Challenge' : 'Scheduled Soon'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: STREAKS & ACHIEVEMENT BADGES */}
      {tab === 'streak' && (
        <div className="space-y-6">
          {!user ? (
            <div className="mission-glass-card rounded-2xl p-10 text-center space-y-3">
              <Flame className="w-8 h-8 text-[#FF9933] mx-auto" />
              <h2 className="text-lg font-bold text-white">Sign in to track your daily streak</h2>
              <p className="text-sm text-slate-400">Your 28-day activity calendar, grace credits, and milestone badges sync securely to your account.</p>
              <button type="button" onClick={() => onNavigate('/auth')} className="btn-primary px-6 py-2.5 text-sm">
                Sign In
              </button>
            </div>
          ) : (
            <>
              <div className="mission-glass-card rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">28-Day Streak Calendar</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Fair Missed-Day Policy: You receive 1 automatic Grace Credit (max 2 stored, +1 earned every 7 streak days) to protect your streak if you miss a single day.
                    </p>
                  </div>
                  <div className="flex items-center gap-5 text-xs">
                    <div>
                      <p className="font-mono tabular-nums text-xl font-bold text-[#FF9933]">{streakCount}d</p>
                      <p className="text-slate-400">Current</p>
                    </div>
                    <div>
                      <p className="font-mono tabular-nums text-xl font-bold text-[#06B6D4]">{dashboard?.streak.longestStreak || 0}d</p>
                      <p className="text-slate-400">Best</p>
                    </div>
                    <div>
                      <p className="font-mono tabular-nums text-xl font-bold text-emerald-400">{dashboard?.streak.graceCredits ?? 1}</p>
                      <p className="text-slate-400">Grace Left</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-2 sm:gap-2.5">
                  {(dashboard?.streak.calendar28 || []).map((day) => (
                    <div
                      key={day.date}
                      title={`${day.date}${day.active ? ' — Active' : day.graceUsed ? ' — Grace Used' : ''}`}
                      className={`rounded-xl border p-2.5 text-center transition-colors ${
                        day.active
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                          : day.graceUsed
                          ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                          : day.isToday
                          ? 'border-[#06B6D4]/70 bg-[#06B6D4]/15 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-400'
                      }`}
                    >
                      <p className="text-[10px] opacity-75">{day.weekday}</p>
                      <p className="font-mono tabular-nums text-sm font-semibold mt-0.5">{day.dayNum}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-bold text-white">Streak Milestones</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  {(dashboard?.streak.milestones || []).map((m) => (
                    <div key={m.code} className="mission-glass-card rounded-2xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono tabular-nums text-sm font-bold" style={{ color: m.color }}>
                          {m.days} Days
                        </span>
                        {m.unlocked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-500" />
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white">{m.badge}</p>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{m.description}</p>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${m.progressPct}%`, backgroundColor: m.color }}
                        />
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-slate-300">+{m.xpBonus} bonus XP</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-bold text-white">Achievement Badges</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {(dashboard?.badges || []).map((b) => (
                    <div
                      key={b.id}
                      className={`mission-glass-card rounded-2xl p-4 space-y-1.5 ${
                        b.unlocked ? 'border-emerald-400/35' : 'opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Award className="w-5 h-5" style={{ color: b.colorHex }} />
                        <span className={`text-[11px] font-medium ${b.unlocked ? 'text-emerald-400' : 'text-slate-500'}`}>
                          {b.unlocked ? 'Unlocked' : 'Locked'}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-white pt-1">{b.title}</p>
                      <p className="text-xs text-slate-400">{b.description}</p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {b.criteriaText} · +{b.xpBonus} XP
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: LEADERBOARDS (Daily / Weekly / Monthly / College / National) */}
      {tab === 'leaderboard' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">Innovation Leaderboards</h2>
              <p className="text-xs text-slate-400 mt-1">
                Rankings reflect server-verified XP earned from approved missions, streaks, and badges.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white/5 border border-white/10">
              {(
                [
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'college', label: 'College' },
                  { id: 'national', label: 'National' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setLbPeriod(p.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                    lbPeriod === p.id
                      ? 'bg-[#FF9933] text-[#080B16]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {lbLoading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-white/5 animate-pulse" />
              ))}
            </div>
          ) : lbEntries.length === 0 ? (
            <div className="mission-glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
              No verified XP recorded in this window yet. Complete a mission to claim Rank #1!
            </div>
          ) : (
            <div className="mission-glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs text-slate-400">
                  <tr>
                    <th className="py-3.5 px-4">Rank</th>
                    <th className="py-3.5 px-4">Student</th>
                    <th className="py-3.5 px-4">College</th>
                    <th className="py-3.5 px-4 text-right">Streak</th>
                    <th className="py-3.5 px-4 text-right">Badges</th>
                    <th className="py-3.5 px-4 text-right">Verified XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {lbEntries.map((row) => {
                    const entryRank = row.rankInfo || computeRankFromXp(row.xp);
                    return (
                    <tr
                      key={row.uid}
                      className={`hover:bg-white/[0.04] transition-colors ${
                        row.uid === user?.uid ? 'bg-[#06B6D4]/10' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#FF9933]">
                        #{row.rank}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[210px]">
                          <RankMedalCrest
                            tierId={entryRank.tierId}
                            divisionLabel={entryRank.divisionLabel}
                            stars={entryRank.stars}
                            size="sm"
                            interactive={false}
                          />
                          {row.photoDataUrl ? (
                            <img
                              src={row.photoDataUrl}
                              alt={row.displayName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/15"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FF9933]/80 to-[#06B6D4]/80 flex items-center justify-center text-[11px] font-bold text-[#080B16] shrink-0">
                              {getInitials(row.displayName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">{row.displayName}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {entryRank.displayTitle} · {row.branch}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">{row.collegeName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-amber-300">
                        {row.streak}d
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-emerald-300">
                        {row.badgesCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-white">
                        {row.xp.toLocaleString('en-IN')}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {lbPeriod === 'college' && collegeRankings.length > 0 && (
            <div className="mission-glass-card rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Top Partner Colleges</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {collegeRankings.map((c) => {
                  const collegeTier = c.rankInfo || computeRankFromXp(Math.round(c.totalXp / Math.max(1, c.membersCount)));
                  return (
                  <div key={`${c.rank}_${c.collegeName}`} className="rounded-xl border border-white/10 bg-white/[0.03] p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <RankMedalCrest
                        tierId={collegeTier.tierId}
                        divisionLabel={collegeTier.divisionLabel}
                        stars={collegeTier.stars}
                        size="sm"
                        interactive={false}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-[#06B6D4]">#{c.rank} · {collegeTier.displayTitle}</p>
                        <p className="text-sm font-semibold text-white truncate">{c.collegeName}</p>
                        <p className="text-[11px] text-slate-400">{c.membersCount} builders · {c.completedTasks} approved</p>
                      </div>
                    </div>
                    <p className="font-mono tabular-nums text-sm font-bold text-[#FF9933] shrink-0">{c.totalXp} XP</p>
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: PERSONAL PERFORMANCE & SUBMISSION HISTORY */}
      {tab === 'performance' && (
        <div className="space-y-6">
          {!user ? (
            <div className="mission-glass-card rounded-2xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-white">Sign in to view your performance report</p>
              <button type="button" onClick={() => onNavigate('/auth')} className="btn-primary px-6 py-2.5 text-sm">
                Sign In
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="mission-glass-card rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">7-Day Verified XP Trend</h3>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dashboard?.performance.weeklyTrend || []}>
                        <defs>
                          <linearGradient id="missionXpGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.55} />
                            <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} />
                        <Tooltip contentStyle={{ backgroundColor: '#090F22', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 12 }} />
                        <Area type="monotone" dataKey="xp" stroke="#06B6D4" strokeWidth={2} fill="url(#missionXpGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="mission-glass-card rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">XP by Category</h3>
                  {(dashboard?.performance.categoryBreakdown.length || 0) === 0 ? (
                    <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                      Complete and get missions approved to unlock category analytics.
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dashboard?.performance.categoryBreakdown || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                          <XAxis dataKey="category" stroke="#94A3B8" fontSize={10} tickFormatter={(v: string) => v.split(' ')[0]} />
                          <YAxis stroke="#94A3B8" fontSize={11} />
                          <Tooltip contentStyle={{ backgroundColor: '#090F22', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 12 }} />
                          <Bar dataKey="xp" fill="#FF9933" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              <div className="mission-glass-card rounded-2xl overflow-x-auto">
                <div className="px-5 py-4 border-b border-white/10">
                  <h3 className="text-sm font-bold text-white">My Submission History</h3>
                </div>
                {(dashboard?.submissions.length || 0) === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-400">No submissions yet. Start your first mission today!</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 text-slate-400">
                      <tr>
                        <th className="py-3 px-4">Mission</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">XP</th>
                        <th className="py-3 px-4">Feedback</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {(dashboard?.submissions || []).map((s) => (
                        <tr key={s.id} className="hover:bg-white/[0.03]">
                          <td className="py-3 px-4 font-semibold text-white">{s.taskTitle}</td>
                          <td className="py-3 px-4 text-slate-400">{s.taskCategory}</td>
                          <td className="py-3 px-4 capitalize font-medium">
                            <span className={s.status === 'approved' ? 'text-emerald-400' : s.status === 'rejected' ? 'text-rose-400' : s.status === 'submitted' ? 'text-amber-300' : 'text-sky-300'}>
                              {s.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#FF9933]">
                            {s.xpAwarded > 0 ? `+${s.xpAwarded}` : `${s.taskXpReward} max`}
                          </td>
                          <td className="py-3 px-4 text-slate-300 max-w-xs truncate">{s.reviewFeedback || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 6: NOTIFICATIONS & PREFERENCES */}
      {tab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-white">Mission Alerts &amp; Updates</h2>
              {user && (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={handleSyncReminders} className="btn-secondary px-4 py-1.5 text-xs">
                    Check Reminders
                  </button>
                  <button type="button" onClick={handleMarkAllRead} className="btn-mission-cyan px-4 py-1.5 text-xs">
                    Mark All Read
                  </button>
                </div>
              )}
            </div>

            {!user ? (
              <div className="mission-glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
                Sign in to receive daily mission alerts, approval updates, and streak reminders.
              </div>
            ) : notifications.length === 0 ? (
              <div className="mission-glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
                You&apos;re all caught up! Click &ldquo;Check Reminders&rdquo; to scan for today&apos;s alerts.
              </div>
            ) : (
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`mission-glass-card rounded-2xl p-4 flex items-start justify-between gap-4 ${
                      n.isRead ? 'opacity-70' : 'border-[#06B6D4]/40'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{n.title}</p>
                      <p className="text-xs text-slate-300 mt-1">{n.message}</p>
                      <p className="text-[11px] text-slate-500 font-mono mt-1.5">
                        {new Date(n.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={async () => {
                          await markNotificationsRead(n.id);
                          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
                        }}
                        className="text-xs text-[#06B6D4] hover:underline shrink-0"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mission-glass-card rounded-2xl p-5 space-y-4 h-fit">
            <div>
              <h3 className="text-sm font-bold text-white">Notification Preferences</h3>
              <p className="text-xs text-slate-400 mt-1">Choose which NAVARAS mission alerts you want to receive.</p>
            </div>
            <div className="space-y-3 text-xs">
              {(
                [
                  { key: 'dailyMissionAlerts', label: 'New Branch & Daily Task Alerts' },
                  { key: 'pendingTaskReminders', label: 'Pending Task Reminders' },
                  { key: 'deadlineApproachAlerts', label: 'Deadline Approaching Alerts' },
                  { key: 'taskExpiryAlerts', label: 'Task Expired Notifications' },
                  { key: 'submissionApprovalAlerts', label: 'Submission Received / Evaluated Alerts' },
                  { key: 'streakReminders', label: 'Streak Reminders' },
                  { key: 'competitionAnnouncements', label: 'Competition Announcements' },
                  { key: 'weeklyResults', label: 'Weekly Challenge Alerts' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-white/[0.06] cursor-pointer"
                >
                  <span className="text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={!user || savingPrefs}
                    checked={prefs[item.key] !== false}
                    onChange={() => handleTogglePref(item.key)}
                    className="h-4 w-4 accent-[#FF9933]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Submission Modal */}
      {activeTask && (
        <TaskSubmissionModal
          task={activeTask}
          serverOffsetMs={serverOffsetMs}
          isSignedIn={Boolean(user)}
          onClose={() => setActiveTask(null)}
          onRequireAuth={() => {
            setActiveTask(null);
            onNavigate('/auth');
          }}
          onSubmitted={async (message) => {
            showToast(message, 'success');
            await loadCore();
            await refreshProfile();
          }}
        />
      )}
      {rankUpReveal && (
        <RankUpRevealModal
          tierId={rankUpReveal.tierId}
          divisionLabel={rankUpReveal.divisionLabel}
          stars={rankUpReveal.stars}
          xpValue={rankUpReveal.xp}
          mode={rankUpReveal.mode}
          onClose={() => setRankUpReveal(null)}
        />
      )}
    </div>
  );
}
