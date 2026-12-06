export function formatDisplayDate(isoOrDate) {
  if (!isoOrDate) return '—';
  let dt;
  if (typeof isoOrDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
    const [y, m, d] = isoOrDate.split('-').map(Number);
    dt = new Date(Date.UTC(y, m - 1, d));
  } else {
    dt = new Date(isoOrDate);
  }
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
}
