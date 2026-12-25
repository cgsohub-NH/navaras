import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  ExternalLink,
  Flame,
  Github,
  Globe,
  Instagram,
  Linkedin,
  Quote,
  Rocket,
  ShieldCheck,
  Trophy,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { RankMedalCrest } from '../ranks/RankMedalCrest';
import { getInitials } from '../../lib/constants';
import { fetchVerifiedRankByUid } from '../../lib/dailyMissionsClient';
import type { RankDirectoryEntry, VerifiedStudentRankDTO } from '../../lib/rankSystem';
import type { StudentStory } from '../../types';
import { getStoryCategoryLabel, toSafeHttpUrl } from './spotlightUtils';

interface StudentSpotlightModalProps {
  story: StudentStory | null;
  originRect?: DOMRect | null;
  rankEntry?: RankDirectoryEntry;
  onClose: () => void;
  onOpenFullProfile?: (uid: string) => void;
}

export function StudentSpotlightModal({
  story,
  originRect,
  rankEntry,
  onClose,
  onOpenFullProfile,
}: StudentSpotlightModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [verifiedRank, setVerifiedRank] = useState<VerifiedStudentRankDTO | null>(null);
  const [rankLoading, setRankLoading] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setVerifiedRank(null);
    if (!story?.linkedUserUid) return;
    let active = true;
    setRankLoading(true);
    fetchVerifiedRankByUid(story.linkedUserUid)
      .then((res) => {
        if (active && res) setVerifiedRank(res);
      })
      .finally(() => {
        if (active) setRankLoading(false);
      });
    return () => {
      active = false;
    };
  }, [story?.id, story?.linkedUserUid]);

  // Body scroll lock & Escape close
  useEffect(() => {
    if (!story) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [story, onClose]);

  if (typeof document === 'undefined') return null;

  const initialOffset = (() => {
    if (!originRect || typeof window === 'undefined') {
      return { x: 0, y: 24, scale: 0.9 };
    }
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const ox = originRect.left + originRect.width / 2 - cx;
    const oy = originRect.top + originRect.height / 2 - cy;
    return {
      x: Math.max(-360, Math.min(360, ox * 0.45)),
      y: Math.max(-240, Math.min(240, oy * 0.45)),
      scale: 0.84,
    };
  })();

  const hasPhoto = Boolean(story?.avatarDataUrl && !imgFailed);
  const githubUrl = toSafeHttpUrl(story?.githubUrl);
  const linkedinUrl = toSafeHttpUrl(story?.linkedinUrl);
  const portfolioUrl = toSafeHttpUrl(story?.portfolioUrl);
  const instagramUrl = toSafeHttpUrl(story?.instagramUrl);
  const hasSocials = Boolean(githubUrl || linkedinUrl || portfolioUrl || instagramUrl);

  const awardsList = [
    ...(story?.awards || []),
    ...(story?.achievement && !(story.awards || []).includes(story.achievement)
      ? [story.achievement]
      : []),
  ].filter(Boolean);

  const tierId = verifiedRank?.tierId || rankEntry?.tierId;
  const divisionLabel = verifiedRank?.divisionLabel || rankEntry?.divisionLabel;
  const rankName = verifiedRank?.rankName || rankEntry?.rankName;
  const stars = verifiedRank?.stars ?? rankEntry?.stars ?? 0;
  const totalXp = verifiedRank?.totalXp ?? rankEntry?.totalXp;

  return createPortal(
    <AnimatePresence>
      {story && (
        <motion.div
          key="spotlight-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-[#030612]/80 backdrop-blur-md"
        >
          <motion.div
            key={story.id}
            role="dialog"
            aria-modal="true"
            aria-labelledby="spotlight-modal-title"
            initial={{
              opacity: 0,
              x: initialOffset.x,
              y: initialOffset.y,
              scale: initialOffset.scale,
            }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 290, damping: 28, mass: 0.9 }}
            onClick={(e) => e.stopPropagation()}
            className="spotlight-modal-glass relative w-[94vw] sm:w-[90vw] lg:w-[82vw] max-w-6xl max-h-[88vh] rounded-3xl overflow-hidden flex flex-col"
          >
            {/* Top accent hairline */}
            <div
              aria-hidden="true"
              className="h-[2px] w-full shrink-0 bg-gradient-to-r from-cyan-400 via-[#FF9933] to-amber-300"
            />

            {/* Animated Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close student spotlight profile"
              className="absolute top-4 right-4 z-30 h-10 w-10 rounded-full border border-white/15 bg-[#080B16]/85 text-slate-200 hover:text-cyan-300 hover:border-cyan-400/60 hover:rotate-90 flex items-center justify-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Two-column desktop / vertically scrollable mobile layout */}
            <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[360px_1fr] items-stretch">
              {/* LEFT SIDE: Portrait, Identity, Rank Medal, Socials */}
              <div className="relative p-6 sm:p-8 lg:overflow-y-auto bg-gradient-to-b from-[#0C1734]/85 via-[#091024]/90 to-[#070B18]/95 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col items-center text-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.08, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="spotlight-avatar-ring-lg w-44 h-44 sm:w-52 sm:h-52 lg:w-60 lg:h-60 mb-6 shrink-0"
                >
                  <div className="w-full h-full rounded-[1.35rem] overflow-hidden bg-gradient-to-br from-[#0F1B3B] via-[#0A1126] to-[#1B1333] flex items-center justify-center">
                    {hasPhoto ? (
                      <img
                        src={story.avatarDataUrl}
                        alt={story.studentName}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-6xl font-bold tracking-tight bg-gradient-to-br from-cyan-300 via-amber-200 to-[#FF9933] bg-clip-text text-transparent">
                        {story.initials || getInitials(story.studentName)}
                      </span>
                    )}
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.14, duration: 0.3 }}
                  className="space-y-1.5 w-full"
                >
                  <p className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-cyan-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {story.memberStatus?.trim() ||
                        (story.verified !== false ? 'Verified NAVARAS Member' : 'NAVARAS Member')}
                    </span>
                  </p>
                  <h2
                    id="spotlight-modal-title"
                    className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white"
                  >
                    {story.studentName}
                  </h2>
                  {story.designation && (
                    <p className="text-sm font-medium text-amber-300">{story.designation}</p>
                  )}
                  <p className="text-sm text-slate-300/90">
                    {story.branch} · {story.academicYear}
                  </p>
                  {story.collegeName && (
                    <p className="text-xs text-slate-400">{story.collegeName}</p>
                  )}
                </motion.div>

                {/* Live 3D Rank Medal (only when linked account exists) */}
                {(tierId || rankLoading) && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2, duration: 0.32 }}
                    className="mt-6 w-full pt-5 border-t border-white/10"
                  >
                    {rankLoading && !tierId ? (
                      <div className="h-28 rounded-2xl spotlight-skeleton" />
                    ) : tierId ? (
                      <div className="flex flex-col items-center gap-2">
                        <RankMedalCrest
                          tierId={tierId}
                          divisionLabel={divisionLabel}
                          stars={stars}
                          size="md"
                          floating
                          interactive
                        />
                        <p className="text-sm font-semibold text-white">
                          {rankName} {divisionLabel}
                        </p>
                        {totalXp !== undefined && (
                          <p className="text-xs text-amber-300 tabular-nums font-mono">
                            {totalXp.toLocaleString()} XP
                          </p>
                        )}
                      </div>
                    ) : null}
                  </motion.div>
                )}

                {/* Social & Portfolio Links (only if provided) */}
                {hasSocials && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.26, duration: 0.3 }}
                    className="mt-6 pt-5 border-t border-white/10 w-full flex flex-wrap items-center justify-center gap-2.5"
                  >
                    {githubUrl && (
                      <a
                        href={githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:border-cyan-400/60 hover:text-cyan-200 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors"
                      >
                        <Github className="w-3.5 h-3.5" />
                        GitHub
                      </a>
                    )}
                    {linkedinUrl && (
                      <a
                        href={linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:border-cyan-400/60 hover:text-cyan-200 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors"
                      >
                        <Linkedin className="w-3.5 h-3.5" />
                        LinkedIn
                      </a>
                    )}
                    {portfolioUrl && (
                      <a
                        href={portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:border-amber-300/60 hover:text-amber-200 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        Portfolio
                      </a>
                    )}
                    {instagramUrl && (
                      <a
                        href={instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:border-[#FF9933]/60 hover:text-amber-200 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors"
                      >
                        <Instagram className="w-3.5 h-3.5" />
                        Instagram
                      </a>
                    )}
                  </motion.div>
                )}

                {story.linkedUserUid && onOpenFullProfile && (
                  <div className="mt-5 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenFullProfile(story.linkedUserUid!);
                      }}
                      className="btn-secondary w-full py-2.5 px-4 text-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Full Member Profile
                    </button>
                  </div>
                )}
              </div>

              {/* RIGHT SIDE: Full Testimonial, About, Stats, Skills, Projects, Achievements */}
              <div className="p-6 sm:p-8 lg:p-10 lg:overflow-y-auto space-y-8">
                {/* Category label */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1, duration: 0.3 }}
                  className="flex items-center gap-2 text-xs font-medium text-amber-300 pr-10"
                >
                  <span>{story.featured ? 'Featured Spotlight' : getStoryCategoryLabel(story.category)}</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-cyan-300/90">Verified Student Voice</span>
                </motion.div>

                {/* Complete Testimonial */}
                <motion.section
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15, duration: 0.34 }}
                  className="relative"
                >
                  <Quote className="w-8 h-8 text-[#FF9933] mb-3" />
                  <blockquote className="font-display text-xl sm:text-2xl text-white font-medium leading-relaxed">
                    “{story.story}”
                  </blockquote>
                </motion.section>

                {/* Verified Live Stats (only if real server data exists) */}
                {verifiedRank && (
                  <motion.section
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2, duration: 0.32 }}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-white/10"
                  >
                    {[
                      { label: 'Total XP', value: verifiedRank.totalXp.toLocaleString(), icon: Zap, color: 'text-amber-300' },
                      { label: 'Tasks Done', value: String(verifiedRank.completedTasks), icon: UserCheck, color: 'text-cyan-300' },
                      { label: 'Day Streak', value: String(verifiedRank.currentStreak), icon: Flame, color: 'text-[#FF9933]' },
                      { label: 'Badges', value: String(verifiedRank.badgesCount), icon: Trophy, color: 'text-emerald-300' },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] text-slate-400">{stat.label}</span>
                          <stat.icon className={`w-3.5 h-3.5 ${stat.color}`} />
                        </div>
                        <p className="font-mono text-xl font-bold text-white tabular-nums">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </motion.section>
                )}

                {/* About Student */}
                {story.about && (
                  <motion.section
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.22, duration: 0.32 }}
                    className="pt-6 border-t border-white/10 space-y-2.5"
                  >
                    <h3 className="text-sm font-semibold text-cyan-300 tracking-wide">
                      About {story.studentName}
                    </h3>
                    <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed whitespace-pre-line max-w-[68ch]">
                      {story.about}
                    </p>
                  </motion.section>
                )}

                {/* Skills & Expertise */}
                {story.skills && story.skills.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.26, duration: 0.32 }}
                    className="pt-6 border-t border-white/10 space-y-3"
                  >
                    <h3 className="text-sm font-semibold text-cyan-300 tracking-wide">
                      Skills &amp; Expertise
                    </h3>
                    <p className="text-sm text-slate-200 leading-relaxed">
                      {story.skills.join(' · ')}
                    </p>
                  </motion.section>
                )}

                {/* Projects & Innovations */}
                {story.projects && story.projects.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.32 }}
                    className="pt-6 border-t border-white/10 space-y-3"
                  >
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-300 tracking-wide">
                      <Rocket className="w-4 h-4 text-[#FF9933]" />
                      Projects &amp; Innovations
                    </h3>
                    <ul className="space-y-2.5">
                      {story.projects.map((proj, idx) => (
                        <li
                          key={`${proj}-${idx}`}
                          className="rounded-xl bg-white/[0.035] border border-white/10 px-4 py-3 text-sm text-slate-200 leading-relaxed"
                        >
                          {proj}
                        </li>
                      ))}
                    </ul>
                  </motion.section>
                )}

                {/* Achievements & Awards */}
                {awardsList.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.34, duration: 0.32 }}
                    className="pt-6 border-t border-white/10 space-y-3"
                  >
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-300 tracking-wide">
                      <Award className="w-4 h-4 text-amber-300" />
                      Achievements &amp; Awards
                    </h3>
                    <ul className="space-y-2.5">
                      {awardsList.map((item, idx) => (
                        <li
                          key={`${item}-${idx}`}
                          className="rounded-xl bg-amber-400/[0.06] border border-amber-300/20 px-4 py-3 text-sm text-amber-100 leading-relaxed"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </motion.section>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
