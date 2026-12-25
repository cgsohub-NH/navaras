import { useEffect } from 'react';
import { Award, X } from 'lucide-react';
import { getRankTierById, type RankTierId } from '../../lib/rankSystem';
import { RankMedalCrest } from './RankMedalCrest';

interface RankUpRevealModalProps {
  tierId: RankTierId;
  divisionLabel?: string;
  stars?: number;
  mode?: 'unlock' | 'preview';
  xpValue?: number;
  onClose: () => void;
}

export function RankUpRevealModal({
  tierId,
  divisionLabel,
  stars,
  mode = 'unlock',
  xpValue,
  onClose,
}: RankUpRevealModalProps) {
  const tier = getRankTierById(tierId);
  const isGrand = tier.id === 'grand_master';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const burstParticles = Array.from({ length: isGrand ? 24 : 12 }, (_, i) => {
    const angle = (i * 360) / (isGrand ? 24 : 12);
    const rad = (angle * Math.PI) / 180;
    const dist = 110 + (i % 3) * 32;
    return {
      id: i,
      dx: Math.round(Math.cos(rad) * dist),
      dy: Math.round(Math.sin(rad) * dist),
      delay: ((i * 0.14) % 1.4).toFixed(2),
      size: i % 3 === 0 ? 5 : 3,
      color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? tier.primaryColor : '#FDE047',
    };
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040711]/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${tier.name} rank medal`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border bg-gradient-to-b from-[#0E1733] via-[#090F22] to-[#060914] p-7 sm:p-8 text-center shadow-2xl overflow-hidden"
        style={{
          borderColor: tier.borderColor,
          boxShadow: `0 0 80px -12px ${tier.glowColor}, 0 28px 60px -18px rgba(0,0,0,0.85)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          className="btn-icon absolute right-4 top-4 h-9 w-9 z-20"
          aria-label="Close medal showcase"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Radial celebration halo */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-80 w-80 rounded-full blur-3xl opacity-55"
          style={{ background: tier.glowColor }}
          aria-hidden="true"
        />

        {/* Expanding energy rings */}
        <div className="relative flex items-center justify-center my-4 h-60">
          <div
            className="medal-reveal-ring pointer-events-none absolute h-44 w-44 rounded-full border-2"
            style={{ borderColor: tier.primaryColor }}
            aria-hidden="true"
          />
          {isGrand && (
            <div
              className="medal-reveal-ring pointer-events-none absolute h-44 w-44 rounded-full border"
              style={{ borderColor: '#FEF08A', animationDelay: '0.8s' }}
              aria-hidden="true"
            />
          )}

          {/* Burst particles */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            {burstParticles.map((p) => (
              <span
                key={p.id}
                className="medal-particle-dot absolute rounded-full"
                style={{
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  boxShadow: `0 0 10px ${p.color}`,
                  ['--p-dx' as string]: `${p.dx}px`,
                  ['--p-dy' as string]: `${p.dy}px`,
                  ['--p-delay' as string]: `${p.delay}s`,
                  ['--p-dur' as string]: `${isGrand ? '2.2s' : '2.6s'}`,
                }}
              />
            ))}
          </div>

          <div className="medal-reveal-pop relative z-10">
            <RankMedalCrest
              tierId={tier.id}
              divisionLabel={divisionLabel || tier.divisions[tier.divisions.length - 1] || tier.starsLabel}
              stars={stars ?? tier.baseStars}
              size="xl"
              floating
              interactive
              particles={false}
            />
          </div>
        </div>

        <div className="relative z-10 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: tier.textColor }}>
            {mode === 'unlock'
              ? isGrand
                ? 'Legendary Rank Unlocked'
                : 'Rank Up Achieved'
              : `Rank Tier ${tier.order} of 10 · 3D Preview`}
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white">
            {tier.name}
            {tier.divisions.length > 0 && divisionLabel ? ` ${divisionLabel}` : ''}
          </h2>
          <p className="text-xs font-mono tabular-nums text-slate-300">
            {stars ?? tier.baseStars} Stars · {tier.material} ·{' '}
            {tier.maxXp === null ? `${tier.minXp.toLocaleString('en-IN')}+ XP` : `${tier.minXp.toLocaleString('en-IN')}–${tier.maxXp - 1} XP`}
          </p>
          <p className="text-sm text-slate-300 max-w-sm mx-auto leading-relaxed pt-1">
            {tier.tagline}
          </p>

          {typeof xpValue === 'number' && mode === 'unlock' && (
            <p className="pt-2 text-xs font-mono tabular-nums text-emerald-300 inline-flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              Verified at {xpValue.toLocaleString('en-IN')} XP
            </p>
          )}
        </div>

        <div className="relative z-10 mt-6 flex items-center justify-center gap-3">
          <button type="button" onClick={onClose} className="btn-primary px-7 py-2.5 text-sm">
            {mode === 'unlock' ? 'Claim & Continue' : 'Close Preview'}
          </button>
        </div>
      </div>
    </div>
  );
}
