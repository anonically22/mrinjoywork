import { useCallback, useEffect, useState } from 'react';
import { IP_FIELDS } from '../../shared/ip-fields.js';
import { api } from '../api.js';
import { Badge, DeadlineBadge } from '../components/badge.jsx';
import { IpTypeFieldsForm } from '../components/form.jsx';
import { Modal } from '../components/modal.jsx';
import { formatDisplayDate } from '../dates.js';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { navigate, useAppStore } from '../store.jsx';

export function CaseDetailView({ caseId }) {
  const { user, addToast } = useAppStore();
  const canArchiveOrWaive = user?.role === 'dev' || user?.role === 'admin';

  const [detail, setDetail] = useState(null);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Status change form
  const [statusCode, setStatusCode] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [statusNote, setStatusNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Manual deadline modal
  const [dlModalOpen, setDlModalOpen] = useState(false);
  const [dlForm, setDlForm] = useState({ due_date: '', label: '', kind: 'custom' });
  const [savingDl, setSavingDl] = useState(false);

  // Client notice modal
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState(null);
  const [noticeForm, setNoticeForm] = useState({
    deadline_id: '',
    to_email: '',
    subject: '',
    body_text: ''
  });
  const [savingNotice, setSavingNotice] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api(`/api/cases/${caseId}`);
      setDetail(data);
      setStatusCode(data.case.current_status);
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function openEditModal() {
    if (!detail) return;
    const clData = await api('/api/clients', { suppressErrorToast: true }).catch(() => ({
      clients: []
    }));
    setClients(clData.clients || []);
    const c = detail.case;
    setEditForm({
      application_no: c.application_no || '',
      application_date: c.application_date || '',
      applicant_name: c.applicant_name || '',
      client_id: c.client_id ? String(c.client_id) : '',
      title: c.title || '',
      jurisdiction: c.jurisdiction || 'IN',
      grant_date: c.grant_date || '',
      type_data: { ...(c.type_data || {}) },
      notes: c.notes || ''
    });
    setEditOpen(true);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await api(`/api/cases/${caseId}`, {
        method: 'PATCH',
        body: {
          application_no: editForm.application_no,
          application_date: editForm.application_date,
          applicant_name: editForm.applicant_name,
          client_id: editForm.client_id ? Number(editForm.client_id) : null,
          title: editForm.title,
          jurisdiction: editForm.jurisdiction,
          grant_date: editForm.grant_date || null,
          type_data: editForm.type_data,
          notes: editForm.notes
        }
      });
      addToast('Case updated.', 'success');
      setEditOpen(false);
      await loadDetail();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleStatusChange(e) {
    e.preventDefault();
    setSavingStatus(true);
    try {
      await api(`/api/cases/${caseId}/status`, {
        method: 'POST',
        body: {
          status_code: statusCode,
          event_date: eventDate,
          note: statusNote
        }
      });
      setStatusNote('');
      addToast('Status updated.', 'success');
      await loadDetail();
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleArchiveToggle() {
    if (!detail) return;
    const action = detail.case.is_archived ? 'restore' : 'archive';
    await api(`/api/cases/${caseId}/${action}`, { method: 'POST', body: {} });
    addToast(action === 'archive' ? 'Case archived.' : 'Case restored.', 'success');
    await loadDetail();
  }

  async function handleCompleteDeadline(dl) {
    await api(`/api/deadlines/${dl.id}/complete`, { method: 'POST', body: {} });
    addToast('Deadline marked done.', 'success');
    await loadDetail();
  }

  async function handleWaiveDeadline(dl) {
    const note = window.prompt(`Optional note for waiving "${dl.label}":`) ?? '';
    await api(`/api/deadlines/${dl.id}/waive`, { method: 'POST', body: { note } });
    addToast('Deadline waived.', 'success');
    await loadDetail();
  }

  async function handleCreateManualDeadline(e) {
    e.preventDefault();
    setSavingDl(true);
    try {
      await api('/api/deadlines', {
        method: 'POST',
        body: {
          case_id: Number(caseId),
          kind: dlForm.kind,
          due_date: dlForm.due_date,
          label: dlForm.label
        }
      });
      setDlForm({ due_date: '', label: '', kind: 'custom' });
      setDlModalOpen(false);
      addToast('Manual deadline added.', 'success');
      await loadDetail();
    } finally {
      setSavingDl(false);
    }
  }

  function buildNoticeTemplate(dlId) {
    if (!detail) return { subject: '', body_text: '' };
    const dl = detail.deadlines.find((d) => String(d.id) === String(dlId)) || detail.deadlines[0];
    const cRow = detail.case;
    const dueStr = dl ? formatDisplayDate(dl.due_date) : '';
    const dlLabel = dl ? dl.label : 'Upcoming action';
    return {
      subject: `IP Deadline Reminder: ${cRow.title || cRow.internal_ref} (${cRow.internal_ref})`,
      body_text: [
        `Dear ${cRow.client_name || cRow.applicant_name},`,
        '',
        `This is a reminder regarding your ${detail.ip_type?.name || cRow.ip_type} matter:`,
        '',
        `Reference:      ${cRow.internal_ref}`,
        cRow.application_no ? `Application No: ${cRow.application_no}` : null,
        `Title / Mark:   ${cRow.title || '—'}`,
        `Applicant:      ${cRow.applicant_name}`,
        `Deadline:       ${dlLabel}`,
        dueStr ? `Due Date:       ${dueStr}` : null,
        '',
        'Please reply to this email with your instructions at your earliest convenience so we can take the necessary action in time.',
        '',
        'Regards,',
        'Mrinjoy & Partners'
      ]
        .filter((line) => line !== null)
        .join('\n')
    };
  }

  function openNewNoticeModal() {
    if (!detail || detail.deadlines.length === 0) {
      addToast('Add a deadline first before drafting a client notice.', 'info');
      return;
    }
    const defaultDl = detail.deadlines.find((d) => d.status === 'open') || detail.deadlines[0];
    const tpl = buildNoticeTemplate(defaultDl.id);
    setEditingNotice(null);
    setNoticeForm({
      deadline_id: String(defaultDl.id),
      to_email: detail.case.client_email || '',
      subject: tpl.subject,
      body_text: tpl.body_text
    });
    setNoticeModalOpen(true);
  }

  function openEditNoticeModal(n) {
    setEditingNotice(n);
    setNoticeForm({
      deadline_id: String(n.deadline_id || ''),
      to_email: n.to_email || '',
      subject: n.subject || '',
      body_text: n.body_text || ''
    });
    setNoticeModalOpen(true);
  }

  async function handleSaveNotice(sendNow = false) {
    setSavingNotice(true);
    try {
      let noticeId = editingNotice?.id;
      if (editingNotice) {
        await api(`/api/notices/${editingNotice.id}`, {
          method: 'PATCH',
          body: {
            to_email: noticeForm.to_email,
            subject: noticeForm.subject,
            body_text: noticeForm.body_text
          }
        });
      } else {
        const created = await api('/api/notices', {
          method: 'POST',
          body: {
            deadline_id: Number(noticeForm.deadline_id),
            to_email: noticeForm.to_email,
            subject: noticeForm.subject,
            body_text: noticeForm.body_text
          }
        });
        noticeId = created.notice.id;
      }

      if (sendNow && noticeId) {
        try {
          await api(`/api/notices/${noticeId}/send`, { method: 'POST', body: {} });
          addToast('Client notice sent.', 'success');
        } catch {
          // Error toast already shown by api(); refresh detail to show failed status & error
          await loadDetail();
          setNoticeModalOpen(false);
          return;
        }
      } else {
        addToast('Draft saved.', 'success');
      }

      setNoticeModalOpen(false);
      await loadDetail();
    } finally {
      setSavingNotice(false);
    }
  }

  async function handleSendExistingNotice(n) {
    try {
      await api(`/api/notices/${n.id}/send`, { method: 'POST', body: {} });
      addToast('Client notice sent.', 'success');
    } finally {
      await loadDetail();
    }
  }

  if (loading) {
    return (
      <div className="bg-surface border border-ui p-8 text-sm text-muted">Loading case...</div>
    );
  }

  if (!detail) {
    return (
      <div className="bg-surface border border-ui p-8">
        <h1 className="text-2xl font-display text-parchment">Case not found</h1>
        <button type="button" onClick={() => navigate('/cases')} className="btn-outline mt-4">
          Back to cases
        </button>
      </div>
    );
  }

  const {
    case: c,
    ip_type: ipTypeObj,
    statuses,
    events,
    deadlines,
    notices,
    deadline_markers: markers
  } = detail;
  const currentStatusObj = statuses.find((s) => s.code === c.current_status);
  const typeFieldDefs = IP_FIELDS[c.ip_type] || [];

  return (
    <FadeSlideView className="space-y-6">
      {/* Header */}
      <div className="bg-surface border border-ui p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-gold">
                {c.internal_ref}
              </span>
              <Badge tone="neutral">{ipTypeObj?.name || c.ip_type}</Badge>
              <Badge tone={currentStatusObj?.is_terminal ? 'gold' : 'neutral'}>
                {currentStatusObj?.label || c.current_status}
              </Badge>
              {c.is_archived && <Badge tone="danger">Archived</Badge>}
              {!ipTypeObj?.verified_on && <Badge tone="amber">Rule not verified</Badge>}
            </div>

            <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-2">
              {c.title || c.applicant_name}
            </h1>
            <p className="text-sm text-muted mt-1">
              Applicant: <span className="text-parchment">{c.applicant_name}</span>
              {c.client_name ? ` · Client: ${c.client_name}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={openEditModal} className="btn-primary">
              Edit case
            </button>
            {canArchiveOrWaive && (
              <button type="button" onClick={handleArchiveToggle} className="btn-outline">
                {c.is_archived ? 'Restore' : 'Archive'}
              </button>
            )}
            <button type="button" onClick={() => navigate('/cases')} className="btn-outline">
              All cases
            </button>
          </div>
        </div>

        {/* Core metadata */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-ui text-xs">
          <div>
            <dt className="font-mono uppercase tracking-wider text-muted">Application No.</dt>
            <dd className="font-mono text-parchment mt-1">{c.application_no || '—'}</dd>
          </div>
          <div>
            <dt className="font-mono uppercase tracking-wider text-muted">Application Date</dt>
            <dd className="font-mono text-parchment mt-1">
              {formatDisplayDate(c.application_date)}
            </dd>
          </div>
          <div>
            <dt className="font-mono uppercase tracking-wider text-muted">
              Grant / Registration Date
            </dt>
            <dd className="font-mono text-parchment mt-1">
              {c.grant_date ? formatDisplayDate(c.grant_date) : '—'}
            </dd>
          </div>
          <div>
            <dt className="font-mono uppercase tracking-wider text-muted">Jurisdiction</dt>
            <dd className="font-mono text-parchment mt-1">{c.jurisdiction}</dd>
          </div>
        </dl>

        {/* Type-specific data */}
        {typeFieldDefs.length > 0 && (
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-ui text-xs">
            {typeFieldDefs.map((f) => {
              const rawVal = c.type_data?.[f.key];
              if (rawVal === undefined || rawVal === '' || rawVal === null) return null;
              const display =
                f.type === 'checkbox'
                  ? rawVal
                    ? 'Yes'
                    : 'No'
                  : f.type === 'date'
                    ? formatDisplayDate(rawVal)
                    : String(rawVal);
              return (
                <div key={f.key}>
                  <dt className="font-mono uppercase tracking-wider text-muted">{f.label}</dt>
                  <dd className="text-parchment mt-1">{display}</dd>
                </div>
              );
            })}
          </dl>
        )}

        {c.notes && (
          <div className="mt-4 pt-4 border-t border-ui">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Notes</p>
            <p className="text-sm text-parchment mt-1 whitespace-pre-wrap">{c.notes}</p>
          </div>
        )}
      </div>

      {/* Deadlines Section */}
      <div className="bg-surface border border-ui p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
              Statutory &amp; Custom
            </p>
            <h2 className="text-2xl font-display text-parchment mt-0.5">Deadlines</h2>
          </div>
          <button type="button" onClick={() => setDlModalOpen(true)} className="btn-outline">
            + Add manual deadline
          </button>
        </div>

        {markers && markers.length > 0 && (
          <div className="mb-4 space-y-2">
            {markers.map((m) => (
              <div
                key={m}
                className="border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 flex items-center justify-between gap-3"
              >
                <span>{m}</span>
                <button
                  type="button"
                  onClick={openEditModal}
                  className="font-mono text-[11px] uppercase tracking-wider underline cursor-pointer"
                >
                  Update case
                </button>
              </div>
            ))}
          </div>
        )}

        {deadlines.length === 0 ? (
          <p className="text-sm text-muted">No deadlines recorded for this case yet.</p>
        ) : (
          <div className="divide-y divide-ui border border-ui">
            {deadlines.map((dl) => (
              <div
                key={dl.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-parchment">
                      {formatDisplayDate(dl.due_date)}
                    </span>
                    <DeadlineBadge dueDate={dl.due_date} status={dl.status} />
                    {!dl.generated && <Badge tone="neutral">Manual</Badge>}
                  </div>
                  <p className="text-sm text-parchment mt-1">{dl.label}</p>
                </div>

                {dl.status === 'open' && (
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCompleteDeadline(dl)}
                      className="font-mono text-[11px] uppercase tracking-wider text-emerald-700 hover:text-emerald-900 cursor-pointer"
                    >
                      Complete
                    </button>
                    {canArchiveOrWaive && (
                      <>
                        <span className="text-ui">·</span>
                        <button
                          type="button"
                          onClick={() => handleWaiveDeadline(dl)}
                          className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-parchment cursor-pointer"
                        >
                          Waive
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <p className="font-mono text-[11px] text-muted mt-3">
          Note: Dates falling on Sundays or Indian public holidays are not adjusted automatically.
          Always verify with the Patent Office or Trade Marks Registry before a near deadline.
        </p>
      </div>

      {/* Status Change + Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-ui p-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            Update Status
          </p>
          <h2 className="text-2xl font-display text-parchment mt-0.5 mb-4">
            Record status event
          </h2>

          <form onSubmit={handleStatusChange} className="space-y-4">
            <div>
              <label htmlFor="st-code" className="label-eyebrow">
                New status
              </label>
              <select
                id="st-code"
                value={statusCode}
                onChange={(e) => setStatusCode(e.target.value)}
                className="input-editorial"
              >
                {statuses.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="st-date" className="label-eyebrow">
                Event date
              </label>
              <input
                id="st-date"
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="input-editorial"
              />
            </div>

            <div>
              <label htmlFor="st-note" className="label-eyebrow">
                Note (optional)
              </label>
              <textarea
                id="st-note"
                rows={2}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                className="input-editorial"
                placeholder="Order summary, hearing note, or filing receipt"
              />
            </div>

            <PressButton type="submit" disabled={savingStatus} className="btn-primary">
              {savingStatus ? 'Recording...' : 'Record status'}
            </PressButton>
          </form>
        </div>

        <div className="bg-surface border border-ui p-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">History</p>
          <h2 className="text-2xl font-display text-parchment mt-0.5 mb-4">Case timeline</h2>

          {events.length === 0 ? (
            <p className="text-sm text-muted">No status events recorded.</p>
          ) : (
            <ol className="space-y-4 border-l border-gold/40 pl-4 ml-1">
              {events.map((ev) => (
                <li key={ev.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-gold" />
                  <p className="font-mono text-[11px] text-muted">
                    {formatDisplayDate(ev.event_date)}
                    {ev.changed_by_name ? ` · ${ev.changed_by_name}` : ''}
                  </p>
                  <p className="text-sm font-medium text-parchment">
                    {ev.status_label || ev.status_code}
                  </p>
                  {ev.note && <p className="text-sm text-muted mt-0.5">{ev.note}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {/* Client Notices */}
      <div className="bg-surface border border-ui p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
              Manual Approval
            </p>
            <h2 className="text-2xl font-display text-parchment mt-0.5">Client Notices</h2>
          </div>
          <button type="button" onClick={openNewNoticeModal} className="btn-outline">
            + Draft client notice
          </button>
        </div>

        {!notices || notices.length === 0 ? (
          <p className="text-sm text-muted">
            No client notices drafted yet. Draft a notice to review before sending via Resend.
          </p>
        ) : (
          <div className="divide-y divide-ui border border-ui">
            {notices.map((n) => (
              <div key={n.id} className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        n.status === 'sent'
                          ? 'success'
                          : n.status === 'failed'
                            ? 'danger'
                            : 'amber'
                      }
                    >
                      {n.status}
                    </Badge>
                    <span className="font-mono text-xs text-parchment">{n.to_email}</span>
                    {n.provider_id && (
                      <span className="font-mono text-[11px] text-muted">
                        Resend ID: {n.provider_id}
                      </span>
                    )}
                    {n.sent_at && (
                      <span className="font-mono text-[11px] text-muted">
                        · {formatDisplayDate(n.sent_at)}
                      </span>
                    )}
                  </div>

                  {n.status !== 'sent' && (
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditNoticeModal(n)}
                        className="font-mono text-[11px] uppercase tracking-wider text-parchment hover:text-gold cursor-pointer"
                      >
                        Edit
                      </button>
                      <span className="text-ui">·</span>
                      <button
                        type="button"
                        onClick={() => handleSendExistingNotice(n)}
                        className="font-mono text-[11px] uppercase tracking-wider text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        {n.status === 'failed' ? 'Retry send' : 'Send'}
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm font-medium text-parchment">{n.subject}</p>
                {n.error && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-1.5">
                    Send error: {n.error}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Case Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        eyebrow={c.internal_ref}
        title="Edit case"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ed-app-no" className="label-eyebrow">
                Application number
              </label>
              <input
                id="ed-app-no"
                type="text"
                value={editForm.application_no || ''}
                onChange={(e) => setEditForm({ ...editForm, application_no: e.target.value })}
                className="input-editorial"
              />
            </div>

            <div>
              <label htmlFor="ed-app-date" className="label-eyebrow">
                Application date *
              </label>
              <input
                id="ed-app-date"
                type="date"
                required
                value={editForm.application_date || ''}
                onChange={(e) => setEditForm({ ...editForm, application_date: e.target.value })}
                className="input-editorial"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ed-grant-date" className="label-eyebrow">
                Grant / registration date
              </label>
              <input
                id="ed-grant-date"
                type="date"
                value={editForm.grant_date || ''}
                onChange={(e) => setEditForm({ ...editForm, grant_date: e.target.value })}
                className="input-editorial"
              />
            </div>

            <div>
              <label htmlFor="ed-jurisdiction" className="label-eyebrow">
                Jurisdiction
              </label>
              <input
                id="ed-jurisdiction"
                type="text"
                value={editForm.jurisdiction || 'IN'}
                onChange={(e) => setEditForm({ ...editForm, jurisdiction: e.target.value })}
                className="input-editorial"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ed-applicant" className="label-eyebrow">
              Applicant name *
            </label>
            <input
              id="ed-applicant"
              type="text"
              required
              value={editForm.applicant_name || ''}
              onChange={(e) => setEditForm({ ...editForm, applicant_name: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div>
            <label htmlFor="ed-client" className="label-eyebrow">
              Client
            </label>
            <select
              id="ed-client"
              value={editForm.client_id || ''}
              onChange={(e) => setEditForm({ ...editForm, client_id: e.target.value })}
              className="input-editorial"
            >
              <option value="">No client linked</option>
              {clients.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ed-title" className="label-eyebrow">
              Title or mark *
            </label>
            <input
              id="ed-title"
              type="text"
              required
              value={editForm.title || ''}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              className="input-editorial"
            />
          </div>

          <IpTypeFieldsForm
            ipType={c.ip_type}
            values={editForm.type_data || {}}
            onChange={(nextTd) => setEditForm({ ...editForm, type_data: nextTd })}
            idPrefix="ed-td"
          />

          <div>
            <label htmlFor="ed-notes" className="label-eyebrow">
              Notes
            </label>
            <textarea
              id="ed-notes"
              rows={3}
              value={editForm.notes || ''}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button type="button" onClick={() => setEditOpen(false)} className="btn-outline">
              Cancel
            </button>
            <PressButton type="submit" disabled={savingEdit} className="btn-primary">
              {savingEdit ? 'Saving...' : 'Save changes'}
            </PressButton>
          </div>
        </form>
      </Modal>

      {/* Manual Deadline Modal */}
      <Modal
        open={dlModalOpen}
        onClose={() => setDlModalOpen(false)}
        eyebrow={c.internal_ref}
        title="Add manual deadline"
      >
        <form onSubmit={handleCreateManualDeadline} className="space-y-4">
          <div>
            <label htmlFor="dl-due" className="label-eyebrow">
              Due date *
            </label>
            <input
              id="dl-due"
              type="date"
              required
              value={dlForm.due_date}
              onChange={(e) => setDlForm({ ...dlForm, due_date: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div>
            <label htmlFor="dl-label" className="label-eyebrow">
              Label *
            </label>
            <input
              id="dl-label"
              type="text"
              required
              value={dlForm.label}
              onChange={(e) => setDlForm({ ...dlForm, label: e.target.value })}
              className="input-editorial"
              placeholder="e.g. Reply to First Examination Report"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDlModalOpen(false)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={savingDl} className="btn-primary">
              {savingDl ? 'Adding...' : 'Add deadline'}
            </PressButton>
          </div>
        </form>
      </Modal>

      {/* Draft / Edit Client Notice Modal */}
      <Modal
        open={noticeModalOpen}
        onClose={() => setNoticeModalOpen(false)}
        eyebrow={c.internal_ref}
        title={editingNotice ? 'Edit client notice' : 'Draft client notice'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveNotice(false);
          }}
          className="space-y-4"
        >
          {!editingNotice && (
            <div>
              <label htmlFor="nt-dl" className="label-eyebrow">
                Deadline
              </label>
              <select
                id="nt-dl"
                value={noticeForm.deadline_id}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const tpl = buildNoticeTemplate(nextId);
                  setNoticeForm({
                    ...noticeForm,
                    deadline_id: nextId,
                    subject: tpl.subject,
                    body_text: tpl.body_text
                  });
                }}
                className="input-editorial"
              >
                {deadlines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {formatDisplayDate(d.due_date)} — {d.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="nt-to" className="label-eyebrow">
              To email *
            </label>
            <input
              id="nt-to"
              type="email"
              required
              value={noticeForm.to_email}
              onChange={(e) => setNoticeForm({ ...noticeForm, to_email: e.target.value })}
              className="input-editorial"
              placeholder="client@example.com"
            />
          </div>

          <div>
            <label htmlFor="nt-subj" className="label-eyebrow">
              Subject *
            </label>
            <input
              id="nt-subj"
              type="text"
              required
              value={noticeForm.subject}
              onChange={(e) => setNoticeForm({ ...noticeForm, subject: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div>
            <label htmlFor="nt-body" className="label-eyebrow">
              Message body *
            </label>
            <textarea
              id="nt-body"
              rows={8}
              required
              value={noticeForm.body_text}
              onChange={(e) => setNoticeForm({ ...noticeForm, body_text: e.target.value })}
              className="input-editorial font-mono text-xs"
            />
          </div>

          <div className="pt-2 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => setNoticeModalOpen(false)}
              className="btn-outline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingNotice}
              className="btn-outline"
            >
              {savingNotice ? 'Saving...' : 'Save draft'}
            </button>
            <PressButton
              type="button"
              disabled={savingNotice}
              onClick={() => handleSaveNotice(true)}
              className="btn-primary"
            >
              {savingNotice ? 'Sending...' : 'Save & Send'}
            </PressButton>
          </div>
        </form>
      </Modal>
    </FadeSlideView>
  );
}
