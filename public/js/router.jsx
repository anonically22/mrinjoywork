import { useEffect, useState } from 'react';
import { AppShell } from './components/layout.jsx';
import { FadeSlideView } from './motion.jsx';
import { navigate, useAppStore } from './store.jsx';
import { CaseDetailView } from './views/case-detail.jsx';
import { CaseNewView } from './views/case-new.jsx';
import { CasesListView } from './views/cases-list.jsx';
import { ChangePasswordView } from './views/change-password.jsx';
import { ClientsView } from './views/clients.jsx';
import { LoginView } from './views/login.jsx';
import { SettingsView } from './views/settings.jsx';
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
  } else if (hash === '#/cases') {
    content = <CasesListView />;
  } else if (hash === '#/cases/new') {
    content = <CaseNewView />;
  } else if (/^#\/cases\/\d+$/.test(hash)) {
    content = <CaseDetailView caseId={hash.slice('#/cases/'.length)} />;
  } else if (hash === '#/clients') {
    content = <ClientsView />;
  } else if (hash === '#/users') {
    content = <UsersView />;
  } else if (hash === '#/settings') {
    content = <SettingsView />;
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
