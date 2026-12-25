interface TricolorWaveBgProps {
  visible?: boolean;
  intensity?: 'subtle' | 'balanced' | 'vivid';
  className?: string;
  showParticles?: boolean;
}

/**
 * Subtle flowing Indian tricolor ambient gradient waves and drifting particles.
 * Automatically honors prefers-reduced-motion.
 */
export function TricolorWaveBg({
  visible = true,
  intensity = 'balanced',
  className = '',
  showParticles = true,
}: TricolorWaveBgProps) {
  if (!visible) return null;

  const opacityClass =
    intensity === 'subtle'
      ? 'opacity-[0.12] dark:opacity-[0.15]'
      : intensity === 'vivid'
      ? 'opacity-[0.28] dark:opacity-[0.30]'
      : 'opacity-[0.19] dark:opacity-[0.22]';

  const particles = [
    { top: '18%', left: '12%', color: '#FF9933', delay: '0s', size: 4 },
    { top: '34%', left: '84%', color: '#138808', delay: '1.2s', size: 5 },
    { top: '62%', left: '18%', color: '#FFFFFF', delay: '2.4s', size: 3 },
    { top: '76%', left: '72%', color: '#138808', delay: '0.8s', size: 4 },
    { top: '26%', left: '54%', color: '#FF9933', delay: '3.1s', size: 3 },
    { top: '82%', left: '40%', color: '#FFFFFF', delay: '1.9s', size: 4 },
  ];

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Flowing saffron band */}
      <div
        className={`tricolor-wave-layer absolute -top-24 -left-16 h-[380px] w-[62%] rounded-full blur-[120px] ${opacityClass}`}
        style={{ background: 'radial-gradient(ellipse, #FF9933 0%, transparent 72%)' }}
      />
      {/* Gentle central white glow */}
      <div
        className={`tricolor-wave-layer absolute top-1/3 left-1/4 h-[280px] w-[50%] rounded-full blur-[130px] opacity-[0.06] dark:opacity-[0.09]`}
        style={{
          background: 'radial-gradient(ellipse, #FFFFFF 0%, transparent 70%)',
          animationDelay: '-6s',
        }}
      />
      {/* Flowing green band */}
      <div
        className={`tricolor-wave-layer absolute -bottom-24 -right-16 h-[380px] w-[62%] rounded-full blur-[120px] ${opacityClass}`}
        style={{
          background: 'radial-gradient(ellipse, #138808 0%, transparent 72%)',
          animationDelay: '-11s',
        }}
      />

      {showParticles &&
        particles.map((p, i) => (
          <span
            key={i}
            className="tricolor-particle absolute rounded-full"
            style={{
              top: p.top,
              left: p.left,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              animationDelay: p.delay,
            }}
          />
        ))}
    </div>
  );
}
