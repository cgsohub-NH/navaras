import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Flame,
  FolderGit2,
  Github,
  Globe,
  Linkedin,
  Pencil,
  ShieldCheck,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { RankMedalCrest } from '../ranks/RankMedalCrest';
import { RoleBadge } from '../RoleBadge';
import type { NavarasRoleKey } from '../../db/permissions';
import type { MissionBadgeDTO } from '../../lib/dailyMissionsClient';
import type { ComputedRankProfile } from '../../lib/rankSystem';
import type { CertificateItem, ProjectItem, UserProfile } from '../../types';

interface StudentProfileModalProps {
  open: boolean;
  onClose: () => void;
  onEditProfile: () => void;
  onSelectProject?: (project: ProjectItem) => void;
  onOpenVerify?: (certId: string) => void;
  profile: UserProfile | null;
  fallbackName: string;
  email?: string | null;
  roleKey?: NavarasRoleKey | string;
  completionPct: number;
  missingFields: string[];
  totalXp: number;
  completedTasks: number;
  currentStreak: number;
  rankProfile: ComputedRankProfile | null;
  unlockedBadges: MissionBadgeDTO[];
  projects: ProjectItem[];
  certificates: CertificateItem[];
}

function toSafeHttpUrl(raw?: string): string | undefined {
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

export function StudentProfileModal({
  open,
  onClose,
  onEditProfile,
  onSelectProject,
  onOpenVerify,
  profile,
  fallbackName,
  email,
  roleKey,
  completionPct,
  missingFields,
  totalXp,
  completedTasks,
  currentStreak,
  rankProfile,
  unlockedBadges,
  projects,
  certificates,
}: StudentProfileModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [profile?.photoDataUrl]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const displayName = profile?.displayName || fallbackName || 'Innovator';
  const hasPhoto = Boolean(profile?.photoDataUrl && !imgFailed);
  const githubUrl = toSafeHttpUrl(profile?.github);
  const linkedinUrl = toSafeHttpUrl(profile?.linkedin);
  const portfolioUrl = toSafeHttpUrl(profile?.portfolio);
  const hasSocials = Boolean(githubUrl || linkedinUrl || portfolioUrl);

  const levelNumber = rankProfile ? rankProfile.order : Math.max(1, Math.floor(totalXp / 250) + 1);
  const rankTitle = rankProfile?.displayTitle || 'Bronze I';

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="student-profile-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-[#030612]/80 backdrop-blur-md"
        >
          <motion.div
            key="student-profile-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-profile-modal-title"
            initial={{ opacity: 0, scale: 0.9, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28, mass: 0.9 }}
            onClick={(e) => e.stopPropagation()}
            className="spotlight-modal-glass relative w-[95vw] max-w-4xl max-h-[88vh] rounded-3xl overflow-hidden flex flex-col"
          >
            {/* Top Tricolor + Cyan Accent Line */}
            <div
              aria-hidden="true"
              className="h-[3px] w-full shrink-0 bg-gradient-to-r from-[#FF9933] via-cyan-400 to-[#138808]"
            />

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close student profile panel"
              className="absolute top-4 right-4 z-30 h-9 w-9 rounded-full border border-white/15 bg-[#080B16]/85 text-slate-200 hover:text-cyan-300 hover:border-cyan-400/60 hover:rotate-90 flex items-center justify-center transition-all duration-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[290px_1fr] items-stretch">
              {/* LEFT SIDE: Identity, Photo, Rank Medal, Socials, Edit */}
              <div className="p-6 sm:p-7 bg-gradient-to-b from-[#0C1734]/90 via-[#081024]/95 to-[#060B18]/98 border-b md:border-b-0 md:border-r border-white/10 flex flex-col items-center text-center gap-5">
                <motion.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.06, duration: 0.3 }}
                  className="spotlight-avatar-ring-lg w-32 h-32 sm:w-36 sm:h-36 shrink-0"
                >
                  <div className="w-full h-full rounded-[1.35rem] overflow-hidden bg-gradient-to-br from-[#0F1B3B] via-[#0A1126] to-[#1B1333] flex items-center justify-center">
                    {hasPhoto ? (
                      <img
                        src={profile!.photoDataUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-4xl font-bold bg-gradient-to-br from-cyan-300 via-amber-200 to-[#FF9933] bg-clip-text text-transparent">
                        {profile?.initials || displayName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                </motion.div>

                <div className="space-y-1.5 w-full">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {roleKey && <RoleBadge roleKey={roleKey as NavarasRoleKey} compact />}
                    {profile?.verified && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                        <BadgeCheck className="w-3.5 h-3.5" /> Verified
                      </span>
                    )}
                  </div>
                  <h2
                    id="student-profile-modal-title"
                    className="font-display text-2xl font-bold tracking-tight text-white"
                  >
                    {displayName}
                  </h2>
                  <p className="text-xs text-cyan-300">
                    {profile?.branch || profile?.department || 'Campus Member'}
                    {profile?.yearOfStudy ? ` · ${profile.yearOfStudy}` : ''}
                    {profile?.currentSemester ? ` · ${profile.currentSemester}` : ''}
                  </p>
                  {profile?.college && (
                    <p className="text-xs text-slate-300/85">{profile.college}</p>
                  )}
                  {profile?.memberId && (
                    <p className="text-[11px] font-mono text-amber-300/90">
                      ID: {profile.memberId}
                    </p>
                  )}
                  {email && (
                    <p className="text-[11px] text-slate-400 truncate">{email}</p>
                  )}
                </div>

                {/* Live 3D Rank Medal */}
                {rankProfile && (
                  <div className="w-full pt-4 border-t border-white/10 flex flex-col items-center gap-1.5">
                    <RankMedalCrest
                      tierId={rankProfile.tierId}
                      divisionLabel={rankProfile.divisionLabel}
                      stars={rankProfile.stars}
                      size="md"
                      floating
                      interactive
                    />
                    <p className="text-sm font-semibold text-white">{rankTitle}</p>
                    <p className="text-[11px] font-mono text-amber-300 tabular-nums">
                      Level {levelNumber} · {totalXp.toLocaleString()} XP
                    </p>
                  </div>
                )}

                {/* Social links */}
                {hasSocials && (
                  <div className="w-full pt-4 border-t border-white/10 flex flex-wrap justify-center gap-2">
                    {githubUrl && (
                      <a
                        href={githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 hover:border-cyan-400/60 px-3 py-1.5 text-[11px] text-slate-200 hover:text-cyan-200"
                      >
                        <Github className="w-3.5 h-3.5" /> GitHub
                      </a>
                    )}
                    {linkedinUrl && (
                      <a
                        href={linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 hover:border-cyan-400/60 px-3 py-1.5 text-[11px] text-slate-200 hover:text-cyan-200"
                      >
                        <Linkedin className="w-3.5 h-3.5" /> LinkedIn
                      </a>
                    )}
                    {portfolioUrl && (
                      <a
                        href={portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 hover:border-amber-300/60 px-3 py-1.5 text-[11px] text-slate-200 hover:text-amber-200"
                      >
                        <Globe className="w-3.5 h-3.5" /> Portfolio
                      </a>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditProfile();
                  }}
                  className="btn-primary w-full py-2.5 px-4 text-xs mt-auto"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Profile
                </button>
              </div>

              {/* RIGHT SIDE: Completion, KPIs, Bio, Skills, Achievements, Projects, Certs */}
              <div className="p-6 sm:p-8 space-y-6">
                {/* Profile Completion Meter */}
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      Profile Completion
                    </span>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      {completionPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FF9933] via-cyan-400 to-[#138808] transition-all duration-500"
                      style={{ width: `${Math.max(4, Math.min(100, completionPct))}%` }}
                    />
                  </div>
                  {missingFields.length > 0 ? (
                    <p className="text-[11px] text-slate-400">
                      Add to reach 100%: {missingFields.slice(0, 4).join(', ')}
                    </p>
                  ) : (
                    <p className="text-[11px] text-emerald-300">
                      Your innovation profile is complete and ready to shine.
                    </p>
                  )}
                </div>

                {/* Live Stats Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Total XP', value: totalXp.toLocaleString(), icon: Zap, color: 'text-amber-300' },
                    { label: 'Tasks Done', value: String(completedTasks), icon: CheckCircle2, color: 'text-cyan-300' },
                    { label: 'Day Streak', value: String(currentStreak), icon: Flame, color: 'text-[#FF9933]' },
                    { label: 'Projects', value: String(projects.length), icon: FolderGit2, color: 'text-emerald-300' },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl bg-white/[0.035] border border-white/10 p-3">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>{s.label}</span>
                        <s.icon className={`w-3.5 h-3.5 ${s.color}`} />
                      </div>
                      <p className="font-mono text-lg font-bold text-white tabular-nums">{s.value}</p>
                    </div>
                  ))}
                </div>

                {/* Bio */}
                {profile?.bio && (
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <h3 className="text-xs font-semibold text-cyan-300">About Me</h3>
                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                      {profile.bio}
                    </p>
                  </div>
                )}

                {/* Skills */}
                {profile?.skills && profile.skills.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <h3 className="text-xs font-semibold text-cyan-300">Skills &amp; Expertise</h3>
                    <p className="text-sm text-slate-200 leading-relaxed">
                      {profile.skills.join(' · ')}
                    </p>
                  </div>
                )}

                {/* Achievements / Badges */}
                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <h3 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" /> Achievements &amp; Badges ({unlockedBadges.length})
                  </h3>
                  {unlockedBadges.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Complete daily missions and build projects to unlock verified badges.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {unlockedBadges.slice(0, 6).map((b) => (
                        <div
                          key={b.id}
                          className="rounded-xl bg-amber-400/[0.06] border border-amber-300/20 px-3.5 py-2.5"
                        >
                          <p className="text-xs font-semibold text-amber-100">{b.title}</p>
                          <p className="text-[11px] text-slate-400 line-clamp-1">{b.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Uploaded Projects */}
                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <h3 className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                    <FolderGit2 className="w-3.5 h-3.5" /> Uploaded Projects ({projects.length})
                  </h3>
                  {projects.length === 0 ? (
                    <p className="text-xs text-slate-400">No projects uploaded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {projects.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            if (onSelectProject) {
                              onClose();
                              onSelectProject(p);
                            }
                          }}
                          className="w-full text-left rounded-xl bg-white/[0.035] hover:bg-white/[0.07] border border-white/10 hover:border-cyan-400/40 px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{p.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {p.category} · {p.status}
                            </p>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Issued Certificates */}
                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <h3 className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" /> Verified Certificates ({certificates.length})
                  </h3>
                  {certificates.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Top performers earn official QR-verified NAVARAS certificates.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {certificates.slice(0, 4).map((c) => (
                        <button
                          key={c.certId}
                          type="button"
                          onClick={() => {
                            if (onOpenVerify) {
                              onClose();
                              onOpenVerify(c.certId);
                            }
                          }}
                          className="w-full text-left rounded-xl bg-emerald-500/[0.07] hover:bg-emerald-500/[0.12] border border-emerald-400/20 px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-emerald-100 truncate">
                              {c.rankTitle} · {c.periodLabel}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400 truncate">
                              {c.certId}
                            </p>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
