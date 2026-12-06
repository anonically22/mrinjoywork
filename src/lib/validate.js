export function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

export function cleanString(val) {
  return typeof val === 'string' ? val.trim() : '';
}

export function isValidEmail(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidUsername(val) {
  if (typeof val !== 'string') return false;
  return /^[a-zA-Z0-9._-]{2,40}$/.test(val.trim());
}

export function isIsoDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidUuid(val) {
  return (
    typeof val === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val)
  );
}
