import { Bell, FolderGit2, Home, Target, User } from 'lucide-react';
import type { PageRoute } from '../../types';

interface MobileBottomNavProps {
  currentRoute: PageRoute;
  activeTabQuery: string | null;
  isAuthenticated: boolean;
  onNavigate: (route: PageRoute, query?: string) => void;
}

interface NavItem {
  id: 'home' | 'tasks' | 'projects' | 'notifications' | 'profile';
  label: string;
  route: PageRoute;
  query?: string;
  icon: typeof Home;
}

export function MobileBottomNav({
  currentRoute,
  activeTabQuery,
  isAuthenticated,
  onNavigate,
}: MobileBottomNavProps) {
  const items: NavItem[] = [
    { id: 'home', label: 'Home', route: '/', icon: Home },
    { id: 'tasks', label: 'Tasks', route: '/missions', icon: Target },
    { id: 'projects', label: 'Projects', route: '/projects', icon: FolderGit2 },
    {
      id: 'notifications',
      label: 'Alerts',
      route: isAuthenticated ? '/dashboard' : '/auth',
      query: isAuthenticated ? '?tab=notifications' : undefined,
      icon: Bell,
    },
    {
      id: 'profile',
      label: 'Profile',
      route: isAuthenticated ? '/dashboard' : '/auth',
      icon: User,
    },
  ];

  const isActive = (item: NavItem): boolean => {
    if (item.id === 'home') return currentRoute === '/';
    if (item.id === 'tasks') return currentRoute === '/missions' || currentRoute === '/tasks';
    if (item.id === 'projects') return currentRoute === '/projects';
    if (item.id === 'notifications') {
      return currentRoute === '/dashboard' && activeTabQuery === 'notifications';
    }
    if (item.id === 'profile') {
      if (!isAuthenticated) return currentRoute === '/auth';
      return currentRoute === '/dashboard' && activeTabQuery !== 'notifications';
    }
    return false;
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 dark:border-white/12 bg-white/92 dark:bg-[#080B16]/94 backdrop-blur-xl shadow-[0_-8px_30px_rgba(8,11,22,0.18)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* Subtle tricolor top accent line */}
      <div
        className="h-[1.5px] w-full bg-gradient-to-r from-[#FF9933]/75 via-[#22D3EE]/70 to-[#138808]/75"
        aria-hidden="true"
      />
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.route, item.query)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9933] ${
                active
                  ? 'text-[#080B16] dark:text-[#FF9933]'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 h-1 w-7 rounded-full bg-gradient-to-r from-[#FF9933] via-cyan-400 to-[#138808] shadow-[0_0_10px_rgba(255,153,51,0.55)]"
                />
              )}
              <Icon
                className={`w-5 h-5 transition-transform duration-150 ${
                  active ? 'scale-105 text-[#FF9933]' : ''
                }`}
                strokeWidth={active ? 2.4 : 2}
              />
              <span
                className={`text-[11px] leading-none tracking-tight ${
                  active ? 'font-bold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
