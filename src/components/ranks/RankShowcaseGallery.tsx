import { useState } from 'react';
import { Eye, Lock } from 'lucide-react';
import { RANK_TIERS, type RankTierDefinition, type RankTierId } from '../../lib/rankSystem';
import { RankMedalCrest } from './RankMedalCrest';
import { RankUpRevealModal } from './RankUpRevealModal';

interface RankShowcaseGalleryProps {
  currentXp?: number;
  currentTierId?: RankTierId;
  compact?: boolean;
}

export function RankShowcaseGallery({
  currentXp = 0,
  currentTierId,
  compact = false,
}: RankShowcaseGalleryProps) {
  const [previewTier, setPreviewTier] = useState<RankTierDefinition | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#06B6D4]">
            NAVARAS Ranking System
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
            10 Unique 3D Rank Medals
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Every tier carries a distinct sculpted metallic silhouette, star emblem, and lighting aura. Hover to tilt in 3D or select any medal to inspect its unlock animation.
          </p>
        </div>
        <p className="text-xs font-mono tabular-nums text-slate-300">
          Your verified XP: <strong className="text-[#FF9933]">{currentXp.toLocaleString('en-IN')} XP</strong>
        </p>
      </div>

      <div
        className={`grid gap-4 ${
          compact
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'
        }`}
      >
        {RANK_TIERS.map((tier) => {
          const unlocked = currentXp >= tier.minXp;
          const isCurrent = currentTierId === tier.id;
          return (
            <button
              key={tier.id}
              type="button"
              onClick={() => setPreviewTier(tier)}
              className="group relative rounded-2xl border p-4 text-center flex flex-col items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-1 bg-[#0A1124]/90 backdrop-blur-xl"
              style={{
                borderColor: isCurrent
                  ? tier.borderColor
                  : unlocked
                  ? 'rgba(255,255,255,0.16)'
                  : 'rgba(255,255,255,0.08)',
                boxShadow: isCurrent
                  ? `0 0 32px -10px ${tier.glowColor}, inset 0 1px 0 rgba(255,255,255,0.16)`
                  : '0 14px 32px -18px rgba(0,0,0,0.65)',
              }}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                <span>Tier {tier.order}</span>
                {isCurrent ? (
                  <span style={{ color: tier.textColor }} className="font-semibold font-sans">
                    Current
                  </span>
                ) : unlocked ? (
                  <span className="text-emerald-400 font-semibold font-sans">Unlocked</span>
                ) : (
                  <Lock className="w-3 h-3 text-slate-500" />
                )}
              </div>

              <div className={unlocked || isCurrent ? 'py-1' : 'py-1 opacity-75 group-hover:opacity-100 transition-opacity'}>
                <RankMedalCrest
                  tierId={tier.id}
                  divisionLabel={tier.divisions[tier.divisions.length - 1] || tier.starsLabel}
                  stars={tier.baseStars}
                  size="md"
                  floating={isCurrent || tier.isLegendary}
                  interactive
                  particles={unlocked || tier.isLegendary}
                />
              </div>

              <div className="space-y-0.5 w-full">
                <p className="text-sm font-bold truncate" style={{ color: tier.textColor }}>
                  {tier.name}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-300">
                  {tier.starsLabel}
                </p>
                <p className="text-[10px] font-mono tabular-nums text-slate-400">
                  {tier.maxXp === null
                    ? `${tier.minXp.toLocaleString('en-IN')}+ XP`
                    : `${tier.minXp.toLocaleString('en-IN')} XP`}
                </p>
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#06B6D4] opacity-80 group-hover:opacity-100">
                <Eye className="w-3 h-3" /> Preview 3D
              </span>
            </button>
          );
        })}
      </div>

      {previewTier && (
        <RankUpRevealModal
          tierId={previewTier.id}
          divisionLabel={previewTier.divisions[previewTier.divisions.length - 1] || previewTier.starsLabel}
          stars={previewTier.baseStars}
          mode="preview"
          onClose={() => setPreviewTier(null)}
        />
      )}
    </div>
  );
}
