import { useEffect, useState } from 'react';
import { AppShell } from './components/layout.jsx';
import { FadeSlideView } from './motion.jsx';
import { navigate, useAppStore } from './store.jsx';
import { ChangePasswordView } from './views/change-password.jsx';
import { LoginView } from './views/login.jsx';
import { UsersView } from './views/users.jsx';

function PlaceholderView({ title, subtitle }) {
  return (
    <FadeSlideView>
      <div className="bg-surface border border-ui p-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
          Phase 3 Auth Ready
        </p>
        <h1 className="text-3xl font-display text-parchment mt-1">{title}</h1>
        <p className="text-sm text-muted mt-2">{subtitle}</p>
      </div>
    </FadeSlideView>
  );
}

function getHashPath() {
  const h = window.location.hash || '#/dashboard';
  return h.startsWith('#') ? h : `#${h}`;
}

export function Router() {
  const { user, authChecked } = useAppStore();
  const [hash, setHash] = useState(getHashPath);

  useEffect(() => {
    const onHashChange = () => setHash(getHashPath());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
          Checking session...
        </p>
      </div>
    );
  }

  if (!user) {
    if (hash !== '#/login') {
      navigate('/login');
    }
    return <LoginView />;
  }

  if (user.must_change_pw) {
    if (hash !== '#/change-password') {
      navigate('/change-password');
    }
    return <ChangePasswordView />;
  }

  if (hash === '#/login') {
    navigate('/dashboard');
    return null;
  }

  if (hash === '#/change-password') {
    return <ChangePasswordView />;
  }

  let content;
  if (hash === '#/dashboard' || hash === '#/' || hash === '#') {
    content = (
      <PlaceholderView
        title={`Welcome, ${user.full_name}`}
        subtitle={`Signed in as ${user.username} (${user.role}). Dashboard, cases, clients, team, and reminders will unlock in Phases 4–7.`}
      />
    );
  } else if (hash.startsWith('#/cases')) {
    content = (
      <PlaceholderView
        title="Cases"
        subtitle="Case management will be built in Phase 6."
      />
    );
  } else if (hash === '#/clients') {
    content = (
      <PlaceholderView
        title="Clients"
        subtitle="Client directory will be built in Phase 5."
      />
    );
  } else if (hash === '#/users') {
    content = <UsersView />;
  } else if (hash === '#/settings') {
    content = (
      <PlaceholderView
        title="Settings"
        subtitle="IP rules, statuses, and notification recipients will be built in Phases 5 and 7."
      />
    );
  } else if (hash === '#/audit') {
    content = (
      <PlaceholderView
        title="Audit Log"
        subtitle="Audit log viewer will be built in Phase 7."
      />
    );
  } else {
    content = (
      <PlaceholderView
        title="Page not found"
        subtitle="Select a section from the navigation menu."
      />
    );
  }

  return <AppShell currentPath={hash}>{content}</AppShell>;
}
