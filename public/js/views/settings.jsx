import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge } from '../components/badge.jsx';
import { Modal } from '../components/modal.jsx';
import { formatDisplayDate } from '../dates.js';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { useAppStore } from '../store.jsx';

export function SettingsView() {
  const { user, ipTypes, refreshIpTypes, addToast } = useAppStore();
  const isDev = user?.role === 'dev';
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState(isDev ? 'rules' : 'recipients');
  const [selectedType, setSelectedType] = useState('patent');

  // Edit IP Rule modal
  const [ruleModal, setRuleModal] = useState(null);
  const [ruleForm, setRuleForm] = useState({});
  const [savingRule, setSavingRule] = useState(false);

  // Add / Edit status modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusForm, setStatusForm] = useState({
    code: '',
    label: '',
    sort_order: 1,
    is_terminal: false,
    isEdit: false
  });
  const [savingStatus, setSavingStatus] = useState(false);

  // Notification recipients
  const [recipients, setRecipients] = useState([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recModalOpen, setRecModalOpen] = useState(false);
  const [editingRec, setEditingRec] = useState(null);
  const [recForm, setRecForm] = useState({ name: '', email: '', is_active: true });
  const [savingRec, setSavingRec] = useState(false);

  const loadRecipients = useCallback(async () => {
    setLoadingRecs(true);
    try {
      const data = await api('/api/notification-recipients');
      setRecipients(data.recipients || []);
    } finally {
      setLoadingRecs(false);
    }
  }, []);

  useEffect(() => {
    if (!isDev && isAdmin) {
      setTab('recipients');
    }
  }, [isDev, isAdmin]);

  useEffect(() => {
    if ((isDev || isAdmin) && tab === 'recipients') {
      loadRecipients();
    }
  }, [isDev, isAdmin, tab, loadRecipients]);

  if (!isDev && !isAdmin) {
    return (
      <FadeSlideView>
        <div className="bg-surface border border-ui p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Restricted</p>
          <h1 className="text-3xl font-display text-parchment mt-1">Access denied</h1>
          <p className="text-sm text-muted mt-2">
            Only administrators and developers can access Settings.
          </p>
        </div>
      </FadeSlideView>
    );
  }

  function openRuleEdit(rule) {
    setRuleModal(rule);
    setRuleForm({
      name: rule.name || '',
      term_basis: rule.term_basis || 'from_filing',
      term_years: rule.term_years ?? '',
      author_life_plus_years: rule.author_life_plus_years ?? '',
      renewal_kind: rule.renewal_kind || 'none',
      renewal_period_years: rule.renewal_period_years ?? '',
      max_total_years: rule.max_total_years ?? '',
      annual_fee_from_year: rule.annual_fee_from_year ?? '',
      window_before_months: rule.window_before_months ?? 0,
      grace_after_months: rule.grace_after_months ?? 0,
      notes: rule.notes || '',
      verified: Boolean(rule.verified_on)
    });
  }

  async function handleSaveRule(e) {
    e.preventDefault();
    if (!ruleModal) return;
    setSavingRule(true);
    try {
      await api(`/api/ip-types/${ruleModal.code}`, {
        method: 'PATCH',
        body: {
          name: ruleForm.name,
          term_basis: ruleForm.term_basis,
          term_years: ruleForm.term_years === '' ? null : Number(ruleForm.term_years),
          author_life_plus_years:
            ruleForm.author_life_plus_years === ''
              ? null
              : Number(ruleForm.author_life_plus_years),
          renewal_kind: ruleForm.renewal_kind,
          renewal_period_years:
            ruleForm.renewal_period_years === ''
              ? null
              : Number(ruleForm.renewal_period_years),
          max_total_years:
            ruleForm.max_total_years === '' ? null : Number(ruleForm.max_total_years),
          annual_fee_from_year:
            ruleForm.annual_fee_from_year === ''
              ? null
              : Number(ruleForm.annual_fee_from_year),
          window_before_months: Number(ruleForm.window_before_months || 0),
          grace_after_months: Number(ruleForm.grace_after_months || 0),
          notes: ruleForm.notes,
          verified: Boolean(ruleForm.verified)
        }
      });
      addToast(`${ruleForm.name} rule saved.`, 'success');
      setRuleModal(null);
      await refreshIpTypes();
    } finally {
      setSavingRule(false);
    }
  }

  const currentTypeObj = ipTypes.find((t) => t.code === selectedType) || ipTypes[0];
  const currentStatuses = currentTypeObj?.statuses || [];

  function openNewStatus() {
    const nextOrder =
      currentStatuses.length > 0
        ? Math.max(...currentStatuses.map((s) => s.sort_order)) + 1
        : 1;
    setStatusForm({
      code: '',
      label: '',
      sort_order: nextOrder,
      is_terminal: false,
      isEdit: false
    });
    setStatusModalOpen(true);
  }

  function openEditStatus(st) {
    setStatusForm({
      code: st.code,
      label: st.label,
      sort_order: st.sort_order,
      is_terminal: st.is_terminal,
      isEdit: true
    });
    setStatusModalOpen(true);
  }

  async function handleSaveStatus(e) {
    e.preventDefault();
    if (!currentTypeObj) return;
    setSavingStatus(true);
    try {
      await api(`/api/ip-types/${currentTypeObj.code}/statuses`, {
        method: 'POST',
        body: {
          code: statusForm.code.trim(),
          label: statusForm.label.trim(),
          sort_order: Number(statusForm.sort_order),
          is_terminal: Boolean(statusForm.is_terminal)
        }
      });
      addToast('Status saved.', 'success');
      setStatusModalOpen(false);
      await refreshIpTypes();
    } finally {
      setSavingStatus(false);
    }
  }

  async function moveStatus(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= currentStatuses.length) return;
    const a = currentStatuses[index];
    const b = currentStatuses[targetIdx];

    await Promise.all([
      api(`/api/ip-types/${currentTypeObj.code}/statuses`, {
        method: 'POST',
        body: {
          code: a.code,
          label: a.label,
          sort_order: b.sort_order,
          is_terminal: a.is_terminal
        }
      }),
      api(`/api/ip-types/${currentTypeObj.code}/statuses`, {
        method: 'POST',
        body: {
          code: b.code,
          label: b.label,
          sort_order: a.sort_order,
          is_terminal: b.is_terminal
        }
      })
    ]);
    await refreshIpTypes();
  }

  const tabs = isDev
    ? [
        { id: 'rules', label: 'IP Rules' },
        { id: 'statuses', label: 'Statuses' },
        { id: 'recipients', label: 'Notification Recipients' }
      ]
    : [{ id: 'recipients', label: 'Notification Recipients' }];

  return (
    <FadeSlideView>
      <div className="mb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
          Configuration
        </p>
        <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-1">Settings</h1>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-ui pb-3 mb-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 font-mono text-[11px] uppercase tracking-wider border transition-colors cursor-pointer ${
              tab === t.id
                ? 'border-gold bg-surface text-parchment font-medium'
                : 'border-transparent text-muted hover:text-parchment'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: IP Rules (dev only) */}
      {tab === 'rules' && isDev && (
        <div className="space-y-4">
          <div className="border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Legal rules (term lengths, renewal windows, grace periods) are starting defaults.
            Verify each IP type against the relevant Indian Act &amp; Rules before marking it verified.
          </div>

          <div className="grid grid-cols-1 gap-4">
            {ipTypes.map((rule) => (
              <div key={rule.code} className="bg-surface border border-ui p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-2xl font-display text-parchment">{rule.name}</h2>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                        ({rule.code})
                      </span>
                      {rule.verified_on ? (
                        <Badge tone="success">
                          Verified · {formatDisplayDate(rule.verified_on)}
                        </Badge>
                      ) : (
                        <Badge tone="amber">Rule not verified</Badge>
                      )}
                    </div>
                    {rule.notes && <p className="text-sm text-muted mt-2">{rule.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => openRuleEdit(rule)}
                    className="btn-outline shrink-0 self-start"
                  >
                    Edit rule
                  </button>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-4 border-t border-ui text-xs">
                  <div>
                    <dt className="font-mono uppercase tracking-wider text-muted">Term basis</dt>
                    <dd className="font-mono text-parchment mt-1">{rule.term_basis}</dd>
                  </div>
                  <div>
                    <dt className="font-mono uppercase tracking-wider text-muted">
                      Term / Life+
                    </dt>
                    <dd className="font-mono text-parchment mt-1">
                      {rule.term_years
                        ? `${rule.term_years} yrs`
                        : rule.author_life_plus_years
                          ? `Life + ${rule.author_life_plus_years} yrs`
                          : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono uppercase tracking-wider text-muted">Renewal</dt>
                    <dd className="font-mono text-parchment mt-1">
                      {rule.renewal_kind}
                      {rule.renewal_period_years ? ` (${rule.renewal_period_years}y)` : ''}
                      {rule.annual_fee_from_year ? ` from yr ${rule.annual_fee_from_year}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono uppercase tracking-wider text-muted">
                      Window / Grace
                    </dt>
                    <dd className="font-mono text-parchment mt-1">
                      -{rule.window_before_months}m / +{rule.grace_after_months}m
                    </dd>
                  </div>
                </dl>

                <p className="font-mono text-[10px] text-muted mt-3">
                  Updated {formatDisplayDate(rule.updated_at)}
                  {rule.verified_by ? ` · Verified by ${rule.verified_by}` : ''}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Statuses (dev only) */}
      {tab === 'statuses' && isDev && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xs w-full">
              <label htmlFor="status-type-select" className="label-eyebrow">
                IP Type
              </label>
              <select
                id="status-type-select"
                value={currentTypeObj?.code || selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="input-editorial"
              >
                {ipTypes.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <PressButton type="button" onClick={openNewStatus} className="btn-primary self-start">
              + Add status
            </PressButton>
          </div>

          <div className="bg-surface border border-ui divide-y divide-ui">
            {currentStatuses.map((st, idx) => (
              <div
                key={st.code}
                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-muted w-6">#{st.sort_order}</span>
                  <div>
                    <p className="text-sm font-medium text-parchment">{st.label}</p>
                    <p className="font-mono text-[11px] text-muted">{st.code}</p>
                  </div>
                  {st.is_terminal && <Badge tone="neutral">Terminal</Badge>}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveStatus(idx, -1)}
                    className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-parchment disabled:opacity-30 cursor-pointer"
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    disabled={idx === currentStatuses.length - 1}
                    onClick={() => moveStatus(idx, 1)}
                    className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-parchment disabled:opacity-30 cursor-pointer"
                  >
                    Down
                  </button>
                  <span className="text-ui">·</span>
                  <button
                    type="button"
                    onClick={() => openEditStatus(st)}
                    className="font-mono text-[11px] uppercase tracking-wider text-parchment hover:text-gold cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Notification Recipients */}
      {tab === 'recipients' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <p className="text-sm text-muted max-w-2xl">
              Active team recipients receive automatic daily deadline alerts at 08:00 IST (90, 30, 7, 1 days before and overdue).
            </p>
            <PressButton
              type="button"
              onClick={() => {
                setEditingRec(null);
                setRecForm({ name: '', email: '', is_active: true });
                setRecModalOpen(true);
              }}
              className="btn-primary self-start shrink-0"
            >
              + Add recipient
            </PressButton>
          </div>

          {loadingRecs ? (
            <div className="bg-surface border border-ui p-8 text-sm text-muted">
              Loading recipients...
            </div>
          ) : recipients.length === 0 ? (
            <div className="bg-surface border border-ui p-8 text-center">
              <p className="font-display text-xl text-parchment">No reminder recipients yet</p>
              <p className="text-sm text-muted mt-1">
                Add your two internal team email addresses so daily alerts can be sent.
              </p>
            </div>
          ) : (
            <div className="bg-surface border border-ui divide-y divide-ui">
              {recipients.map((r) => (
                <div
                  key={r.id}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <p className="text-sm font-medium text-parchment">{r.name}</p>
                      <p className="font-mono text-xs text-muted">{r.email}</p>
                    </div>
                    <Badge tone={r.is_active ? 'success' : 'neutral'}>
                      {r.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRec(r);
                        setRecForm({
                          name: r.name,
                          email: r.email,
                          is_active: r.is_active
                        });
                        setRecModalOpen(true);
                      }}
                      className="font-mono text-[11px] uppercase tracking-wider text-parchment hover:text-gold cursor-pointer"
                    >
                      Edit
                    </button>
                    <span className="text-ui">·</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api(`/api/notification-recipients/${r.id}`, {
                          method: 'PATCH',
                          body: { is_active: !r.is_active }
                        });
                        addToast(
                          r.is_active ? 'Recipient deactivated.' : 'Recipient activated.',
                          'success'
                        );
                        await loadRecipients();
                      }}
                      className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-parchment cursor-pointer"
                    >
                      {r.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit IP Rule Modal */}
      <Modal
        open={Boolean(ruleModal)}
        onClose={() => setRuleModal(null)}
        eyebrow="Edit IP Rule"
        title={ruleModal ? `${ruleModal.name} (${ruleModal.code})` : ''}
      >
        <form onSubmit={handleSaveRule} className="space-y-4">
          <div>
            <label htmlFor="rule-name" className="label-eyebrow">
              Display name
            </label>
            <input
              id="rule-name"
              type="text"
              required
              value={ruleForm.name || ''}
              onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rule-basis" className="label-eyebrow">
                Term basis
              </label>
              <select
                id="rule-basis"
                value={ruleForm.term_basis || 'from_filing'}
                onChange={(e) => setRuleForm({ ...ruleForm, term_basis: e.target.value })}
                className="input-editorial"
              >
                <option value="from_filing">from_filing</option>
                <option value="from_registration">from_registration</option>
                <option value="author_life_plus">author_life_plus</option>
              </select>
            </div>
            <div>
              <label htmlFor="rule-renewal-kind" className="label-eyebrow">
                Renewal kind
              </label>
              <select
                id="rule-renewal-kind"
                value={ruleForm.renewal_kind || 'none'}
                onChange={(e) => setRuleForm({ ...ruleForm, renewal_kind: e.target.value })}
                className="input-editorial"
              >
                <option value="none">none</option>
                <option value="annual_fee">annual_fee</option>
                <option value="term_renewal">term_renewal</option>
                <option value="extension">extension</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="rule-term-years" className="label-eyebrow">
                Term years
              </label>
              <input
                id="rule-term-years"
                type="number"
                min="0"
                value={ruleForm.term_years ?? ''}
                onChange={(e) => setRuleForm({ ...ruleForm, term_years: e.target.value })}
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="rule-life-plus" className="label-eyebrow">
                Author life + years
              </label>
              <input
                id="rule-life-plus"
                type="number"
                min="0"
                value={ruleForm.author_life_plus_years ?? ''}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, author_life_plus_years: e.target.value })
                }
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="rule-renewal-period" className="label-eyebrow">
                Renewal period (yrs)
              </label>
              <input
                id="rule-renewal-period"
                type="number"
                min="0"
                value={ruleForm.renewal_period_years ?? ''}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, renewal_period_years: e.target.value })
                }
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="rule-max-total" className="label-eyebrow">
                Max total years
              </label>
              <input
                id="rule-max-total"
                type="number"
                min="0"
                value={ruleForm.max_total_years ?? ''}
                onChange={(e) => setRuleForm({ ...ruleForm, max_total_years: e.target.value })}
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="rule-annual-from" className="label-eyebrow">
                Annual fee from yr
              </label>
              <input
                id="rule-annual-from"
                type="number"
                min="0"
                value={ruleForm.annual_fee_from_year ?? ''}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, annual_fee_from_year: e.target.value })
                }
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="rule-window-before" className="label-eyebrow">
                Window before (mos)
              </label>
              <input
                id="rule-window-before"
                type="number"
                min="0"
                value={ruleForm.window_before_months ?? 0}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, window_before_months: e.target.value })
                }
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="rule-grace-after" className="label-eyebrow">
                Grace after (mos)
              </label>
              <input
                id="rule-grace-after"
                type="number"
                min="0"
                value={ruleForm.grace_after_months ?? 0}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, grace_after_months: e.target.value })
                }
                className="input-editorial"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rule-notes" className="label-eyebrow">
              Notes
            </label>
            <textarea
              id="rule-notes"
              rows={3}
              value={ruleForm.notes || ''}
              onChange={(e) => setRuleForm({ ...ruleForm, notes: e.target.value })}
              className="input-editorial"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-sm text-parchment cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(ruleForm.verified)}
              onChange={(e) => setRuleForm({ ...ruleForm, verified: e.target.checked })}
              className="h-4 w-4 accent-gold"
            />
            <span>Mark rule as verified against Act &amp; Rules</span>
          </label>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setRuleModal(null)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={savingRule} className="btn-primary">
              {savingRule ? 'Saving...' : 'Save rule'}
            </PressButton>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Status Modal */}
      <Modal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        eyebrow={currentTypeObj?.name || ''}
        title={statusForm.isEdit ? 'Edit status' : 'Add status'}
      >
        <form onSubmit={handleSaveStatus} className="space-y-4">
          <div>
            <label htmlFor="status-code" className="label-eyebrow">
              Status code
            </label>
            <input
              id="status-code"
              type="text"
              required
              disabled={statusForm.isEdit}
              value={statusForm.code}
              onChange={(e) => setStatusForm({ ...statusForm, code: e.target.value })}
              className="input-editorial disabled:opacity-60"
              placeholder="e.g. hearing_scheduled"
            />
          </div>

          <div>
            <label htmlFor="status-label" className="label-eyebrow">
              Display label
            </label>
            <input
              id="status-label"
              type="text"
              required
              value={statusForm.label}
              onChange={(e) => setStatusForm({ ...statusForm, label: e.target.value })}
              className="input-editorial"
              placeholder="e.g. Hearing scheduled"
            />
          </div>

          <div>
            <label htmlFor="status-order" className="label-eyebrow">
              Sort order
            </label>
            <input
              id="status-order"
              type="number"
              min="0"
              required
              value={statusForm.sort_order}
              onChange={(e) => setStatusForm({ ...statusForm, sort_order: e.target.value })}
              className="input-editorial"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-parchment cursor-pointer">
            <input
              type="checkbox"
              checked={statusForm.is_terminal}
              onChange={(e) => setStatusForm({ ...statusForm, is_terminal: e.target.checked })}
              className="h-4 w-4 accent-gold"
            />
            <span>Terminal status (closed / registered / refused / lapsed)</span>
          </label>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setStatusModalOpen(false)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={savingStatus} className="btn-primary">
              {savingStatus ? 'Saving...' : 'Save status'}
            </PressButton>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Recipient Modal */}
      <Modal
        open={recModalOpen}
        onClose={() => setRecModalOpen(false)}
        eyebrow="Team Alerts"
        title={editingRec ? 'Edit recipient' : 'Add recipient'}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingRec(true);
            try {
              if (editingRec) {
                await api(`/api/notification-recipients/${editingRec.id}`, {
                  method: 'PATCH',
                  body: recForm
                });
                addToast('Recipient updated.', 'success');
              } else {
                await api('/api/notification-recipients', {
                  method: 'POST',
                  body: { name: recForm.name, email: recForm.email }
                });
                addToast('Recipient added.', 'success');
              }
              setRecModalOpen(false);
              await loadRecipients();
            } finally {
              setSavingRec(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="rec-name" className="label-eyebrow">
              Name *
            </label>
            <input
              id="rec-name"
              type="text"
              required
              value={recForm.name}
              onChange={(e) => setRecForm({ ...recForm, name: e.target.value })}
              className="input-editorial"
            />
          </div>

          <div>
            <label htmlFor="rec-email" className="label-eyebrow">
              Email *
            </label>
            <input
              id="rec-email"
              type="email"
              required
              value={recForm.email}
              onChange={(e) => setRecForm({ ...recForm, email: e.target.value })}
              className="input-editorial"
            />
          </div>

          {editingRec && (
            <label className="flex items-center gap-2.5 text-sm text-parchment cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(recForm.is_active)}
                onChange={(e) => setRecForm({ ...recForm, is_active: e.target.checked })}
                className="h-4 w-4 accent-gold"
              />
              <span>Active</span>
            </label>
          )}

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setRecModalOpen(false)}
              className="btn-outline"
            >
              Cancel
            </button>
            <PressButton type="submit" disabled={savingRec} className="btn-primary">
              {savingRec ? 'Saving...' : 'Save recipient'}
            </PressButton>
          </div>
        </form>
      </Modal>
    </FadeSlideView>
  );
}
