import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge, RoleBadge } from '../components/badge.jsx';
import { Modal } from '../components/modal.jsx';
import { DataTable } from '../components/table.jsx';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { useAppStore } from '../store.jsx';

function formatDisplayDate(iso) {
  if (!iso) return 'Never';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function UsersView() {
  const { user: currentUser, addToast } = useAppStore();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: '',
    full_name: '',
    email: '',
    role: 'staff'
  });
  const [createBusy, setCreateBusy] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    role: 'staff',
    is_active: true
  });
  const [editBusy, setEditBusy] = useState(false);

  const [secretModal, setSecretModal] = useState(null); // { username, password, actionLabel }
  const [copied, setCopied] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api('/api/users');
      setUsers(data.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'dev' || currentUser?.role === 'admin') {
      loadUsers();
    } else {
      setLoading(false);
    }
  }, [currentUser, loadUsers]);

  if (currentUser?.role !== 'dev' && currentUser?.role !== 'admin') {
    return (
      <FadeSlideView>
        <div className="bg-surface border border-ui p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Restricted</p>
          <h1 className="text-3xl font-display text-parchment mt-1">Access denied</h1>
          <p className="text-sm text-muted mt-2">
            Only administrators and developers can manage team accounts.
          </p>
        </div>
      </FadeSlideView>
    );
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setCreateBusy(true);
    try {
      const data = await api('/api/users', {
        method: 'POST',
        body: {
          username: createForm.username.trim(),
          full_name: createForm.full_name.trim(),
          email: createForm.email.trim(),
          role: currentUser.role === 'dev' ? createForm.role : 'staff'
        }
      });
      setCreateOpen(false);
      setCreateForm({ username: '', full_name: '', email: '', role: 'staff' });
      setCopied(false);
      setSecretModal({
        username: data.user.username,
        password: data.temporary_password,
        actionLabel: 'Account created'
      });
      await loadUsers();
    } finally {
      setCreateBusy(false);
    }
  }

  function openEdit(row) {
    setEditTarget(row);
    setEditForm({
      full_name: row.full_name,
      email: row.email,
      role: row.role,
      is_active: row.is_active
    });
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    if (!editTarget) return;
    setEditBusy(true);
    try {
      const body = {
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim(),
        is_active: editForm.is_active
      };
      if (currentUser.role === 'dev' && editTarget.role !== 'dev') {
        body.role = editForm.role;
      }
      await api(`/api/users/${editTarget.id}`, {
        method: 'PATCH',
        body
      });
      addToast(`Updated ${editTarget.username}.`, 'success');
      setEditTarget(null);
      await loadUsers();
    } finally {
      setEditBusy(false);
    }
  }

  async function handleToggleActive(row) {
    const nextActive = !row.is_active;
    await api(`/api/users/${row.id}`, {
      method: 'PATCH',
      body: { is_active: nextActive }
    });
    addToast(
      nextActive ? `${row.username} re-enabled.` : `${row.username} disabled.`,
      'success'
    );
    await loadUsers();
  }

  async function handleResetPassword(row) {
    if (!window.confirm(`Reset password for ${row.username}? Their active sessions will end.`)) {
      return;
    }
    const data = await api(`/api/users/${row.id}/reset-password`, {
      method: 'POST',
      body: {}
    });
    setCopied(false);
    setSecretModal({
      username: row.username,
      password: data.temporary_password,
      actionLabel: 'Password reset'
    });
    await loadUsers();
  }

  async function copyPassword(text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      addToast('Temporary password copied.', 'success');
    } catch {
      addToast('Copy failed — please select and copy manually.', 'error');
    }
  }

  const columns = [
    {
      key: 'full_name',
      label: 'Member',
      render: (row) => (
        <div>
          <p className="font-medium text-parchment">{row.full_name}</p>
          <p className="font-mono text-xs text-muted">{row.username} · {row.email}</p>
        </div>
      )
    },
    {
      key: 'role',
      label: 'Role',
      render: (row) => <RoleBadge role={row.role} />
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => {
        const isLocked = row.locked_until && new Date(row.locked_until).getTime() > Date.now();
        return (
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={row.is_active ? 'success' : 'danger'}>
              {row.is_active ? 'Active' : 'Disabled'}
            </Badge>
            {row.must_change_pw && <Badge tone="amber">Temp password</Badge>}
            {isLocked && <Badge tone="danger">Locked</Badge>}
          </div>
        );
      }
    },
    {
      key: 'last_login_at',
      label: 'Last login',
      render: (row) => (
        <span className="font-mono text-xs text-muted">
          {formatDisplayDate(row.last_login_at)}
        </span>
      )
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => {
        const isDevRow = row.role === 'dev';
        return (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openEdit(row)}
              className="font-mono text-[11px] uppercase tracking-wider text-parchment hover:text-gold cursor-pointer"
            >
              Edit
            </button>
            {!isDevRow && (
              <>
                <span className="text-ui">·</span>
                <button
                  type="button"
                  onClick={() => handleResetPassword(row)}
                  className="font-mono text-[11px] uppercase tracking-wider text-parchment hover:text-gold cursor-pointer"
                >
                  Reset PW
                </button>
                <span className="text-ui">·</span>
                <button
                  type="button"
                  onClick={() => handleToggleActive(row)}
                  className={`font-mono text-[11px] uppercase tracking-wider cursor-pointer ${
                    row.is_active
                      ? 'text-red-700 hover:text-red-900'
                      : 'text-emerald-700 hover:text-emerald-900'
                  }`}
                >
                  {row.is_active ? 'Disable' : 'Enable'}
                </button>
              </>
            )}
          </div>
        );
      }
    }
  ];

  return (
    <FadeSlideView>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            Access Control
          </p>
          <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-1">
            Team Accounts
          </h1>
        </div>
        <PressButton
          type="button"
          onClick={() => setCreateOpen(true)}
          className="btn-primary self-start sm:self-auto"
        >
          + Add team member
        </PressButton>
      </div>

      {loading ? (
        <div className="bg-surface border border-ui p-8 text-sm text-muted">
          Loading team accounts...
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={users}
          emptyTitle="No team members yet"
          emptySubtitle="Add a staff account to get started."
        />
      )}

      {/* Add User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        eyebrow="New Account"
        title="Add team member"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label htmlFor="create-username" className="label-eyebrow">
              Username
            </label>
            <input
              id="create-username"
              type="text"
              required
              value={createForm.username}
              onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
              className="input-editorial"
              placeholder="e.g. priya.sharma"
            />
          </div>

          <div>
            <label htmlFor="create-fullname" className="label-eyebrow">
              Full name
            </label>
            <input
              id="create-fullname"
              type="text"
              required
              value={createForm.full_name}
              onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })}
              className="input-editorial"
              placeholder="Full name"
            />
          </div>

          <div>
            <label htmlFor="create-email" className="label-eyebrow">
              Email
            </label>
            <input
              id="create-email"
              type="email"
              required
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              className="input-editorial"
              placeholder="name@mrinjoypartners.in"
            />
          </div>

          {currentUser.role === 'dev' ? (
            <div>
              <label htmlFor="create-role" className="label-eyebrow">
                Role
              </label>
              <select
                id="create-role"
                value={createForm.role}
                onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                className="input-editorial"
              >
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          ) : (
            <p className="font-mono text-xs text-muted">
              Role: <span className="text-parchment uppercase">staff</span>
            </p>
          )}

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={createBusy} className="btn-primary">
              {createBusy ? 'Creating...' : 'Create account'}
            </PressButton>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        eyebrow="Edit Account"
        title={editTarget ? `Edit ${editTarget.username}` : 'Edit user'}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <label htmlFor="edit-fullname" className="label-eyebrow">
              Full name
            </label>
            <input
              id="edit-fullname"
              type="text"
              required
              value={editForm.full_name}
              onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div>
            <label htmlFor="edit-email" className="label-eyebrow">
              Email
            </label>
            <input
              id="edit-email"
              type="email"
              required
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              className="input-editorial"
            />
          </div>

          {currentUser.role === 'dev' && editTarget?.role !== 'dev' && (
            <div>
              <label htmlFor="edit-role" className="label-eyebrow">
                Role
              </label>
              <select
                id="edit-role"
                value={editForm.role}
                onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                className="input-editorial"
              >
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          )}

          {editTarget?.role !== 'dev' && (
            <label className="flex items-center gap-2.5 pt-1 text-sm text-parchment cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.is_active}
                onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                className="h-4 w-4 accent-gold"
              />
              <span>Account is active</span>
            </label>
          )}

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={editBusy} className="btn-primary">
              {editBusy ? 'Saving...' : 'Save changes'}
            </PressButton>
          </div>
        </form>
      </Modal>

      {/* One-time Temporary Password Modal */}
      <Modal
        open={Boolean(secretModal)}
        onClose={() => setSecretModal(null)}
        eyebrow={secretModal?.actionLabel || 'Temporary Password'}
        title="One-time temporary password"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Share this temporary password securely with{' '}
            <span className="font-mono text-parchment">{secretModal?.username}</span>. They will
            be required to change it on first sign-in. It will not be shown again.
          </p>

          <div className="bg-stone border border-gold/40 p-4 flex items-center justify-between gap-3">
            <code className="font-mono text-sm sm:text-base text-parchment select-all break-all">
              {secretModal?.password}
            </code>
            <button
              type="button"
              onClick={() => copyPassword(secretModal?.password || '')}
              className="btn-outline shrink-0"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setSecretModal(null)}
              className="btn-primary"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </FadeSlideView>
  );
}
