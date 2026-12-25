import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  ExternalLink,
  Printer,
  Rocket,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  fetchAllBadges,
  fetchMyBadges,
  fetchMyVerifiedCertificates,
  type DigitalBadgeDTO,
  type EarnedBadgeDTO,
  type VerifiedCertificateDTO,
} from '../../lib/platformClient';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { computeRankFromXp } from '../../lib/rankSystem';
import { RankShowcaseGallery } from '../ranks/RankShowcaseGallery';

const ICON_MAP: Record<string, typeof Award> = {
  rocket: Rocket,
  users: Users,
  shield: Shield,
  sparkles: Sparkles,
  compass: Compass,
  trophy: Trophy,
  award: Award,
};

export function AchievementsPanel({ onOpenVerify }: { onOpenVerify: (code: string) => void }) {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState<DigitalBadgeDTO[]>([]);
  const [earned, setEarned] = useState<EarnedBadgeDTO[]>([]);
  const [certs, setCerts] = useState<VerifiedCertificateDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchAllBadges(),
      fetchMyBadges().catch(() => []),
      fetchMyVerifiedCertificates().catch(() => []),
    ])
      .then(([all, mine, myCerts]) => {
        setCatalog(all);
        setEarned(mine);
        setCerts(myCerts);
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Unable to load achievements.', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const earnedIds = new Set(earned.map((b) => b.badgeId));

  if (loading) {
    return (
      <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-500">
        Loading your digital badges and verified certificates...
      </div>
    );
  }

  const currentRank = computeRankFromXp(profile?.xpTotal || 0);

  return (
    <div className="space-y-6">
      {/* 3D Rank Medal Gallery */}
      <div className="rounded-3xl border border-white/15 bg-[#080E20]/95 p-6 sm:p-8 shadow-2xl">
        <RankShowcaseGallery currentXp={profile?.xpTotal || 0} currentTierId={currentRank.tierId} compact />
      </div>

      {/* Digital Badges */}
      <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-[#FF9933]" />
              Digital Badges ({earned.length} / {catalog.length} Earned)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Earn verifiable badges automatically by shipping projects, forming teams, mentoring, or winning campus recognition.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {catalog.map((badge) => {
            const isEarned = earnedIds.has(badge.id);
            const earnedRecord = earned.find((b) => b.badgeId === badge.id);
            const Icon = ICON_MAP[badge.iconKey] || Award;
            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-4 transition-all ${
                  isEarned
                    ? 'border-emerald-400/60 bg-white/85 dark:bg-[#0D1326]/90 shadow-md'
                    : 'border-slate-200/70 dark:border-slate-700/70 bg-white/45 dark:bg-[#080B16]/40 opacity-75'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 text-white shadow"
                    style={{ backgroundColor: isEarned ? badge.colorHex : '#64748B' }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-display text-sm font-bold text-[#080B16] dark:text-white truncate">
                        {badge.title}
                      </h4>
                      {isEarned && <CheckCircle2 className="w-4 h-4 text-[#138808] dark:text-emerald-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {badge.category} · +{badge.xpBonus} XP
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-3">{badge.description}</p>
                {isEarned && earnedRecord ? (
                  <p className="text-[11px] text-[#138808] dark:text-emerald-400 font-semibold mt-2">
                    Earned {new Date(earnedRecord.awardedAt).toLocaleDateString('en-IN')}
                    {earnedRecord.awardedByName ? ` · ${earnedRecord.awardedByName}` : ''}
                  </p>
                ) : badge.criteriaText ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                    How to unlock: {badge.criteriaText}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Verified Certificates Ledger */}
      <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 space-y-4">
        <div>
          <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#000080] dark:text-[#FF9933]" />
            Verified Platform Certificates (SHA-256)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Cryptographically fingerprinted certificates verifiable publicly by employers and universities.
          </p>
        </div>

        {certs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No platform certificates issued yet. Keep building projects and earning recognition!
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {certs.map((cert) => (
              <div
                key={cert.certCode}
                className="rounded-2xl border border-white/80 dark:border-slate-700/70 bg-white/80 dark:bg-[#0D1326]/90 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#000080] dark:text-[#FF9933]">{cert.certCode}</p>
                    <h4 className="font-display text-base font-bold text-[#080B16] dark:text-white mt-0.5">
                      {cert.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {cert.rankTitle} · {cert.periodLabel} · Issued by {cert.issuedByName}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                      cert.status === 'issued'
                        ? 'bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}
                  >
                    {cert.status}
                  </span>
                </div>
                <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 break-all bg-slate-100/80 dark:bg-[#080B16]/70 rounded-lg p-2">
                  SHA-256: {cert.verificationHash}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    onClick={() => onOpenVerify(cert.certCode)}
                    className="btn-navaras btn-navaras-primary px-3.5 py-1.5 text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Verify Publicly
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="btn-navaras btn-navaras-outline px-3.5 py-1.5 text-xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
