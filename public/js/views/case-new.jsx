import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { IpTypeFieldsForm } from '../components/form.jsx';
import { Modal } from '../components/modal.jsx';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { navigate, useAppStore } from '../store.jsx';

export function CaseNewView() {
  const { ipTypes, addToast } = useAppStore();
  const [clients, setClients] = useState([]);
  const [clientSearch, setClientSearch] = useState('');

  // Form fields in exact Section 10.2 item 5 order
  const [applicationNo, setApplicationNo] = useState('');
  const [applicationDate, setApplicationDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [applicantName, setApplicantName] = useState('');
  const [clientId, setClientId] = useState('');
  const [ipType, setIpType] = useState('');
  const [title, setTitle] = useState('');
  const [typeData, setTypeData] = useState({});
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline "+ Add client" modal
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [newClient, setNewClient] = useState({ name: '', email: '', phone: '' });
  const [savingClient, setSavingClient] = useState(false);

  const loadClients = useCallback(async () => {
    const data = await api('/api/clients', { suppressErrorToast: true });
    setClients(data.clients || []);
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const filteredClients = clients.filter((c) => {
    if (!clientSearch.trim()) return true;
    const q = clientSearch.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  });

  async function handleQuickAddClient(e) {
    e.preventDefault();
    setSavingClient(true);
    try {
      const data = await api('/api/clients', {
        method: 'POST',
        body: newClient
      });
      await loadClients();
      setClientId(String(data.client.id));
      if (!applicantName.trim()) {
        setApplicantName(data.client.name);
      }
      setNewClient({ name: '', email: '', phone: '' });
      setAddClientOpen(false);
      addToast('Client added and selected.', 'success');
    } finally {
      setSavingClient(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!ipType) {
      addToast('Please select an IP type.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const data = await api('/api/cases', {
        method: 'POST',
        body: {
          application_no: applicationNo,
          application_date: applicationDate,
          applicant_name: applicantName,
          client_id: clientId ? Number(clientId) : null,
          ip_type: ipType,
          title,
          type_data: typeData,
          notes
        }
      });
      addToast(`Created ${data.case.internal_ref}.`, 'success');
      navigate(`/cases/${data.case.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FadeSlideView className="max-w-3xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            New Filing
          </p>
          <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-1">
            Create IP Case
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/cases')}
          className="btn-outline"
        >
          Back to cases
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-surface border border-ui p-6 sm:p-8 space-y-5">
        {/* 1. Application number */}
        <div>
          <label htmlFor="case-app-no" className="label-eyebrow">
            1. Application number (optional)
          </label>
          <input
            id="case-app-no"
            type="text"
            value={applicationNo}
            onChange={(e) => setApplicationNo(e.target.value)}
            className="input-editorial"
            placeholder="Office application number, if allotted"
          />
        </div>

        {/* 2. Application date */}
        <div>
          <label htmlFor="case-app-date" className="label-eyebrow">
            2. Application date *
          </label>
          <input
            id="case-app-date"
            type="date"
            required
            value={applicationDate}
            onChange={(e) => setApplicationDate(e.target.value)}
            className="input-editorial"
          />
        </div>

        {/* 3. Applicant name */}
        <div>
          <label htmlFor="case-applicant" className="label-eyebrow">
            3. Applicant name *
          </label>
          <input
            id="case-applicant"
            type="text"
            required
            value={applicantName}
            onChange={(e) => setApplicantName(e.target.value)}
            className="input-editorial"
            placeholder="Legal name of applicant / proprietor"
          />
        </div>

        {/* 4. Client (searchable select with inline Add client) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="case-client" className="label-eyebrow mb-0">
              4. Client (optional)
            </label>
            <button
              type="button"
              onClick={() => setAddClientOpen(true)}
              className="font-mono text-[11px] uppercase tracking-wider text-gold hover:text-gold-hover cursor-pointer"
            >
              + Add client
            </button>
          </div>
          <input
            type="search"
            aria-label="Filter clients"
            value={clientSearch}
            onChange={(e) => setClientSearch(e.target.value)}
            className="input-editorial text-xs"
            placeholder="Filter client list..."
          />
          <select
            id="case-client"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="input-editorial"
          >
            <option value="">No client linked</option>
            {filteredClients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.email ? ` (${c.email})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* 5. IP type */}
        <div>
          <label htmlFor="case-ip-type" className="label-eyebrow">
            5. IP type *
          </label>
          <select
            id="case-ip-type"
            required
            value={ipType}
            onChange={(e) => {
              setIpType(e.target.value);
              setTypeData({});
            }}
            className="input-editorial"
          >
            <option value="">Select IP type...</option>
            {ipTypes.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
                {!t.verified_on ? ' (rule not verified)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* 6. Title or mark */}
        <div>
          <label htmlFor="case-title" className="label-eyebrow">
            6. Title or mark *
          </label>
          <input
            id="case-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input-editorial"
            placeholder="Invention title, trademark name, work title, or article"
          />
        </div>

        {/* 7. Type-specific fields */}
        {ipType && (
          <IpTypeFieldsForm
            ipType={ipType}
            values={typeData}
            onChange={setTypeData}
          />
        )}

        {/* 8. Notes */}
        <div>
          <label htmlFor="case-notes" className="label-eyebrow">
            8. Notes (optional)
          </label>
          <textarea
            id="case-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-editorial"
          />
        </div>

        {/* 9. Save */}
        <div className="pt-2 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/cases')}
            className="btn-outline"
          >
            Cancel
          </button>
          <PressButton type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Saving...' : 'Save case'}
          </PressButton>
        </div>
      </form>

      {/* Inline Add Client Modal */}
      <Modal
        open={addClientOpen}
        onClose={() => setAddClientOpen(false)}
        eyebrow="Quick Add"
        title="Add client"
      >
        <form onSubmit={handleQuickAddClient} className="space-y-4">
          <div>
            <label htmlFor="qc-name" className="label-eyebrow">
              Name *
            </label>
            <input
              id="qc-name"
              type="text"
              required
              value={newClient.name}
              onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
              className="input-editorial"
            />
          </div>
          <div>
            <label htmlFor="qc-email" className="label-eyebrow">
              Email
            </label>
            <input
              id="qc-email"
              type="email"
              value={newClient.email}
              onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
              className="input-editorial"
            />
          </div>
          <div>
            <label htmlFor="qc-phone" className="label-eyebrow">
              Phone
            </label>
            <input
              id="qc-phone"
              type="text"
              value={newClient.phone}
              onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
              className="input-editorial"
            />
          </div>
          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setAddClientOpen(false)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={savingClient} className="btn-primary">
              {savingClient ? 'Adding...' : 'Add client'}
            </PressButton>
          </div>
        </form>
      </Modal>
    </FadeSlideView>
  );
}
