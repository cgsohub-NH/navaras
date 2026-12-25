import { useId, useMemo, useState, type MouseEvent } from 'react';
import { getRankTierById, type RankTierId } from '../../lib/rankSystem';

export type MedalSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface RankMedalCrestProps {
  tierId: RankTierId;
  divisionLabel?: string;
  stars?: number;
  size?: MedalSize;
  showLabel?: boolean;
  interactive?: boolean;
  floating?: boolean;
  particles?: boolean;
  className?: string;
  onClick?: () => void;
}

const SIZE_PX: Record<MedalSize, number> = {
  xs: 28,
  sm: 44,
  md: 96,
  lg: 168,
  xl: 224,
};

function starPoints(cx: number, cy: number, outer: number, inner: number, points = 5): string {
  const arr: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    arr.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return arr.join(' ');
}

function buildParticleSeeds(count: number, tierOrder: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i * 360) / Math.max(1, count) + tierOrder * 19) * (Math.PI / 180);
    const radius = 34 + (i % 3) * 8;
    const left = 50 + Math.cos(angle) * radius;
    const top = 50 + Math.sin(angle) * radius;
    const dx = Math.round(Math.cos(angle) * (16 + (i % 3) * 6));
    const dy = Math.round(Math.sin(angle) * (18 + (i % 2) * 8) - 10);
    const delay = ((i * 0.37) % 2.4).toFixed(2);
    const dur = (2.1 + (i % 4) * 0.45).toFixed(2);
    const size = i % 3 === 0 ? 4 : 2.5;
    return { i, left, top, dx, dy, delay, dur, size };
  });
}

function MedalGeometry({
  tierId,
  uid,
  displayText,
  stars,
}: {
  tierId: RankTierId;
  uid: string;
  displayText: string;
  stars?: number;
}) {
  const id = (name: string) => `${uid}_${name}`;

  switch (tierId) {
    /* 1. BRONZE — Sharp geometric copper shield, deep bronze gradients, riveted bevel */
    case 'bronze':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('rim')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5B98A" />
              <stop offset="40%" stopColor="#B86B35" />
              <stop offset="75%" stopColor="#6E3514" />
              <stop offset="100%" stopColor="#D98B4E" />
            </linearGradient>
            <linearGradient id={id('faceL')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9A5428" />
              <stop offset="100%" stopColor="#3B1A08" />
            </linearGradient>
            <linearGradient id={id('faceR')} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C97C42" />
              <stop offset="100%" stopColor="#4F240D" />
            </linearGradient>
            <radialGradient id={id('core')} cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Back drop shadow shield */}
          <polygon points="100,17 166,46 154,132 100,185 46,132 34,46" fill="#1C0C04" opacity="0.65" transform="translate(0,5)" />
          {/* Outer copper forged rim */}
          <polygon points="100,16 168,46 156,132 100,184 44,132 32,46" fill={`url(#${id('rim')})`} stroke="#FFE0C2" strokeWidth="1.2" strokeOpacity="0.65" />
          {/* Chamfered side bolts */}
          <circle cx="44" cy="54" r="3" fill="#FDE68A" opacity="0.85" />
          <circle cx="156" cy="54" r="3" fill="#FDE68A" opacity="0.85" />
          <circle cx="54" cy="126" r="2.6" fill="#F59E0B" opacity="0.7" />
          <circle cx="146" cy="126" r="2.6" fill="#F59E0B" opacity="0.7" />
          {/* Split-bevel 3D inner shield */}
          <polygon points="100,28 100,170 55,126 44,53" fill={`url(#${id('faceL')})`} />
          <polygon points="100,28 156,53 145,126 100,170" fill={`url(#${id('faceR')})`} />
          <polygon points="100,28 156,53 145,126 100,170 55,126 44,53" fill={`url(#${id('core')})`} />
          {/* Center chevron ridge */}
          <polygon points="100,48 124,70 116,78 100,63 84,78 76,70" fill="#FDBA74" opacity="0.92" />
          <polygon points="100,68 118,86 112,92 100,80 88,92 82,86" fill="#EA580C" opacity="0.85" />
          {/* Division emblem plate */}
          <polygon points="74,104 126,104 120,136 100,148 80,136" fill="#2A1206" stroke="#F5B98A" strokeWidth="1.5" />
          <text x="100" y="131" textAnchor="middle" fill="#FFEDD5" fontSize="22" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
            {displayText || 'I'}
          </text>
          {/* Top apex glint */}
          <polygon points="100,16 108,34 100,40 92,34" fill="#FFF7ED" opacity="0.85" />
        </svg>
      );

    /* 2. SILVER — Multi-layer polished chrome hexagonal kite shield, white-blue reflections */
    case 'silver':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('chrome')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="28%" stopColor="#CBD5E1" />
              <stop offset="55%" stopColor="#64748B" />
              <stop offset="80%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id={id('plateL')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="50%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
            <linearGradient id={id('plateR')} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="55%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id={id('ice')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          {/* Side layered shoulder fins */}
          <polygon points="36,52 14,72 28,118 46,108" fill={`url(#${id('chrome')})`} opacity="0.85" />
          <polygon points="164,52 186,72 172,118 154,108" fill={`url(#${id('chrome')})`} opacity="0.85" />
          {/* Outer chrome shield */}
          <polygon points="100,12 166,42 162,126 100,186 38,126 34,42" fill={`url(#${id('chrome')})`} stroke="#FFFFFF" strokeWidth="1.4" />
          {/* Recessed bevel layer */}
          <polygon points="100,24 153,49 150,120 100,172 50,120 47,49" fill="#0F172A" />
          {/* Faceted reflective center */}
          <polygon points="100,32 100,162 56,116 54,54" fill={`url(#${id('plateL')})`} />
          <polygon points="100,32 146,54 144,116 100,162" fill={`url(#${id('plateR')})`} />
          {/* White-blue specular cross blades */}
          <polygon points="100,32 114,74 100,88 86,74" fill={`url(#${id('ice')})`} opacity="0.92" />
          <polygon points="56,74 100,88 86,98 58,88" fill="#E0F2FE" opacity="0.55" />
          <polygon points="144,74 100,88 114,98 142,88" fill="#FFFFFF" opacity="0.7" />
          {/* Division crest */}
          <polygon points="100,98 130,114 124,140 100,152 76,140 70,114" fill="#0B132B" stroke="#E0F2FE" strokeWidth="1.6" />
          <text x="100" y="133" textAnchor="middle" fill="#F8FAFC" fontSize="22" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
            {displayText || 'I'}
          </text>
          {/* Floating top crest spark */}
          <polygon className="medal-star-glint" points={starPoints(100, 14, 7, 2.8, 4)} fill="#E0F2FE" />
        </svg>
      );

    /* 3. GOLD — Layered royal golden wings, octagonal emblem, glowing golden star */
    case 'gold':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="35%" stopColor="#F59E0B" />
              <stop offset="70%" stopColor="#B45309" />
              <stop offset="100%" stopColor="#FDE047" />
            </linearGradient>
            <linearGradient id={id('goldWing')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
            <radialGradient id={id('goldCore')} cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="60%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#451A03" />
            </radialGradient>
          </defs>
          {/* Layered golden wings (Left) */}
          <g>
            <path d="M62,76 L10,44 L22,74 L58,92 Z" fill={`url(#${id('goldWing')})`} stroke="#FEF3C7" strokeWidth="0.9" />
            <path d="M58,94 L14,82 L28,108 L56,112 Z" fill={`url(#${id('gold')})`} stroke="#FEF3C7" strokeWidth="0.8" />
            <path d="M60,114 L26,116 L40,136 L64,128 Z" fill="#B45309" stroke="#FCD34D" strokeWidth="0.7" />
          </g>
          {/* Layered golden wings (Right) */}
          <g>
            <path d="M138,76 L190,44 L178,74 L142,92 Z" fill={`url(#${id('goldWing')})`} stroke="#FEF3C7" strokeWidth="0.9" />
            <path d="M142,94 L186,82 L172,108 L144,112 Z" fill={`url(#${id('gold')})`} stroke="#FEF3C7" strokeWidth="0.8" />
            <path d="M140,114 L174,116 L160,136 L136,128 Z" fill="#B45309" stroke="#FCD34D" strokeWidth="0.7" />
          </g>
          {/* Octagonal royal gold shield */}
          <polygon points="100,18 140,34 156,74 146,138 100,180 54,138 44,74 60,34" fill={`url(#${id('gold')})`} stroke="#FFFBEB" strokeWidth="1.6" />
          <polygon points="100,30 132,43 144,76 135,130 100,164 65,130 56,76 68,43" fill={`url(#${id('goldCore')})`} stroke="#FDE68A" strokeWidth="1" />
          {/* Raised 3D golden star in center */}
          <polygon points={starPoints(100, 82, 29, 12, 5)} fill="#FEF9C3" stroke="#92400E" strokeWidth="1.3" />
          <polygon className="medal-star-glint" points={starPoints(100, 82, 18, 7, 5)} fill="#FFFFFF" opacity="0.85" />
          {/* Division bottom ribbon */}
          <polygon points="68,128 132,128 124,154 100,162 76,154" fill="#451A03" stroke="#FDE047" strokeWidth="1.5" />
          <text x="100" y="149" textAnchor="middle" fill="#FEF08A" fontSize="19" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
            {displayText || 'IV'}
          </text>
        </svg>
      );

    /* 4. PLATINUM — Futuristic angular platinum crystal prism, cyan & turquoise lighting */
    case 'platinum':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('platRim')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ECFEFF" />
              <stop offset="35%" stopColor="#67E8F9" />
              <stop offset="68%" stopColor="#334155" />
              <stop offset="100%" stopColor="#A5F3FC" />
            </linearGradient>
            <linearGradient id={id('prismA')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#CFFAFE" />
              <stop offset="100%" stopColor="#0891B2" />
            </linearGradient>
            <linearGradient id={id('prismB')} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2DD4BF" />
              <stop offset="100%" stopColor="#164E63" />
            </linearGradient>
          </defs>
          {/* Angular chrome claw halo */}
          <polygon points="100,6 130,36 174,56 154,104 170,148 100,192 30,148 46,104 26,56 70,36" fill="none" stroke={`url(#${id('platRim')})`} strokeWidth="5" strokeLinejoin="miter" opacity="0.9" />
          {/* Corner floating crystal shards */}
          <polygon points="24,96 42,78 46,112" fill="#22D3EE" opacity="0.78" />
          <polygon points="176,96 158,78 154,112" fill="#2DD4BF" opacity="0.78" />
          {/* Main faceted prism body */}
          <polygon points="100,18 154,68 140,142 100,178 60,142 46,68" fill="#0B1F2E" stroke="#A5F3FC" strokeWidth="1.8" />
          {/* Crystal internal planes */}
          <polygon points="100,18 154,68 100,98" fill={`url(#${id('prismA')})`} />
          <polygon points="100,18 46,68 100,98" fill="#ECFEFF" opacity="0.82" />
          <polygon points="46,68 100,98 60,142" fill={`url(#${id('prismB')})`} />
          <polygon points="154,68 100,98 140,142" fill="#0E7490" />
          <polygon points="100,98 140,142 100,178" fill="#155E75" />
          <polygon points="100,98 60,142 100,178" fill="#22D3EE" opacity="0.88" />
          {/* Glowing diamond core */}
          <polygon points="100,66 122,98 100,130 78,98" fill="#ECFEFF" opacity="0.95" />
          <polygon className="medal-star-glint" points="100,76 112,98 100,120 88,98" fill="#06B6D4" />
          {/* 4 Crystal Stars along top arc */}
          {[-34, -12, 12, 34].map((dx, i) => (
            <polygon
              key={i}
              className="medal-star-glint"
              style={{ animationDelay: `${i * 0.22}s` }}
              points={starPoints(100 + dx, 152 + Math.abs(dx) * 0.12, 6.5, 2.6, 4)}
              fill="#ECFEFF"
            />
          ))}
        </svg>
      );

    /* 5. DIAMOND — Large 3D sapphire diamond centerpiece, electric blue glow, futuristic wings */
    case 'diamond':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('dWing')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="48%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id={id('dTop')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="100%" stopColor="#60A5FA" />
            </linearGradient>
            <linearGradient id={id('dDeep')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#0C1E59" />
            </linearGradient>
          </defs>
          {/* Futuristic twin cyber-blade wings */}
          <path d="M56,66 L4,36 L18,68 L48,88 Z" fill={`url(#${id('dWing')})`} stroke="#BFDBFE" strokeWidth="1" />
          <path d="M52,92 L12,84 L26,112 L52,118 Z" fill="#1E40AF" stroke="#60A5FA" strokeWidth="0.9" />
          <path d="M144,66 L196,36 L182,68 L152,88 Z" fill={`url(#${id('dWing')})`} stroke="#BFDBFE" strokeWidth="1" />
          <path d="M148,92 L188,84 L174,112 L148,118 Z" fill="#1E40AF" stroke="#60A5FA" strokeWidth="0.9" />
          {/* Precision hexagonal sapphire halo */}
          <polygon points="100,12 162,48 162,132 100,178 38,132 38,48" fill="#0A1736" stroke="#60A5FA" strokeWidth="2.4" />
          {/* Huge 3D faceted diamond centerpiece */}
          <polygon points="70,46 130,46 152,78 100,152 48,78" fill={`url(#${id('dDeep')})`} stroke="#E0F2FE" strokeWidth="1.6" />
          {/* Crown table */}
          <polygon points="78,52 122,52 134,76 66,76" fill={`url(#${id('dTop')})`} />
          <polygon points="70,46 78,52 66,76 48,78" fill="#93C5FD" opacity="0.9" />
          <polygon points="130,46 152,78 134,76 122,52" fill="#3B82F6" />
          {/* Pavilion facets */}
          <polygon points="48,78 66,76 100,152" fill="#1D4ED8" />
          <polygon points="66,76 100,76 100,152" fill="#60A5FA" opacity="0.92" />
          <polygon points="100,76 134,76 100,152" fill="#2563EB" />
          <polygon points="134,76 152,78 100,152" fill="#1E3A8A" />
          {/* Internal specular shine */}
          <polygon className="medal-star-glint" points={starPoints(90, 68, 12, 3.2, 4)} fill="#FFFFFF" />
          {/* 5 Sapphire Stars */}
          {[-42, -21, 0, 21, 42].map((dx, i) => (
            <polygon
              key={i}
              className="medal-star-glint"
              style={{ animationDelay: `${i * 0.18}s` }}
              points={starPoints(100 + dx, 174 + Math.abs(dx) * 0.08, i === 2 ? 8 : 6.2, i === 2 ? 3.2 : 2.5, 5)}
              fill="#DBEAFE"
              stroke="#1D4ED8"
              strokeWidth="0.6"
            />
          ))}
        </svg>
      );

    /* 6. HEROIC (25 Stars) — Purple royal shield, wide symmetrical wings, amethyst crystal core */
    case 'heroic':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('hWing')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5D0FE" />
              <stop offset="45%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#2E1065" />
            </linearGradient>
            <linearGradient id={id('hGold')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="60%" stopColor="#C084FC" />
              <stop offset="100%" stopColor="#7E22CE" />
            </linearGradient>
            <radialGradient id={id('hGem')} cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="30%" stopColor="#E879F9" />
              <stop offset="70%" stopColor="#7E22CE" />
              <stop offset="100%" stopColor="#2E1065" />
            </radialGradient>
          </defs>
          {/* Wide symmetrical feathered purple wings */}
          <path d="M58,64 L4,22 L12,56 L50,82 Z" fill={`url(#${id('hWing')})`} stroke="#F5D0FE" strokeWidth="1" />
          <path d="M54,84 L6,66 L18,96 L50,104 Z" fill="#7E22CE" stroke="#E9D5FF" strokeWidth="0.9" />
          <path d="M52,106 L16,104 L30,128 L56,124 Z" fill="#581C87" stroke="#C084FC" strokeWidth="0.8" />
          <path d="M142,64 L196,22 L188,56 L150,82 Z" fill={`url(#${id('hWing')})`} stroke="#F5D0FE" strokeWidth="1" />
          <path d="M146,84 L194,66 L182,96 L150,104 Z" fill="#7E22CE" stroke="#E9D5FF" strokeWidth="0.9" />
          <path d="M148,106 L184,104 L170,128 L144,124 Z" fill="#581C87" stroke="#C084FC" strokeWidth="0.8" />
          {/* Royal Gothic Shield */}
          <path d="M100,12 L154,34 L152,108 Q144,154 100,184 Q56,154 48,108 L46,34 Z" fill={`url(#${id('hGold')})`} stroke="#FAF5FF" strokeWidth="1.5" />
          <path d="M100,24 L142,42 L140,104 Q134,142 100,168 Q66,142 60,104 L58,42 Z" fill="#1E0B3B" stroke="#C084FC" strokeWidth="1.2" />
          {/* Glowing purple amethyst crystal centerpiece */}
          <polygon points="100,40 128,84 100,132 72,84" fill={`url(#${id('hGem')})`} stroke="#FAF5FF" strokeWidth="1.4" />
          <polygon points="100,40 112,84 100,132 88,84" fill="#FFFFFF" opacity="0.28" />
          <polygon className="medal-star-glint" points={starPoints(100, 82, 11, 3.2, 4)} fill="#FFFFFF" />
          {/* Star counter plate */}
          <polygon points="62,140 138,140 130,164 100,174 70,164" fill="#2E1065" stroke="#E9D5FF" strokeWidth="1.4" />
          <text x="100" y="159" textAnchor="middle" fill="#F5D0FE" fontSize="14" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
            {stars ?? 25}★
          </text>
        </svg>
      );

    /* 7. ELITE HEROIC (45 Stars) — Crimson red & purple metallic design, aggressive royal wings */
    case 'elite_heroic':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('ehWing')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="38%" stopColor="#E11D48" />
              <stop offset="72%" stopColor="#7E22CE" />
              <stop offset="100%" stopColor="#1E052A" />
            </linearGradient>
            <linearGradient id={id('ehMetal')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="35%" stopColor="#F43F5E" />
              <stop offset="70%" stopColor="#581C87" />
              <stop offset="100%" stopColor="#FB7185" />
            </linearGradient>
            <radialGradient id={id('ehCore')} cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="28%" stopColor="#FB7185" />
              <stop offset="68%" stopColor="#BE123C" />
              <stop offset="100%" stopColor="#2A0415" />
            </radialGradient>
          </defs>
          {/* Aggressive razor wings */}
          <path d="M56,66 L2,14 L22,60 L48,80 Z" fill={`url(#${id('ehWing')})`} stroke="#FECDD3" strokeWidth="1" />
          <path d="M52,82 L0,52 L20,88 L48,100 Z" fill="#BE123C" stroke="#F43F5E" strokeWidth="0.9" />
          <path d="M52,102 L10,94 L28,124 L54,122 Z" fill="#6B21A8" stroke="#E879F9" strokeWidth="0.8" />
          <path d="M56,124 L26,134 L42,150 L62,138 Z" fill="#4C0519" stroke="#FB7185" strokeWidth="0.8" />
          <path d="M144,66 L198,14 L178,60 L152,80 Z" fill={`url(#${id('ehWing')})`} stroke="#FECDD3" strokeWidth="1" />
          <path d="M148,82 L200,52 L180,88 L152,100 Z" fill="#BE123C" stroke="#F43F5E" strokeWidth="0.9" />
          <path d="M148,102 L190,94 L172,124 L146,122 Z" fill="#6B21A8" stroke="#E879F9" strokeWidth="0.8" />
          <path d="M144,124 L174,134 L158,150 L138,138 Z" fill="#4C0519" stroke="#FB7185" strokeWidth="0.8" />
          {/* Spiked top crest */}
          <polygon points="100,2 114,30 100,22 86,30" fill="#FB7185" stroke="#FFF1F2" strokeWidth="1" />
          {/* Armored crimson-violet shield */}
          <polygon points="100,18 158,42 150,126 100,186 50,126 42,42" fill={`url(#${id('ehMetal')})`} stroke="#FFE4E6" strokeWidth="1.6" />
          <polygon points="100,32 144,50 138,118 100,166 62,118 56,50" fill="#1C061C" stroke="#F43F5E" strokeWidth="1.2" />
          {/* Glowing crimson centerpiece */}
          <polygon points="100,46 130,88 100,132 70,88" fill={`url(#${id('ehCore')})`} stroke="#FFE4E6" strokeWidth="1.5" />
          <polygon className="medal-star-glint" points={starPoints(100, 88, 14, 4, 4)} fill="#FFF1F2" />
          {/* Bottom banner */}
          <polygon points="62,140 138,140 128,165 100,175 72,165" fill="#2A0415" stroke="#FB7185" strokeWidth="1.4" />
          <text x="100" y="159" textAnchor="middle" fill="#FFE4E6" fontSize="14" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
            {stars ?? 45}★
          </text>
        </svg>
      );

    /* 8. MASTER (50 Stars) — Royal golden crown atop multi-layer golden & orange shield */
    case 'master':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('mGold')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="32%" stopColor="#FBBF24" />
              <stop offset="68%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#FDE047" />
            </linearGradient>
            <linearGradient id={id('mDark')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#431407" />
              <stop offset="100%" stopColor="#0F0904" />
            </linearGradient>
            <radialGradient id={id('mFire')} cx="50%" cy="46%" r="54%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#7C2D12" />
            </radialGradient>
          </defs>
          {/* Broad golden armored wings */}
          <path d="M54,74 L4,38 L14,72 L52,96 Z" fill={`url(#${id('mGold')})`} stroke="#FEF9C3" strokeWidth="1" />
          <path d="M52,98 L10,88 L24,120 L54,124 Z" fill="#D97706" stroke="#FDE047" strokeWidth="0.9" />
          <path d="M146,74 L196,38 L186,72 L148,96 Z" fill={`url(#${id('mGold')})`} stroke="#FEF9C3" strokeWidth="1" />
          <path d="M148,98 L190,88 L176,120 L146,124 Z" fill="#D97706" stroke="#FDE047" strokeWidth="0.9" />
          {/* Royal Golden Crown */}
          <polygon points="56,50 66,18 84,36 100,8 116,36 134,18 144,50" fill={`url(#${id('mGold')})`} stroke="#FFFBEB" strokeWidth="1.4" />
          <circle cx="100" cy="8" r="4" fill="#FFFBEB" className="medal-star-glint" />
          <circle cx="66" cy="18" r="3" fill="#FDE047" />
          <circle cx="134" cy="18" r="3" fill="#FDE047" />
          {/* Multi-layer sovereign shield */}
          <polygon points="100,40 162,56 152,136 100,188 48,136 38,56" fill={`url(#${id('mGold')})`} stroke="#FFFBEB" strokeWidth="1.8" />
          <polygon points="100,52 148,66 140,128 100,172 60,128 52,66" fill={`url(#${id('mDark')})`} stroke="#FDBA74" strokeWidth="1.3" />
          {/* Radiant golden emblem */}
          <circle cx="100" cy="100" r="30" fill={`url(#${id('mFire')})`} stroke="#FEF08A" strokeWidth="2" />
          <polygon points={starPoints(100, 100, 22, 9, 8)} fill="#FFFBEB" />
          {/* 50 Stars Banner */}
          <polygon points="62,142 138,142 128,167 100,178 72,167" fill="#431407" stroke="#FDE047" strokeWidth="1.5" />
          <text x="100" y="162" textAnchor="middle" fill="#FEF08A" fontSize="14.5" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
            {stars ?? 50}★
          </text>
        </svg>
      );

    /* 9. ELITE MASTER (75 Stars) — Red-gold royal crown, detailed wings, glowing ruby heart */
    case 'elite_master':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('emGold')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="32%" stopColor="#F59E0B" />
              <stop offset="68%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#FDE047" />
            </linearGradient>
            <linearGradient id={id('emWing')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="40%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#450A0A" />
            </linearGradient>
            <radialGradient id={id('emRuby')} cx="50%" cy="38%" r="55%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="25%" stopColor="#FCA5A5" />
              <stop offset="65%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#450A0A" />
            </radialGradient>
          </defs>
          {/* Multi-layered sweeping crimson-gold wings */}
          <path d="M54,66 L2,20 L14,56 L48,80 Z" fill={`url(#${id('emWing')})`} stroke="#FDE68A" strokeWidth="1.1" />
          <path d="M50,82 L0,56 L16,92 L48,104 Z" fill={`url(#${id('emGold')})`} stroke="#FEF3C7" strokeWidth="0.9" />
          <path d="M50,104 L10,98 L26,128 L54,126 Z" fill="#991B1B" stroke="#FCD34D" strokeWidth="0.9" />
          <path d="M146,66 L198,20 L186,56 L152,80 Z" fill={`url(#${id('emWing')})`} stroke="#FDE68A" strokeWidth="1.1" />
          <path d="M150,82 L200,56 L184,92 L152,104 Z" fill={`url(#${id('emGold')})`} stroke="#FEF3C7" strokeWidth="0.9" />
          <path d="M150,104 L190,98 L174,128 L146,126 Z" fill="#991B1B" stroke="#FCD34D" strokeWidth="0.9" />
          {/* Exclusive red-gold imperial crown */}
          <path d="M52,54 L60,16 L80,36 L100,4 L120,36 L140,16 L148,54 Z" fill={`url(#${id('emGold')})`} stroke="#FFFBEB" strokeWidth="1.6" />
          <polygon points="100,14 108,30 100,42 92,30" fill="#EF4444" stroke="#FEF08A" strokeWidth="1" />
          <circle cx="60" cy="16" r="3.4" fill="#FEF08A" className="medal-star-glint" />
          <circle cx="140" cy="16" r="3.4" fill="#FEF08A" className="medal-star-glint" />
          {/* Double-layer imperial shield */}
          <path d="M100,42 L162,58 L154,128 Q144,166 100,192 Q56,166 46,128 L38,58 Z" fill={`url(#${id('emGold')})`} stroke="#FFFBEB" strokeWidth="1.8" />
          <path d="M100,54 L148,67 L142,122 Q134,154 100,176 Q66,154 58,122 L52,67 Z" fill="#1F0409" stroke="#FDE047" strokeWidth="1.3" />
          {/* Faceted glowing ruby centerpiece */}
          <polygon points="100,66 130,90 120,126 100,142 80,126 70,90" fill={`url(#${id('emRuby')})`} stroke="#FEF08A" strokeWidth="1.8" />
          <polygon points="100,74 118,90 100,128 82,90" fill="#FFFFFF" opacity="0.22" />
          <polygon className="medal-star-glint" points={starPoints(100, 96, 12, 3.5, 4)} fill="#FFFFFF" />
          {/* 75 Stars Crest */}
          <polygon points="60,146 140,146 130,170 100,181 70,170" fill="#450A0A" stroke="#FDE047" strokeWidth="1.5" />
          <text x="100" y="166" textAnchor="middle" fill="#FEF08A" fontSize="14.5" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
            {stars ?? 75}★
          </text>
        </svg>
      );

    /* 10. GRAND MASTER (100 Stars) — Legendary crown, massive golden wings, NAVARAS Chakra crest */
    case 'grand_master':
      return (
        <svg viewBox="0 0 220 210" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id('gmGold')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="22%" stopColor="#FEF08A" />
              <stop offset="52%" stopColor="#F59E0B" />
              <stop offset="80%" stopColor="#FF9933" />
              <stop offset="100%" stopColor="#FFFBEB" />
            </linearGradient>
            <linearGradient id={id('gmWing')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="35%" stopColor="#FCD34D" />
              <stop offset="72%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
            <radialGradient id={id('gmCore')} cx="50%" cy="46%" r="54%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="28%" stopColor="#FEF08A" />
              <stop offset="65%" stopColor="#FF9933" />
              <stop offset="100%" stopColor="#080B16" />
            </radialGradient>
          </defs>
          {/* Massive symmetrical golden celestial wings */}
          <g>
            <path d="M64,74 L-4,16 L10,58 L54,84 Z" fill={`url(#${id('gmWing')})`} stroke="#FFFFFF" strokeWidth="1" />
            <path d="M60,84 L-6,52 L12,86 L56,102 Z" fill={`url(#${id('gmGold')})`} stroke="#FFFBEB" strokeWidth="0.9" />
            <path d="M58,104 L6,94 L24,124 L60,124 Z" fill="#D97706" stroke="#FEF08A" strokeWidth="0.9" />
            <path d="M64,126 L26,132 L42,154 L70,142 Z" fill="#92400E" stroke="#FCD34D" strokeWidth="0.8" />
          </g>
          <g>
            <path d="M156,74 L224,16 L210,58 L166,84 Z" fill={`url(#${id('gmWing')})`} stroke="#FFFFFF" strokeWidth="1" />
            <path d="M160,84 L226,52 L208,86 L164,102 Z" fill={`url(#${id('gmGold')})`} stroke="#FFFBEB" strokeWidth="0.9" />
            <path d="M162,104 L214,94 L196,124 L160,124 Z" fill="#D97706" stroke="#FEF08A" strokeWidth="0.9" />
            <path d="M156,126 L194,132 L178,154 L150,142 Z" fill="#92400E" stroke="#FCD34D" strokeWidth="0.8" />
          </g>
          {/* Outer celestial golden ring */}
          <circle cx="110" cy="108" r="64" fill="none" stroke={`url(#${id('gmGold')})`} strokeWidth="3.5" opacity="0.9" />
          <circle cx="110" cy="108" r="56" fill="#0B1124" stroke="#FEF08A" strokeWidth="1.8" />
          {/* Legendary Sovereign Crown */}
          <path d="M58,56 L66,14 L86,38 L110,2 L134,38 L154,14 L162,56 Z" fill={`url(#${id('gmGold')})`} stroke="#FFFFFF" strokeWidth="1.8" />
          <polygon points="110,12 119,30 110,44 101,30" fill="#06B6D4" stroke="#FFFFFF" strokeWidth="1" />
          <circle cx="66" cy="14" r="4" fill="#FFFFFF" className="medal-star-glint" />
          <circle cx="154" cy="14" r="4" fill="#FFFFFF" className="medal-star-glint" />
          <circle cx="110" cy="2" r="5" fill="#FEF08A" className="medal-star-glint" />
          {/* Unique NAVARAS 8-point Chakra Star centerpiece */}
          <circle cx="110" cy="108" r="42" fill={`url(#${id('gmCore')})`} stroke="#FFFBEB" strokeWidth="2.2" />
          {/* 12 subtle Ashoka-inspired golden spokes */}
          <g stroke="#080B16" strokeWidth="1.6" opacity="0.72">
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i * 30 * Math.PI) / 180;
              return (
                <line
                  key={i}
                  x1={(110 + Math.cos(a) * 14).toFixed(1)}
                  y1={(108 + Math.sin(a) * 14).toFixed(1)}
                  x2={(110 + Math.cos(a) * 38).toFixed(1)}
                  y2={(108 + Math.sin(a) * 38).toFixed(1)}
                />
              );
            })}
          </g>
          {/* NAVARAS Sovereign 'N' Star Core */}
          <polygon points={starPoints(110, 108, 28, 13, 8)} fill="#FFFBEB" stroke="#B45309" strokeWidth="1.2" />
          <path d="M101,118 L101,98 L119,118 L119,98" fill="none" stroke="#0B1124" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Constellation of multiple glowing stars */}
          {[
            [42, 46, 6],
            [178, 46, 6],
            [36, 152, 5],
            [184, 152, 5],
            [72, 174, 5.5],
            [148, 174, 5.5],
          ].map(([cx, cy, r], i) => (
            <polygon
              key={i}
              className="medal-star-glint"
              style={{ animationDelay: `${i * 0.28}s` }}
              points={starPoints(cx, cy, r, r * 0.4, 4)}
              fill="#FEF08A"
            />
          ))}
          {/* 100+ Stars Sovereign Plate */}
          <polygon points="68,162 152,162 142,188 110,200 78,188" fill="#1F1203" stroke="#FEF08A" strokeWidth="2" />
          <text x="110" y="184" textAnchor="middle" fill="#FEF08A" fontSize="15.5" fontWeight="900" fontFamily="Plus Jakarta Sans, sans-serif">
            {stars ?? 100}★
          </text>
        </svg>
      );
  }
}

export function RankMedalCrest({
  tierId,
  divisionLabel,
  stars,
  size = 'md',
  showLabel = false,
  interactive = true,
  floating = false,
  particles = true,
  className = '',
  onClick,
}: RankMedalCrestProps) {
  const reactId = useId().replace(/[:]/g, '');
  const tier = getRankTierById(tierId);
  const px = SIZE_PX[size];
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const enableTilt = interactive && (size === 'md' || size === 'lg' || size === 'xl');
  const showParticles = particles && tier.particleCount > 0 && (size === 'md' || size === 'lg' || size === 'xl');
  const particleSeeds = useMemo(
    () => (showParticles ? buildParticleSeeds(Math.min(tier.particleCount, size === 'md' ? 6 : 16), tier.order) : []),
    [showParticles, tier.particleCount, tier.order, size]
  );

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!enableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(1, rect.width);
    const y = (e.clientY - rect.top) / Math.max(1, rect.height);
    setTilt({
      rx: (0.5 - y) * 20,
      ry: (x - 0.5) * 24,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
      active: true,
    });
  };

  const handleLeave = () => {
    if (!enableTilt) return;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  const displayText =
    tier.divisions.length > 0 ? divisionLabel || tier.divisions[0] : tier.starsLabel;

  const ariaLabel = `${tier.name}${tier.divisions.length > 0 && divisionLabel ? ` ${divisionLabel}` : ''} Rank Medal${stars ? `, ${stars} stars` : ''}`;

  return (
    <div
      className={`inline-flex flex-col items-center select-none ${onClick ? 'cursor-pointer' : ''} ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : 'img'}
      aria-label={ariaLabel}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
    >
      <div
        className={`medal-stage relative flex items-center justify-center ${
          floating ? (tier.isLegendary ? 'medal-float-fast' : 'medal-float') : ''
        }`}
        style={{ width: px, height: px }}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
      >
        {/* Grand Master legendary rotating ray halo */}
        {tier.id === 'grand_master' && size !== 'xs' && size !== 'sm' && (
          <div
            className="medal-grand-rays pointer-events-none absolute -inset-4 rounded-full opacity-80 blur-[1px]"
            aria-hidden="true"
            style={{
              maskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 28%, transparent 72%)',
              WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 28%, transparent 72%)',
            }}
          />
        )}

        {/* Ambient radial glow */}
        <div
          className="pointer-events-none absolute inset-[8%] rounded-full blur-xl transition-opacity duration-300"
          style={{
            background: tier.glowColor,
            opacity: tilt.active ? 0.92 : size === 'xs' ? 0.35 : size === 'sm' ? 0.45 : 0.62,
          }}
          aria-hidden="true"
        />

        {/* Animated orbiting particles for Platinum through Grand Master */}
        {showParticles && (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {particleSeeds.map((p) => (
              <span
                key={p.i}
                className="medal-particle-dot absolute rounded-full"
                style={{
                  left: `${p.left}%`,
                  top: `${p.top}%`,
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.i % 2 === 0 ? tier.primaryColor : '#FFFFFF',
                  boxShadow: `0 0 8px ${tier.primaryColor}`,
                  ['--p-dx' as string]: `${p.dx}px`,
                  ['--p-dy' as string]: `${p.dy}px`,
                  ['--p-delay' as string]: `${p.delay}s`,
                  ['--p-dur' as string]: `${p.dur}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* 3D Rotatable Crest Container */}
        <div
          className="medal-3d-body relative w-full h-full flex items-center justify-center"
          style={{
            transform: tilt.active
              ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.06)`
              : 'rotateX(0deg) rotateY(0deg) scale(1)',
            filter: `drop-shadow(0 ${size === 'xs' ? 2 : 10}px ${size === 'xs' ? 4 : 18}px ${tier.glowColor})`,
          }}
        >
          <MedalGeometry tierId={tierId} uid={reactId} displayText={displayText} stars={stars} />

          {/* Diagonal metallic light sheen sweep */}
          {(size === 'md' || size === 'lg' || size === 'xl') && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full opacity-55" aria-hidden="true">
              <div
                className="medal-sheen-beam absolute -inset-y-6 w-1/2"
                style={{ animationDelay: `${(tier.order * 0.35) % 2.5}s` }}
              />
            </div>
          )}

          {/* Pointer specular highlight spot */}
          {tilt.active && enableTilt && (
            <div
              className="pointer-events-none absolute inset-0 rounded-full mix-blend-screen"
              style={{
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.42), transparent 58%)`,
              }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {showLabel && (
        <div className="mt-2 text-center leading-tight">
          <p className="text-xs font-bold tracking-wide" style={{ color: tier.textColor }}>
            {tier.name}
            {tier.divisions.length > 0 && divisionLabel ? ` ${divisionLabel}` : ''}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-400">
            {stars ? `${stars} Star${stars === 1 ? '' : 's'}` : tier.starsLabel}
          </p>
        </div>
      )}
    </div>
  );
}
