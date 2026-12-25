import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  IndianRupee,
  Sparkles,
  Trophy,
  Wallet,
} from 'lucide-react';
import {
  claimDailyLoginXp,
  fetchMyXpProgress,
  fetchRecommendedOpportunities,
  fetchWalletSummary,
  type RecommendedOpportunitiesResponse,
  type WalletSummaryResponse,
  type XpProgressResponse,
} from '../../lib/ecosystemMasterClient';
import { useToast } from '../../contexts/ToastContext';
import type { PageRoute } from '../../types';

export function StudentMasterOverviewWidget({
  onNavigate,
  onOpenWallet,
}: {
  onNavigate: (route: PageRoute, query?: string) => void;
  onOpenWallet: () => void;
}) {
  const { showToast } = useToast();
  const [xpData, setXpData] = useState<XpProgressResponse | null>(null);
  const [wallet, setWallet] = useState<WalletSummaryResponse | null>(null);
  const [rec, setRec] = useState<RecommendedOpportunitiesResponse | null>(null);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(async () => {
    const [xpRes, walRes, recRes] = await Promise.all([
      fetchMyXpProgress().catch(() => null),
      fetchWalletSummary().catch(() => null),
      fetchRecommendedOpportunities().catch(() => null),
    ]);
    if (xpRes) setXpData(xpRes);
    if (walRes) setWallet(walRes);
    if (recRes) setRec(recRes);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDailyClaim = async () => {
    setClaiming(true);
    try {
      const res = await claimDailyLoginXp();
      showToast(res.message, res.alreadyClaimed ? 'info' : 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim daily XP.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Level Progress + Daily Login XP + Wallet Snapshot */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Level Progress */}
        <div className="lg:col-span-2 rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#0A1328] to-[#0D162C] p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#FF9933]" />
                Current Level ({xpData?.level.levelNumber || 1} / {xpData?.levels.length || 6})
              </p>
              <h3 className="text-xl font-bold text-white mt-0.5">
                {xpData?.level.levelName || 'Beginner'}
                <span className="ml-2 text-sm font-mono font-semibold text-[#FF9933]">
                  {(xpData?.totalXp || 0).toLocaleString('en-IN')} XP
                </span>
              </h3>
            </div>
            <button
              onClick={handleDailyClaim}
              disabled={claiming || xpData?.dailyLogin.claimedToday || xpData?.dailyLogin.enabled === false}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                xpData?.dailyLogin.claimedToday
                  ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 cursor-default'
                  : 'bg-[#FF9933] hover:brightness-110 text-[#080B16] disabled:opacity-50'
              }`}
            >
              {xpData?.dailyLogin.claimedToday ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Daily XP Claimed
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  {claiming ? 'Checking in...' : `Claim +${xpData?.dailyLogin.xpValue || 10} Daily XP`}
                </>
              )}
            </button>
          </div>
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF9933] via-cyan-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${xpData?.level.progressPct ?? 0}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{xpData?.level.progressPct ?? 0}% to next level</span>
              <span>
                {xpData?.level.nextLevelName
                  ? `${xpData.level.xpToNext} XP to ${xpData.level.nextLevelName}`
                  : 'Max level reached!'}
              </span>
            </div>
          </div>
        </div>

        {/* Earnings & Wallet Snapshot */}
        <button
          onClick={onOpenWallet}
          className="text-left rounded-2xl border border-emerald-500/30 hover:border-emerald-400/60 bg-gradient-to-br from-[#071923] to-[#0C1626] p-5 flex flex-col justify-between gap-3 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5" /> Earnings &amp; Wallet
            </p>
            <ArrowRight className="w-4 h-4 text-emerald-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] text-slate-400">Total Earned</p>
              <p className="text-lg font-bold text-emerald-300">
                ₹{(wallet?.summary.totalEarningsInr || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Wallet Balance</p>
              <p className="text-lg font-bold text-cyan-300">
                ₹{(wallet?.summary.walletBalanceInr || 0).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-slate-400">Verified payouts only · XP is never converted to cash</p>
        </button>
      </div>

      {/* Recommended Opportunities */}
      {rec && (rec.earning.length > 0 || rec.internalHiring.length > 0 || rec.competitions.length > 0) && (
        <div className="rounded-2xl border border-white/10 bg-[#0C1224] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Recommended Opportunities</h3>
            <button
              onClick={() => onNavigate('/earning')}
              className="text-xs font-semibold text-emerald-300 hover:underline"
            >
              Open Earning Hub →
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {rec.earning.slice(0, 1).map((e) => (
              <button
                key={`e-${e.id}`}
                onClick={() => onNavigate('/earning')}
                className="text-left rounded-xl border border-emerald-500/25 bg-emerald-500/5 hover:bg-emerald-500/10 p-3.5 transition"
              >
                <p className="text-[10px] uppercase font-semibold text-emerald-300 flex items-center gap-1">
                  <IndianRupee className="w-3 h-3" /> Paid Opportunity
                </p>
                <p className="text-xs font-bold text-white mt-1 line-clamp-1">{e.title}</p>
                <p className="text-[11px] text-emerald-300 font-semibold mt-0.5">
                  ₹{e.rewardAmountInr.toLocaleString('en-IN')}
                </p>
              </button>
            ))}
            {rec.internalHiring.slice(0, 1).map((h) => (
              <button
                key={`h-${h.id}`}
                onClick={() => onNavigate('/dashboard', '?tab=work-with-navaras')}
                className="text-left rounded-xl border border-cyan-500/25 bg-cyan-500/5 hover:bg-cyan-500/10 p-3.5 transition"
              >
                <p className="text-[10px] uppercase font-semibold text-cyan-300 flex items-center gap-1">
                  <Briefcase className="w-3 h-3" /> Work With NAVARAS
                </p>
                <p className="text-xs font-bold text-white mt-1 line-clamp-1">{h.title}</p>
                <p className="text-[11px] text-slate-300 mt-0.5 capitalize">
                  {h.engagementType.replace('_', ' ')}
                  {h.paymentAmountInr > 0 ? ` · ₹${h.paymentAmountInr.toLocaleString('en-IN')}` : ''}
                </p>
              </button>
            ))}
            {rec.competitions.slice(0, 1).map((c) => (
              <button
                key={`c-${c.id}`}
                onClick={() => onNavigate('/competitions')}
                className="text-left rounded-xl border border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/10 p-3.5 transition"
              >
                <p className="text-[10px] uppercase font-semibold text-amber-300 flex items-center gap-1">
                  <Trophy className="w-3 h-3" /> Challenge
                </p>
                <p className="text-xs font-bold text-white mt-1 line-clamp-1">{c.title}</p>
                <p className="text-[11px] text-slate-300 mt-0.5">{c.rewardText || 'Open Competition'}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
