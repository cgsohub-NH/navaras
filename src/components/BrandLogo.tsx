interface BrandLogoProps {
  size?: number;
  /** Optional subtitle shown strictly inside Footer/Hero lockups (never inside the top header bar). */
  subtitle?: string;
}

/**
 * Professional NAVARAS brand identity emblem:
 * Geometric architectural N monogram inside a deep navy shield framed by
 * respectful Indian Tricolor accents (Saffron #FF9933, White #FFFFFF, India Green #138808)
 * and a refined 8-spoke Ashoka-inspired node.
 */
export function BrandLogo({ size = 30, subtitle }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none group">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-300 ease-out group-hover:scale-105"
      >
        <defs>
          <linearGradient id="nvRingGrad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF9933" />
            <stop offset="50%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#138808" />
          </linearGradient>
          <linearGradient id="nvStrokeGrad" x1="12" y1="10" x2="29" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF9933" />
            <stop offset="52%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#22C55E" />
          </linearGradient>
        </defs>

        {/* Deep Navy Rounded Emblem Shield */}
        <rect width="40" height="40" rx="11" fill="#080B16" />
        {/* Crisp Tricolor Perimeter Frame */}
        <rect
          x="1.25"
          y="1.25"
          width="37.5"
          height="37.5"
          rx="9.75"
          stroke="url(#nvRingGrad)"
          strokeWidth="1.8"
          strokeOpacity="0.92"
        />

        {/* Architectural subtle inner chakra arc */}
        <circle cx="20" cy="20" r="14.5" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" />

        {/* Dynamic Geometric N Monogram */}
        <path
          d="M11.5 28.5V11.5L22.5 28.5V11.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Ascending Innovation Slash */}
        <path
          d="M28.5 11.5L22.5 28.5"
          stroke="url(#nvStrokeGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Saffron Apex Node (Unity & Spark of Idea) */}
        <circle cx="28.5" cy="11.5" r="2.6" fill="#FF9933" />
        <circle cx="28.5" cy="11.5" r="1" fill="#080B16" />
      </svg>

      {subtitle ? (
        <span className="flex flex-col leading-none text-left">
          <span className="font-display text-[17px] font-extrabold tracking-[0.12em] text-[#080B16] dark:text-[#F8FAFC]">
            NAVARAS
          </span>
          <span className="mt-0.5 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#FF8C1A] dark:text-[#FF9933]">
            {subtitle}
          </span>
        </span>
      ) : (
        <span className="font-display text-[18px] font-extrabold tracking-[0.11em] text-[#080B16] dark:text-[#F8FAFC]">
          NAVARAS
        </span>
      )}
    </span>
  );
}
