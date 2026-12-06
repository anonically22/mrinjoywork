export function json(data, status = 200, extraHeaders = {}) {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(data), { status, headers });
}

export function error(status, code, message, extraHeaders = {}) {
  return json({ error: code, message }, status, extraHeaders);
}

export async function parseBody(request) {
  let raw;
  try {
    raw = await request.text();
  } catch {
    return {
      ok: false,
      response: error(400, 'invalid_body', 'Unable to read request body.')
    };
  }
  if (!raw) {
    return { ok: true, data: {} };
  }
  try {
    const data = JSON.parse(raw);
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      return {
        ok: false,
        response: error(400, 'invalid_json', 'Request body must be a JSON object.')
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: error(400, 'invalid_json', 'Request body must be valid JSON.')
    };
  }
}

export function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export const SESSION_COOKIE_NAME = '__Host-sid';

export function sessionCookieHeader(token, maxAgeSeconds = 28800) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookieHeader() {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export function getClientIp(request) {
  const cfIp = request.headers.get('CF-Connecting-IP');
  const xff = request.headers.get('X-Forwarded-For');
  const candidate = (cfIp || (xff ? xff.split(',')[0] : '') || '').trim();
  if (!candidate) return null;
  // Basic check so invalid values do not fail Postgres inet casting
  if (/^[0-9a-fA-F:.]{2,45}$/.test(candidate)) {
    return candidate;
  }
  return null;
}
