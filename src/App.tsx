import { useCallback, useEffect, useState } from 'react';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AppearanceProvider, useAppearance } from './contexts/AppearanceContext';
import { IndianFlagBackdrop } from './components/IndianFlagBackdrop';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandLogo } from './components/BrandLogo';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/mobile/MobileBottomNav';
import { OfflineIndicator } from './components/mobile/OfflineIndicator';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { ProjectFormModal } from './components/ProjectFormModal';
import { EventDetailModal } from './components/EventDetailModal';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { InnovationPage } from './pages/InnovationPage';
import { EventsPage } from './pages/EventsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { CommunityPage } from './pages/CommunityPage';
import { TeamPage } from './pages/TeamPage';
import { ContactPage } from './pages/ContactPage';
import { AuthPage } from './pages/AuthPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { QuestionsPage } from './pages/QuestionsPage';
import { TasksPage } from './pages/TasksPage';
import { MissionsPage } from './pages/MissionsPage';
import { SkillsPage } from './pages/SkillsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { IdeasShowcasePage } from './pages/IdeasShowcasePage';
import { ShareIdeaPage } from './pages/ShareIdeaPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';
import { BusinessHubPage } from './pages/BusinessHubPage';
import { TeamsPage } from './pages/TeamsPage';
import { LearnPage } from './pages/LearnPage';
import { CareerPage } from './pages/CareerPage';
import { VenturesPage } from './pages/VenturesPage';
import { NetworkPage } from './pages/NetworkPage';
import { CompetitionsPage } from './pages/CompetitionsPage';
import { PlansPage } from './pages/PlansPage';
import { MentorsPage } from './pages/MentorsPage';
import { EarningHubPage } from './pages/EarningHubPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { TermsPage } from './pages/TermsPage';
import { DEFAULT_SITE_STATS } from './lib/constants';
import {
  createProject,
  fetchApprovedProjects,
  fetchEvents,
  fetchSavedProjectIds,
  fetchSiteStats,
  fetchTeam,
  fetchUserRegistrations,
  updateProject,
} from './lib/firestoreService';
import { fetchPublishedStudentStories } from './lib/navarasService';
import type { EventItem, IdeaItem, PageRoute, ProjectItem, SiteStats, StudentStory, TeamMember } from './types';

const VALID_ROUTES: PageRoute[] = [
  '/',
  '/about',
  '/innovation',
  '/ideas',
  '/share-idea',
  '/events',
  '/projects',
  '/opportunities',
  '/questions',
  '/tasks',
  '/missions',
  '/skills',
  '/leaderboard',
  '/certificates',
  '/verify',
  '/community',
  '/team',
  '/contact',
  '/auth',
  '/dashboard',
  '/admin',
  '/profile',
  '/business',
  '/teams',
  '/learn',
  '/career',
  '/ventures',
  '/network',
  '/competitions',
  '/plans',
  '/mentors',
  '/earning',
  '/privacy',
  '/terms',
];

function parseLocation(): {
  route: PageRoute;
  profileUid: string | null;
  verifyCertId: string | null;
  tabQuery: string | null;
} {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const tabQuery = params.get('tab');
  if (path.startsWith('/profile/')) {
    const uid = path.slice('/profile/'.length).trim();
    if (uid) return { route: '/profile', profileUid: uid, verifyCertId: null, tabQuery };
  }
  if (path.startsWith('/verify/')) {
    const certId = decodeURIComponent(path.slice('/verify/'.length).trim());
    if (certId) return { route: '/verify', profileUid: null, verifyCertId: certId, tabQuery };
  }
  const typed = path as PageRoute;
  return { route: VALID_ROUTES.includes(typed) ? typed : '/', profileUid: null, verifyCertId: null, tabQuery };
}

const ROUTE_TITLES: Record<PageRoute, string> = {
  '/': 'NAVARAS – Empowering Students, Inspiring Innovation.',
  '/about': 'About Us | NAVARAS – Campus Innovators',
  '/innovation': 'Innovation Hub | NAVARAS – Campus Innovators',
  '/ideas': 'Innovation Ideas | NAVARAS – Campus Innovators',
  '/share-idea': 'Share Your Idea | NAVARAS – Campus Innovators',
  '/events': 'Events & Hackathons | NAVARAS – Campus Innovators',
  '/projects': 'Project Showcase | NAVARAS – Campus Innovators',
  '/opportunities': 'Opportunities | NAVARAS – Campus Innovators',
  '/questions': 'Ask Seniors | NAVARAS – Campus Innovators',
  '/tasks': 'Daily Missions & Task Workspace | NAVARAS – Campus Innovators',
  '/missions': 'Daily Missions & Challenges | NAVARAS – Campus Innovators',
  '/skills': 'Skills Tracker | NAVARAS – Campus Innovators',
  '/leaderboard': 'Leaderboard | NAVARAS – Campus Innovators',
  '/certificates': 'Certificates & Verification | NAVARAS – Campus Innovators',
  '/verify': 'Verify Certificate | NAVARAS – Campus Innovators',
  '/community': 'Community | NAVARAS – Campus Innovators',
  '/team': 'Our Team | NAVARAS – Campus Innovators',
  '/contact': 'Contact Us | NAVARAS – Campus Innovators',
  '/auth': 'Sign In | NAVARAS – Campus Innovators',
  '/dashboard': 'Student Dashboard | NAVARAS – Campus Innovators',
  '/admin': 'Admin Console | NAVARAS – Campus Innovators',
  '/profile': 'Member Profile | NAVARAS – Campus Innovators',
  '/business': 'Business Hub | NAVARAS – Campus Innovators',
  '/teams': 'Team Formation & Collaboration | NAVARAS – Campus Innovators',
  '/learn': 'Learning Hub | NAVARAS – One Platform. Multiple Opportunities.',
  '/career': 'Career, Jobs & Resume Builder | NAVARAS',
  '/ventures': 'Ventures, Startups & Co-Founders | NAVARAS',
  '/network': 'Network, Mentors & Direct Messaging | NAVARAS',
  '/competitions': 'Competitions & Innovation Challenges | NAVARAS',
  '/plans': 'Plans & Memberships | NAVARAS',
  '/mentors': 'Mentor Hub | NAVARAS – Campus Innovators',
  '/earning': 'Earning Hub – Verified Paid Opportunities | NAVARAS',
  '/privacy': 'Privacy Policy | NAVARAS – Campus Innovators',
  '/terms': 'Terms and Conditions | NAVARAS – Campus Innovators',
};

function AppContent() {
  const { user, profile, isAdmin, authReady } = useAuth();
  const { appearance } = useAppearance();
  const { showToast } = useToast();

  const [loc, setLoc] = useState<{
    route: PageRoute;
    profileUid: string | null;
    verifyCertId: string | null;
    tabQuery: string | null;
  }>(parseLocation);
  const route = loc.route;
  const [stats, setStats] = useState<SiteStats>(DEFAULT_SITE_STATS);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [projectsSample, setProjectsSample] = useState(true);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventsSample, setEventsSample] = useState(true);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [teamSample, setTeamSample] = useState(true);
  const [studentStories, setStudentStories] = useState<StudentStory[]>([]);

  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);
  const [savedProjectIds, setSavedProjectIds] = useState<string[]>([]);
  const [projectCategoryPreset, setProjectCategoryPreset] = useState('All');

  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [editingIdea, setEditingIdea] = useState<IdeaItem | null>(null);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [activeEvent, setActiveEvent] = useState<EventItem | null>(null);

  const navigate = useCallback((next: PageRoute, query?: string) => {
    const normalizedQuery = query ? (query.startsWith('?') ? query : `?${query}`) : '';
    const params = new URLSearchParams(normalizedQuery);
    setLoc({ route: next, profileUid: null, verifyCertId: null, tabQuery: params.get('tab') });
    const fullUrl = `${next}${normalizedQuery}`;
    if (`${window.location.pathname}${window.location.search}` !== fullUrl) {
      window.history.pushState({}, '', fullUrl);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openProfile = useCallback((uid: string) => {
    if (!uid || uid === 'sample_owner') return;
    setLoc({ route: '/profile', profileUid: uid, verifyCertId: null, tabQuery: null });
    const nextPath = `/profile/${uid}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openVerify = useCallback((certId: string) => {
    const clean = certId.trim();
    if (!clean) return;
    setLoc({ route: '/verify', profileUid: null, verifyCertId: clean, tabQuery: null });
    const nextPath = `/verify/${encodeURIComponent(clean)}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setLoc(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[route] || ROUTE_TITLES['/'];
  }, [route]);

  const loadPublicCatalog = useCallback(async () => {
    const [st, pr, ev, tm, stories] = await Promise.all([
      fetchSiteStats(),
      fetchApprovedProjects(),
      fetchEvents(),
      fetchTeam(),
      fetchPublishedStudentStories().catch(() => []),
    ]);
    setStats(st);
    setProjects(pr.items);
    setProjectsSample(pr.isSample);
    setEvents(ev.items);
    setEventsSample(ev.isSample);
    setTeam(tm.items);
    setTeamSample(tm.isSample);
    setStudentStories(stories);
  }, []);

  useEffect(() => {
    loadPublicCatalog();
  }, [loadPublicCatalog]);

  const loadUserSets = useCallback(async () => {
    if (!user) {
      setRegisteredEventIds([]);
      setSavedProjectIds([]);
      return;
    }
    const [regs, saved] = await Promise.all([
      fetchUserRegistrations(user.uid).catch(() => []),
      fetchSavedProjectIds(user.uid).catch(() => []),
    ]);
    setRegisteredEventIds(regs.map((r) => r.eventId));
    setSavedProjectIds(saved);
  }, [user]);

  useEffect(() => {
    loadUserSets();
  }, [loadUserSets]);

  const handleOpenSubmitProject = () => {
    if (!user) {
      showToast('Please sign in to submit a project.', 'info');
      navigate('/auth');
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before submitting a project.', 'error');
      navigate('/dashboard');
      return;
    }
    setEditingProject(null);
    setProjectFormOpen(true);
  };

  const handleSaveProjectForm = async (payload: {
    title: string;
    shortDescription: string;
    problemStatement: string;
    proposedSolution: string;
    technologies: string[];
    category: string;
    teamMembers: string[];
    leaderName: string;
    githubUrl: string;
    demoUrl: string;
    thumbnailKey: string;
  }) => {
    if (!user) return;
    if (editingProject) {
      await updateProject(editingProject.id, payload);
      showToast('Project updated successfully.', 'success');
    } else {
      await createProject(payload, user.uid, isAdmin);
      showToast(
        isAdmin ? 'Project published to the showcase.' : 'Project submitted for review!',
        'success'
      );
    }
    setEditingProject(null);
    await loadPublicCatalog();
  };

  if (!authReady) {
    return (
      <div className="min-h-screen relative flex flex-col items-center justify-center text-[#080B16] dark:text-white px-4 text-center">
        <IndianFlagBackdrop
          variant="site"
          animate={appearance.showTricolorAnimation}
          intensity={appearance.animationIntensity}
        />
        <div className="relative z-10 rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 px-10 py-8 shadow-2xl flex flex-col items-center gap-3">
          <BrandLogo size={38} subtitle="Campus Innovators" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{appearance.tagline}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative flex flex-col text-[#0B1020] dark:text-[#F1F5F9]">
      <IndianFlagBackdrop
        variant={route === '/admin' ? 'admin' : 'site'}
        animate={appearance.showTricolorAnimation}
        intensity={appearance.animationIntensity}
      />
      <div className={`relative z-10 min-h-screen flex flex-col ${route !== '/admin' ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0' : ''}`}>
      <Navbar currentRoute={route} onNavigate={navigate} />

      <main className="flex-1">
        <ErrorBoundary>
          {route === '/' && (
            <HomePage
              stats={stats}
              projects={projects}
              events={events}
              studentStories={studentStories}
              onNavigate={navigate}
              onSelectProject={setActiveProject}
              onSelectEvent={setActiveEvent}
              onOpenProfile={openProfile}
            />
          )}
          {route === '/about' && <AboutPage onNavigate={navigate} />}
          {route === '/innovation' && (
            <InnovationPage
              projects={projects}
              onSelectProject={setActiveProject}
              onExploreDomainInProjects={(category) => {
                setProjectCategoryPreset(category);
                navigate('/projects');
              }}
            />
          )}
          {route === '/ideas' && <IdeasShowcasePage onNavigate={navigate} />}
          {route === '/share-idea' && (
            <ShareIdeaPage
              editingIdea={editingIdea}
              onClearEditing={() => setEditingIdea(null)}
              onNavigate={navigate}
            />
          )}
          {route === '/events' && (
            <EventsPage
              events={events}
              registeredEventIds={registeredEventIds}
              isSample={eventsSample}
              onSelectEvent={setActiveEvent}
            />
          )}
          {route === '/projects' && (
            <ProjectsPage
              projects={projects}
              initialCategory={projectCategoryPreset}
              isSample={projectsSample}
              onSelectProject={setActiveProject}
              onSubmitNewProject={handleOpenSubmitProject}
            />
          )}
          {route === '/opportunities' && <OpportunitiesPage onNavigate={navigate} />}
          {route === '/questions' && (
            <QuestionsPage onNavigate={navigate} onOpenProfile={openProfile} />
          )}
          {route === '/tasks' && <TasksPage onNavigate={navigate} />}
          {route === '/missions' && <MissionsPage onNavigate={navigate} />}
          {route === '/skills' && <SkillsPage onNavigate={navigate} />}
          {route === '/leaderboard' && (
            <LeaderboardPage
              approvedProjects={projects}
              onOpenProfile={openProfile}
              onNavigate={navigate}
            />
          )}
          {route === '/certificates' && (
            <CertificatesPage onNavigate={navigate} onOpenVerify={openVerify} />
          )}
          {route === '/verify' && loc.verifyCertId && (
            <VerifyCertificatePage
              certId={loc.verifyCertId}
              onBack={() => navigate('/certificates')}
            />
          )}
          {route === '/profile' && loc.profileUid && (
            <PublicProfilePage
              uid={loc.profileUid}
              onBack={() => navigate('/leaderboard')}
              onSelectProject={setActiveProject}
            />
          )}
          {route === '/community' && (
            <CommunityPage onRequireAuth={() => navigate('/auth')} />
          )}
          {route === '/team' && <TeamPage team={team} isSample={teamSample} />}
          {route === '/contact' && <ContactPage stats={stats} />}
          {route === '/privacy' && <PrivacyPolicyPage onNavigate={navigate} />}
          {route === '/terms' && <TermsPage onNavigate={navigate} />}
          {route === '/auth' && <AuthPage onNavigate={navigate} />}
          {route === '/dashboard' && (
            <StudentDashboard
              allProjects={projects}
              requestedTab={loc.tabQuery}
              onNavigate={navigate}
              onSubmitProject={handleOpenSubmitProject}
              onEditProject={(proj) => {
                setEditingProject(proj);
                setProjectFormOpen(true);
              }}
              onSelectProject={setActiveProject}
              onEditIdea={(idea) => {
                setEditingIdea(idea);
                navigate('/share-idea');
              }}
              onOpenVerify={openVerify}
            />
          )}
          {route === '/business' && <BusinessHubPage onNavigate={navigate} />}
          {route === '/teams' && <TeamsPage onNavigate={navigate} />}
          {route === '/learn' && <LearnPage onNavigate={navigate} />}
          {route === '/career' && <CareerPage onNavigate={navigate} />}
          {route === '/ventures' && <VenturesPage onNavigate={navigate} />}
          {route === '/network' && <NetworkPage onNavigate={navigate} />}
          {route === '/competitions' && <CompetitionsPage onNavigate={navigate} />}
          {route === '/plans' && <PlansPage onNavigate={navigate} />}
          {route === '/mentors' && <MentorsPage onNavigate={navigate} />}
          {route === '/earning' && <EarningHubPage onNavigate={navigate} />}
          {route === '/admin' && (
            <AdminDashboard
              stats={stats}
              onStatsUpdated={setStats}
              onDataChanged={loadPublicCatalog}
              onNavigate={navigate}
            />
          )}
        </ErrorBoundary>
      </main>

      {route !== '/admin' && <Footer onNavigate={navigate} stats={stats} />}

      {/* Modals */}
      {activeProject && (
        <ProjectDetailModal
          project={activeProject}
          isSaved={savedProjectIds.includes(activeProject.id)}
          isSample={projectsSample || activeProject.id.startsWith('sample-')}
          onClose={() => setActiveProject(null)}
          onEdit={(proj) => {
            setActiveProject(null);
            setEditingProject(proj);
            setProjectFormOpen(true);
          }}
          onRequireAuth={() => {
            setActiveProject(null);
            navigate('/auth');
          }}
          onProjectMutated={loadPublicCatalog}
          onToggleSavedLocal={(projectId, nextSaved) => {
            setSavedProjectIds((prev) =>
              nextSaved ? [...new Set([...prev, projectId])] : prev.filter((id) => id !== projectId)
            );
          }}
        />
      )}

      {projectFormOpen && (
        <ProjectFormModal
          initial={editingProject}
          defaultLeaderName={profile?.displayName || user?.displayName || ''}
          onClose={() => {
            setProjectFormOpen(false);
            setEditingProject(null);
          }}
          onSave={handleSaveProjectForm}
        />
      )}

      {activeEvent && (
        <EventDetailModal
          event={activeEvent}
          isRegistered={registeredEventIds.includes(activeEvent.id)}
          isSample={eventsSample || activeEvent.id.startsWith('sample-')}
          onClose={() => setActiveEvent(null)}
          onRequireAuth={() => {
            setActiveEvent(null);
            navigate('/auth');
          }}
          onRegistrationChanged={() => {
            loadPublicCatalog();
            loadUserSets();
          }}
        />
      )}
      </div>

      {route !== '/admin' && (
        <MobileBottomNav
          currentRoute={route}
          activeTabQuery={loc.tabQuery}
          isAuthenticated={Boolean(user)}
          onNavigate={navigate}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AppearanceProvider>
            <AppContent />
          </AppearanceProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
