import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export type PWAPlatform = 'android' | 'ios' | 'desktop';

// Global module-level store so an early beforeinstallprompt event fired before
// any React component mounts is never lost.
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalInstalled = false;
let globalListenersAttached = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => cb());
}

export function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaMatch =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return mediaMatch || iosStandalone;
}

export function detectPlatform(): PWAPlatform {
  if (typeof window === 'undefined') return 'desktop';
  const ua = window.navigator.userAgent || '';
  const isIOSDevice =
    (/iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)) &&
    !(window as Window & { MSStream?: unknown }).MSStream;
  if (isIOSDevice) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

export function detectSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /safari/i.test(ua) && !/crios|fxios|edgios|opios|chrome|android/i.test(ua);
}

export function detectInAppBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Twitter|Telegram|Snapchat|LinkedInApp/i.test(
    ua
  );
}

export function detectInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function detectPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1';
}

function attachGlobalListeners() {
  if (globalListenersAttached || typeof window === 'undefined') return;
  globalListenersAttached = true;
  globalInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    globalInstalled = true;
    globalDeferredPrompt = null;
    notifySubscribers();
  });

  const media = window.matchMedia?.('(display-mode: standalone)');
  media?.addEventListener?.('change', (e: MediaQueryListEvent) => {
    if (e.matches) {
      globalInstalled = true;
      globalDeferredPrompt = null;
      notifySubscribers();
    }
  });
}

// Attach immediately at module import time so early events are always captured.
if (typeof window !== 'undefined') {
  attachGlobalListeners();
}

export function usePWAInstall() {
  const [, forceUpdate] = useState(0);
  const [platform] = useState<PWAPlatform>(detectPlatform);
  const [isSafari] = useState<boolean>(detectSafari);
  const [isInAppBrowser] = useState<boolean>(detectInAppBrowser);
  const [isInIframe] = useState<boolean>(detectInIframe);
  const [isPreviewHost] = useState<boolean>(detectPreviewHost);

  useEffect(() => {
    attachGlobalListeners();
    const bump = () => forceUpdate((n) => n + 1);
    subscribers.add(bump);
    // Sync standalone state in case it changed before subscription
    if (detectStandalone() && !globalInstalled) {
      globalInstalled = true;
      bump();
    }
    return () => {
      subscribers.delete(bump);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!globalDeferredPrompt) return 'unavailable';
    const promptEvent = globalDeferredPrompt;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      globalDeferredPrompt = null;
      if (outcome === 'accepted') {
        globalInstalled = true;
      }
      notifySubscribers();
      return outcome;
    } catch {
      globalDeferredPrompt = null;
      notifySubscribers();
      return 'unavailable';
    }
  }, []);

  return {
    isInstalled: globalInstalled,
    isInstallable: Boolean(globalDeferredPrompt),
    isIOS: platform === 'ios',
    isAndroid: platform === 'android',
    isDesktop: platform === 'desktop',
    platform,
    isSafari,
    isInAppBrowser,
    isInIframe,
    isPreviewHost,
    promptInstall,
  };
}
