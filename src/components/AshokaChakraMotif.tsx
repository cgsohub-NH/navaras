interface AshokaChakraMotifProps {
  size?: number;
  className?: string;
  color?: string;
  opacity?: number;
  spin?: boolean;
}

/**
 * Symmetrical 24-spoke Ashoka Chakra-inspired vector motif.
 * Strictly proportioned with 24 evenly spaced spokes (15° apart).
 */
export function AshokaChakraMotif({
  size = 240,
  className = '',
  color = 'currentColor',
  opacity,
  spin = false,
}: AshokaChakraMotifProps) {
  const spokes = Array.from({ length: 24 }, (_, i) => i * 15);
  const rimDots = Array.from({ length: 24 }, (_, i) => i * 15 + 7.5);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      opacity={opacity}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${spin ? 'chakra-slow-spin' : ''} ${className}`}
    >
      {/* Outer Rim */}
      <circle cx="100" cy="100" r="90" stroke={color} strokeWidth="6" />
      <circle cx="100" cy="100" r="81" stroke={color} strokeWidth="1.2" opacity="0.65" />

      {/* Center Hub */}
      <circle cx="100" cy="100" r="16" stroke={color} strokeWidth="2.5" />
      <circle cx="100" cy="100" r="9" fill={color} />

      {/* 24 Symmetrical Tapered Spokes */}
      {spokes.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 100 100)`}>
          <path
            d="M100 84 L97.8 48 L100 19 L102.2 48 Z"
            fill={color}
          />
        </g>
      ))}

      {/* 24 Inner Rim Semicircular Beads */}
      {rimDots.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 100 100)`}>
          <circle cx="100" cy="15.5" r="2.2" fill={color} />
        </g>
      ))}
    </svg>
  );
}
