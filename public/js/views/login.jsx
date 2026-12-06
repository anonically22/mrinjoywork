import { useState } from 'react';
import { api } from '../api.js';
import { WorkLogo } from '../components/brand.jsx';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { navigate, useAppStore } from '../store.jsx';

export function LoginView() {
  const { setUser, addToast } = useAppStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!username.trim() || !password) {
      setErrorMsg('Please enter both username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { username: username.trim(), password },
        suppressErrorToast: true
      });
      setUser(data.user);
      if (data.user.must_change_pw) {
        addToast('Please set a new password to continue.', 'info');
        navigate('/change-password');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center px-4 py-12">
      <FadeSlideView className="max-w-md w-full mx-auto">
        <div className="mb-8 flex justify-center">
          <WorkLogo variant="stacked" size={44} />
        </div>

        <div className="bg-surface border border-ui p-8 sm:p-10 shadow-sm">
          <div className="mb-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
              Internal Practice Portal
            </p>
            <h1 className="text-3xl font-display text-parchment mt-1">Sign in</h1>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="login-username" className="label-eyebrow">
                Username
              </label>
              <input
                id="login-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="input-editorial"
                placeholder="Enter your username"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label-eyebrow">
                Password
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-editorial"
                placeholder="Enter your password"
              />
            </div>

            <div className="pt-2">
              <PressButton
                type="submit"
                disabled={submitting}
                className="btn-primary w-full"
              >
                {submitting ? 'Signing in...' : 'Sign in'}
              </PressButton>
            </div>
          </form>
        </div>

        <p className="mt-6 text-center font-mono text-[11px] text-muted">
          Mrinjoy &amp; Partners · Confidential IP Case System
        </p>
      </FadeSlideView>
    </div>
  );
}
