import { lookupSession } from './auth.js';
import { error, parseCookies, SESSION_COOKIE_NAME } from './http.js';

export const ROLES = ['dev', 'admin', 'staff'];

export async function requireSession(request, sql) {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) {
    return {
      ok: false,
      response: error(401, 'unauthorized', 'Authentication required.')
    };
  }

  const session = await lookupSession(sql, token);
  if (!session) {
    return {
      ok: false,
      response: error(401, 'unauthorized', 'Session expired or invalid.')
    };
  }

  return {
    ok: true,
    session
  };
}

export function requireRole(session, allowedRoles, { allowMustChangePw = false } = {}) {
  if (!session || !session.user) {
    return {
      ok: false,
      response: error(401, 'unauthorized', 'Authentication required.')
    };
  }

  if (session.user.must_change_pw && !allowMustChangePw) {
    return {
      ok: false,
      response: error(
        403,
        'password_change_required',
        'You must change your password before continuing.'
      )
    };
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      ok: false,
      response: error(403, 'forbidden', 'You do not have permission for this action.')
    };
  }

  return { ok: true };
}
