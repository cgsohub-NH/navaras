import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './mobile/PWAInstallButton';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useAppearance } from '../contexts/AppearanceContext';
import { useToast } from '../contexts/ToastContext';
import type { PageRoute } from '../types';

interface NavbarProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
}

const PRIMARY_LINKS: { label: string; route: PageRoute }[] = [
  { label: 'Innovation', route: '/innovation' },
  { label: 'Ideas', route: '/ideas' },
  { label: 'Projects', route: '/projects' },
  { label: 'Events', route: '/events' },
  { label: 'Community', route: '/community' },
];

const MORE_LINKS: { label: string; route: PageRoute }[] = [
  { label: 'Learning Hub', route: '/learn' },
  { label: 'Career & Resume', route: '/career' },
  { label: 'Earning Hub', route: '/earning' },
  { label: 'Ventures & Startups', route: '/ventures' },
  { label: 'Network & DMs', route: '/network' },
  { label: 'Mentor Hub', route: '/mentors' },
  { label: 'Competitions', route: '/competitions' },
  { label: 'Plans & Pro', route: '/plans' },
  { label: 'Share Idea', route: '/share-idea' },
  { label: 'Student Teams', route: '/teams' },
  { label: 'Business Hub', route: '/business' },
  { label: 'Certificates', route: '/certificates' },
  { label: 'Opportunities', route: '/opportunities' },
  { label: 'Ask Seniors', route: '/questions' },
  { label: 'Daily Missions', route: '/missions' },
  { label: 'Tasks', route: '/tasks' },
  { label: 'Skills', route: '/skills' },
  { label: 'Leaderboard', route: '/leaderboard' },
  { label: 'About Us', route: '/about' },
  { label: 'Our Team', route: '/team' },
  { label: 'Contact', route: '/contact' },
];

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, profile, logout } = useAuth();
  const { canAccessConsole, appearance } = useAppearance();
  const { showToast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);

  const hubRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (hubRef.current && !hubRef.current.contains(e.target as Node)) setHubOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const go = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
    setHubOpen(false);
    setUserMenuOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out successfully.', 'info');
    go('/');
  };

  const isMoreActive = MORE_LINKS.some((l) => l.route === currentRoute);

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-300 ${
        scrolled
          ? 'bg-white/90 dark:bg-[#080B16]/88 navaras-glass border-b border-slate-200/75 dark:border-white/10 shadow-lg shadow-[#080B16]/8'
          : 'bg-white/35 dark:bg-[#080B16]/32 navaras-glass border-b border-white/35 dark:border-white/10'
      }`}
    >
      {/* Subtle Tricolor Top Crown */}
      <div className="h-[2.5px] w-full tricolor-hairline opacity-95" aria-hidden="true" />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 lg:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          onClick={() => go('/')}
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9933] rounded-lg whitespace-nowrap shrink-0"
          aria-label="NAVARAS Home"
        >
          {appearance.logoUrl ? (
            <span className="inline-flex items-center gap-2.5">
              <img src={appearance.logoUrl} alt="NAVARAS Logo" className="h-8 w-8 rounded-lg object-cover ring-1 ring-[#FF9933]/40" />
              <span className="font-display font-extrabold text-[18px] tracking-[0.11em] text-[#080B16] dark:text-white">
                NAVARAS
              </span>
            </span>
          ) : (
            <BrandLogo size={32} />
          )}
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          {PRIMARY_LINKS.map((link) => {
            const active = currentRoute === link.route;
            return (
              <button
                key={link.route}
                onClick={() => go(link.route)}
                data-active={active}
                className={`navaras-nav-link text-sm font-semibold whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#000080] dark:text-[#FF9933]'
                    : 'text-[#080B16]/85 hover:text-[#080B16] dark:text-white/85 dark:hover:text-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}

          <div className="relative" ref={hubRef}>
            <button
              onClick={() => setHubOpen((o) => !o)}
              data-active={isMoreActive}
              className={`navaras-nav-link inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap shrink-0 ${
                isMoreActive
                  ? 'text-[#000080] dark:text-[#FF9933]'
                  : 'text-[#080B16]/85 hover:text-[#080B16] dark:text-white/85 dark:hover:text-white'
              }`}
              aria-expanded={hubOpen}
            >
              Hub
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${hubOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {hubOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 top-full mt-3.5 w-52 rounded-2xl border border-white/70 dark:border-slate-700/80 bg-white/95 dark:bg-[#0D1326]/95 navaras-glass p-1.5 shadow-2xl"
                >
                  {MORE_LINKS.map((item) => (
                    <button
                      key={item.route}
                      onClick={() => go(item.route)}
                      className={`w-full text-left rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                        currentRoute === item.route
                          ? 'bg-[#FF9933]/15 text-[#080B16] dark:text-[#FF9933]'
                          : 'text-slate-700 hover:bg-slate-100/90 dark:text-slate-200 dark:hover:bg-white/10'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>

        {/* Zone 3: Theme Toggle + Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={toggleTheme}
            className="btn-icon"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-[#FF9933]" /> : <Moon className="w-4 h-4 text-[#000080]" />}
          </button>

          {user ? (
            <div className="relative hidden sm:block" ref={userRef}>
              <button
                onClick={() => setUserMenuOpen((o) => !o)}
                className="btn-primary px-3.5 py-1.5 text-xs"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#141008] text-[10px] font-bold text-[#FFE8B6]">
                  {profile?.initials || 'NV'}
                </span>
                <span className="max-w-[110px] truncate">{profile?.displayName?.split(' ')[0] || 'Account'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 top-full mt-2.5 w-60 rounded-2xl border border-white/70 dark:border-slate-700/80 bg-white/95 dark:bg-[#0D1326]/95 navaras-glass p-1.5 shadow-2xl"
                  >
                    <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <p className="text-sm font-semibold text-[#080B16] dark:text-white truncate">
                        {profile?.displayName || user.displayName || 'Member'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {user.email}
                      </p>
                    </div>
                    <button
                      onClick={() => go('/dashboard')}
                      className="w-full flex items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4 text-[#000080] dark:text-[#FF9933]" />
                      Student Dashboard
                    </button>
                    {canAccessConsole && (
                      <button
                        onClick={() => go('/admin')}
                        className="w-full flex items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 transition-colors"
                      >
                        <Shield className="w-4 h-4 text-[#FF9933]" />
                        Admin Console
                      </button>
                    )}
                    <div className="mt-1 px-1">
                      <PWAInstallButton variant="full" className="!py-2 !text-xs" />
                    </div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 mt-1 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              onClick={() => go('/auth')}
              className="hidden sm:inline-flex btn-secondary px-5 py-2 text-xs"
            >
              Sign In
            </button>
          )}

          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="btn-icon lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Smooth scroll progress indicator */}
      <div className="h-[2px] w-full bg-transparent overflow-hidden" aria-hidden="true">
        <div
          className="h-full tricolor-shimmer-line transition-transform duration-150 ease-out origin-left"
          style={{ transform: `scaleX(${scrollPct / 100})` }}
        />
      </div>

      {/* Animated Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden overflow-hidden border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#080B16]/95 navaras-glass"
          >
            <div className="px-4 py-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'Home', route: '/' as PageRoute },
                  ...PRIMARY_LINKS,
                  ...MORE_LINKS,
                ].map((item) => (
                  <button
                    key={item.route}
                    onClick={() => go(item.route)}
                    className={`w-full text-left rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap truncate ${
                      currentRoute === item.route
                        ? 'bg-[#FF9933]/18 text-[#080B16] dark:text-[#FF9933]'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                <PWAInstallButton variant="full" />
                {user ? (
                  <>
                    <button
                      onClick={() => go('/dashboard')}
                      className="btn-primary w-full py-2.5 text-sm"
                    >
                      Student Dashboard
                    </button>
                    {canAccessConsole && (
                      <button
                        onClick={() => go('/admin')}
                        className="btn-secondary w-full py-2.5 text-sm"
                      >
                        Admin Console
                      </button>
                    )}
                    <button
                      onClick={handleLogout}
                      className="btn-secondary w-full py-2.5 text-sm !text-rose-300"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => go('/auth')}
                    className="btn-primary w-full py-2.5 text-sm"
                  >
                    Sign In / Join NAVARAS
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
