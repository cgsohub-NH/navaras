import { useEffect, useMemo, useRef, useState } from 'react';
import { Quote } from 'lucide-react';
import { TricolorDivider } from '../TricolorDivider';
import { fetchRankDirectory } from '../../lib/dailyMissionsClient';
import type { RankDirectoryEntry } from '../../lib/rankSystem';
import type { StudentStory, StudentStoryCategory } from '../../types';
import { StudentSpotlightCard } from './StudentSpotlightCard';
import { StudentSpotlightModal } from './StudentSpotlightModal';
import { SPOTLIGHT_CATEGORIES, storyMatchesFilter } from './spotlightUtils';

interface StudentVoicesSectionProps {
  studentStories: StudentStory[];
  loading?: boolean;
  onOpenFullProfile?: (uid: string) => void;
}

export function StudentVoicesSection({
  studentStories,
  loading = false,
  onOpenFullProfile,
}: StudentVoicesSectionProps) {
  const [activeFilter, setActiveFilter] = useState<StudentStoryCategory | 'all'>('all');
  const [rankMap, setRankMap] = useState<Record<string, RankDirectoryEntry>>({});
  const [selectedStory, setSelectedStory] = useState<StudentStory | null>(null);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  // Only show verified and published stories publicly (legacy records without `verified` remain visible).
  const verifiedStories = useMemo(
    () => studentStories.filter((s) => s.published && s.verified !== false),
    [studentStories]
  );

  // Fetch server-verified rank directory once if any story is linked to an account.
  const hasLinkedStory = useMemo(
    () => verifiedStories.some((s) => Boolean(s.linkedUserUid)),
    [verifiedStories]
  );

  useEffect(() => {
    if (!hasLinkedStory) return;
    let active = true;
    fetchRankDirectory().then((map) => {
      if (active) setRankMap(map);
    });
    return () => {
      active = false;
    };
  }, [hasLinkedStory]);

  // Show only categories that actually have real matching stories (+ All Spotlights).
  const availableFilters = useMemo(() => {
    if (verifiedStories.length < 2) return [];
    const present = SPOTLIGHT_CATEGORIES.filter((cat) => {
      if (cat.id === 'all') return true;
      return verifiedStories.some((s) => storyMatchesFilter(s, cat.id));
    });
    return present.length > 2 ? present : [];
  }, [verifiedStories]);

  const filteredStories = useMemo(
    () => verifiedStories.filter((s) => storyMatchesFilter(s, activeFilter)),
    [verifiedStories, activeFilter]
  );

  // Featured hero spotlight when viewing All or Featured and a featured story exists.
  const featuredStory = useMemo(() => {
    if (activeFilter !== 'all' && activeFilter !== 'featured') return null;
    if (filteredStories.length === 0) return null;
    return filteredStories.find((s) => s.featured || s.category === 'featured') || null;
  }, [filteredStories, activeFilter]);

  const gridStories = useMemo(
    () => (featuredStory ? filteredStories.filter((s) => s.id !== featuredStory.id) : filteredStories),
    [filteredStories, featuredStory]
  );

  const handleOpenModal = (story: StudentStory, rect: DOMRect | null) => {
    lastTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOriginRect(rect);
    setSelectedStory(story);
  };

  const handleCloseModal = () => {
    setSelectedStory(null);
    const trigger = lastTriggerRef.current;
    if (trigger) {
      requestAnimationFrame(() => trigger.focus());
    }
  };

  return (
    <section
      id="student-voices"
      className="border-t border-white/15 bg-[#050914] text-white relative overflow-hidden"
    >
      {/* Subtle deep-navy ambient cyan + saffron/gold lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(640px circle at 12% 18%, rgba(34, 211, 238, 0.11), transparent 58%), radial-gradient(580px circle at 88% 82%, rgba(255, 153, 51, 0.11), transparent 58%), radial-gradient(420px circle at 52% 0%, rgba(251, 191, 36, 0.06), transparent 52%)',
        }}
      />

      <TricolorDivider className="h-[2px]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        {/* Section Header + Category Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-cyan-300 mb-2">
              Student Voices
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Stories from Active Builders
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300/85 max-w-xl leading-relaxed">
              Real Students. Real Stories. Real Innovation. Click any student spotlight to explore their full profile, projects, and achievements.
            </p>
          </div>

          {availableFilters.length > 0 && (
            <div
              role="tablist"
              aria-label="Filter student spotlight stories"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
            >
              {availableFilters.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 border ${
                      isActive
                        ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/60 shadow-[0_0_20px_-6px_rgba(34,211,238,0.5)]'
                        : 'bg-white/[0.03] text-slate-300 border-white/10 hover:text-white hover:border-white/25'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Loading Skeleton State */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-[1.375rem] border border-cyan-500/15 bg-[#0A1124]/80 p-7 space-y-5"
              >
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-full spotlight-skeleton shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-3/4 rounded spotlight-skeleton" />
                    <div className="h-3 w-1/2 rounded spotlight-skeleton" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-3 w-full rounded spotlight-skeleton" />
                  <div className="h-3 w-11/12 rounded spotlight-skeleton" />
                  <div className="h-3 w-2/3 rounded spotlight-skeleton" />
                </div>
                <div className="h-4 w-28 rounded spotlight-skeleton" />
              </div>
            ))}
          </div>
        ) : filteredStories.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-cyan-500/25 bg-[#0B1226]/75 p-12 text-center">
            <Quote className="w-7 h-7 text-[#FF9933]/80 mx-auto mb-3" />
            <p className="text-base font-semibold text-white">
              No verified student spotlight stories published yet.
            </p>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
              Verified stories curated by NAVARAS administrators will appear here once approved and published.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Featured Student Spotlight Hero Card */}
            {featuredStory && (
              <StudentSpotlightCard
                story={featuredStory}
                rankEntry={featuredStory.linkedUserUid ? rankMap[featuredStory.linkedUserUid] : undefined}
                featuredLayout
                index={0}
                onSelect={handleOpenModal}
              />
            )}

            {/* 3-Column Interactive Gallery */}
            {gridStories.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {gridStories.map((story, idx) => (
                  <StudentSpotlightCard
                    key={story.id}
                    story={story}
                    rankEntry={story.linkedUserUid ? rankMap[story.linkedUserUid] : undefined}
                    index={idx + (featuredStory ? 1 : 0)}
                    onSelect={handleOpenModal}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full-Profile Interactive Modal */}
      <StudentSpotlightModal
        story={selectedStory}
        originRect={originRect}
        rankEntry={selectedStory?.linkedUserUid ? rankMap[selectedStory.linkedUserUid] : undefined}
        onClose={handleCloseModal}
        onOpenFullProfile={onOpenFullProfile}
      />
    </section>
  );
}
