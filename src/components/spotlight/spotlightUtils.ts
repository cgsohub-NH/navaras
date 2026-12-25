import type { StudentStory, StudentStoryCategory } from '../../types';

export const SPOTLIGHT_CATEGORIES: { id: StudentStoryCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All Spotlights' },
  { id: 'featured', label: 'Featured Spotlight' },
  { id: 'stories', label: 'Student Stories' },
  { id: 'innovators', label: 'Top Innovators' },
  { id: 'builders', label: 'Active Builders' },
  { id: 'achievements', label: 'Achievements' },
];

export function getStoryCategoryLabel(cat?: StudentStoryCategory): string {
  switch (cat) {
    case 'featured':
      return 'Featured Spotlight';
    case 'innovators':
      return 'Top Innovator';
    case 'builders':
      return 'Active Builder';
    case 'achievements':
      return 'Achievement';
    case 'stories':
    default:
      return 'Student Story';
  }
}

export function storyMatchesFilter(
  story: StudentStory,
  filter: StudentStoryCategory | 'all'
): boolean {
  if (filter === 'all') return true;
  if (filter === 'featured') return Boolean(story.featured) || story.category === 'featured';
  if (filter === 'achievements') {
    return (
      story.category === 'achievements' ||
      Boolean(story.achievement?.trim()) ||
      (Array.isArray(story.awards) && story.awards.length > 0)
    );
  }
  if (filter === 'stories') {
    return !story.category || story.category === 'stories';
  }
  return story.category === filter;
}

export function toSafeHttpUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const candidate =
    trimmed.startsWith('https://') || trimmed.startsWith('http://')
      ? trimmed
      : trimmed.includes('://')
      ? ''
      : `https://${trimmed}`;
  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}
