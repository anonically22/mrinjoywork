import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { DataTable } from '../components/table.jsx';
import { FadeSlideView } from '../motion.jsx';
import { useAppStore } from '../store.jsx';

function formatTimestamp(ts) {
  if (!ts) return '—';
  const dt = new Date(ts);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function AuditView() {
  const { user } = useAppStore();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (action.trim()) params.set('action', action.trim());
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const data = await api(`/api/audit?${params.toString()}`);
      setEntries(data.entries || []);
    } finally {
      setLoading(false);
    }
  }, [action, fromDate, toDate]);

  useEffect(() => {
    if (user?.role === 'dev') {
      const timer = setTimeout(loadAudit, 180);
      return () => clearTimeout(timer);
    }
    setLoading(false);
  }, [user, loadAudit]);

  if (user?.role !== 'dev') {
    return (
      <FadeSlideView>
        <div className="bg-surface border border-ui p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">Restricted</p>
          <h1 className="text-3xl font-display text-parchment mt-1">Access denied</h1>
          <p className="text-sm text-muted mt-2">Only dev accounts can view the audit log.</p>
        </div>
      </FadeSlideView>
    );
  }

  const columns = [
    {
      key: 'created_at',
      label: 'Time',
      render: (row) => (
        <span className="font-mono text-xs text-muted whitespace-nowrap">
          {formatTimestamp(row.created_at)}
        </span>
      )
    },
    {
      key: 'username',
      label: 'User',
      render: (row) => (
        <span className="font-mono text-xs text-parchment">
          {row.username || 'system'}
        </span>
      )
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-gold">{row.action}</span>
      )
    },
    {
      key: 'entity',
      label: 'Entity',
      render: (row) => (
        <span className="font-mono text-xs text-muted">
          {row.entity ? `${row.entity}${row.entity_id ? `#${row.entity_id}` : ''}` : '—'}
        </span>
      )
    },
    {
      key: 'details',
      label: 'Details',
      render: (row) => (
        <span className="font-mono text-[11px] text-muted break-all">
          {row.details ? JSON.stringify(row.details) : '—'}
        </span>
      )
    },
    {
      key: 'ip',
      label: 'IP',
      render: (row) => <span className="font-mono text-xs text-muted">{row.ip || '—'}</span>
    }
  ];

  return (
    <FadeSlideView>
      <div className="mb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
          Security &amp; Activity
        </p>
        <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-1">Audit Log</h1>
      </div>

      <div className="bg-surface border border-ui p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="audit-action" className="label-eyebrow">
            Action filter
          </label>
          <input
            id="audit-action"
            type="text"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="input-editorial"
            placeholder="e.g. login, case, notice"
          />
        </div>

        <div>
          <label htmlFor="audit-from" className="label-eyebrow">
            From date
          </label>
          <input
            id="audit-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="input-editorial"
          />
        </div>

        <div>
          <label htmlFor="audit-to" className="label-eyebrow">
            To date
          </label>
          <input
            id="audit-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="input-editorial"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-surface border border-ui p-8 text-sm text-muted">
          Loading audit log...
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={entries}
          emptyTitle="No audit events match"
          emptySubtitle="Try clearing the filters."
        />
      )}
    </FadeSlideView>
  );
}
