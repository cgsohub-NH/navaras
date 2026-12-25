import { useMemo, useState } from 'react';
import { Award, BookOpen, Github, HeartHandshake, Linkedin, Rocket, Users } from 'lucide-react';
import { TricolorDivider } from '../components/TricolorDivider';
import { safeUrl, TEAM_GROUPS } from '../lib/constants';
import type { TeamMember } from '../types';

interface TeamPageProps {
  team: TeamMember[];
  isSample: boolean;
}

const PARTICIPATION_PATHWAYS = [
  {
    icon: Users,
    title: 'Student Participation',
    desc: 'Join open studio clinics, pitch ideas, vote on proposals, and contribute feedback.',
  },
  {
    icon: Award,
    title: 'Leadership Opportunities',
    desc: 'Grow into Core Team, Technical, Event, or Innovation Coordinator roles.',
  },
  {
    icon: Rocket,
    title: 'Project Contributions',
    desc: 'Ship documented builds and receive structured peer ratings on innovation & design.',
  },
  {
    icon: HeartHandshake,
    title: 'Teamwork',
    desc: 'Collaborate across engineering, design, research, and management disciplines.',
  },
  {
    icon: BookOpen,
    title: 'Skill Development',
    desc: 'Track active skills, complete sprint tasks, and earn verified Top 5 certificates.',
  },
];

export function TeamPage({ team, isSample }: TeamPageProps) {
  const [groupFilter, setGroupFilter] = useState<string>('All');

  const grouped = useMemo(() => {
    const groupsToShow = groupFilter === 'All' ? TEAM_GROUPS : [groupFilter];
    return groupsToShow
      .map((g) => ({
        group: g,
        members: team.filter((m) => m.group === g),
      }))
      .filter((entry) => entry.members.length > 0);
  }, [team, groupFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-9 shadow-xl">
        <div className="max-w-2xl">
          <TricolorDivider className="w-20 mb-4 rounded-full h-[3px]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C96400] dark:text-[#FF9933] mb-2">
            Our Team &amp; Student Roles
          </p>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#080B16] dark:text-white mb-3">
            The people powering NAVARAS
          </h1>
          <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
            Faculty advisors, founders, engineers, designers, event organizers, and student coordinators building an open innovation culture.
          </p>
        </div>

        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          aria-label="Filter team group"
          className="rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-[#0D1326] px-4 py-2.5 text-sm font-medium text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]"
        >
          <option value="All">All Teams</option>
          {TEAM_GROUPS.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </div>

      {/* Student Participation & Growth Pathways */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {PARTICIPATION_PATHWAYS.map((p) => {
          const Icon = p.icon;
          return (
            <div
              key={p.title}
              className="navaras-card-interactive rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 shadow-lg"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#080B16]/8 dark:bg-white/10 text-[#000080] dark:text-[#FF9933] mb-3">
                <Icon className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold text-[#080B16] dark:text-white mb-1">{p.title}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{p.desc}</p>
            </div>
          );
        })}
      </section>

      {isSample && (
        <p className="rounded-xl navaras-flag-card border border-white/60 dark:border-slate-800 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300 w-fit">
          Showing sample team profiles. Admins can replace and manage real members inside the Admin Dashboard.
        </p>
      )}

      <div className="space-y-14">
        {grouped.map(({ group, members }) => (
          <section key={group}>
            <div className="rounded-xl navaras-flag-card border border-white/70 dark:border-slate-700/60 px-5 py-3 mb-6 shadow-md">
              <h2 className="text-xl font-bold text-[#080B16] dark:text-white">{group}</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {members.map((m) => (
                <article
                  key={m.id}
                  className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 flex flex-col justify-between shadow-lg"
                >
                  <div>
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#FF9933] via-[#000080] to-[#138808] flex items-center justify-center text-base font-bold text-white mb-5 shadow-md">
                      {m.initials || m.name.slice(0, 2).toUpperCase()}
                    </div>
                    <h3 className="text-base font-bold text-[#080B16] dark:text-white">{m.name}</h3>
                    <p className="text-xs font-semibold text-[#C96400] dark:text-[#FF9933] mt-0.5">{m.designation}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 mb-3">{m.department}</p>
                    {m.bio && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                        {m.bio}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                    {safeUrl(m.linkedin) && (
                      <a
                        href={safeUrl(m.linkedin)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${m.name} LinkedIn`}
                        className="text-slate-500 hover:text-[#000080] dark:hover:text-[#FF9933] transition-colors"
                      >
                        <Linkedin className="w-4 h-4" />
                      </a>
                    )}
                    {safeUrl(m.github) && (
                      <a
                        href={safeUrl(m.github)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${m.name} GitHub`}
                        className="text-slate-500 hover:text-[#080B16] dark:hover:text-white transition-colors"
                      >
                        <Github className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
