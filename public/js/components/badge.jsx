const TONES = {
  gold: 'border-navy bg-navy text-cream',
  navy: 'border-navy bg-navy text-cream',
  blue: 'border-blue/30 bg-blue/[0.08] text-navy',
  neutral: 'border-blue/25 bg-blue/[0.06] text-navy',
  success: 'border-emerald-400 bg-emerald-50 text-emerald-900',
  amber: 'border-amber-400 bg-amber-50 text-amber-950',
  danger: 'border-red-400 bg-red-50 text-red-900'
};

export function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] whitespace-nowrap ${
        TONES[tone] || TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function RoleBadge({ role }) {
  const tone = role === 'dev' ? 'navy' : role === 'admin' ? 'blue' : 'neutral';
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
