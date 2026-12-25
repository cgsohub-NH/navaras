import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from './useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const [showReconnected, setShowReconnected] = useState(false);
  const [updateHandler, setUpdateHandler] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      setShowReconnected(false);
      return;
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setShowReconnected(true);
      const timer = window.setTimeout(() => setShowReconnected(false), 3200);
      return () => window.clearTimeout(timer);
    }
  }, [isOnline]);

  useEffect(() => {
    const onSwUpdate = (event: Event) => {
      const custom = event as CustomEvent<{ updateSW?: (reloadPage?: boolean) => Promise<void> }>;
      if (typeof custom.detail?.updateSW === 'function') {
        setUpdateHandler(() => custom.detail.updateSW!);
      }
    };
    window.addEventListener('navaras-sw-update', onSwUpdate);
    return () => window.removeEventListener('navaras-sw-update', onSwUpdate);
  }, []);

  const showOfflineBanner = !isOnline || showReconnected;
  const showUpdateBanner = isOnline && !showReconnected && Boolean(updateHandler);

  return (
    <AnimatePresence>
      {showOfflineBanner && (
        <motion.div
          key="offline-toast"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-5 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
            isOnline
              ? 'border-emerald-400/50 bg-[#081C15]/95 text-emerald-200'
              : 'border-[#FF9933]/60 bg-[#1A120A]/95 text-[#FFD29E]'
          }`}
        >
          {isOnline ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Back online — syncing live updates</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-[#FF9933] shrink-0" />
              <span>Offline mode — viewing cached shell</span>
            </>
          )}
        </motion.div>
      )}

      {showUpdateBanner && (
        <motion.div
          key="sw-update-toast"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-5 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-full border border-cyan-400/45 bg-[#0B1224]/95 px-4 py-2 text-xs font-semibold text-slate-100 shadow-2xl backdrop-blur-xl"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="truncate">App update ready</span>
          <button
            type="button"
            onClick={() => updateHandler?.(true)}
            className="rounded-full bg-[#FF9933] px-2.5 py-0.5 text-[11px] font-bold text-[#080B16] hover:brightness-105 transition"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setUpdateHandler(null)}
            className="text-slate-400 hover:text-white transition-colors"
            aria-label="Dismiss update notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
