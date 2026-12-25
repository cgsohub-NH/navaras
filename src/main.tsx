import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register the PWA service worker once, with clean update checks and offline-ready events.
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    // Emit an event so the UI can show a non-blocking update toast if desired.
    window.dispatchEvent(new CustomEvent('navaras-sw-update', {detail: {updateSW}}));
  },
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('navaras-sw-offline-ready'));
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Periodically check for updated app bundles when the user returns to the tab.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        registration.update().catch(() => {});
      }
    });
  },
  onRegisterError(error) {
    console.warn('[NAVARAS PWA] Service worker registration skipped:', error);
  },
});

createRoot(document.getElementById('root')!).render(<App />);
