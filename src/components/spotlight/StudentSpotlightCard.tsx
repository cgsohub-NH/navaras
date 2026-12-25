import { useRef, useState, type MouseEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Quote, ShieldCheck } from 'lucide-react';
import { RankMedalCrest } from '../ranks/RankMedalCrest';
import { getInitials } from '../../lib/constants';
import type { RankDirectoryEntry } from '../../lib/rankSystem';
import type { StudentStory } from '../../types';
import { getStoryCategoryLabel } from './spotlightUtils';

interface StudentSpotlightCardProps {
  story: StudentStory;
  rankEntry?: RankDirectoryEntry;
  featuredLayout?: boolean;
  index?: number;
  previewMode?: boolean;
  onSelect?: (story: StudentStory, rect: DOMRect | null) => void;
}

export function StudentSpotlightCard({
  story,
  rankEntry,
  featuredLayout = false,
  index = 0,
  previewMode = false,
  onSelect,
}: StudentSpotlightCardProps) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });

  const canTilt = () => {
    if (typeof window === 'undefined') return false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    return !reduced && hover;
  };

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (!canTilt() || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 9;
    const rx = (0.5 - py) * 9;
    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });
  };

  const handleClick = () => {
    if (!onSelect) return;
    const rect = cardRef.current?.getBoundingClientRect() || null;
    onSelect(story, rect);
  };

  const hasPhoto = Boolean(story.avatarDataUrl && !imgFailed);
  const memberLabel =
    story.memberStatus?.trim() || (story.verified !== false ? 'NAVARAS Member' : 'Member');
  const categoryText = story.featured
    ? 'Featured Spotlight'
    : getStoryCategoryLabel(story.category);

  const transformStyle = tilt.active
    ? `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-6px)`
    : 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';

  return (
    <motion.div
      initial={previewMode ? false : { opacity: 0, y: 18 }}
      whileInView={previewMode ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.45,
        delay: previewMode ? 0 : Math.min(index * 0.06, 0.3),
        ease: [0.16, 1, 0.3, 1],
      }}
      className={featuredLayout ? 'w-full' : 'h-full'}
    >
      <button
        ref={cardRef}
        type="button"
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ transform: transformStyle }}
        aria-label={`Open full spotlight profile for ${story.studentName}`}
        className={`spotlight-card group w-full text-left overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080B16] ${
          featuredLayout ? 'spotlight-card-featured p-6 sm:p-8 lg:p-10' : 'h-full p-6 sm:p-7 flex flex-col justify-between'
        } ${onSelect ? 'cursor-pointer' : 'cursor-default'}`}
      >
        {/* Subtle cursor-tracked ambient sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[1.375rem] transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(360px circle at ${tilt.gx}% ${tilt.gy}%, rgba(34, 211, 238, 0.14), rgba(255, 153, 51, 0.06) 42%, transparent 72%)`,
          }}
        />

        {featuredLayout ? (
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 lg:gap-9 items-center">
            {/* Portrait Column */}
            <div className="flex flex-col items-center lg:items-start gap-3">
              <div className="relative">
                <div className="spotlight-avatar-ring-lg w-44 h-44 sm:w-52 sm:h-52 lg:w-56 lg:h-56 overflow-hidden">
                  <div className="w-full h-full rounded-[1.3rem] overflow-hidden bg-gradient-to-br from-[#0F1B3B] via-[#0B1228] to-[#1A1332] flex items-center justify-center">
                    {hasPhoto ? (
                      <img
                        src={story.avatarDataUrl}
                        alt={story.studentName}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="spotlight-card-image w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-5xl font-bold tracking-tight bg-gradient-to-br from-cyan-300 via-amber-200 to-[#FF9933] bg-clip-text text-transparent">
                        {story.initials || getInitials(story.studentName)}
                      </span>
                    )}
                  </div>
                </div>
                {rankEntry && (
                  <div className="absolute -bottom-3 -right-2 drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)]">
                    <RankMedalCrest
                      tierId={rankEntry.tierId}
                      divisionLabel={rankEntry.divisionLabel}
                      stars={rankEntry.stars}
                      size="sm"
                    />
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-cyan-300/95">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{memberLabel}</span>
              </div>
            </div>

            {/* Content Column */}
            <div className="min-w-0 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-amber-300 tracking-wide">
                  {categoryText}
                  {story.designation ? ` · ${story.designation}` : ''}
                </p>
                <Quote className="spotlight-quote-mark w-6 h-6 text-[#FF9933] shrink-0" />
              </div>

              <div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {story.studentName}
                </h3>
                <p className="mt-1 text-sm text-slate-300/90">
                  {story.collegeName ? `${story.collegeName} · ` : ''}
                  {story.branch} · {story.academicYear}
                </p>
              </div>

              <blockquote className="text-base sm:text-lg text-slate-100/95 leading-relaxed max-w-3xl">
                “{story.story}”
              </blockquote>

              {story.achievement && (
                <p className="text-xs sm:text-sm font-medium text-cyan-300">
                  {story.achievement}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  {rankEntry ? (
                    <span className="font-medium text-amber-200 tabular-nums">
                      {rankEntry.rankName} {rankEntry.divisionLabel} · {rankEntry.totalXp.toLocaleString()} XP
                    </span>
                  ) : (
                    <span>Verified Student Profile</span>
                  )}
                </div>
                <span className="spotlight-action-btn inline-flex items-center gap-1.5 rounded-full border border-cyan-400/45 bg-cyan-500/12 px-4 py-2 text-xs font-semibold text-cyan-200 group-hover:bg-cyan-400/20 group-hover:border-cyan-300 whitespace-nowrap shrink-0">
                  Explore Full Profile
                  <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex flex-col justify-between h-full gap-5">
            <div>
              {/* Top line: quiet category + animated quote icon */}
              <div className="flex items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-cyan-300/90 min-w-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{memberLabel}</span>
                </div>
                <Quote className="spotlight-quote-mark w-5 h-5 text-[#FF9933] shrink-0" />
              </div>

              {/* Portrait + Identity header */}
              <div className="flex items-center gap-4 mb-5">
                <div className="relative shrink-0">
                  <div className="spotlight-avatar-ring w-16 h-16">
                    <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-[#0F1B3B] via-[#0B1228] to-[#1A1332] flex items-center justify-center">
                      {hasPhoto ? (
                        <img
                          src={story.avatarDataUrl}
                          alt={story.studentName}
                          referrerPolicy="no-referrer"
                          onError={() => setImgFailed(true)}
                          className="spotlight-card-image w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-display text-lg font-bold bg-gradient-to-br from-cyan-300 via-amber-200 to-[#FF9933] bg-clip-text text-transparent">
                          {story.initials || getInitials(story.studentName)}
                        </span>
                      )}
                    </div>
                  </div>
                  {rankEntry && (
                    <div className="absolute -bottom-1.5 -right-1.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
                      <RankMedalCrest
                        tierId={rankEntry.tierId}
                        divisionLabel={rankEntry.divisionLabel}
                        stars={rankEntry.stars}
                        size="xs"
                      />
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold tracking-tight text-white truncate">
                    {story.studentName}
                  </h3>
                  {story.designation && (
                    <p className="text-xs font-medium text-amber-300/95 truncate mt-0.5">
                      {story.designation}
                    </p>
                  )}
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {story.branch} · {story.academicYear}
                  </p>
                  {story.collegeName && (
                    <p className="text-xs text-slate-300/80 truncate mt-0.5">
                      {story.collegeName}
                    </p>
                  )}
                </div>
              </div>

              {/* Quote */}
              <blockquote className="text-sm text-slate-200/95 leading-relaxed line-clamp-4 mb-4">
                “{story.story}”
              </blockquote>

              {/* Real achievement highlight if provided */}
              {story.achievement && (
                <p className="text-xs font-medium text-cyan-300/95 line-clamp-2">
                  {story.achievement}
                </p>
              )}
            </div>

            {/* Footer affordance */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400 truncate">{categoryText}</span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 group-hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
                View Profile
                <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
          </div>
        )}
      </button>
    </motion.div>
  );
}
