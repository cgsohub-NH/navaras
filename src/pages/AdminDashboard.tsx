import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  Check,
  Database,
  FolderGit2,
  GitBranch,
  GraduationCap,
  Handshake,
  IndianRupee,
  LayoutDashboard,
  Lightbulb,
  Megaphone,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Quote,
  Settings,
  Shield,
  ShieldAlert,
  Star,
  Target,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AdminAnalyticsPanel } from '../components/AdminAnalyticsPanel';
import { AdminAppearancePanel } from '../components/AdminAppearancePanel';
import { AdminExtendedTabs } from '../components/AdminExtendedTabs';
import { AdminNavarasTabs } from '../components/AdminNavarasTabs';
import { AdminRoleManagementPanel } from '../components/AdminRoleManagementPanel';
import { AdminAdsPanel } from '../components/business/AdminAdsPanel';
import { AdminCollegesPanel } from '../components/business/AdminCollegesPanel';
import { AdminFinancePanel } from '../components/business/AdminFinancePanel';
import { AdminJobsHubPanel } from '../components/business/AdminJobsHubPanel';
import { AdminSponsorshipsPanel } from '../components/business/AdminSponsorshipsPanel';
import { CollegeDashboardPanel } from '../components/platform/CollegeDashboardPanel';
import { MentorReviewPanel } from '../components/platform/MentorReviewPanel';
import { SuperAdminPlatformPanel } from '../components/platform/SuperAdminPlatformPanel';
import { EcosystemAdminPanel } from '../components/platform/EcosystemAdminPanel';
import { AdminMentorVerificationPanel } from '../components/platform/AdminMentorVerificationPanel';
import { AdminDailyMissionsPanel } from '../components/missions/AdminDailyMissionsPanel';
import { AdminTalentWorkforcePanel } from '../components/workforce/AdminTalentWorkforcePanel';
import { AdminPayrollPanel } from '../components/workforce/AdminPayrollPanel';
import { AdminEarningHubPanel } from '../components/earning/AdminEarningHubPanel';
import { AdminXpRulesPanel } from '../components/earning/AdminXpRulesPanel';
import { RoleBadge } from '../components/RoleBadge';
import { useAppearance } from '../contexts/AppearanceContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { syncBatchUsersToPostgres } from '../lib/apiClient';
import { EVENT_CATEGORIES, TEAM_GROUPS } from '../lib/constants';
import {
  createAnnouncement,
  createEvent,
  createTeamMember,
  deleteAnnouncement,
  deleteContactMessage,
  deleteDiscussion,
  deleteEvent,
  deleteProject,
  deleteTeamMember,
  fetchAllProjectsForAdmin,
  fetchAllRegistrations,
  fetchAllUsersForAdmin,
  fetchAnnouncements,
  fetchContactMessages,
  fetchDiscussions,
  fetchEvents,
  fetchTeam,
  saveSiteStats,
  seedSampleDatabase,
  updateContactMessageStatus,
  updateEvent,
  updateProject,
} from '../lib/firestoreService';
import { fetchAllCertificatesAdmin, fetchAllIdeasAdmin } from '../lib/navarasService';
import { formatTimestamp } from '../lib/validation';
import type { NavarasPermission } from '../db/permissions';
import type {
  Announcement,
  CertificateItem,
  ContactMessage,
  DiscussionPost,
  EventCategory,
  EventItem,
  EventStatus,
  IdeaItem,
  PageRoute,
  ProjectItem,
  RegistrationItem,
  SiteStats,
  TeamGroup,
  TeamMember,
  UserProfile,
} from '../types';

type AdminTab =
  | 'overview'
  | 'users'
  | 'roles'
  | 'verification'
  | 'events'
  | 'projects'
  | 'ideas'
  | 'stories'
  | 'certificates'
  | 'leaderboard'
  | 'community'
  | 'opportunities'
  | 'announcements'
  | 'branches'
  | 'meetings'
  | 'business-finance'
  | 'business-sponsors'
  | 'business-jobs'
  | 'business-colleges'
  | 'business-ads'
  | 'college-hub'
  | 'mentor-review'
  | 'mentor-verification'
  | 'daily-missions'
  | 'scale-analytics'
  | 'ecosystem-admin'
  | 'talent-workforce'
  | 'team-payroll'
  | 'earning-hub'
  | 'xp-rules'
  | 'analytics'
  | 'settings';

type SettingsSubTab = 'appearance' | 'general' | 'audit' | 'team' | 'messages' | 'questions' | 'access';

interface AdminDashboardProps {
  stats: SiteStats;
  onStatsUpdated: (next: SiteStats) => void;
  onDataChanged: () => void;
  onNavigate: (route: PageRoute) => void;
}

const SIDEBAR_ITEMS: {
  id: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
  group: string;
  perm?: NavarasPermission;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Core' },
  { id: 'users', label: 'User Management', icon: Users, group: 'Access', perm: 'view_users' },
  { id: 'roles', label: 'Role Management', icon: Shield, group: 'Access', perm: 'view_users' },
  { id: 'verification', label: 'Student Verification', icon: UserCheck, group: 'Access', perm: 'verify_students' },
  { id: 'events', label: 'Events Management', icon: Calendar, group: 'Operations', perm: 'manage_events' },
  { id: 'projects', label: 'Project Management', icon: FolderGit2, group: 'Innovation', perm: 'review_projects' },
  { id: 'ideas', label: 'Innovation Ideas', icon: Lightbulb, group: 'Innovation', perm: 'review_ideas' },
  { id: 'daily-missions', label: 'Daily Missions', icon: Target, group: 'Innovation', perm: 'review_task_submissions' },
  { id: 'stories', label: 'Student Voices', icon: Quote, group: 'Community', perm: 'manage_stories' },
  { id: 'certificates', label: 'Certificate Management', icon: Award, group: 'Recognition', perm: 'manage_certificates' },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy, group: 'Recognition', perm: 'manage_xp' },
  { id: 'community', label: 'Community Management', icon: MessageSquare, group: 'Community', perm: 'manage_community' },
  { id: 'opportunities', label: 'Opportunities', icon: Briefcase, group: 'Community', perm: 'manage_opportunities' },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, group: 'Community', perm: 'manage_announcements' },
  { id: 'branches', label: 'Branch Management', icon: GitBranch, group: 'Operations', perm: 'manage_branches' },
  { id: 'meetings', label: 'Meetings & Attendance', icon: Video, group: 'Operations', perm: 'manage_meetings' },
  { id: 'business-finance', label: 'Financial Dashboard', icon: IndianRupee, group: 'Business', perm: 'manage_finance' },
  { id: 'business-sponsors', label: 'Sponsorship Management', icon: Handshake, group: 'Business', perm: 'manage_sponsorships' },
  { id: 'business-jobs', label: 'Internship & Jobs', icon: Building2, group: 'Business', perm: 'manage_job_partnerships' },
  { id: 'business-colleges', label: 'College Partnerships', icon: GraduationCap, group: 'Business', perm: 'manage_college_partnerships' },
  { id: 'business-ads', label: 'Advertising & Promos', icon: Megaphone, group: 'Business', perm: 'manage_advertising' },
  { id: 'college-hub', label: 'College Chapter Hub', icon: GraduationCap, group: 'Platform', perm: 'manage_own_college' },
  { id: 'mentor-review', label: 'Mentor Review Queue', icon: ShieldAlert, group: 'Platform', perm: 'mentor_projects' },
  { id: 'mentor-verification', label: 'Mentor Verification', icon: UserCheck, group: 'Platform', perm: 'verify_students' },
  { id: 'scale-analytics', label: 'National Scale & Badges', icon: Trophy, group: 'Platform', perm: 'view_platform_scale_analytics' },
  { id: 'ecosystem-admin', label: 'Ecosystem & Plans', icon: Database, group: 'Platform', perm: 'manage_settings' },
  { id: 'talent-workforce', label: 'Talent & Workforce', icon: Briefcase, group: 'Workforce', perm: 'manage_hiring' },
  { id: 'team-payroll', label: 'Team Payroll & Payments', icon: IndianRupee, group: 'Workforce', perm: 'approve_workforce_payments' },
  { id: 'earning-hub', label: 'Earning Opportunities', icon: IndianRupee, group: 'Workforce', perm: 'manage_opportunities' },
  { id: 'xp-rules', label: 'XP Rules & Levels', icon: Star, group: 'Recognition', perm: 'manage_xp' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'Insights', perm: 'view_analytics' },
  { id: 'settings', label: 'Platform Settings', icon: Settings, group: 'System' },
];

export function AdminDashboard({
  stats,
  onStatsUpdated,
  onDataChanged,
  onNavigate,
}: AdminDashboardProps) {
  const { user, profile, isAdmin } = useAuth();
  const { showToast } = useToast();
  const { canAccessConsole, hasPermission, myRbac, appearance } = useAppearance();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [settingsSub, setSettingsSub] = useState<SettingsSubTab>('appearance');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [students, setStudents] = useState<UserProfile[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [discussions, setDiscussions] = useState<DiscussionPost[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);

  // Event form
  const [evTitle, setEvTitle] = useState('');
  const [evCat, setEvCat] = useState<EventCategory>('Hackathons');
  const [evStatus, setEvStatus] = useState<EventStatus>('upcoming');
  const [evDate, setEvDate] = useState('');
  const [evTime, setEvTime] = useState('');
  const [evVenue, setEvVenue] = useState('');
  const [evCap, setEvCap] = useState(80);
  const [evBanner, setEvBanner] = useState('hackathon');
  const [evDesc, setEvDesc] = useState('');
  const [evEditId, setEvEditId] = useState<string | null>(null);

  // Team form
  const [tmName, setTmName] = useState('');
  const [tmDesig, setTmDesig] = useState('');
  const [tmGroup, setTmGroup] = useState<TeamGroup>('Core Team');
  const [tmDept, setTmDept] = useState('');
  const [tmBio, setTmBio] = useState('');
  const [tmOrder, setTmOrder] = useState(10);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annCat, setAnnCat] = useState('General');
  const [annContent, setAnnContent] = useState('');
  const [annPinned, setAnnPinned] = useState(false);

  const [siteForm, setSiteForm] = useState<SiteStats>(stats);

  useEffect(() => {
    setSiteForm(stats);
  }, [stats]);

  const loadAll = useCallback(async () => {
    if (!canAccessConsole) return;
    setLoading(true);
    try {
      const [u, ev, rg, pr, id, ct, tm, an, di, ms] = await Promise.all([
        fetchAllUsersForAdmin().catch(() => []),
        fetchEvents(),
        fetchAllRegistrations().catch(() => []),
        fetchAllProjectsForAdmin().catch(() => []),
        fetchAllIdeasAdmin().catch(() => []),
        fetchAllCertificatesAdmin().catch(() => []),
        fetchTeam(),
        fetchAnnouncements(),
        fetchDiscussions(),
        fetchContactMessages().catch(() => []),
      ]);
      setStudents(u);
      setEvents(ev.isSample ? [] : ev.items);
      setRegistrations(rg);
      setProjects(pr);
      setIdeas(id);
      setCertificates(ct);
      setTeam(tm.isSample ? [] : tm.items);
      setAnnouncements(an.isSample ? [] : an.items);
      setDiscussions(di.isSample ? [] : di.items);
      setMessages(ms);

      // Keep PostgreSQL platform_users aligned with Firestore registrations
      if (u.length > 0) {
        syncBatchUsersToPostgres(
          u.map((s) => ({
            uid: s.uid,
            displayName: s.displayName,
            memberId: s.memberId,
            branch: s.branch || s.department,
            yearOfStudy: s.yearOfStudy,
            photoDataUrl: s.photoDataUrl,
            verified: Boolean(s.verified),
            xpTotal: typeof s.xpTotal === 'number' ? s.xpTotal : 0,
          }))
        ).catch(() => undefined);
      }
    } finally {
      setLoading(false);
    }
  }, [canAccessConsole]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user || !canAccessConsole) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-transparent px-4 py-20">
        <div className="max-w-md w-full rounded-2xl border border-slate-700/80 bg-[#0C1224]/88 backdrop-blur-xl p-8 text-center shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Restricted Admin Console</h1>
          <p className="text-sm text-slate-400 mb-6">
            This console requires an assigned administrative or coordinator role verified by the NAVARAS backend.
          </p>
          <button
            onClick={() => onNavigate(user ? '/dashboard' : '/auth')}
            className="rounded-xl bg-[#FF9933] hover:bg-[#f08b24] text-[#080B16] px-5 py-2.5 text-sm font-semibold"
          >
            {user ? 'Return to Student Dashboard' : 'Sign In'}
          </button>
        </div>
      </div>
    );
  }

  const visibleItems = SIDEBAR_ITEMS.filter((item) => {
    if (!item.perm) return true;
    if (item.id === 'daily-missions') {
      const roleKey = myRbac?.roleKey || '';
      return (
        isAdmin ||
        hasPermission('review_task_submissions') ||
        hasPermission('manage_daily_tasks') ||
        ['super_admin', 'admin', 'college_admin', 'faculty_coordinator', 'innovation_coordinator', 'mentor'].includes(roleKey)
      );
    }
    if (item.id === 'talent-workforce') {
      const roleKey = myRbac?.roleKey || '';
      return (
        roleKey === 'super_admin' ||
        hasPermission('manage_hiring') ||
        hasPermission('review_hiring_applications') ||
        hasPermission('manage_internal_team') ||
        hasPermission('assign_internal_work') ||
        ['hr_admin', 'project_manager'].includes(roleKey)
      );
    }
    if (item.id === 'team-payroll') {
      const roleKey = myRbac?.roleKey || '';
      return (
        roleKey === 'super_admin' ||
        hasPermission('manage_workforce_payroll') ||
        hasPermission('approve_workforce_payments') ||
        roleKey === 'finance_admin'
      );
    }
    return isAdmin || hasPermission(item.perm);
  });

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedSampleDatabase(user.uid, profile?.displayName || 'NAVARAS Admin');
      showToast('Starter catalog seeded to Firestore successfully.', 'success');
      await loadAll();
      onDataChanged();
    } catch {
      showToast('Could not seed database. Check administrator permissions.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleEventSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (evEditId) {
        await updateEvent(evEditId, {
          title: evTitle,
          category: evCat,
          status: evStatus,
          date: evDate,
          time: evTime,
          venue: evVenue,
          capacity: Number(evCap),
          bannerKey: evBanner,
          description: evDesc,
        });
        showToast('Event updated.', 'success');
      } else {
        await createEvent(
          {
            title: evTitle,
            category: evCat,
            status: evStatus,
            date: evDate,
            time: evTime,
            venue: evVenue,
            capacity: Number(evCap),
            bannerKey: evBanner,
            description: evDesc,
            organizer: 'NAVARAS Campus Team',
            featured: true,
          },
          user.uid
        );
        showToast('Event created.', 'success');
      }
      setEvEditId(null);
      setEvTitle('');
      setEvDate('');
      setEvTime('');
      setEvVenue('');
      setEvDesc('');
      await loadAll();
      onDataChanged();
    } catch {
      showToast('Failed to save event.', 'error');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveSiteStats(siteForm, user.uid);
      onStatsUpdated(siteForm);
      showToast('Website statistics and settings updated.', 'success');
    } catch {
      showToast('Could not save settings.', 'error');
    }
  };

  const darkInput =
    'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none';

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Top Tricolor Rule */}
      <div className="h-[3px] w-full flex shrink-0">
        <div className="flex-1 bg-[#FF9933]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#138808]" />
      </div>

      {/* Console Identity */}
      <div className={`px-4 py-4 border-b border-slate-800/80 flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'}`}>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FF9933]">
              Admin Console
            </p>
            <p className="text-sm font-semibold text-white truncate mt-0.5">
              {profile?.displayName || 'Administrator'}
            </p>
            <div className="mt-1.5">
              <RoleBadge roleKey={myRbac?.roleKey || (isAdmin ? 'super_admin' : 'general_student')} compact />
            </div>
          </div>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:bg-slate-800/70 hover:text-white shrink-0"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Section Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {visibleItems.map((item, idx) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const prevGroup = idx > 0 ? visibleItems[idx - 1].group : null;
          const showBusinessHeader = item.group === 'Business' && prevGroup !== 'Business';
          return (
            <div key={item.id}>
              {showBusinessHeader && !collapsed && (
                <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#FF9933]/80">
                  Business Hub
                </p>
              )}
              <button
                onClick={() => {
                  setTab(item.id);
                  setMobileOpen(false);
                }}
                title={collapsed ? item.label : undefined}
                className={`group relative w-full flex items-center ${
                  collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                } py-2 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-slate-800/90 text-white'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#FF9933]" />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FF9933]' : ''}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            </div>
          );
        })}
      </nav>

      {/* Bottom Seed Action */}
      {isAdmin && (
        <div className="p-3 border-t border-slate-800/80">
          <button
            onClick={handleSeed}
            disabled={seeding}
            title="Seed sample data"
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-[#0C1224] hover:bg-slate-800 ${
              collapsed ? 'px-0 py-2' : 'px-3 py-2'
            } text-xs font-medium text-slate-200 disabled:opacity-50`}
          >
            <Database className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
            {!collapsed && <span>{seeding ? 'Seeding...' : 'Seed Catalog'}</span>}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-transparent text-slate-100 flex relative">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-slate-800/80 bg-[#060913]/88 backdrop-blur-xl transition-[width] duration-200 sticky top-16 h-[calc(100vh-4rem)] ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[85vw] bg-[#060913]/95 backdrop-blur-xl border-r border-slate-800 h-full shadow-2xl">
            {SidebarContent}
          </div>
          <div className="flex-1 bg-black/70" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Workspace */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Console Top Bar */}
        <div className="sticky top-16 z-20 flex items-center justify-between gap-3 border-b border-slate-800/80 bg-[#080B16]/82 backdrop-blur-xl px-5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {SIDEBAR_ITEMS.find((i) => i.id === tab)?.label}
              </p>
              <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                {appearance.tagline}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400 shrink-0">
            {loading && <span className="text-[#06B6D4]">Syncing...</span>}
            <span className="hidden sm:inline font-mono text-slate-500">PostgreSQL + Firestore</span>
          </div>
        </div>

        <div className="flex-1 p-5 sm:p-7 space-y-6 max-w-[1440px] w-full mx-auto">
          {(tab === 'overview' || tab === 'analytics') && (
            <AdminAnalyticsPanel
              mode={tab}
              students={students}
              projects={projects}
              ideas={ideas}
              events={events}
              registrations={registrations}
              certificates={certificates}
              discussions={discussions}
            />
          )}

          {(tab === 'users' || tab === 'roles' || tab === 'verification') && (
            <AdminRoleManagementPanel
              mode={tab}
              firestoreStudents={students}
              onRefreshParent={() => {
                loadAll();
                onDataChanged();
              }}
            />
          )}

          {tab === 'events' && (
            <div className="space-y-6">
              <form
                onSubmit={handleEventSubmit}
                className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-4"
              >
                <h2 className="text-base font-semibold text-white">
                  {evEditId ? 'Edit Event' : 'Create Event'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <input required placeholder="Event Title" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} className={`sm:col-span-2 ${darkInput}`} />
                  <select value={evCat} onChange={(e) => setEvCat(e.target.value as EventCategory)} className={darkInput}>
                    {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input required placeholder="Date (e.g., Mar 14, 2027)" value={evDate} onChange={(e) => setEvDate(e.target.value)} className={darkInput} />
                  <input required placeholder="Time (e.g., 10:00 AM)" value={evTime} onChange={(e) => setEvTime(e.target.value)} className={darkInput} />
                  <input required placeholder="Venue" value={evVenue} onChange={(e) => setEvVenue(e.target.value)} className={darkInput} />
                  <select value={evStatus} onChange={(e) => setEvStatus(e.target.value as EventStatus)} className={darkInput}>
                    <option value="upcoming">Upcoming</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="past">Past</option>
                  </select>
                  <input required type="number" min={1} max={10000} value={evCap} onChange={(e) => setEvCap(Number(e.target.value))} placeholder="Capacity" className={darkInput} />
                  <select value={evBanner} onChange={(e) => setEvBanner(e.target.value)} className={darkInput}>
                    <option value="hackathon">Hackathon Banner</option>
                    <option value="agriRover">Robotics Banner</option>
                    <option value="smartGrid">IoT Banner</option>
                    <option value="medVision">Wearable Banner</option>
                    <option value="communityCollab">Team Banner</option>
                  </select>
                  <textarea required rows={2} minLength={10} placeholder="Description" value={evDesc} onChange={(e) => setEvDesc(e.target.value)} className={`sm:col-span-3 ${darkInput}`} />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="rounded-lg bg-[#FF9933] hover:bg-[#f08b24] text-[#080B16] px-5 py-2 text-xs font-semibold">
                    {evEditId ? 'Save Event' : 'Publish Event'}
                  </button>
                  {evEditId && (
                    <button type="button" onClick={() => { setEvEditId(null); setEvTitle(''); setEvDesc(''); }} className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300">
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-800 text-left text-xs text-slate-400">
                    <tr>
                      <th className="px-6 py-3 font-medium">Title</th>
                      <th className="px-6 py-3 font-medium">Category</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium">Seats</th>
                      <th className="px-6 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-800/20">
                        <td className="px-6 py-3 font-medium text-white">{ev.title}</td>
                        <td className="px-6 py-3 text-slate-400">{ev.category}</td>
                        <td className="px-6 py-3 capitalize text-slate-400">{ev.status}</td>
                        <td className="px-6 py-3 font-mono tabular-nums text-slate-300">{ev.registeredCount}/{ev.capacity}</td>
                        <td className="px-6 py-3 flex items-center gap-3">
                          <button
                            onClick={() => {
                              setEvEditId(ev.id);
                              setEvTitle(ev.title);
                              setEvCat(ev.category);
                              setEvStatus(ev.status);
                              setEvDate(ev.date);
                              setEvTime(ev.time);
                              setEvVenue(ev.venue);
                              setEvCap(ev.capacity);
                              setEvBanner(ev.bannerKey || 'hackathon');
                              setEvDesc(ev.description);
                            }}
                            className="text-xs font-semibold text-[#06B6D4]"
                          >
                            Edit
                          </button>
                          <button
                            onClick={async () => {
                              await deleteEvent(ev.id);
                              showToast('Event deleted.', 'info');
                              loadAll();
                              onDataChanged();
                            }}
                            className="text-rose-400 hover:text-rose-300"
                            aria-label="Delete event"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'projects' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
              <div className="px-6 py-4 border-b border-slate-800">
                <h2 className="text-base font-semibold text-white">Moderate Projects ({projects.length})</h2>
              </div>
              <table className="w-full text-sm">
                <thead className="border-b border-slate-800 text-left text-xs text-slate-400">
                  <tr>
                    <th className="px-6 py-3 font-medium">Project</th>
                    <th className="px-6 py-3 font-medium">Leader</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/20">
                      <td className="px-6 py-3">
                        <p className="font-medium text-white">{p.title}</p>
                        <p className="text-xs text-slate-400">{p.category}</p>
                      </td>
                      <td className="px-6 py-3 text-slate-400">{p.leaderName}</td>
                      <td className="px-6 py-3 capitalize text-slate-300">{p.status}</td>
                      <td className="px-6 py-3 flex items-center gap-2">
                        <button
                          onClick={async () => {
                            await updateProject(p.id, { status: 'approved' });
                            showToast(`Approved ${p.title}.`, 'success');
                            loadAll();
                            onDataChanged();
                          }}
                          className="rounded-md bg-emerald-500/15 text-emerald-400 p-1.5"
                          title="Approve"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await updateProject(p.id, { status: 'rejected' });
                            showToast(`Rejected ${p.title}.`, 'info');
                            loadAll();
                            onDataChanged();
                          }}
                          className="rounded-md bg-rose-500/15 text-rose-400 p-1.5"
                          title="Reject"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await updateProject(p.id, { featured: !p.featured });
                            showToast(p.featured ? 'Removed from featured.' : 'Marked as featured!', 'success');
                            loadAll();
                            onDataChanged();
                          }}
                          className={`rounded-md p-1.5 ${p.featured ? 'text-amber-400 bg-amber-500/15' : 'text-slate-500 hover:text-amber-400'}`}
                          title="Toggle Featured"
                        >
                          <Star className={`w-3.5 h-3.5 ${p.featured ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          onClick={async () => {
                            await deleteProject(p.id);
                            showToast('Project deleted.', 'info');
                            loadAll();
                            onDataChanged();
                          }}
                          className="rounded-md p-1.5 text-slate-500 hover:text-rose-400"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'announcements' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await createAnnouncement({ title: annTitle, content: annContent, category: annCat, authorName: profile?.displayName || 'Admin', authorId: user.uid, pinned: annPinned });
                  setAnnTitle(''); setAnnContent('');
                  showToast('Announcement published.', 'success');
                  loadAll();
                }}
                className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 space-y-3.5"
              >
                <h2 className="text-base font-semibold text-white">Publish Announcement</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <input required placeholder="Title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className={`sm:col-span-2 ${darkInput}`} />
                  <input required placeholder="Category" value={annCat} onChange={(e) => setAnnCat(e.target.value)} className={darkInput} />
                </div>
                <textarea required rows={3} placeholder="Announcement details..." value={annContent} onChange={(e) => setAnnContent(e.target.value)} className={darkInput} />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input type="checkbox" checked={annPinned} onChange={(e) => setAnnPinned(e.target.checked)} className="accent-[#FF9933]" /> Pin to top
                  </label>
                  <button type="submit" className="rounded-lg bg-[#FF9933] text-[#080B16] px-5 py-2 text-xs font-semibold">Publish</button>
                </div>
              </form>

              <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
                {announcements.map((a) => (
                  <div key={a.id} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">{a.title}</p>
                      <p className="text-xs text-slate-400 mt-1">{a.content}</p>
                    </div>
                    <button onClick={async () => { await deleteAnnouncement(a.id); loadAll(); }} className="text-rose-400 shrink-0"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'community' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
              <div className="px-6 py-4">
                <h2 className="text-base font-semibold text-white">Manage Community Discussions ({discussions.length})</h2>
              </div>
              {discussions.length === 0 ? (
                <p className="px-6 py-8 text-sm text-slate-400">No live discussions posted yet.</p>
              ) : (
                discussions.map((d) => (
                  <div key={d.id} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">{d.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{d.authorName} · {d.topic}</p>
                    </div>
                    <button onClick={async () => { await deleteDiscussion(d.id); loadAll(); }} className="text-rose-400 shrink-0"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))
              )}
            </div>
          )}

          {(tab === 'opportunities' || tab === 'meetings') && (
            <AdminExtendedTabs
              section={tab}
              adminUid={user.uid}
              adminName={profile?.displayName || 'Administrator'}
              onNotify={(msg, type) => showToast(msg, type || 'info')}
            />
          )}

          {(tab === 'branches' || tab === 'ideas' || tab === 'certificates' || tab === 'leaderboard' || tab === 'stories') && (
            <AdminNavarasTabs
              section={tab === 'leaderboard' ? 'xp' : tab}
              students={students}
              adminUid={user.uid}
              adminName={profile?.displayName || 'Administrator'}
              onNotify={(msg, type) => showToast(msg, type || 'info')}
              onRefreshParent={() => {
                loadAll();
                onDataChanged();
              }}
            />
          )}

          {tab === 'business-finance' && <AdminFinancePanel />}
          {tab === 'business-sponsors' && <AdminSponsorshipsPanel />}
          {tab === 'business-jobs' && <AdminJobsHubPanel />}
          {tab === 'business-colleges' && <AdminCollegesPanel />}
          {tab === 'business-ads' && <AdminAdsPanel />}
          {tab === 'college-hub' && <CollegeDashboardPanel />}
          {tab === 'mentor-review' && <MentorReviewPanel />}
          {tab === 'mentor-verification' && <AdminMentorVerificationPanel />}
          {tab === 'daily-missions' && <AdminDailyMissionsPanel />}
          {tab === 'scale-analytics' && <SuperAdminPlatformPanel />}
          {tab === 'ecosystem-admin' && <EcosystemAdminPanel />}
          {tab === 'talent-workforce' && <AdminTalentWorkforcePanel />}
          {tab === 'team-payroll' && <AdminPayrollPanel />}
          {tab === 'earning-hub' && <AdminEarningHubPanel />}
          {tab === 'xp-rules' && <AdminXpRulesPanel />}

          {tab === 'settings' && (
            <div className="space-y-6">
              {/* Settings Sub-Navigation */}
              <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
                {(
                  [
                    { id: 'appearance', label: 'Appearance & Branding' },
                    { id: 'general', label: 'Stats & Links' },
                    { id: 'audit', label: 'Security Audit Logs' },
                    { id: 'team', label: 'Team Members' },
                    { id: 'messages', label: `Contact Inbox (${messages.length})` },
                    { id: 'questions', label: 'Ask Seniors' },
                    { id: 'access', label: 'Allowed Emails' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => setSettingsSub(sub.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      settingsSub === sub.id
                        ? 'bg-[#FF9933] text-[#080B16]'
                        : 'border border-slate-800 bg-[#0C1224] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {settingsSub === 'appearance' && <AdminAppearancePanel />}

              {settingsSub === 'audit' && (
                <AdminRoleManagementPanel
                  mode="audit"
                  firestoreStudents={students}
                  onRefreshParent={loadAll}
                />
              )}

              {settingsSub === 'general' && (
                <form onSubmit={handleSaveSettings} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 sm:p-8 space-y-5 max-w-2xl">
                  <h2 className="text-base font-semibold text-white">Impact Statistics &amp; Platform Links</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Total Members</label>
                      <input type="number" min={0} value={siteForm.totalMembers} onChange={(e) => setSiteForm({ ...siteForm, totalMembers: Number(e.target.value) })} className={`${darkInput} font-mono`} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Innovative Projects</label>
                      <input type="number" min={0} value={siteForm.innovativeProjects} onChange={(e) => setSiteForm({ ...siteForm, innovativeProjects: Number(e.target.value) })} className={`${darkInput} font-mono`} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Events Organized</label>
                      <input type="number" min={0} value={siteForm.eventsOrganized} onChange={(e) => setSiteForm({ ...siteForm, eventsOrganized: Number(e.target.value) })} className={`${darkInput} font-mono`} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Student Collaborations</label>
                      <input type="number" min={0} value={siteForm.studentCollaborations} onChange={(e) => setSiteForm({ ...siteForm, studentCollaborations: Number(e.target.value) })} className={`${darkInput} font-mono`} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-400 mb-1">Official Email</label>
                      <input type="email" value={siteForm.officialEmail} onChange={(e) => setSiteForm({ ...siteForm, officialEmail: e.target.value })} className={darkInput} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-400 mb-1">Campus Address</label>
                      <input value={siteForm.campusAddress} onChange={(e) => setSiteForm({ ...siteForm, campusAddress: e.target.value })} className={darkInput} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">GitHub URL</label>
                      <input value={siteForm.githubUrl || ''} onChange={(e) => setSiteForm({ ...siteForm, githubUrl: e.target.value })} className={darkInput} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">LinkedIn URL</label>
                      <input value={siteForm.linkedinUrl || ''} onChange={(e) => setSiteForm({ ...siteForm, linkedinUrl: e.target.value })} className={darkInput} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Instagram URL</label>
                      <input value={siteForm.instagramUrl || ''} onChange={(e) => setSiteForm({ ...siteForm, instagramUrl: e.target.value })} className={darkInput} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">YouTube URL</label>
                      <input value={siteForm.youtubeUrl || ''} onChange={(e) => setSiteForm({ ...siteForm, youtubeUrl: e.target.value })} className={darkInput} />
                    </div>
                  </div>
                  <button type="submit" className="rounded-xl bg-[#FF9933] hover:bg-[#f08b24] text-[#080B16] px-6 py-2.5 text-sm font-semibold">
                    Save Platform Settings
                  </button>
                </form>
              )}

              {settingsSub === 'team' && (
                <div className="space-y-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await createTeamMember({ name: tmName, designation: tmDesig, group: tmGroup, department: tmDept, bio: tmBio, order: Number(tmOrder) });
                      setTmName(''); setTmDesig(''); setTmDept(''); setTmBio('');
                      showToast('Team member added.', 'success');
                      loadAll();
                      onDataChanged();
                    }}
                    className="rounded-2xl border border-slate-800 bg-[#0C1224] p-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5"
                  >
                    <h2 className="sm:col-span-3 text-base font-semibold text-white">Add Team Member</h2>
                    <input required placeholder="Full Name" value={tmName} onChange={(e) => setTmName(e.target.value)} className={darkInput} />
                    <input required placeholder="Designation" value={tmDesig} onChange={(e) => setTmDesig(e.target.value)} className={darkInput} />
                    <select value={tmGroup} onChange={(e) => setTmGroup(e.target.value as TeamGroup)} className={darkInput}>
                      {TEAM_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                    <input required placeholder="Department" value={tmDept} onChange={(e) => setTmDept(e.target.value)} className={darkInput} />
                    <input type="number" min={0} placeholder="Order" value={tmOrder} onChange={(e) => setTmOrder(Number(e.target.value))} className={darkInput} />
                    <input placeholder="Short bio" value={tmBio} onChange={(e) => setTmBio(e.target.value)} className={darkInput} />
                    <button type="submit" className="sm:col-span-3 w-fit rounded-lg bg-[#FF9933] text-[#080B16] px-5 py-2 text-xs font-semibold">Add Member</button>
                  </form>

                  <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
                    {team.map((m) => (
                      <div key={m.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-white">{m.name}</p>
                          <p className="text-xs text-slate-400">{m.designation} · {m.group} · {m.department}</p>
                        </div>
                        <button onClick={async () => { await deleteTeamMember(m.id); loadAll(); onDataChanged(); }} className="text-rose-400">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {settingsSub === 'messages' && (
                <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
                  <div className="px-6 py-4">
                    <h2 className="text-base font-semibold text-white">Contact Messages ({messages.length})</h2>
                  </div>
                  {messages.length === 0 ? (
                    <p className="px-6 py-8 text-sm text-slate-400">No contact inquiries submitted yet.</p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className="px-6 py-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-white">{m.subject}</p>
                            <p className="text-xs text-slate-400">{m.name} ({m.email}) · {formatTimestamp(m.createdAt)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              value={m.status}
                              onChange={async (e) => {
                                await updateContactMessageStatus(m.id, e.target.value as 'new' | 'reviewed' | 'resolved');
                                loadAll();
                              }}
                              className="rounded-md border border-slate-700 bg-[#080B16] px-2 py-1 text-xs text-white"
                            >
                              <option value="new">New</option>
                              <option value="reviewed">Reviewed</option>
                              <option value="resolved">Resolved</option>
                            </select>
                            <button onClick={async () => { await deleteContactMessage(m.id); loadAll(); }} className="text-rose-400"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed">{m.message}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {(settingsSub === 'questions' || settingsSub === 'access') && (
                <AdminExtendedTabs
                  section={settingsSub}
                  adminUid={user.uid}
                  adminName={profile?.displayName || 'Administrator'}
                  onNotify={(msg, type) => showToast(msg, type || 'info')}
                />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
