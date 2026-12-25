import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Info,
  Laptop,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { type PWAPlatform, usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'pill' | 'full' | 'compact';
  className?: string;
}

const DISMISS_KEY = 'navaras_pwa_guide_dismissed_at';

export function PWAInstallButton({
  variant = 'pill',
  className = '',
}: PWAInstallButtonProps) {
  const {
    isInstalled,
    isInstallable,
    platform,
    isSafari,
    isInAppBrowser,
    isInIframe,
    isPreviewHost,
    promptInstall,
  } = usePWAInstall();

  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState<PWAPlatform>(platform);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSelectedTab(platform);
  }, [platform]);

  // Close modal on Escape key for accessibility
  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  const handleClose = () => {
    setGuideOpen(false);
    setFeedback(null);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  };

  const handleNativeInstall = async () => {
    if (installing) return;
    setInstalling(true);
    setFeedback(null);
    try {
      const result = await promptInstall();
      if (result === 'accepted') {
        setGuideOpen(false);
        return;
      }
      if (result === 'dismissed') {
        setFeedback('Install prompt was cancelled. You can install anytime from this menu.');
        return;
      }
      setFeedback('Your browser did not provide an automatic install prompt. Follow the steps below.');
      setGuideOpen(true);
    } finally {
      setInstalling(false);
    }
  };

  const handleTriggerClick = async () => {
    if (isInstalled || installing) {
      return;
    }
    if (isInstallable) {
      await handleNativeInstall();
      return;
    }
    setFeedback(null);
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2400);
    } catch {
      setCopiedUrl(false);
    }
  };

  if (isInstalled) {
    return null;
  }

  const buttonClasses =
    variant === 'full'
      ? `btn-accent w-full py-2.5 text-sm justify-center ${className}`
      : variant === 'compact'
        ? `btn-secondary px-3.5 py-2 text-xs min-h-[40px] ${className}`
        : `btn-secondary px-4 py-2 text-xs ${className}`;

  const tabs: Array<{ id: PWAPlatform; label: string; icon: typeof Smartphone }> = [
    { id: 'android', label: 'Android', icon: Smartphone },
    { id: 'ios', label: 'iPhone / iPad', icon: Share },
    { id: 'desktop', label: 'Desktop', icon: Laptop },
  ];

  return (
    <>
      <button
        type="button"
        onClick={handleTriggerClick}
        disabled={installing}
        className={`${buttonClasses} disabled:opacity-60`}
        aria-label="Install NAVARAS App"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{installing ? 'Opening…' : 'Install App'}</span>
      </button>

      <AnimatePresence>
        {guideOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#040712]/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
            onClick={handleClose}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl border border-cyan-400/35 bg-[#0B1224] text-slate-100 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="install-guide-title"
            >
              {/* Subtle top brand glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FF9933]/80 to-cyan-400/70"
              />

              <button
                type="button"
                onClick={handleClose}
                className="absolute right-3.5 top-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>

              {/* App Header */}
              <div className="flex items-center gap-3.5 pr-10 mb-4">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#FF9933]/40 bg-[#080B16] shadow-lg shadow-[#FF9933]/10">
                  <img
                    src="/pwa-192x192.png"
                    alt="NAVARAS App Icon"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    id="install-guide-title"
                    className="text-lg font-bold text-white leading-tight"
                  >
                    Install NAVARAS App
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400 leading-snug">
                    Launch directly from your home screen with your same login, missions, projects &amp; wallet.
                  </p>
                </div>
              </div>

              {/* Direct install action when browser supports native prompt */}
              {isInstallable && (
                <button
                  type="button"
                  onClick={handleNativeInstall}
                  disabled={installing}
                  className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF9933] to-[#FF7A18] px-4 py-3 text-sm font-bold text-[#080B16] shadow-lg shadow-[#FF9933]/20 hover:brightness-105 active:scale-[0.99] transition disabled:opacity-60"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{installing ? 'Opening Install Prompt…' : 'Install NAVARAS Now'}</span>
                </button>
              )}

              {/* Environment warnings (honest explanations) */}
              {isInIframe && (
                <div className="mb-4 rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-3 text-xs text-cyan-100 leading-relaxed">
                  <div className="flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 text-cyan-400 mt-0.5" />
                    <div className="min-w-0">
                      <strong className="text-white">Preview Frame Detected:</strong> Browsers block automatic app installation inside embedded preview frames. Copy this URL and open it directly in Chrome, Edge, or Safari to install.
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-400/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-400/25 transition-colors"
                      >
                        {copiedUrl ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>URL Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy App URL</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!isInIframe && isPreviewHost && (
                <div className="mb-4 rounded-2xl border border-[#FF9933]/35 bg-[#FF9933]/10 p-3 text-xs text-[#FFD7AD] leading-relaxed flex items-start gap-2">
                  <ExternalLink className="w-4 h-4 shrink-0 text-[#FF9933] mt-0.5" />
                  <span>
                    You are viewing a development preview address. Once published to your live HTTPS production domain, installing keeps your permanent app link.
                  </span>
                </div>
              )}

              {isInAppBrowser && (
                <div className="mb-4 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-100 leading-relaxed">
                  <strong>In-app browser detected:</strong> Open this page in <strong>Chrome</strong> (Android) or <strong>Safari</strong> (iPhone/iPad) to install NAVARAS.
                </div>
              )}

              {feedback && (
                <div className="mb-4 rounded-xl border border-slate-700 bg-white/5 px-3 py-2 text-xs text-slate-300">
                  {feedback}
                </div>
              )}

              {/* Platform tabs */}
              <div
                className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#080B16] p-1 mb-4"
                role="tablist"
                aria-label="Choose device platform"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = selectedTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedTab(tab.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#FF9933]/20 text-[#FFBE7B] border border-[#FF9933]/40'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Platform-specific instructions */}
              {selectedTab === 'android' && (
                <ol className="space-y-2.5 text-sm text-slate-200">
                  <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF9933]/20 text-[#FF9933] font-bold text-xs">
                      1
                    </span>
                    <span className="leading-relaxed">
                      Open NAVARAS in <strong>Google Chrome</strong> on your Android phone.
                    </span>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400 font-bold text-xs">
                      2
                    </span>
                    <span className="leading-relaxed">
                      Tap the menu icon <MoreVertical className="inline w-4 h-4 -mt-0.5 text-cyan-400" /> in the top-right corner of Chrome.
                    </span>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs">
                      3
                    </span>
                    <span className="leading-relaxed">
                      Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) and confirm.
                    </span>
                  </li>
                </ol>
              )}

              {selectedTab === 'ios' && (
                <div className="space-y-2.5">
                  {!isSafari && platform === 'ios' && (
                    <p className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                      On iPhone and iPad, installation works best from <strong>Safari</strong>.
                    </p>
                  )}
                  <ol className="space-y-2.5 text-sm text-slate-200">
                    <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF9933]/20 text-[#FF9933] font-bold text-xs">
                        1
                      </span>
                      <span className="leading-relaxed">
                        Open NAVARAS in <strong>Safari</strong> and tap the{' '}
                        <Share className="inline w-4 h-4 mx-0.5 -mt-0.5 text-cyan-400" />{' '}
                        <strong>Share</strong> button.
                      </span>
                    </li>
                    <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400 font-bold text-xs">
                        2
                      </span>
                      <span className="leading-relaxed">
                        Scroll down and tap{' '}
                        <PlusSquare className="inline w-4 h-4 mx-0.5 -mt-0.5 text-[#FF9933]" />{' '}
                        <strong>Add to Home Screen</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs">
                        3
                      </span>
                      <span className="leading-relaxed">
                        Tap <strong>Add</strong> in the top-right corner to place NAVARAS on your Home Screen.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {selectedTab === 'desktop' && (
                <ol className="space-y-2.5 text-sm text-slate-200">
                  <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF9933]/20 text-[#FF9933] font-bold text-xs">
                      1
                    </span>
                    <span className="leading-relaxed">
                      Open NAVARAS in <strong>Chrome</strong> or <strong>Microsoft Edge</strong> on your computer.
                    </span>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400 font-bold text-xs">
                      2
                    </span>
                    <span className="leading-relaxed">
                      Click the <strong>Install</strong> icon inside the right edge of the address bar (or open browser menu → <strong>Cast, save, and share</strong>).
                    </span>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs">
                      3
                    </span>
                    <span className="leading-relaxed">
                      Click <strong>Install</strong> to launch NAVARAS as a standalone app window.
                    </span>
                  </li>
                </ol>
              )}

              <div className="mt-5 flex items-center justify-between gap-3 pt-4 border-t border-white/10">
                <p className="text-[11px] text-slate-400 leading-snug">
                  Installs as a Progressive Web App — no APK or app store needed. Uses your existing NAVARAS account.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="shrink-0 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
