import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge } from '../components/badge.jsx';
import { DataTable } from '../components/table.jsx';
import { formatDisplayDate } from '../dates.js';
import { FadeSlideView, PressButton } from '../motion.jsx';
import { navigate, useAppStore } from '../store.jsx';

export function CasesListView() {
  const { ipTypes } = useAppStore();
  const [cases, setCases] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [archived, setArchived] = useState(false);

  const selectedTypeObj = ipTypes.find((t) => t.code === typeFilter);
  const statusOptions = selectedTypeObj ? selectedTypeObj.statuses || [] : [];

  const loadCases = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.set('type', typeFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (q.trim()) params.set('q', q.trim());
      if (archived) params.set('archived', 'true');
      const data = await api(`/api/cases?${params.toString()}`);
      setCases(data.cases || []);
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, q, archived]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCases();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadCases]);

  const columns = [
    {
      key: 'internal_ref',
      label: 'Ref',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-parchment">{row.internal_ref}</span>
      )
    },
    {
      key: 'ip_type',
      label: 'IP Type',
      render: (row) => (
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
          {row.ip_type_name || row.ip_type}
        </span>
      )
    },
    {
      key: 'application_no',
      label: 'App No.',
      render: (row) => (
        <span className="font-mono text-xs text-parchment">{row.application_no || '—'}</span>
      )
    },
    {
      key: 'application_date',
      label: 'Filed',
      render: (row) => (
        <span className="font-mono text-xs text-muted whitespace-nowrap">
          {formatDisplayDate(row.application_date)}
        </span>
      )
    },
    {
      key: 'applicant_name',
      label: 'Applicant',
      render: (row) => <span className="font-medium text-parchment">{row.applicant_name}</span>
    },
    {
      key: 'title',
      label: 'Title / Mark',
      render: (row) => <span className="text-parchment">{row.title || '—'}</span>
    },
    {
      key: 'current_status',
      label: 'Status',
      render: (row) => (
        <Badge tone={row.status_is_terminal ? 'gold' : 'neutral'}>
          {row.status_label || row.current_status}
        </Badge>
      )
    },
    {
      key: 'updated_at',
      label: 'Updated',
      render: (row) => (
        <span className="font-mono text-xs text-muted whitespace-nowrap">
          {formatDisplayDate(row.updated_at)}
        </span>
      )
    }
  ];

  return (
    <FadeSlideView>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            Docket ({total})
          </p>
          <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-1">Cases</h1>
        </div>
        <PressButton
          type="button"
          onClick={() => navigate('/cases/new')}
          className="btn-primary self-start sm:self-auto"
        >
          + New case
        </PressButton>
      </div>

      {/* Filters */}
      <div className="bg-surface border border-ui p-4 mb-5 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
        <div>
          <label htmlFor="filter-q" className="label-eyebrow">
            Search
          </label>
          <input
            id="filter-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="input-editorial"
            placeholder="Ref, applicant, app no, title..."
          />
        </div>

        <div>
          <label htmlFor="filter-type" className="label-eyebrow">
            IP Type
          </label>
          <select
            id="filter-type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setStatusFilter('');
            }}
            className="input-editorial"
          >
            <option value="">All types</option>
            {ipTypes.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-status" className="label-eyebrow">
            Status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            disabled={!typeFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-editorial disabled:opacity-50"
          >
            <option value="">All statuses</option>
            {statusOptions.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2.5 pb-2.5 text-sm text-parchment cursor-pointer">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
            className="h-4 w-4 accent-gold"
          />
          <span>Show archived</span>
        </label>
      </div>

      {loading ? (
        <div className="bg-surface border border-ui p-8 text-sm text-muted">Loading cases...</div>
      ) : (
        <DataTable
          columns={columns}
          rows={cases}
          onRowClick={(row) => navigate(`/cases/${row.id}`)}
          emptyTitle={archived ? 'No archived cases' : 'No cases found'}
          emptySubtitle={
            q.trim() || typeFilter
              ? 'Adjust your filters or create a new case.'
              : 'Create your first IP case to begin tracking deadlines.'
          }
        />
      )}
    </FadeSlideView>
  );
}
