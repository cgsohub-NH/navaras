import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, MessageSquare, Trophy } from 'lucide-react';
import { CERT_PERIODS, RANK_TITLES, getAvatarGradient, getInitials } from '../lib/constants';
import { fetchLeaderboardUsers } from '../lib/campusModulesService';
import { fetchRankDirectory } from '../lib/dailyMissionsClient';
import { computeRankFromXp, type RankDirectoryEntry } from '../lib/rankSystem';
import { TricolorDivider } from '../components/TricolorDivider';
import { RoleBadge } from '../components/RoleBadge';
import { RankMedalCrest } from '../components/ranks/RankMedalCrest';
import { RankShowcaseGallery } from '../components/ranks/RankShowcaseGallery';
import { useAuth } from '../contexts/AuthContext';
import { useAppearance } from '../contexts/AppearanceContext';
import type { CertificatePeriodType, PageRoute, ProjectItem, UserProfile } from '../types';

interface LeaderboardPageProps {
  approvedProjects: ProjectItem[];
  onOpenProfile: (uid: string) => void;
  onNavigate?: (route: PageRoute) => void;
}

interface RankedMember {
  profile: UserProfile;
  xp: number;
  tasksDone: number;
  answers: number;
  projectsCount: number;
  achievements: string[];
}

export function LeaderboardPage({ approvedProjects, onOpenProfile, onNavigate }: LeaderboardPageProps) {
  const { profile: currentProfile } = useAuth();
  const { getRoleForUid } = useAppearance();
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [rankDir, setRankDir] = useState<Record<string, RankDirectoryEntry>>({});
  const [showMedalLadder, setShowMedalLadder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<CertificatePeriodType>('overall');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [list, dir] = await Promise.all([
          fetchLeaderboardUsers(),
          fetchRankDirectory(),
        ]);
        if (active) {
          setMembers(list);
          setRankDir(dir);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const ranked = useMemo<RankedMember[]>(() => {
    const projectCounts: Record<string, number> = {};
    approvedProjects.forEach((p) => {
      if (p.ownerId && p.ownerId !== 'sample_owner') {
        projectCounts[p.ownerId] = (projectCounts[p.ownerId] || 0) + 1;
      }
    });

    return members
      .map((m) => {
        const projectsCount = projectCounts[m.uid] || 0;
        const tasksDone = m.completedTasksCount || 0;
        const answers = m.answersCount || 0;
        const xp = (m.xpTotal || 0) + projectsCount * 50;
        const achievements: string[] = [];
        if (projectsCount >= 1) achievements.push('Builder');
        if (projectsCount >= 3) achievements.push('Prolific Maker');
        if (answers >= 1) achievements.push('Mentor');
        if (tasksDone >= 5) achievements.push('Consistent');
        if (xp >= 200) achievements.push('Pathfinder');
        return { profile: m, xp, tasksDone, answers, projectsCount, achievements };
      })
      .sort((a, b) => b.xp - a.xp || b.projectsCount - a.projectsCount);
  }, [members, approvedProjects]);

  const top5 = ranked.slice(0, 5);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div className="max-w-2xl">
          <TricolorDivider className="w-20 mb-4 rounded-full" />
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FF9933] mb-2">
            Community Rankings · Top 5 Certified
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-[#F8FAFC]">
            Campus Innovators Leaderboard
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8]">
            Rank 1–5 innovators earn official NAVARAS certificates with QR verification snapshots approved by administrators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-1">
            {CERT_PERIODS.map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  period === p.id
                    ? 'bg-[#080B16] dark:bg-[#FF9933] text-white dark:text-[#080B16]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#080B16] dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowMedalLadder((s) => !s)}
            className="btn-mission-cyan px-4 py-2 text-xs"
          >
            <Trophy className="w-4 h-4" />
            {showMedalLadder ? 'Hide Rank Medals' : 'All 10 Rank Medals'}
          </button>
          {onNavigate && (
            <button
              onClick={() => onNavigate('/certificates')}
              className="btn-navaras btn-navaras-outline px-4 py-2 text-xs text-[#000080] dark:text-[#FF9933]"
            >
              <Award className="w-4 h-4" />
              My Certificates
            </button>
          )}
        </div>
      </div>

      {showMedalLadder && (
        <div className="rounded-3xl border border-white/15 bg-[#070D1E]/95 p-6 sm:p-8 shadow-2xl">
          <RankShowcaseGallery
            currentXp={currentProfile?.xpTotal || 0}
            currentTierId={computeRankFromXp(currentProfile?.xpTotal || 0).tierId}
            compact
          />
        </div>
      )}

      {/* Top 5 Certificate Podium */}
      {top5.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {top5.map((row, idx) => {
            const rank = idx + 1;
            const accent =
              rank === 1
                ? 'border-t-[#FF9933]'
                : rank === 2
                ? 'border-t-[#000080]'
                : rank === 3
                ? 'border-t-[#138808]'
                : 'border-t-slate-400';
            const serverEntry = rankDir[row.profile.uid];
            const computed = computeRankFromXp(Math.max(row.xp, serverEntry?.totalXp || 0));
            return (
              <button
                key={row.profile.uid}
                onClick={() => onOpenProfile(row.profile.uid)}
                className={`navaras-card-interactive text-center rounded-2xl border border-white/75 dark:border-slate-700/70 border-t-4 ${accent} navaras-flag-card p-4 hover:border-[#FF9933]/75 shadow-lg flex flex-col items-center gap-2`}
              >
                <div className="w-full flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#000080] dark:text-[#FF9933]">
                    #{rank}
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#080B16] dark:text-white">
                    {row.xp.toLocaleString()} XP
                  </span>
                </div>
                <RankMedalCrest
                  tierId={serverEntry?.tierId || computed.tierId}
                  divisionLabel={serverEntry?.divisionLabel || computed.divisionLabel}
                  stars={serverEntry?.stars || computed.stars}
                  size="md"
                  floating={rank <= 3}
                  interactive
                />
                <div className="w-full min-w-0">
                  <p className="text-sm font-bold text-[#080B16] dark:text-white truncate">
                    {row.profile.displayName}
                  </p>
                  <p className="text-[11px] font-semibold text-[#000080] dark:text-[#06B6D4] truncate">
                    {computed.displayTitle} · {computed.starsDisplay}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {row.profile.branch || row.profile.department || 'All Branches'}
                  </p>
                </div>
                <p className="text-[10px] font-semibold text-[#138808] dark:text-emerald-400 line-clamp-1">
                  {RANK_TITLES[rank]}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Achievement Rules */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Trophy, label: 'Approved Project', value: '+50 XP', detail: 'Ship to the Showcase' },
          { icon: MessageSquare, label: 'Helpful Answer', value: '+10 XP', detail: 'Reply in Ask Seniors' },
          { icon: CheckCircle2, label: 'Task Completed', value: '15–100 XP', detail: 'Close a milestone' },
          { icon: Award, label: 'Top 5 Certificate', value: 'QR Verified', detail: 'Admin-approved snapshots' },
        ].map((rule) => {
          const Icon = rule.icon;
          return (
            <div
              key={rule.label}
              className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-5 shadow-lg"
            >
              <Icon className="w-5 h-5 text-[#FF9933] mb-3" />
              <p className="font-mono tabular-nums text-lg font-bold text-[#080B16] dark:text-white">
                {rule.value}
              </p>
              <p className="text-xs font-semibold text-[#080B16] dark:text-slate-200 mt-0.5">
                {rule.label}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">{rule.detail}</p>
            </div>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#0D1326]/60"
            />
          ))}
        </div>
      ) : ranked.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-12 text-center">
          <Flame className="w-8 h-8 mx-auto text-slate-400 mb-3" />
          <p className="text-base font-semibold text-[#080B16] dark:text-white mb-1">
            No public rankings yet
          </p>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Sign in, keep your profile public in Student Dashboard settings, and complete tasks, answers, or projects to appear on the board.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold capitalize">{period} Standing</span>
            <span>{period === 'overall' ? 'Cumulative verified XP + shipped projects' : 'Cycle snapshots issued by admins'}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080B16]/60 text-xs text-slate-500 dark:text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Rank</th>
                  <th className="px-5 py-3.5 font-medium">Innovator</th>
                  <th className="px-5 py-3.5 font-medium">Projects</th>
                  <th className="px-5 py-3.5 font-medium">Answers</th>
                  <th className="px-5 py-3.5 font-medium">Tasks</th>
                  <th className="px-5 py-3.5 font-medium">Recognition</th>
                  <th className="px-5 py-3.5 font-medium text-right">Total XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {ranked.map((row, idx) => {
                  const serverEntry = rankDir[row.profile.uid];
                  const computed = computeRankFromXp(Math.max(row.xp, serverEntry?.totalXp || 0));
                  return (
                  <tr
                    key={row.profile.uid}
                    onClick={() => onOpenProfile(row.profile.uid)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#161F38]/60 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-mono tabular-nums font-bold text-[#080B16] dark:text-white">
                      #{idx + 1}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <RankMedalCrest
                          tierId={serverEntry?.tierId || computed.tierId}
                          divisionLabel={serverEntry?.divisionLabel || computed.divisionLabel}
                          stars={serverEntry?.stars || computed.stars}
                          size="sm"
                          interactive={false}
                        />
                        {row.profile.photoDataUrl ? (
                          <img
                            src={row.profile.photoDataUrl}
                            alt={row.profile.displayName}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div
                            className={`h-9 w-9 rounded-xl bg-gradient-to-br ${getAvatarGradient(
                              row.profile.avatarColor
                            )} flex items-center justify-center text-xs font-bold text-white shrink-0`}
                          >
                            {row.profile.initials || getInitials(row.profile.displayName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-[#080B16] dark:text-white truncate">
                              {row.profile.displayName}
                            </p>
                            <RoleBadge roleKey={getRoleForUid(row.profile.uid)} compact />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-[#94A3B8] truncate">
                            {computed.displayTitle} · {row.profile.branch || row.profile.department || 'Campus Innovator'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.projectsCount}
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.answers}
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.tasksDone}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-[#94A3B8]">
                      {idx < 5
                        ? RANK_TITLES[idx + 1]
                        : row.achievements.length > 0
                        ? row.achievements.join(' · ')
                        : 'Rising Member'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-bold text-[#000080] dark:text-[#FF9933]">
                      {row.xp}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

