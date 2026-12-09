import { useState } from 'react';
import { api } from '../api.js';
import { CornerMarkers, WorkLogo } from '../components/brand.jsx';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { navigate, useAppStore } from '../store.jsx';

export function ChangePasswordView() {
  const { user, refreshMe, logout, addToast } = useAppStore();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg('All fields are required.');
      return;
    }
    if (newPassword.length < 12) {
      setErrorMsg('New password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: {
          current_password: currentPassword,
          new_password: newPassword
        },
        suppressErrorToast: true
      });
      await refreshMe();
      addToast('Password updated.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-cream flex flex-col justify-center px-4 py-12">
      <FadeSlideView className="max-w-md w-full mx-auto">
        <div className="mb-8 flex justify-center">
          <WorkLogo variant="horizontal" size={36} />
        </div>

        <div className="relative bg-surface border border-navy p-8 sm:p-10 shadow-sm">
          <CornerMarkers />
          <div className="mb-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-blue">
              Security Requirement
            </p>
            <h1 className="text-3xl font-display font-bold text-navy mt-1">
              Change password
            </h1>
            {user?.must_change_pw && (
              <p className="mt-2 text-sm text-blue">
                You are using a temporary password. Choose a new password of at least 12 characters to continue.
              </p>
            )}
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
              <label htmlFor="pw-current" className="label-eyebrow">
                Current password
              </label>
              <input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="input-editorial"
              />
            </div>

            <div>
              <label htmlFor="pw-new" className="label-eyebrow">
                New password (min 12 chars)
              </label>
              <input
                id="pw-new"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-editorial"
              />
            </div>

            <div>
              <label htmlFor="pw-confirm" className="label-eyebrow">
                Confirm new password
              </label>
              <input
                id="pw-confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-editorial"
              />
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <PressButton
                type="submit"
                disabled={submitting}
                className="btn-primary flex-1"
              >
                {submitting ? 'Updating...' : 'Save password'}
              </PressButton>
              {!user?.must_change_pw ? (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="btn-outline"
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={logout}
                  className="btn-outline"
                >
                  Sign out
                </button>
              )}
            </div>
          </form>
        </div>
      </FadeSlideView>
    </div>
  );
}
