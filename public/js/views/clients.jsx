import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Modal } from '../components/modal.jsx';
import { DataTable } from '../components/table.jsx';
import { formatDisplayDate } from '../dates.js';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { useAppStore } from '../store.jsx';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  address: '',
  notes: ''
};

export function ClientsView() {
  const { addToast } = useAppStore();
  const [clients, setClients] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadClients = useCallback(async (qStr = '') => {
    setLoading(true);
    try {
      const qs = qStr.trim() ? `?q=${encodeURIComponent(qStr.trim())}` : '';
      const data = await api(`/api/clients${qs}`);
      setClients(data.clients || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadClients(query);
    }, 180);
    return () => clearTimeout(timer);
  }, [query, loadClients]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(row) {
    setEditing(row);
    setForm({
      name: row.name || '',
      email: row.email || '',
      phone: row.phone || '',
      address: row.address || '',
      notes: row.notes || ''
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api(`/api/clients/${editing.id}`, {
          method: 'PATCH',
          body: form
        });
        addToast('Client updated.', 'success');
      } else {
        await api('/api/clients', {
          method: 'POST',
          body: form
        });
        addToast('Client added.', 'success');
      }
      setModalOpen(false);
      await loadClients(query);
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Client',
      render: (row) => (
        <div>
          <p className="font-medium text-parchment">{row.name}</p>
          {row.address && <p className="text-xs text-muted mt-0.5">{row.address}</p>}
        </div>
      )
    },
    {
      key: 'email',
      label: 'Email',
      render: (row) => (
        <span className="font-mono text-xs text-parchment">{row.email || '—'}</span>
      )
    },
    {
      key: 'phone',
      label: 'Phone',
      render: (row) => (
        <span className="font-mono text-xs text-muted">{row.phone || '—'}</span>
      )
    },
    {
      key: 'created_at',
      label: 'Added',
      render: (row) => (
        <span className="font-mono text-xs text-muted">{formatDisplayDate(row.created_at)}</span>
      )
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <button
          type="button"
          onClick={() => openEdit(row)}
          className="font-mono text-[11px] uppercase tracking-wider text-parchment hover:text-gold cursor-pointer"
        >
          Edit
        </button>
      )
    }
  ];

  return (
    <FadeSlideView>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            Directory
          </p>
          <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-1">Clients</h1>
        </div>
        <PressButton type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto">
          + Add client
        </PressButton>
      </div>

      <div className="mb-5 max-w-md">
        <label htmlFor="client-search" className="label-eyebrow">
          Search clients
        </label>
        <input
          id="client-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input-editorial"
          placeholder="Name, email, or phone..."
        />
      </div>

      {loading ? (
        <div className="bg-surface border border-ui p-8 text-sm text-muted">
          Loading clients...
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={clients}
          emptyTitle="No clients found"
          emptySubtitle={
            query.trim() ? 'Try another search term.' : 'Add your first client to link cases.'
          }
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        eyebrow={editing ? 'Update Client' : 'New Client'}
        title={editing ? editing.name : 'Add client'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="client-name" className="label-eyebrow">
              Name *
            </label>
            <input
              id="client-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-editorial"
              placeholder="Company or individual name"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="client-email" className="label-eyebrow">
                Email
              </label>
              <input
                id="client-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-editorial"
                placeholder="contact@example.com"
              />
            </div>

            <div>
              <label htmlFor="client-phone" className="label-eyebrow">
                Phone
              </label>
              <input
                id="client-phone"
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-editorial"
                placeholder="+91 ..."
              />
            </div>
          </div>

          <div>
            <label htmlFor="client-address" className="label-eyebrow">
              Address
            </label>
            <textarea
              id="client-address"
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div>
            <label htmlFor="client-notes" className="label-eyebrow">
              Notes
            </label>
            <textarea
              id="client-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add client'}
            </PressButton>
          </div>
        </form>
      </Modal>
    </FadeSlideView>
  );
}
