import { useState } from 'react';
import { Award, ShieldCheck, Star, Trophy } from 'lucide-react';
import { getAvatarGradient, getInitials } from '../../lib/constants';
import { computeRankFromXp, getRankTierById, type ComputedRankProfile } from '../../lib/rankSystem';
import { RoleBadge } from '../RoleBadge';
import { RankMedalCrest } from './RankMedalCrest';
import { RankUpRevealModal } from './RankUpRevealModal';

interface RankProfileCardProps {
  displayName: string;
  photoDataUrl?: string;
  initials?: string;
  avatarColor?: string;
  college?: string;
  branch?: string;
  yearOfStudy?: string;
  roleKey?: string;
  memberId?: string;
  totalXp: number;
  completedTasks: number;
  projectsCount: number;
  competitionWins: number;
  currentStreak?: number;
  serverVerified?: boolean;
  rankOverride?: ComputedRankProfile | null;
  onViewMedals?: () => void;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
}

export function RankProfileCard({
  displayName,
  photoDataUrl,
  initials,
  avatarColor,
  college,
  branch,
  yearOfStudy,
  roleKey,
  memberId,
  totalXp,
  completedTasks,
  projectsCount,
  competitionWins,
  currentStreak = 0,
  serverVerified = false,
  rankOverride,
  onViewMedals,
  onPrimaryAction,
  primaryActionLabel,
}: RankProfileCardProps) {
  const [inspectOpen, setInspectOpen] = useState(false);
  const rank = rankOverride || computeRankFromXp(totalXp);
  const tier = getRankTierById(rank.tierId);
  const nextTier = rank.nextRankTierId ? getRankTierById(rank.nextRankTierId) : null;

  return (
    <section
      className="rank-profile-glass relative rounded-3xl p-6 sm:p-8 lg:p-10 text-white overflow-hidden"
      style={{
        borderColor: tier.borderColor,
        boxShadow: `0 28px 68px -22px rgba(0,0,0,0.75), 0 0 60px -28px ${tier.glowColor}`,
      }}
    >
      {/* Subtle aura washes aligned to current rank palette */}
      <div
        className="pointer-events-none absolute -top-28 -right-24 h-72 w-72 rounded-full blur-3xl opacity-30"
        style={{ background: tier.glowColor }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full blur-3xl opacity-20"
        style={{ background: 'rgba(6, 182, 212, 0.55)' }}
        aria-hidden="true"
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left/Centerpiece: Large 3D Rank Medal */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center text-center">
          <RankMedalCrest
            tierId={rank.tierId}
            divisionLabel={rank.divisionLabel}
            stars={rank.stars}
            size="lg"
            floating
            interactive
            particles
            onClick={() => setInspectOpen(true)}
          />
          <div className="mt-3 space-y-0.5">
            <p className="text-lg font-extrabold tracking-tight" style={{ color: tier.textColor }}>
              {rank.displayTitle}
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-300 inline-flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-[#FDE047] fill-[#FDE047]" />
              {rank.starsDisplay}
            </p>
            <button
              type="button"
              onClick={() => setInspectOpen(true)}
              className="block mx-auto mt-1 text-[11px] font-medium text-[#06B6D4] hover:text-cyan-200 transition-colors"
            >
              Inspect Medal in 3D
            </button>
          </div>
        </div>

        {/* Right: Student Identity, Metrics & Next Rank Unlock Progress */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {photoDataUrl ? (
              <img
                src={photoDataUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover shrink-0 border-2"
                style={{ borderColor: tier.borderColor }}
              />
            ) : (
              <div
                className={`h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-gradient-to-br ${getAvatarGradient(
                  avatarColor
                )} flex items-center justify-center text-2xl font-bold text-white shrink-0 border`}
                style={{ borderColor: tier.borderColor }}
              >
                {initials || getInitials(displayName)}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white truncate">
                  {displayName}
                </h2>
                {roleKey && <RoleBadge roleKey={roleKey} compact />}
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                {[college || 'Independent / Campus', branch, yearOfStudy]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                {memberId && <span className="font-mono text-[#FF9933]">ID: {memberId}</span>}
                {serverVerified && (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> Server-verified rank
                  </span>
                )}
                {currentStreak > 0 && (
                  <span className="font-mono tabular-nums text-amber-300">
                    {currentStreak}d streak
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Clean Hairline KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-white/10">
            <div>
              <p className="text-[11px] text-slate-400">Total XP</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#FF9933] mt-0.5">
                {totalXp.toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Completed Tasks</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#06B6D4] mt-0.5">
                {completedTasks.toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Projects</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white mt-0.5">
                {projectsCount.toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Competition Wins</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-purple-300 mt-0.5 inline-flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#FDE047]" />
                {competitionWins.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Rank Progress Bar & Next Rank Unlock */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">
                {nextTier
                  ? `Next Rank: ${nextTier.name} (${nextTier.starsLabel})`
                  : 'Maximum Rank Achieved · Grand Master'}
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                {nextTier
                  ? `${rank.xpToNext.toLocaleString('en-IN')} XP needed · ${rank.progressPct}%`
                  : '100% Mastery'}
              </span>
            </div>

            <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full mission-xp-fill"
                style={{
                  width: '100%',
                  transform: `scaleX(${Math.max(0.03, rank.progressPct / 100)})`,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-400">
                Earn Your Rank. Prove Your Skills. Become an Innovator.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {onViewMedals && (
                  <button type="button" onClick={onViewMedals} className="btn-secondary px-4 py-1.5 text-xs">
                    <Award className="w-3.5 h-3.5 text-[#FDE047]" />
                    All 10 Medals
                  </button>
                )}
                {onPrimaryAction && primaryActionLabel && (
                  <button type="button" onClick={onPrimaryAction} className="btn-mission-cyan px-4 py-1.5 text-xs">
                    {primaryActionLabel}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {inspectOpen && (
        <RankUpRevealModal
          tierId={rank.tierId}
          divisionLabel={rank.divisionLabel}
          stars={rank.stars}
          mode="preview"
          onClose={() => setInspectOpen(false)}
        />
      )}
    </section>
  );
}
