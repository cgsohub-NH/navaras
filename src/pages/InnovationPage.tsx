import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  Cpu,
  FlaskConical,
  Globe,
  Palette,
  Radio,
  Rocket,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { INNOVATION_DOMAINS } from '../lib/constants';
import type { ProjectItem } from '../types';

const ICONS = {
  BrainCircuit,
  Cpu,
  Globe,
  Smartphone,
  Bot,
  Radio,
  ShieldCheck,
  Rocket,
  Palette,
  FlaskConical,
} as const;

interface InnovationPageProps {
  projects: ProjectItem[];
  onSelectProject: (project: ProjectItem) => void;
  onExploreDomainInProjects: (category: string) => void;
}

export function InnovationPage({
  projects,
  onSelectProject,
  onExploreDomainInProjects,
}: InnovationPageProps) {
  const [activeDomainId, setActiveDomainId] = useState<string | null>(null);
  const activeDomain = INNOVATION_DOMAINS.find((d) => d.id === activeDomainId) || null;

  const relatedProjects = activeDomain
    ? projects.filter((p) => p.category.toLowerCase() === activeDomain.name.toLowerCase())
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <div className="max-w-2xl mb-14 rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-9 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C96400] dark:text-[#FF9933] mb-2">
          Innovation Hub
        </p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#080B16] dark:text-white mb-4">
          Explore ten domains shaping the future
        </h1>
        <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
          Select any discipline below to view weekly activities, student cohorts, and active projects built inside NAVARAS.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {INNOVATION_DOMAINS.map((domain) => {
          const Icon = ICONS[domain.iconKey as keyof typeof ICONS] || BrainCircuit;
          const count = projects.filter(
            (p) => p.category.toLowerCase() === domain.name.toLowerCase()
          ).length;

          return (
            <div
              key={domain.id}
              className="navaras-card-interactive group rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 flex flex-col justify-between hover:border-[#FF9933]/65 shadow-xl"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${domain.accent} text-[#080B16] dark:text-white shadow-sm`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {count} {count === 1 ? 'project' : 'projects'}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-[#080B16] dark:text-white mb-2">
                  {domain.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                  {domain.shortDesc}
                </p>
                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 mb-6">
                  {domain.activities.slice(0, 2).map((act) => (
                    <p key={act}>· {act}</p>
                  ))}
                </div>
              </div>

              <button
                onClick={() => setActiveDomainId(domain.id)}
                className="btn-navaras btn-navaras-outline w-full justify-between px-4 py-2.5 text-xs group/btn"
              >
                <span>Explore</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Domain Detail Modal */}
      {activeDomain && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 navaras-glass"
          onClick={() => setActiveDomainId(null)}
        >
          <div
            className="max-w-2xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-6 sm:p-8 shadow-2xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium text-[#7657FF] dark:text-[#00D4FF] mb-1">Innovation Domain</p>
                <h2 className="text-2xl font-bold text-[#0B1020] dark:text-white">{activeDomain.name}</h2>
              </div>
              <button
                onClick={() => setActiveDomainId(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              {activeDomain.shortDesc}
            </p>

            <div className="mb-6">
              <h3 className="text-sm font-semibold text-[#0B1020] dark:text-white mb-3">Featured Activities</h3>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                {activeDomain.activities.map((a, i) => (
                  <li key={a} className="py-2.5 flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                    <span className="font-mono text-xs text-slate-400">0{i + 1}</span>
                    {a}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mb-6">
              <h3 className="text-sm font-semibold text-[#0B1020] dark:text-white mb-3">
                Related Projects ({relatedProjects.length})
              </h3>
              {relatedProjects.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No approved projects tagged under {activeDomain.name} yet. Submit the first one from the Projects page!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {relatedProjects.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setActiveDomainId(null);
                        onSelectProject(p);
                      }}
                      className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-[#7657FF]/50 transition-colors flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0B1020] dark:text-white">{p.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{p.shortDescription}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#7657FF] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => {
                const name = activeDomain.name;
                setActiveDomainId(null);
                onExploreDomainInProjects(name);
              }}
              className="w-full rounded-lg bg-[#7657FF] hover:bg-[#6241F5] text-white py-2.5 text-sm font-semibold transition-colors"
            >
              Browse {activeDomain.name} in Showcase
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
