import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckSquare,
  Code2,
  Compass,
  Eye,
  FlaskConical,
  HeartHandshake,
  Lightbulb,
  MapPin,
  Network,
  Rocket,
  Target,
  Users,
} from 'lucide-react';
import { MediaFrame } from '../components/MediaFrame';
import { TricolorDivider } from '../components/TricolorDivider';
import { StudentVoicesSection } from '../components/spotlight/StudentVoicesSection';
import { MEDIA_ASSETS } from '../lib/constants';
import {
  fetchLiveSupabaseCounts,
  subscribeToSupabaseLiveCounts,
  type LiveSiteCounts,
} from '../lib/supabaseIdeaService';
import type { EventItem, PageRoute, ProjectItem, SiteStats, StudentStory } from '../types';

interface HomePageProps {
  stats: SiteStats;
  projects: ProjectItem[];
  events: EventItem[];
  studentStories: StudentStory[];
  onNavigate: (route: PageRoute) => void;
  onSelectProject: (project: ProjectItem) => void;
  onSelectEvent: (event: EventItem) => void;
  onOpenProfile?: (uid: string) => void;
}

function AnimatedCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const duration = 900;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className="tabular-nums font-mono">{display.toLocaleString()}</span>;
}

const ABOUT_PILLARS = [
  {
    id: 'mission',
    index: '01',
    title: 'Our Mission',
    icon: Target,
    accent: 'from-[#FF9933] to-[#F57C00]',
    text: 'To provide students from every discipline with a collaborative environment, mentorship, and practical tools to transform raw curiosity into working solutions.',
  },
  {
    id: 'vision',
    index: '02',
    title: 'Our Vision',
    icon: Eye,
    accent: 'from-[#000080] to-[#1E3A8A]',
    text: 'To nurture a generation of ethical thinkers, builders, and creative problem-solvers who drive meaningful technological and social progress across India.',
  },
  {
    id: 'purpose',
    index: '03',
    title: 'Our Purpose',
    icon: Compass,
    accent: 'from-[#138808] to-[#0D6B05]',
    text: 'To bridge classroom learning with real-world execution through open teamwork, peer review, verified recognition, and lasting campus-industry partnerships.',
  },
];

const STUDENT_ROLES = [
  {
    id: 'participation',
    label: 'Participation',
    title: 'Student Participation',
    icon: Users,
    summary: 'Open entry for every student regardless of branch or academic year. Join weekly build sessions, pitch early ideas, vote on proposals, and contribute feedback.',
    highlights: [
      'Weekly campus innovation clinics and open brainstorming tables',
      'Share problems and upvote high-impact student proposals',
      'Earn XP and public recognition on the campus leaderboard',
    ],
    ctaLabel: 'Explore Community',
    route: '/community' as PageRoute,
  },
  {
    id: 'leadership',
    label: 'Leadership',
    title: 'Leadership Opportunities',
    icon: Award,
    summary: 'Step forward as a Core Team Member, Innovation Coordinator, Technical Lead, or Event Manager to guide tracks and mentor incoming cohorts.',
    highlights: [
      'Structured campus roles managed transparently by administrators',
      'Lead semester build cohorts, hackathons, and review panels',
      'Receive verified Top 5 certificates with QR validation',
    ],
    ctaLabel: 'Meet Our Team',
    route: '/team' as PageRoute,
  },
  {
    id: 'projects',
    label: 'Contributions',
    title: 'Project Contributions',
    icon: Rocket,
    summary: 'Publish working software, hardware, research, and design prototypes to the permanent NAVARAS showcase with peer ratings and structured critique.',
    highlights: [
      'Document problem statements, architecture, demos, and GitHub links',
      'Get scored on innovation, feasibility, and design by peers',
      'Build a verifiable portfolio visible to mentors and partners',
    ],
    ctaLabel: 'Browse Projects',
    route: '/projects' as PageRoute,
  },
  {
    id: 'teamwork',
    label: 'Teamwork',
    title: 'Teamwork & Collaboration',
    icon: HeartHandshake,
    summary: 'Form interdisciplinary squads combining engineers, designers, researchers, and writers to tackle real campus and community challenges together.',
    highlights: [
      'Send collaboration requests directly on student idea pitches',
      'Connect across departments via discussions and interest groups',
      'Review and ship solutions side by side before semester demo days',
    ],
    ctaLabel: 'Join Discussions',
    route: '/ideas' as PageRoute,
  },
  {
    id: 'skills',
    label: 'Skills',
    title: 'Skill Development',
    icon: BookOpen,
    summary: 'Track what you are learning, plan project sprints, master hands-on tools, and turn practical growth into demonstrable capabilities.',
    highlights: [
      'Log active learning goals and mark mastered capabilities',
      'Manage sprint tasks, checklists, and deadlines in one workspace',
      'Unlock real internship and fellowship opportunities as you grow',
    ],
    ctaLabel: 'Open Skills Tracker',
    route: '/skills' as PageRoute,
  },
];

const SELECTED_FEATURES = [
  {
    number: '03',
    title: 'Innovation Ideas Pipeline',
    tagline: 'Pitch, Critique & Collaborate',
    description: 'Submit real problem statements and proposed solutions across branches. Community members upvote, post feedback, and send collaboration pitches directly to idea owners.',
    icon: Lightbulb,
    accentText: 'text-[#FF8C1A] dark:text-[#FF9933]',
    accentBar: 'bg-[#FF9933]',
    ctaLabel: 'Explore Ideas',
    route: '/ideas' as PageRoute,
    secondaryLabel: 'Share Idea',
    secondaryRoute: '/share-idea' as PageRoute,
  },
  {
    number: '06',
    title: 'Task Workspace & XP',
    tagline: 'Sprint Milestones & Accountability',
    description: 'Organize project milestones, priority levels, due dates, and subtask checklists privately. Completing tasks awards XP once toward the campus leaderboard.',
    icon: CheckSquare,
    accentText: 'text-[#000080] dark:text-sky-300',
    accentBar: 'bg-[#000080]',
    ctaLabel: 'Open Workspace',
    route: '/tasks' as PageRoute,
    secondaryLabel: 'Leaderboard',
    secondaryRoute: '/leaderboard' as PageRoute,
  },
  {
    number: '07',
    title: 'Skills Tracker',
    tagline: 'Measure Mastery Across Tracks',
    description: 'Build a personal log of technical and creative skills you are actively practicing or have mastered, adjust progress sliders, and organize learning notes.',
    icon: BookOpen,
    accentText: 'text-[#138808] dark:text-emerald-400',
    accentBar: 'bg-[#138808]',
    ctaLabel: 'Track Your Skills',
    route: '/skills' as PageRoute,
    secondaryLabel: 'Certificates',
    secondaryRoute: '/certificates' as PageRoute,
  },
  {
    number: '08',
    title: 'Opportunities & Partnerships',
    tagline: 'Internships, Grants & Verified Roles',
    description: 'Discover curated internships, fellowships, grants, and build challenges shared by faculty, alumni, and verified partner companies—always free for students.',
    icon: Briefcase,
    accentText: 'text-[#080B16] dark:text-[#FF9933]',
    accentBar: 'bg-gradient-to-r from-[#FF9933] via-[#000080] to-[#138808]',
    ctaLabel: 'View Opportunities',
    route: '/opportunities' as PageRoute,
    secondaryLabel: 'Business Hub',
    secondaryRoute: '/business' as PageRoute,
  },
];

const WHAT_WE_DO = [
  {
    index: '01',
    title: 'Innovation & Creativity',
    description: 'Turn open-ended campus observations into structured prototypes through weekly studio critiques and design thinking.',
    icon: Lightbulb,
    span: 'lg:col-span-2',
    route: '/innovation' as PageRoute,
  },
  {
    index: '02',
    title: 'Entrepreneurship',
    description: 'Validate early concepts, interview real users, and pitch student ventures at semester demo days.',
    icon: Rocket,
    span: 'lg:col-span-1',
    route: '/business' as PageRoute,
  },
  {
    index: '03',
    title: 'Technology & Development',
    description: 'Build production software, mobile tools, embedded firmware, and edge AI systems with peer code reviews.',
    icon: Code2,
    span: 'lg:col-span-1',
    route: '/projects' as PageRoute,
  },
  {
    index: '04',
    title: 'Research & Development',
    description: 'Partner with faculty labs on interdisciplinary experiments, technical papers, and prototyping grants.',
    icon: FlaskConical,
    span: 'lg:col-span-1',
    route: '/questions' as PageRoute,
  },
  {
    index: '05',
    title: 'Collaboration & Networking',
    description: 'Bridge engineering, design, and business students to form well-rounded teams that actually ship.',
    icon: Network,
    span: 'lg:col-span-1',
    route: '/community' as PageRoute,
  },
  {
    index: '06',
    title: 'Leadership & Growth',
    description: 'Step into track leads, mentor first-year cohorts, and run campus-wide hackathons and workshops.',
    icon: Compass,
    span: 'lg:col-span-3',
    route: '/leaderboard' as PageRoute,
  },
];

export function HomePage({
  stats,
  projects,
  events,
  studentStories,
  onNavigate,
  onSelectProject,
  onSelectEvent,
  onOpenProfile,
}: HomePageProps) {
  const [activeRoleId, setActiveRoleId] = useState(STUDENT_ROLES[0].id);
  const [liveCounts, setLiveCounts] = useState<LiveSiteCounts | null>(null);
  const [countsLoading, setCountsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadCounts = async (isInitial = false) => {
      if (isInitial && active) setCountsLoading(true);
      const next = await fetchLiveSupabaseCounts();
      if (!active) return;
      setLiveCounts(next);
      setCountsLoading(false);
    };

    void loadCounts(true);

    const unsubscribe = subscribeToSupabaseLiveCounts(() => {
      void loadCounts(false);
    });

    const handleFocus = () => {
      void loadCounts(false);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const displayStats = liveCounts?.isLive
    ? {
        totalMembers: liveCounts.totalMembers,
        innovativeProjects: liveCounts.innovativeProjects,
        eventsOrganized: liveCounts.eventsOrganized,
        studentCollaborations: liveCounts.studentCollaborations,
      }
    : {
        totalMembers: stats.totalMembers === 420 ? 0 : stats.totalMembers,
        innovativeProjects: stats.innovativeProjects === 68 ? 0 : stats.innovativeProjects,
        eventsOrganized: stats.eventsOrganized === 34 ? 0 : stats.eventsOrganized,
        studentCollaborations: stats.studentCollaborations === 156 ? 0 : stats.studentCollaborations,
      };

  const featuredProjects = projects.filter((p) => p.featured).slice(0, 3);
  const displayProjects = featuredProjects.length > 0 ? featuredProjects : projects.slice(0, 3);
  const upcomingEvents = events.filter((e) => e.status === 'upcoming').slice(0, 3);
  const activeRole = STUDENT_ROLES.find((r) => r.id === activeRoleId) || STUDENT_ROLES[0];
  const ActiveRoleIcon = activeRole.icon;

  return (
    <div className="overflow-x-clip">
      {/* 1. HERO SECTION over live full-screen flowing Indian National Flag */}
      <section className="relative border-b border-white/40 dark:border-white/10 overflow-hidden">
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 flex flex-col justify-center rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-10 lg:p-12 shadow-2xl shadow-[#080B16]/12 dark:shadow-black/45"
            >
              <TricolorDivider className="w-24 mb-5 rounded-full h-[3px]" />
              <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#C96400] dark:text-[#FF9933] mb-4">
                NAVARAS — ONE CAMPUS. MANY MINDS. ONE INNOVATIVE INDIA.
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4.1vw,3.65rem)] font-extrabold leading-[1.07] tracking-[-0.03em] text-[#080B16] dark:text-[#F8FAFC] mb-6">
                Don’t Just Dream It.{' '}
                <span className="bg-gradient-to-r from-[#FF9933] via-[#FFD27D] to-[#FF9933] dark:from-[#FF9933] dark:via-[#FFE2A8] dark:to-[#FF9933] bg-clip-text text-transparent">
                  Build
                </span>{' '}
                Ideas That{' '}
                <span className="bg-gradient-to-r from-[#E67300] via-[#000080] dark:via-white to-[#138808] bg-clip-text text-transparent">
                  Move India.
                </span>
              </h1>
              <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                Welcome to NAVARAS – Campus Innovators. Open to students from every branch and year to share bold ideas, ship real projects, earn Top 5 verified certificates, and build together.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onNavigate('/share-idea')}
                  className="btn-primary px-7 py-3.5 text-sm group"
                >
                  <span>Share Your Idea</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
                <button
                  onClick={() => onNavigate('/ideas')}
                  className="btn-secondary px-7 py-3.5 text-sm"
                >
                  <span>Explore Ideas</span>
                </button>
              </div>

              <div className="mt-7 pt-5 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <a href="#about" className="hover:text-[#000080] dark:hover:text-[#FF9933] transition-colors">
                  Mission &amp; Vision
                </a>
                <a href="#roles" className="hover:text-[#000080] dark:hover:text-[#FF9933] transition-colors">
                  Student Roles
                </a>
                <a href="#features" className="hover:text-[#000080] dark:hover:text-[#FF9933] transition-colors">
                  Core Features
                </a>
              </div>
            </motion.div>

            {/* Open stage allowing the full-screen flowing Indian Flag & centered Ashoka Chakra to shine */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="lg:col-span-5 hidden lg:flex flex-col items-end justify-end min-h-[260px]"
            >
              <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 px-6 py-4 shadow-xl text-right max-w-xs">
                <p className="text-[11px] font-bold tracking-[0.1em] uppercase text-[#000080] dark:text-[#FF9933]">
                  One Campus · Many Minds
                </p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  One Innovative India built by student creators.
                </p>
              </div>
            </motion.div>
          </div>

          {/* Full-width Live Impact Statistics Strip (Supabase Realtime) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2 }}
            className="mt-10 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl grid grid-cols-2 lg:grid-cols-4 gap-8"
          >
            {[
              { label: 'Total Members', value: displayStats.totalMembers, color: 'bg-[#FF9933]' },
              { label: 'Innovative Projects', value: displayStats.innovativeProjects, color: 'bg-[#000080] dark:bg-sky-400' },
              { label: 'Events Organized', value: displayStats.eventsOrganized, color: 'bg-[#138808] dark:bg-emerald-400' },
              { label: 'Student Collaborations', value: displayStats.studentCollaborations, color: 'bg-[#FF9933]' },
            ].map((item) => (
              <div key={item.label} className="flex flex-col">
                {countsLoading ? (
                  <div
                    className="h-9 sm:h-10 w-24 rounded-full bg-slate-300/60 dark:bg-white/10 animate-pulse"
                    aria-label={`Loading ${item.label}`}
                  />
                ) : (
                  <div className="flex items-baseline gap-1.5 text-3xl sm:text-4xl font-bold text-[#080B16] dark:text-white tracking-tight">
                    <AnimatedCounter value={item.value} />
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${item.color} shrink-0`}
                      aria-hidden="true"
                    />
                  </div>
                )}
                <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1.5">
                  {item.label}
                </p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* 2. ABOUT US — Mission, Vision & Purpose */}
      <section id="about" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C96400] dark:text-[#FF9933] mb-2">
              About Us
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-white max-w-2xl">
              Mission, vision, and purpose behind NAVARAS
            </h2>
          </div>
          <button
            onClick={() => onNavigate('/about')}
            className="btn-navaras btn-navaras-outline px-5 py-2.5 text-xs group"
          >
            Full Story &amp; Objectives
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ABOUT_PILLARS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col shadow-lg"
              >
                <div className={`h-1.5 w-full bg-gradient-to-r ${item.accent}`} aria-hidden="true" />
                <div className="p-7 sm:p-8 flex-1 flex flex-col">
                  <div className="flex items-center justify-between mb-6">
                    <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-md`}>
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 dark:text-slate-500">
                      {item.index}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[#080B16] dark:text-white mb-3">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed flex-1">
                    {item.text}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* 3. STUDENT ROLES — Participation, Leadership, Contributions, Teamwork & Skill Development */}
      <section id="roles" className="border-y border-white/40 dark:border-white/10 bg-white/20 dark:bg-[#080B16]/35 backdrop-blur-[2px]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
          <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#138808] dark:text-emerald-400 mb-2">
              Student Roles &amp; Growth
            </p>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-white">
                  How every student builds and leads
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
                  Choose a pathway below to explore participation, leadership roles, project contributions, teamwork, and hands-on skill growth inside NAVARAS.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {STUDENT_ROLES.map((role) => {
                  const active = role.id === activeRoleId;
                  return (
                    <button
                      key={role.id}
                      onClick={() => setActiveRoleId(role.id)}
                      data-active={active ? 'true' : undefined}
                      className="btn-chip"
                    >
                      {role.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeRole.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            >
              <div className="lg:col-span-7 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-10 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#080B16] dark:bg-[#FF9933] text-white dark:text-[#080B16] mb-6 shadow-md">
                    <ActiveRoleIcon className="w-6 h-6" />
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-bold text-[#080B16] dark:text-white mb-3">
                    {activeRole.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed mb-6 max-w-2xl">
                    {activeRole.summary}
                  </p>
                  <ul className="space-y-3 border-t border-slate-200/80 dark:border-slate-800 pt-5 mb-8">
                    {activeRole.highlights.map((h, i) => (
                      <li key={h} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200">
                        <span className="font-mono tabular-nums text-xs font-bold text-[#C96400] dark:text-[#FF9933] pt-0.5">
                          0{i + 1}
                        </span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <button
                    onClick={() => onNavigate(activeRole.route)}
                    className="btn-primary px-6 py-3 text-sm group"
                  >
                    {activeRole.ctaLabel}
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 gap-3.5">
                {STUDENT_ROLES.map((role) => {
                  const Icon = role.icon;
                  const active = role.id === activeRoleId;
                  return (
                    <button
                      key={role.id}
                      onClick={() => setActiveRoleId(role.id)}
                      className={`text-left rounded-2xl border p-4 sm:p-5 flex items-center gap-4 transition-all duration-200 navaras-flag-card ${
                        active
                          ? 'border-[#FF9933] shadow-lg scale-[1.01]'
                          : 'border-white/70 dark:border-slate-700/60 hover:border-[#000080]/40 dark:hover:border-[#FF9933]/50 opacity-90 hover:opacity-100'
                      }`}
                    >
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0 transition-colors ${
                          active
                            ? 'bg-[#FF9933] text-[#080B16]'
                            : 'bg-slate-200/80 dark:bg-white/10 text-[#080B16] dark:text-white'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#080B16] dark:text-white truncate">
                          {role.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                          {role.summary}
                        </p>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                          active ? 'text-[#C96400] dark:text-[#FF9933] translate-x-0.5' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 4. SELECTED FEATURES (03, 06, 07, 08) in modern interactive cards */}
      <section id="features" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#000080] dark:text-[#FF9933] mb-2">
              Featured Modules · 03, 06, 07 &amp; 08
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-white max-w-2xl">
              Interactive tools built for student momentum
            </h2>
          </div>
          <button
            onClick={() => onNavigate('/innovation')}
            className="btn-secondary px-5 py-2.5 text-xs group"
          >
            All 10 Domains
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SELECTED_FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.article
                key={feat.number}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="navaras-card-interactive group rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col shadow-xl"
              >
                <div className={`h-1.5 w-full ${feat.accentBar}`} aria-hidden="true" />
                <div className="p-7 sm:p-8 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white dark:bg-[#0D1326] border border-slate-200/80 dark:border-slate-700/80 shadow-sm transition-transform duration-300 group-hover:scale-105">
                      <Icon className={`w-6 h-6 ${feat.accentText}`} />
                    </span>
                    <span className="font-mono tabular-nums text-xs font-bold tracking-wider text-slate-400 dark:text-slate-500">
                      Feature {feat.number}
                    </span>
                  </div>

                  <p className={`text-xs font-semibold mb-1.5 ${feat.accentText}`}>
                    {feat.tagline}
                  </p>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#080B16] dark:text-white mb-2.5">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex-1 mb-7">
                    {feat.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      onClick={() => onNavigate(feat.route)}
                      className="btn-primary px-5 py-2.5 text-xs group/btn"
                    >
                      {feat.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
                    </button>
                    <button
                      onClick={() => onNavigate(feat.secondaryRoute)}
                      className="btn-secondary px-4 py-2.5 text-xs"
                    >
                      {feat.secondaryLabel}
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Six Pillars Bento Overview */}
        <div className="pt-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C96400] dark:text-[#FF9933] mb-1">
                What We Do
              </p>
              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#080B16] dark:text-white">
                Six pillars turning curiosity into shipped work
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {WHAT_WE_DO.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.button
                  key={item.index}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.04 }}
                  className={`${item.span} navaras-card-interactive text-left group rounded-2xl border border-white/75 dark:border-slate-700/65 navaras-flag-card p-7 hover:border-[#FF9933]/75 shadow-lg`}
                >
                  <div className="flex items-center justify-between mb-5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#080B16]/6 dark:bg-white/10 text-[#000080] dark:text-[#FF9933] transition-transform duration-200 group-hover:scale-105">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500">
                      {item.index}
                    </span>
                  </div>
                  <h4 className="text-lg font-bold text-[#080B16] dark:text-white mb-2 flex items-center justify-between gap-2">
                    <span>{item.title}</span>
                    <ArrowRight className="w-4 h-4 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 text-[#C96400] dark:text-[#FF9933]" />
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                    {item.description}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Projects */}
      <section className="border-y border-white/40 dark:border-white/10 bg-white/20 dark:bg-[#080B16]/32 backdrop-blur-[2px]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#000080] dark:text-[#FF9933] mb-2">
                Featured Projects
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-white">
                Built by students across campus
              </h2>
            </div>
            <button
              onClick={() => onNavigate('/projects')}
              className="btn-secondary px-5 py-2.5 text-xs group"
            >
              View All Projects
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {displayProjects.map((project, idx) => (
              <motion.article
                key={project.id}
                onClick={() => onSelectProject(project)}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                className="navaras-card-interactive group cursor-pointer rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col hover:border-[#FF9933]/65 shadow-xl"
              >
                <MediaFrame assetKey={project.thumbnailKey} alt={project.title} aspectClass="aspect-[4/3]" />
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-2">
                    <span className="font-semibold text-[#000080] dark:text-[#FF9933]">{project.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.leaderName}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#080B16] dark:text-white mb-2 group-hover:text-[#000080] dark:group-hover:text-[#FF9933] transition-colors">
                    {project.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 flex-1">
                    {project.shortDescription}
                  </p>
                  <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-[#000080] dark:text-[#FF9933]">
                    <span>View Project</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#138808] dark:text-emerald-400 mb-2">
              Upcoming Events
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-white">
              Hackathons, labs, and speaker nights
            </h2>
          </div>
          <button
            onClick={() => onNavigate('/events')}
            className="btn-secondary px-5 py-2.5 text-xs group"
          >
            Browse Calendar
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {upcomingEvents.map((event, idx) => (
            <motion.article
              key={event.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.4, delay: idx * 0.06 }}
              className="navaras-card-interactive group rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col hover:border-[#138808]/60 shadow-xl"
            >
              <MediaFrame assetKey={event.bannerKey} alt={event.title} aspectClass="aspect-[16/10]" />
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-2">
                  <span className="font-semibold text-[#138808] dark:text-emerald-400">{event.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{event.registeredCount}/{event.capacity}</span>
                </div>
                <h3 className="text-lg font-bold text-[#080B16] dark:text-white mb-2">
                  {event.title}
                </h3>
                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 mb-3">
                  <p className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#E67300] dark:text-[#FF9933]" />
                    {event.date} · {event.time}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#138808] dark:text-emerald-400" />
                    {event.venue}
                  </p>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 flex-1">
                  {event.description}
                </p>
                <button
                  onClick={() => onSelectEvent(event)}
                  className="mt-5 w-full btn-accent py-2.5 text-xs"
                >
                  View &amp; Register
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Community Callout */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl border border-white/25 bg-[#080B16]/94 text-white shadow-2xl"
        >
          <TricolorDivider className="h-[3px]" />
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 sm:p-12 lg:p-16 flex flex-col justify-center">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#FF9933] mb-3">
                Community
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Great Ideas Grow Better Together.
              </h2>
              <p className="text-slate-300 leading-relaxed max-w-xl mb-8">
                Whether you write systems code, design hardware enclosures, validate customer problems, or just started exploring technology, NAVARAS gives you a crew, workspace, and honest feedback loop.
              </p>
              <div className="flex flex-wrap gap-3.5">
                <button
                  onClick={() => onNavigate('/auth')}
                  className="btn-primary px-6 py-3 text-sm"
                >
                  Join Community
                </button>
                <button
                  onClick={() => onNavigate('/community')}
                  className="btn-secondary px-6 py-3 text-sm"
                >
                  Explore Directory
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 min-h-[260px]">
              <img
                src={MEDIA_ASSETS.communityCollab}
                alt="Interdisciplinary student team reviewing project sketches together"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </motion.div>
      </section>

      {/* Interactive Student Voices & Spotlight Experience */}
      <StudentVoicesSection
        studentStories={studentStories}
        onOpenFullProfile={onOpenProfile}
      />
    </div>
  );
}
