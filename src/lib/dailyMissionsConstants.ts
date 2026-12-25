import { computeRankFromXp } from './rankSystem.ts';

export const MISSION_CATEGORIES = [
  'Innovation Challenge',
  'Coding Challenge',
  'Knowledge Quiz',
  'Communication Challenge',
  'Practical Engineering Challenge',
  'Teamwork Challenge',
  'Community Challenge',
  'Creativity Challenge',
  'Startup Challenge',
  'Social Impact Challenge',
] as const;

export type MissionCategory = (typeof MISSION_CATEGORIES)[number];

export const MISSION_DIFFICULTIES = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
  'Weekly',
] as const;

export type MissionDifficulty = (typeof MISSION_DIFFICULTIES)[number];

export const DIFFICULTY_XP_MAP: Record<MissionDifficulty, number> = {
  Beginner: 10,     // Easy Task: 10 XP
  Intermediate: 20, // Medium Task: 20 XP
  Advanced: 40,     // Hard Task: 40 XP
  Expert: 100,      // Expert Challenge: 100 XP
  Weekly: 150,      // Weekly Challenge: 150 XP
};

export const DIFFICULTY_LABEL_MAP: Record<MissionDifficulty, string> = {
  Beginner: 'Easy',
  Intermediate: 'Medium',
  Advanced: 'Hard',
  Expert: 'Expert',
  Weekly: 'Weekly Championship',
};

export const WEEKLY_SPECIALS = [
  { key: 'monday', day: 'Monday', theme: 'Innovation Monday', focus: 'Creative problem framing, ideation sprints & campus breakthroughs.', accent: '#FF9933', xp: 40 },
  { key: 'tuesday', day: 'Tuesday', theme: 'Tech Tuesday', focus: 'Coding, AI prototyping, debugging & hardware engineering labs.', accent: '#06B6D4', xp: 40 },
  { key: 'wednesday', day: 'Wednesday', theme: 'Wisdom Wednesday', focus: 'Knowledge quizzes, research insights & technical deep dives.', accent: '#8B5CF6', xp: 20 },
  { key: 'thursday', day: 'Thursday', theme: 'Teamwork Thursday', focus: 'Cross-branch collaboration, peer code reviews & design critiques.', accent: '#10B981', xp: 40 },
  { key: 'friday', day: 'Friday', theme: 'Future Friday', focus: 'Startup pitches, emerging tech trends & career readiness.', accent: '#F59E0B', xp: 40 },
  { key: 'saturday', day: 'Saturday', theme: 'Skill Saturday', focus: 'Hands-on workshops, CAD/circuits & portfolio shipping.', accent: '#38BDF8', xp: 100 },
  { key: 'sunday', day: 'Sunday', theme: 'Weekly Championship', focus: 'Flagship multi-discipline challenge for top XP & badges.', accent: '#22C55E', xp: 150 },
] as const;

export const STREAK_MILESTONES = [
  { days: 3, code: 'STREAK_3', title: 'Bonus Starter', badge: 'Bonus Badge', xpBonus: 15, color: '#F59E0B', description: 'Complete approved missions for 3 consecutive days.' },
  { days: 7, code: 'STREAK_7', title: 'Weekly Achiever', badge: 'Weekly Achiever', xpBonus: 35, color: '#06B6D4', description: 'Stay consistent across a full 7-day innovation cycle.' },
  { days: 15, code: 'STREAK_15', title: 'Consistency Champion', badge: 'Consistency Champion', xpBonus: 75, color: '#8B5CF6', description: 'Sustain 15 days of verified daily progress.' },
  { days: 30, code: 'STREAK_30', title: 'Monthly Champion', badge: 'Monthly Champion', xpBonus: 150, color: '#FF9933', description: 'Complete a full 30-day NAVARAS innovation streak.' },
  { days: 100, code: 'STREAK_100', title: 'Elite Innovator', badge: 'Elite Innovator', xpBonus: 500, color: '#10B981', description: 'Reach 100 verified streak days across India.' },
] as const;

export const ACADEMIC_BRANCH_OPTIONS = [
  'Computer Science',
  'Artificial Intelligence & Data Science',
  'Information Technology',
  'Mechanical Engineering',
  'Electrical Engineering',
  'Electronics & Communication',
  'Civil Engineering',
  'Management & Business',
  'Biotechnology',
  'Design & Architecture',
] as const;

export const SUBMISSION_FORMAT_OPTIONS = [
  { key: 'text', label: 'Text Summary' },
  { key: 'link', label: 'Project Link' },
  { key: 'image', label: 'Image Upload' },
  { key: 'pdf', label: 'PDF Document' },
  { key: 'video', label: 'Video Link' },
] as const;

export function getRankFromXp(xp: number): { level: number; title: string; nextLevelXp: number; progressPct: number } {
  const computed = computeRankFromXp(xp);
  return {
    level: computed.order,
    title: computed.displayTitle,
    nextLevelXp: computed.nextRankXp ?? computed.totalXp,
    progressPct: computed.progressPct,
  };
}

export function getTodayIstKey(date = new Date()): string {
  // Use Asia/Kolkata calendar date so daily streaks feel natural across India
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(date);
}

export function getWeekdayKeyIst(date = new Date()): (typeof WEEKLY_SPECIALS)[number]['key'] {
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'long' })
    .format(date)
    .toLowerCase();
  const valid = WEEKLY_SPECIALS.find((w) => w.key === day);
  return valid ? valid.key : 'monday';
}

export function csvEscape(value: unknown): string {
  const s = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
