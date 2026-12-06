import { WorkLogo } from './brand.jsx';
import { useAppStore } from '../store.jsx';

const NAV_ITEMS = [
  { path: '#/dashboard', label: 'Dashboard', roles: ['dev', 'admin', 'staff'] },
  { path: '#/cases', label: 'Cases', roles: ['dev', 'admin', 'staff'] },
  { path: '#/clients', label: 'Clients', roles: ['dev', 'admin', 'staff'] },
  { path: '#/users', label: 'Team', roles: ['dev', 'admin'] },
  { path: '#/settings', label: 'Settings', roles: ['dev', 'admin'] },
  { path: '#/audit', label: 'Audit', roles: ['dev'] }
];

export function AppShell({ currentPath, children }) {
  const { user, logout } = useAppStore();
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-surface border-r border-ui">
        <div className="px-6 py-6 border-b border-ui">
          <a href="#/dashboard" className="block focus:outline-none">
            <WorkLogo variant="horizontal" size={28} />
          </a>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1" aria-label="Primary navigation">
          {visibleItems.map((item) => {
            const active =
              currentPath === item.path ||
              (item.path === '#/cases' && currentPath.startsWith('#/cases/'));
            return (
              <a
                key={item.path}
                href={item.path}
                className={`flex items-center justify-between px-3 py-2.5 text-sm transition-colors border-l-2 ${
                  active
                    ? 'border-gold bg-stone text-parchment font-medium'
                    : 'border-transparent text-muted hover:text-parchment hover:bg-stone/60'
                }`}
              >
                <span>{item.label}</span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-gold" />}
              </a>
            );
          })}
        </nav>

        <div className="p-5 border-t border-ui space-y-3">
          <div>
            <p className="text-sm font-medium text-parchment truncate">{user?.full_name}</p>
            <p className="font-mono text-[11px] text-muted uppercase tracking-wider mt-0.5">
              {user?.username} · {user?.role}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <a
              href="#/change-password"
              className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-gold"
            >
              Password
            </a>
            <span className="text-ui">·</span>
            <button
              type="button"
              onClick={logout}
              className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-parchment cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-surface border-b border-ui px-4 py-3 flex items-center justify-between">
        <a href="#/dashboard">
          <WorkLogo variant="horizontal" size={24} />
        </a>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 border border-gold/40 text-gold">
            {user?.role}
          </span>
          <button
            type="button"
            onClick={logout}
            className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-parchment"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-ui flex justify-around py-2 px-1"
        aria-label="Mobile navigation"
      >
        {visibleItems.slice(0, 5).map((item) => {
          const active =
            currentPath === item.path ||
            (item.path === '#/cases' && currentPath.startsWith('#/cases/'));
          return (
            <a
              key={item.path}
              href={item.path}
              className={`px-2 py-1 text-center font-mono text-[10px] uppercase tracking-wider ${
                active ? 'text-gold font-semibold' : 'text-muted'
              }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
    </div>
  );
}
