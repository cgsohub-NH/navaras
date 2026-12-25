import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FolderGit2,
  Loader2,
  Save,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchEcosystemDashboard,
  fetchEcosystemMeta,
  saveMyPersona,
  type CompetitionDTO,
  type LearningCourseDTO,
  type PersonaDTO,
} from '../../lib/ecosystemClient';
import type { PageRoute } from '../../types';

interface EcosystemDashboardWidgetProps {
  onNavigate: (route: PageRoute) => void;
}

interface DashboardState {
  profile: {
    uid: string;
    displayName: string;
    persona: string;
    username: string;
    headline: string;
    qualification: string;
    interests: string[];
    monetizationTier: string;
  } | null;
  completionPct: number;
  recommendedCourses: LearningCourseDTO[];
  recommendedOpportunities: {
    id: number;
    title: string;
    opportunityType: string;
    location: string;
    compensation: string;
  }[];
  trendingProjects: {
    id: number;
    title: string;
    category: string;
    ownerName: string;
    likesCount: number;
  }[];
  upcomingCompetitions: CompetitionDTO[];
  suggestedConnections: {
    uid: string;
    displayName: string;
    persona: string;
    headline: string;
    collegeName: string;
    verified: boolean;
  }[];
  enrollmentsCount: number;
  completedCoursesCount: number;
}

export function EcosystemDashboardWidget({ onNavigate }: EcosystemDashboardWidgetProps) {
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardState | null>(null);
  const [personas, setPersonas] = useState<PersonaDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [persona, setPersona] = useState('college_student');
  const [username, setUsername] = useState('');
  const [headline, setHeadline] = useState('');
  const [qualification, setQualification] = useState('');
  const [interestsText, setInterestsText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [meta, dash] = await Promise.all([
        fetchEcosystemMeta().catch(() => ({ personas: [] })),
        fetchEcosystemDashboard(),
      ]);
      setPersonas(meta.personas.filter((p) => p.key !== 'administrator'));
      setData(dash);
      if (dash.profile) {
        setPersona(dash.profile.persona === 'administrator' ? 'college_student' : dash.profile.persona || 'college_student');
        setUsername(dash.profile.username || '');
        setHeadline(dash.profile.headline || '');
        setQualification(dash.profile.qualification || '');
        setInterestsText((dash.profile.interests || []).join(', '));
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSavePersona = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const interests = interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15);
      await saveMyPersona({
        persona,
        username: username.trim(),
        headline: headline.trim(),
        qualification: qualification.trim(),
        interests,
      });
      showToast('Ecosystem profile & role updated.', 'success');
      setEditing(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-6 flex items-center gap-3 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#FF9933]" />
        Loading personalized NAVARAS ecosystem recommendations...
      </div>
    );
  }

  if (!data) return null;

  const activePersonaLabel =
    personas.find((p) => p.key === data.profile?.persona)?.label ||
    (data.profile?.persona === 'administrator' ? 'Administrator' : 'Member');

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3 py-2 text-xs text-[#080B16] dark:text-white focus:border-[#FF9933] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Personalized Welcome, Completion Meter & Persona Editor */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F162B]/95 overflow-hidden">
        <div className="h-[3px] w-full flex">
          <div className="flex-1 bg-[#FF9933]" />
          <div className="flex-1 bg-white" />
          <div className="flex-1 bg-[#138808]" />
        </div>
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FF9933]/15 text-[#9A4E00] dark:text-[#FF9933] px-2 py-0.5 text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" /> {activePersonaLabel}
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  One Platform. Multiple Opportunities. Unlimited Growth.
                </span>
              </div>
              <h2 className="text-lg font-bold text-[#080B16] dark:text-white">
                Your Personalized Growth Hub
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {data.profile?.headline || 'Add your headline, qualification, and interests to unlock tailored recommendations across learning, career, startups, and innovation.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="min-w-[160px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Profile Strength</span>
                  <span className="font-mono text-[#138808] dark:text-emerald-400">{data.completionPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF9933] via-[#000080] to-[#138808] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(5, data.completionPct))}%` }}
                  />
                </div>
              </div>
              <button
                onClick={() => setEditing((v) => !v)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-[#080B16] dark:text-white hover:border-[#FF9933]"
              >
                {editing ? 'Close Editor' : 'Customize Role & Profile'}
              </button>
            </div>
          </div>

          {editing && (
            <form
              onSubmit={handleSavePersona}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#080B16]/80 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  I am joining NAVARAS as
                </label>
                <select value={persona} onChange={(e) => setPersona(e.target.value)} className={inputCls}>
                  {personas.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label} ({p.group})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Public Username
                </label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g., ananya_builds"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Qualification / Stream
                </label>
                <input
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="e.g., B.Tech CSE, MBA, Class 12"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Headline
                </label>
                <input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g., Full-stack builder exploring climate tech & AI"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Interests (comma-separated)
                </label>
                <input
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  placeholder="AI, Startups, Robotics"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between pt-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Role persona personalizes recommendations without changing administrative permissions.
                </p>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#000080] hover:bg-[#000060] text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Preferences
                </button>
              </div>
            </form>
          )}

          {/* Quick Jump Strip Across All 6 Pillars */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Learning Hub', sub: `${data.enrollmentsCount} enrolled`, route: '/learn' as PageRoute, icon: BookOpen, color: 'text-[#FF9933]' },
              { label: 'Career & Resume', sub: `${data.recommendedOpportunities.length} live jobs`, route: '/career' as PageRoute, icon: Briefcase, color: 'text-[#000080] dark:text-[#7AA2FF]' },
              { label: 'Ventures & Ideas', sub: 'Startups & founders', route: '/ventures' as PageRoute, icon: Sparkles, color: 'text-[#138808] dark:text-emerald-400' },
              { label: 'Mentor Hub', sub: 'Verified guidance', route: '/mentors' as PageRoute, icon: Users, color: 'text-indigo-500' },
              { label: 'Competitions', sub: `${data.upcomingCompetitions.length} open`, route: '/competitions' as PageRoute, icon: Trophy, color: 'text-amber-500' },
              { label: 'Plans & Pro', sub: data.profile?.monetizationTier || 'free', route: '/plans' as PageRoute, icon: Award, color: 'text-cyan-600 dark:text-cyan-400' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.route}
                  onClick={() => onNavigate(item.route)}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#080B16]/60 hover:border-[#FF9933]/70 p-3 transition-all hover:-translate-y-0.5"
                >
                  <Icon className={`w-4 h-4 ${item.color} mb-2`} />
                  <p className="text-xs font-bold text-[#080B16] dark:text-white truncate">{item.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize truncate">{item.sub}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recommendations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recommended Courses */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#FF9933]" /> Recommended Learning
            </h3>
            <button onClick={() => onNavigate('/learn')} className="text-xs font-semibold text-[#000080] dark:text-[#FF9933] inline-flex items-center gap-1 hover:underline">
              Explore <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.recommendedCourses.length === 0 ? (
            <p className="text-xs text-slate-500">New courses and study notes are being curated.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recommendedCourses.slice(0, 3).map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080B16]/70 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#080B16] dark:text-white truncate">{c.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.category} · {c.level} · {c.durationMinutes} min</p>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-[#138808] dark:text-emerald-400 shrink-0">
                    {c.priceInr > 0 ? `₹${c.priceInr}` : 'Free'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Career Opportunities */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#000080] dark:text-[#7AA2FF]" /> Jobs &amp; Internships
            </h3>
            <button onClick={() => onNavigate('/career')} className="text-xs font-semibold text-[#000080] dark:text-[#FF9933] inline-flex items-center gap-1 hover:underline">
              Open Career Hub <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.recommendedOpportunities.length === 0 ? (
            <p className="text-xs text-slate-500">Check the Career Hub for freelance gigs and resume tools.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recommendedOpportunities.slice(0, 3).map((j) => (
                <div key={j.id} className="rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080B16]/70 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#080B16] dark:text-white truncate">{j.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{j.opportunityType} · {j.location}</p>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                    {j.compensation || 'Verified'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Trending Projects */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-[#138808] dark:text-emerald-400" /> Trending Innovation Projects
            </h3>
            <button onClick={() => onNavigate('/projects')} className="text-xs font-semibold text-[#000080] dark:text-[#FF9933] inline-flex items-center gap-1 hover:underline">
              Showcase <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.trendingProjects.length === 0 ? (
            <p className="text-xs text-slate-500">Upload your first project from the Project Hub tab.</p>
          ) : (
            <div className="space-y-2.5">
              {data.trendingProjects.slice(0, 3).map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080B16]/70 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#080B16] dark:text-white truncate">{p.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{p.category} · by {p.ownerName}</p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 shrink-0">{p.likesCount} likes</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Competitions & Suggested Connections */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-500" /> Suggested Connections &amp; Mentors
            </h3>
            <button onClick={() => onNavigate('/network')} className="text-xs font-semibold text-[#000080] dark:text-[#FF9933] inline-flex items-center gap-1 hover:underline">
              Connect <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.suggestedConnections.length === 0 ? (
            <p className="text-xs text-slate-500">Invite peers and mentors to grow the community.</p>
          ) : (
            <div className="space-y-2.5">
              {data.suggestedConnections.slice(0, 3).map((person) => (
                <div key={person.uid} className="rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080B16]/70 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#080B16] dark:text-white flex items-center gap-1 truncate">
                      {person.displayName}
                      {person.verified && <CheckCircle2 className="w-3 h-3 text-[#138808] dark:text-emerald-400 shrink-0" />}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {person.headline || person.collegeName || person.persona.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <button
                    onClick={() => onNavigate('/network')}
                    className="rounded-md bg-[#000080]/10 dark:bg-[#FF9933]/15 text-[#000080] dark:text-[#FF9933] px-2.5 py-1 text-[11px] font-semibold shrink-0"
                  >
                    Connect
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
