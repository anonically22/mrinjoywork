import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge, DeadlineBadge } from '../components/badge.jsx';
import { DataTable } from '../components/table.jsx';
import { formatDisplayDate } from '../dates.js';
import { FadeSlideView, PressButton, StaggerItem, StaggerList } from '../motion.jsx';
import { navigate } from '../store.jsx';

export function DashboardView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api('/api/dashboard');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleComplete(dl) {
    await api(`/api/deadlines/${dl.id}/complete`, { method: 'POST', body: {} });
    await loadDashboard();
  }

  if (loading && !data) {
    return (
      <div className="bg-surface border border-ui p-8 text-sm text-muted">
        Loading dashboard...
      </div>
    );
  }

  const counts = data?.deadline_counts || { overdue: 0, due_7d: 0, due_30d: 0 };
  const casesByType = data?.cases_by_type || [];
  const upcomingDeadlines = data?.upcoming_deadlines || [];
  const recentChanges = data?.recent_changes || [];

  const deadlineColumns = [
    {
      key: 'internal_ref',
      label: 'Case',
      render: (row) => (
        <a
          href={`#/cases/${row.case_id}`}
          className="font-mono text-xs font-medium text-parchment hover:text-gold underline-offset-2 hover:underline"
        >
          {row.internal_ref}
        </a>
      )
    },
    {
      key: 'applicant_name',
      label: 'Applicant',
      render: (row) => <span className="font-medium text-parchment">{row.applicant_name}</span>
    },
    {
      key: 'label',
      label: 'Deadline',
      render: (row) => <span className="text-parchment">{row.label}</span>
    },
    {
      key: 'due_date',
      label: 'Due date',
      render: (row) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="font-mono text-xs text-parchment">
            {formatDisplayDate(row.due_date)}
          </span>
          <DeadlineBadge dueDate={row.due_date} status={row.status} />
        </div>
      )
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <button
          type="button"
          onClick={() => handleComplete(row)}
          className="font-mono text-[11px] uppercase tracking-wider text-emerald-700 hover:text-emerald-900 cursor-pointer"
        >
          Complete
        </button>
      )
    }
  ];

  const changesColumns = [
    {
      key: 'event_date',
      label: 'Date',
      render: (row) => (
        <span className="font-mono text-xs text-muted whitespace-nowrap">
          {formatDisplayDate(row.event_date)}
        </span>
      )
    },
    {
      key: 'internal_ref',
      label: 'Case',
      render: (row) => (
        <a
          href={`#/cases/${row.case_id}`}
          className="font-mono text-xs font-medium text-parchment hover:text-gold underline-offset-2 hover:underline"
        >
          {row.internal_ref}
        </a>
      )
    },
    {
      key: 'applicant_name',
      label: 'Applicant',
      render: (row) => <span className="text-parchment">{row.applicant_name}</span>
    },
    {
      key: 'status_label',
      label: 'Status',
      render: (row) => <Badge tone="neutral">{row.status_label || row.status_code}</Badge>
    },
    {
      key: 'note',
      label: 'Note',
      render: (row) => <span className="text-muted text-xs">{row.note || '—'}</span>
    }
  ];

  return (
    <FadeSlideView className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            Practice Overview · {formatDisplayDate(data?.today)}
          </p>
          <h1 className="text-3xl sm:text-4xl font-display text-parchment mt-1">
            Dashboard
          </h1>
        </div>
        <PressButton
          type="button"
          onClick={() => navigate('/cases/new')}
          className="btn-primary self-start sm:self-auto"
        >
          + New case
        </PressButton>
      </div>

      {/* Deadline Summary Cards */}
      <StaggerList className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StaggerItem>
          <div className="bg-surface border border-red-200 p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-red-700">
              Overdue Deadlines
            </p>
            <p className="font-display text-4xl text-red-700 mt-2">{counts.overdue}</p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-surface border border-amber-200 p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-800">
              Due in 7 Days
            </p>
            <p className="font-display text-4xl text-amber-800 mt-2">{counts.due_7d}</p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-surface border border-ui p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              Due in 30 Days
            </p>
            <p className="font-display text-4xl text-parchment mt-2">{counts.due_30d}</p>
          </div>
        </StaggerItem>
      </StaggerList>

      {/* Open Cases by IP Type */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-blue mb-3">
          Active Docket by IP Type
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {casesByType.map((t) => (
            <a
              key={t.code}
              href="#/cases"
              className="bg-surface border border-blue/25 p-4 hover:border-navy hover:bg-blue/[0.06] transition-colors block"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue truncate">
                {t.name}
              </p>
              <p className="font-display font-bold text-3xl text-navy mt-1 tabular-nums">{t.count}</p>
            </a>
          ))}
        </div>
      </div>

      {/* Upcoming Deadlines (Next 30 Days + Overdue) */}
      <div>
        <div className="mb-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            Action Queue
          </p>
          <h2 className="text-2xl font-display text-parchment mt-0.5">
            Overdue &amp; Next 30 Days
          </h2>
        </div>

        <DataTable
          columns={deadlineColumns}
          rows={upcomingDeadlines}
          emptyTitle="No deadlines due in the next 30 days"
          emptySubtitle="You're all caught up on active filings."
        />
      </div>

      {/* Recent Status Changes */}
      <div>
        <div className="mb-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
            Activity
          </p>
          <h2 className="text-2xl font-display text-parchment mt-0.5">
            Recent Status Changes
          </h2>
        </div>

        <DataTable
          columns={changesColumns}
          rows={recentChanges}
          emptyTitle="No status changes yet"
          emptySubtitle="Status events recorded on cases will appear here."
        />
      </div>
    </FadeSlideView>
  );
}
