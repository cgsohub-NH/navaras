export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'heroic'
  | 'elite_heroic'
  | 'master'
  | 'elite_master'
  | 'grand_master';

export interface RankTierDefinition {
  id: RankTierId;
  order: number;
  name: string;
  shortLabel: string;
  tagline: string;
  minXp: number;
  maxXp: number | null; // null for Grand Master
  divisions: string[]; // ['I', 'II', 'III'] or [] for star-only tiers
  baseStars: number;
  maxStars: number;
  starsLabel: string;
  material: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  borderColor: string;
  textColor: string;
  particleCount: number;
  hasWings: boolean;
  hasCrown: boolean;
  hasCrystal: boolean;
  isLegendary: boolean;
}

export interface ComputedRankProfile {
  tierId: RankTierId;
  order: number;
  rankName: string;
  displayTitle: string; // e.g. "Bronze II", "Platinum · 4 Stars", "Grand Master"
  division: string; // 'I' | 'II' | 'III' | 'IV' | ''
  divisionLabel: string; // 'II' or '4 Stars' etc.
  stars: number;
  starsDisplay: string; // '4 Stars', '25 Stars', '100+ Stars'
  totalXp: number;
  nextRankName: string | null;
  nextRankTierId: RankTierId | null;
  nextRankXp: number | null;
  xpToNext: number;
  progressPct: number;
  primaryColor: string;
  glowColor: string;
  isGrandMaster: boolean;
}

export interface VerifiedStudentRankDTO extends ComputedRankProfile {
  uid: string;
  displayName: string;
  branch: string;
  collegeName: string;
  photoDataUrl: string;
  completedTasks: number;
  projectsCount: number;
  competitionWins: number;
  currentStreak: number;
  badgesCount: number;
  verifiedAt: string;
}

export interface RankDirectoryEntry {
  tierId: RankTierId;
  rankName: string;
  divisionLabel: string;
  stars: number;
  totalXp: number;
}

export const RANK_TIERS: RankTierDefinition[] = [
  {
    id: 'bronze',
    order: 1,
    name: 'Bronze',
    shortLabel: 'Bronze',
    tagline: 'Forged in copper. Every innovator begins with a spark.',
    minXp: 0,
    maxXp: 150,
    divisions: ['I', 'II', 'III'],
    baseStars: 1,
    maxStars: 3,
    starsLabel: 'I · II · III',
    material: 'Forged Copper Alloy',
    primaryColor: '#CD7F32',
    secondaryColor: '#7C3F1C',
    glowColor: 'rgba(249, 115, 22, 0.42)',
    borderColor: 'rgba(234, 148, 72, 0.55)',
    textColor: '#FDBA74',
    particleCount: 0,
    hasWings: false,
    hasCrown: false,
    hasCrystal: false,
    isLegendary: false,
  },
  {
    id: 'silver',
    order: 2,
    name: 'Silver',
    shortLabel: 'Silver',
    tagline: 'Polished chrome shield forged through consistent building.',
    minXp: 150,
    maxXp: 350,
    divisions: ['I', 'II', 'III'],
    baseStars: 1,
    maxStars: 3,
    starsLabel: 'I · II · III',
    material: 'Polished Chrome Silver',
    primaryColor: '#CBD5E1',
    secondaryColor: '#64748B',
    glowColor: 'rgba(186, 230, 253, 0.46)',
    borderColor: 'rgba(203, 213, 225, 0.65)',
    textColor: '#E2E8F0',
    particleCount: 0,
    hasWings: false,
    hasCrown: false,
    hasCrystal: false,
    isLegendary: false,
  },
  {
    id: 'gold',
    order: 3,
    name: 'Gold',
    shortLabel: 'Gold',
    tagline: 'Royal gold crest with winged momentum and central star.',
    minXp: 350,
    maxXp: 650,
    divisions: ['I', 'II', 'III', 'IV'],
    baseStars: 1,
    maxStars: 4,
    starsLabel: 'I · II · III · IV',
    material: 'Royal 24K Gold Plate',
    primaryColor: '#FBBF24',
    secondaryColor: '#B45309',
    glowColor: 'rgba(251, 191, 36, 0.52)',
    borderColor: 'rgba(252, 211, 77, 0.72)',
    textColor: '#FDE68A',
    particleCount: 2,
    hasWings: true,
    hasCrown: false,
    hasCrystal: false,
    isLegendary: false,
  },
  {
    id: 'platinum',
    order: 4,
    name: 'Platinum',
    shortLabel: 'Platinum',
    tagline: 'Angular platinum crystal prism lit with cyan-turquoise clarity.',
    minXp: 650,
    maxXp: 1000,
    divisions: [],
    baseStars: 4,
    maxStars: 4,
    starsLabel: '4 Stars',
    material: 'Brushed Platinum & Aqua Prism',
    primaryColor: '#22D3EE',
    secondaryColor: '#0E7490',
    glowColor: 'rgba(34, 211, 238, 0.58)',
    borderColor: 'rgba(103, 232, 249, 0.74)',
    textColor: '#A5F3FC',
    particleCount: 4,
    hasWings: false,
    hasCrown: false,
    hasCrystal: true,
    isLegendary: false,
  },
  {
    id: 'diamond',
    order: 5,
    name: 'Diamond',
    shortLabel: 'Diamond',
    tagline: 'Sapphire diamond centerpiece flanked by precision blade wings.',
    minXp: 1000,
    maxXp: 1500,
    divisions: [],
    baseStars: 5,
    maxStars: 5,
    starsLabel: '5 Stars',
    material: 'Sapphire Crystal & Titanium',
    primaryColor: '#3B82F6',
    secondaryColor: '#1D4ED8',
    glowColor: 'rgba(59, 130, 246, 0.65)',
    borderColor: 'rgba(147, 197, 253, 0.78)',
    textColor: '#BFDBFE',
    particleCount: 6,
    hasWings: true,
    hasCrown: false,
    hasCrystal: true,
    isLegendary: false,
  },
  {
    id: 'heroic',
    order: 6,
    name: 'Heroic',
    shortLabel: 'Heroic',
    tagline: 'Royal purple shield bearing a glowing amethyst core and wide wings.',
    minXp: 1500,
    maxXp: 2200,
    divisions: [],
    baseStars: 25,
    maxStars: 25,
    starsLabel: '25 Stars',
    material: 'Amethyst Core & Royal Alloy',
    primaryColor: '#A855F7',
    secondaryColor: '#581C87',
    glowColor: 'rgba(168, 85, 247, 0.66)',
    borderColor: 'rgba(216, 180, 254, 0.78)',
    textColor: '#E9D5FF',
    particleCount: 8,
    hasWings: true,
    hasCrown: false,
    hasCrystal: true,
    isLegendary: false,
  },
  {
    id: 'elite_heroic',
    order: 7,
    name: 'Elite Heroic',
    shortLabel: 'Elite Heroic',
    tagline: 'Crimson-purple war crest with swept razor wings and ember gem.',
    minXp: 2200,
    maxXp: 3000,
    divisions: [],
    baseStars: 45,
    maxStars: 45,
    starsLabel: '45 Stars',
    material: 'Crimson Obsidian & Violet Gold',
    primaryColor: '#F43F5E',
    secondaryColor: '#7E22CE',
    glowColor: 'rgba(244, 63, 94, 0.68)',
    borderColor: 'rgba(253, 164, 175, 0.82)',
    textColor: '#FECDD3',
    particleCount: 10,
    hasWings: true,
    hasCrown: false,
    hasCrystal: true,
    isLegendary: false,
  },
  {
    id: 'master',
    order: 8,
    name: 'Master',
    shortLabel: 'Master',
    tagline: 'Crowned sovereign shield radiating gold and solar saffron power.',
    minXp: 3000,
    maxXp: 4000,
    divisions: [],
    baseStars: 50,
    maxStars: 50,
    starsLabel: '50 Stars',
    material: 'Crowned Sovereign Gold',
    primaryColor: '#F59E0B',
    secondaryColor: '#EA580C',
    glowColor: 'rgba(245, 158, 11, 0.72)',
    borderColor: 'rgba(253, 224, 71, 0.85)',
    textColor: '#FDE047',
    particleCount: 12,
    hasWings: true,
    hasCrown: true,
    hasCrystal: false,
    isLegendary: false,
  },
  {
    id: 'elite_master',
    order: 9,
    name: 'Elite Master',
    shortLabel: 'Elite Master',
    tagline: 'Crimson-gold imperial crown housing a faceted ruby heart.',
    minXp: 4000,
    maxXp: 5500,
    divisions: [],
    baseStars: 75,
    maxStars: 75,
    starsLabel: '75 Stars',
    material: 'Imperial Ruby & Burnished Gold',
    primaryColor: '#EF4444',
    secondaryColor: '#F59E0B',
    glowColor: 'rgba(239, 68, 68, 0.74)',
    borderColor: 'rgba(252, 211, 77, 0.9)',
    textColor: '#FCA5A5',
    particleCount: 14,
    hasWings: true,
    hasCrown: true,
    hasCrystal: true,
    isLegendary: true,
  },
  {
    id: 'grand_master',
    order: 10,
    name: 'Grand Master',
    shortLabel: 'Grand Master',
    tagline: 'Legendary winged crown uniting the NAVARAS crest and 100 stars.',
    minXp: 5500,
    maxXp: null,
    divisions: [],
    baseStars: 100,
    maxStars: 100,
    starsLabel: '100 Stars',
    material: 'Celestial Gold & Solar Chakra',
    primaryColor: '#FFD700',
    secondaryColor: '#FF9933',
    glowColor: 'rgba(255, 215, 0, 0.82)',
    borderColor: 'rgba(255, 244, 196, 0.96)',
    textColor: '#FEF08A',
    particleCount: 18,
    hasWings: true,
    hasCrown: true,
    hasCrystal: true,
    isLegendary: true,
  },
];

const TIER_MAP = new Map<RankTierId, RankTierDefinition>(RANK_TIERS.map((t) => [t.id, t]));

export function getRankTierById(id: RankTierId | string | null | undefined): RankTierDefinition {
  if (!id) return RANK_TIERS[0];
  return TIER_MAP.get(id as RankTierId) || RANK_TIERS[0];
}

export function computeRankFromXp(rawXp: number): ComputedRankProfile {
  const totalXp = Math.max(0, Math.floor(Number.isFinite(rawXp) ? rawXp : 0));

  let tier = RANK_TIERS[0];
  for (const candidate of RANK_TIERS) {
    if (totalXp >= candidate.minXp) {
      tier = candidate;
    } else {
      break;
    }
  }

  const nextTier = RANK_TIERS.find((t) => t.order === tier.order + 1) || null;
  let division = '';
  let divisionLabel = tier.starsLabel;
  let stars = tier.baseStars;

  if (tier.divisions.length > 0 && tier.maxXp !== null) {
    const span = Math.max(1, tier.maxXp - tier.minXp);
    const ratio = Math.min(0.9999, Math.max(0, (totalXp - tier.minXp) / span));
    const idx = Math.min(tier.divisions.length - 1, Math.floor(ratio * tier.divisions.length));
    division = tier.divisions[idx];
    divisionLabel = division;
    stars = idx + 1;
  } else if (tier.id === 'grand_master') {
    const bonusStars = Math.floor(Math.max(0, totalXp - tier.minXp) / 250);
    stars = 100 + bonusStars;
    divisionLabel = bonusStars > 0 ? `${stars} Stars` : '100 Stars';
  }

  let progressPct = 100;
  let xpToNext = 0;
  if (nextTier) {
    const span = Math.max(1, nextTier.minXp - tier.minXp);
    progressPct = Math.max(0, Math.min(100, Math.round(((totalXp - tier.minXp) / span) * 100)));
    xpToNext = Math.max(0, nextTier.minXp - totalXp);
  }

  const displayTitle = division ? `${tier.name} ${division}` : tier.name;
  const starsDisplay =
    tier.divisions.length > 0
      ? `${stars} / ${tier.maxStars} Stars`
      : tier.id === 'grand_master' && stars > 100
      ? `${stars} Stars`
      : `${tier.baseStars} Stars`;

  return {
    tierId: tier.id,
    order: tier.order,
    rankName: tier.name,
    displayTitle,
    division,
    divisionLabel,
    stars,
    starsDisplay,
    totalXp,
    nextRankName: nextTier ? nextTier.name : null,
    nextRankTierId: nextTier ? nextTier.id : null,
    nextRankXp: nextTier ? nextTier.minXp : null,
    xpToNext,
    progressPct,
    primaryColor: tier.primaryColor,
    glowColor: tier.glowColor,
    isGrandMaster: tier.id === 'grand_master',
  };
}

export function getDivisionFromLabel(label: string | undefined, fallback: string): string {
  if (!label) return fallback;
  return label;
}
