import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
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
import {
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  FolderGit2,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  captureAnalyticsSnapshot,
  fetchAnalyticsSummary,
  type AnalyticsSummaryDTO,
} from '../lib/apiClient';
import { useToast } from '../contexts/ToastContext';
import type {
  CertificateItem,
  DiscussionPost,
  EventItem,
  IdeaItem,
  ProjectItem,
  RegistrationItem,
  UserProfile,
} from '../types';

interface AdminAnalyticsPanelProps {
  mode: 'overview' | 'analytics';
  students: UserProfile[];
  projects: ProjectItem[];
  ideas: IdeaItem[];
  events: EventItem[];
  registrations: RegistrationItem[];
  certificates: CertificateItem[];
  discussions: DiscussionPost[];
}

const CHART_COLORS = ['#FF9933', '#8B5CF6', '#06B6D4', '#138808', '#3B82F6', '#EC4899'];

export function AdminAnalyticsPanel({
  mode,
  students,
  projects,
  ideas,
  events,
  registrations,
  certificates,
  discussions,
}: AdminAnalyticsPanelProps) {
  const { showToast } = useToast();
  const [pgSummary, setPgSummary] = useState<AnalyticsSummaryDTO | null>(null);
  const [savingSnap, setSavingSnap] = useState(false);

  useEffect(() => {
    fetchAnalyticsSummary()
      .then((res) => setPgSummary(res))
      .catch(() => setPgSummary(null));
  }, []);

  const verifiedStudents = students.filter((s) => s.verified).length;
  const activeTeamMembers =
    pgSummary?.activeTeamCount ??
    students.filter((s) => s.role === 'admin').length;

  const kpis = [
    { label: 'Total Registered Students', value: pgSummary?.totalUsers || students.length, icon: Users, color: '#FF9933' },
    { label: 'Verified Students', value: pgSummary?.verifiedCount ?? verifiedStudents, icon: CheckCircle2, color: '#138808' },
    { label: 'Active Team Members', value: activeTeamMembers, icon: ShieldCheck, color: '#8B5CF6' },
    { label: 'Total Projects', value: projects.length, icon: FolderGit2, color: '#06B6D4' },
    { label: 'Total Innovation Ideas', value: ideas.length, icon: Lightbulb, color: '#F59E0B' },
    { label: 'Total Events', value: events.length, icon: Calendar, color: '#3B82F6' },
    { label: 'Total Certificates', value: certificates.length, icon: Award, color: '#10B981' },
    { label: 'Community Members', value: new Set(discussions.map((d) => d.authorId)).size || students.length, icon: MessageSquare, color: '#EC4899' },
  ];

  // Real branch distribution from students
  const branchData = useMemo(() => {
    if (pgSummary && pgSummary.branchDistribution.length > 0) {
      return pgSummary.branchDistribution.slice(0, 8).map((b) => ({
        name: b.branch.length > 14 ? `${b.branch.slice(0, 14)}…` : b.branch,
        count: b.count,
      }));
    }
    const counts: Record<string, number> = {};
    students.forEach((s) => {
      const k = s.branch || s.department || 'Unassigned';
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({
        name: name.length > 14 ? `${name.slice(0, 14)}…` : name,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [pgSummary, students]);

  // Real registration trend
  const regTrend = useMemo(() => {
    if (pgSummary && pgSummary.registrationTrend.length > 0) {
      return pgSummary.registrationTrend;
    }
    const byMonth: Record<string, number> = {};
    students.forEach((s) => {
      const dt = s.createdAt && typeof s.createdAt === 'object' && 'toDate' in s.createdAt
        ? (s.createdAt as { toDate: () => Date }).toDate()
        : s.createdAt
        ? new Date(s.createdAt as string | number)
        : new Date();
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      byMonth[key] = (byMonth[key] || 0) + 1;
    });
    return Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));
  }, [pgSummary, students]);

  // Event participation
  const eventChart = useMemo(() => {
    return events.slice(0, 8).map((ev) => ({
      name: ev.title.length > 14 ? `${ev.title.slice(0, 14)}…` : ev.title,
      registered: ev.registeredCount || registrations.filter((r) => r.eventId === ev.id).length,
      capacity: ev.capacity || 0,
    }));
  }, [events, registrations]);

  // Project categories
  const projectCategoryChart = useMemo(() => {
    const map: Record<string, number> = {};
    projects.forEach((p) => {
      const key = p.category.split(' ')[0] || 'Other';
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [projects]);

  // Idea status breakdown
  const ideaStatusChart = useMemo(() => {
    const map: Record<string, number> = {};
    ideas.forEach((i) => {
      const key = i.status.replace(/_/g, ' ');
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).map(([name, count]) => ({ name, count }));
  }, [ideas]);

  // Monthly community activity (discussions + ideas + projects)
  const monthlyActivity = useMemo(() => {
    const map: Record<string, number> = {};
    const addTs = (ts: unknown) => {
      const dt = ts && typeof ts === 'object' && 'toDate' in ts
        ? (ts as { toDate: () => Date }).toDate()
        : ts
        ? new Date(ts as string | number)
        : null;
      if (!dt || Number.isNaN(dt.getTime())) return;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      map[key] = (map[key] || 0) + 1;
    };
    discussions.forEach((d) => addTs(d.createdAt));
    ideas.forEach((i) => addTs(i.createdAt));
    projects.forEach((p) => addTs(p.createdAt));
    registrations.forEach((r) => addTs(r.createdAt));
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, activity]) => ({ month, activity }));
  }, [discussions, ideas, projects, registrations]);

  const handleSaveSnapshot = async () => {
    setSavingSnap(true);
    try {
      await captureAnalyticsSnapshot({
        totalStudents: pgSummary?.totalUsers || students.length,
        verifiedStudents: pgSummary?.verifiedCount ?? verifiedStudents,
        activeTeamMembers,
        totalProjects: projects.length,
        totalIdeas: ideas.length,
        totalEvents: events.length,
        totalCertificates: certificates.length,
        totalCommunityMembers: new Set(discussions.map((d) => d.authorId)).size || students.length,
      });
      const updated = await fetchAnalyticsSummary();
      setPgSummary(updated);
      showToast('Analytics snapshot saved to PostgreSQL.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save analytics snapshot.', 'error');
    } finally {
      setSavingSnap(false);
    }
  };

  const tooltipStyle = {
    backgroundColor: '#080B16',
    border: '1px solid #1E293B',
    borderRadius: '10px',
    fontSize: '12px',
    color: '#F8FAFC',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white tracking-tight">
            {mode === 'overview' ? 'Executive Overview' : 'Platform Analytics'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Real-time statistics aggregated directly from PostgreSQL and Cloud Firestore.
          </p>
        </div>

        <button
          onClick={handleSaveSnapshot}
          disabled={savingSnap}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0C1224] hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Camera className="w-3.5 h-3.5 text-[#FF9933]" />
          {savingSnap ? 'Saving Snapshot...' : 'Save Snapshot'}
        </button>
      </div>

      {/* 8 Real KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{k.label}</span>
                <div
                  className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${k.color}1A`, color: k.color }}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-white">{k.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Student Registration Trend */}
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
          <h3 className="text-sm font-semibold text-white mb-4">Student Registrations Trend</h3>
          <div className="h-60">
            {regTrend.length === 0 ? (
              <p className="text-xs text-slate-500 pt-16 text-center">No registration dates recorded yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={regTrend}>
                  <defs>
                    <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF9933" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#FF9933" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="count" stroke="#FF9933" strokeWidth={2} fill="url(#regGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Branch-wise Distribution */}
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
          <h3 className="text-sm font-semibold text-white mb-4">Branch-wise Student Distribution</h3>
          <div className="h-60">
            {branchData.length === 0 ? (
              <p className="text-xs text-slate-500 pt-16 text-center">No branch data available yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={branchData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Event Participation */}
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
          <h3 className="text-sm font-semibold text-white mb-4">Event Participation</h3>
          <div className="h-60">
            {eventChart.length === 0 ? (
              <p className="text-xs text-slate-500 pt-16 text-center">No live events published yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eventChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="registered" name="Registered" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Project Submissions by Category */}
        <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
          <h3 className="text-sm font-semibold text-white mb-4">Project Submissions by Category</h3>
          <div className="h-60">
            {projectCategoryChart.length === 0 ? (
              <p className="text-xs text-slate-500 pt-16 text-center">No project submissions yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={projectCategoryChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {projectCategoryChart.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {mode === 'analytics' && (
          <>
            {/* Idea Submissions */}
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
              <h3 className="text-sm font-semibold text-white mb-4">Innovation Ideas by Status</h3>
              <div className="h-60">
                {ideaStatusChart.length === 0 ? (
                  <p className="text-xs text-slate-500 pt-16 text-center">No innovation ideas submitted yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ideaStatusChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill="#138808" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Monthly Community Activity */}
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
              <h3 className="text-sm font-semibold text-white mb-4">Monthly Community Activity</h3>
              <div className="h-60">
                {monthlyActivity.length === 0 ? (
                  <p className="text-xs text-slate-500 pt-16 text-center">No monthly activity recorded yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyActivity}>
                      <defs>
                        <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area type="monotone" dataKey="activity" stroke="#06B6D4" strokeWidth={2} fill="url(#actGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
