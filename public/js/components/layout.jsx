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
    <div className="min-h-screen bg-cream flex flex-col md:flex-row">
      {/* Desktop Navy Sidebar (never place #3E5879 blue text on #213555 navy) */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-navy text-cream border-r border-navy">
        <div className="px-6 py-6 border-b border-cream/20">
          <a href="#/dashboard" className="block focus:outline-none">
            <WorkLogo variant="horizontal" size={30} inverted={true} />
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
                    ? 'border-cream bg-cream/12 text-cream font-semibold'
                    : 'border-transparent text-cream/75 hover:text-cream hover:bg-cream/5'
                }`}
              >
                <span>{item.label}</span>
                {active && <span className="h-1.5 w-1.5 bg-cream" />}
              </a>
            );
          })}
        </nav>

        <div className="p-5 border-t border-cream/20 space-y-3">
          <div>
            <p className="text-sm font-medium text-cream truncate">{user?.full_name}</p>
            <p className="text-[11px] text-cream/70 uppercase tracking-[0.16em] mt-0.5">
              {user?.username} · {user?.role}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <a
              href="#/change-password"
              className="text-[11px] font-medium uppercase tracking-[0.14em] text-cream/75 hover:text-cream"
            >
              Password
            </a>
            <span className="text-cream/30">·</span>
            <button
              type="button"
              onClick={logout}
              className="text-[11px] font-medium uppercase tracking-[0.14em] text-cream/75 hover:text-cream cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Navy Header */}
      <header className="md:hidden sticky top-0 z-30 bg-navy text-cream border-b border-cream/20 px-4 py-3 flex items-center justify-between">
        <a href="#/dashboard">
          <WorkLogo variant="horizontal" size={26} inverted={true} />
        </a>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] px-2 py-0.5 border border-cream/30 text-cream">
            {user?.role}
          </span>
          <button
            type="button"
            onClick={logout}
            className="text-[11px] font-medium uppercase tracking-[0.14em] text-cream/80 hover:text-cream"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Main Cream Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-10">
        <div className="max-w-[1246px] mx-auto px-4 sm:px-8 py-6 sm:py-8">{children}</div>
      </main>

      {/* Mobile Bottom Navy Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-navy text-cream border-t border-cream/20 flex justify-around py-2.5 px-1"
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
              className={`px-2 py-1 text-center text-[10px] uppercase tracking-[0.14em] ${
                active ? 'text-cream font-semibold underline underline-offset-4' : 'text-cream/70'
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
