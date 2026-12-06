const TONES = {
  gold: 'border-gold/50 bg-gold/10 text-parchment',
  neutral: 'border-ui bg-stone text-parchment',
  success: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  amber: 'border-amber-300 bg-amber-50 text-amber-900',
  danger: 'border-red-300 bg-red-50 text-red-900'
};

export function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider whitespace-nowrap ${
        TONES[tone] || TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function RoleBadge({ role }) {
  const tone = role === 'dev' ? 'gold' : role === 'admin' ? 'amber' : 'neutral';
  return <Badge tone={tone}>{role}</Badge>;
}

export function DeadlineBadge({ dueDate, status }) {
  if (status === 'done') {
    return <Badge tone="success">Done</Badge>;
  }
  if (status === 'waived') {
    return <Badge tone="neutral">Waived</Badge>;
  }
  if (!dueDate) {
    return <Badge tone="neutral">Open</Badge>;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const diffDays = Math.round((dueMs - todayMs) / 86400000);

  if (diffDays < 0) {
    return <Badge tone="danger">Overdue ({Math.abs(diffDays)}d)</Badge>;
  }
  if (diffDays === 0) {
    return <Badge tone="danger">Due today</Badge>;
  }
  if (diffDays <= 7) {
    return <Badge tone="amber">Due in {diffDays}d</Badge>;
  }
  return <Badge tone="neutral">In {diffDays}d</Badge>;
}
