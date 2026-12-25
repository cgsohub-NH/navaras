import { ArrowRight, BookOpen, FolderGit2, Rocket, TrendingUp, Trophy } from 'lucide-react';
import type { PageRoute } from '../../types';

interface GrowthJourneyBarProps {
  onNavigate: (route: PageRoute) => void;
}

const JOURNEY_STEPS: {
  label: string;
  desc: string;
  route: PageRoute;
  icon: typeof BookOpen;
  accent: string;
}[] = [
  { label: 'Learn', desc: 'Courses & skills', route: '/learn', icon: BookOpen, accent: 'text-cyan-300 border-cyan-400/30 hover:border-cyan-300/70' },
  { label: 'Build', desc: 'Projects & teams', route: '/projects', icon: FolderGit2, accent: 'text-[#FF9933] border-[#FF9933]/30 hover:border-[#FF9933]/70' },
  { label: 'Compete', desc: 'Missions & ranks', route: '/competitions', icon: Trophy, accent: 'text-amber-300 border-amber-400/30 hover:border-amber-300/70' },
  { label: 'Earn', desc: 'Internships & grants', route: '/opportunities', icon: Rocket, accent: 'text-emerald-300 border-emerald-400/30 hover:border-emerald-300/70' },
  { label: 'Grow', desc: 'Verified recognition', route: '/leaderboard', icon: TrendingUp, accent: 'text-sky-300 border-sky-400/30 hover:border-sky-300/70' },
];

export function GrowthJourneyBar({ onNavigate }: GrowthJourneyBarProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#080E20]/95 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-sm font-bold text-white">
          NAVARAS — Your Talent. Your Innovation. Your Identity.
        </p>
        <p className="text-xs font-medium text-cyan-300">
          Student Growth Journey
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {JOURNEY_STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <button
              key={step.label}
              type="button"
              onClick={() => onNavigate(step.route)}
              className={`group relative rounded-xl border bg-white/[0.03] hover:bg-white/[0.06] p-3 text-left transition-all duration-200 hover:-translate-y-0.5 ${step.accent}`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <Icon className="w-4 h-4 shrink-0" />
                {idx < JOURNEY_STEPS.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-slate-500 hidden sm:block group-hover:translate-x-0.5 transition-transform" />
                )}
              </div>
              <p className="text-xs font-bold text-white">{step.label}</p>
              <p className="text-[11px] text-slate-400 truncate">{step.desc}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
