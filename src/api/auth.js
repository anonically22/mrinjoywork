import {
  createSession,
  deleteSession,
  deleteUserSessions,
  hashPassword,
  verifyPassword
} from '../lib/auth.js';
import { writeAudit } from '../lib/audit.js';
import {
  clearSessionCookieHeader,
  error,
  getClientIp,
  json,
  parseBody,
  sessionCookieHeader
} from '../lib/http.js';
import { requireRole, requireSession, ROLES } from '../lib/rbac.js';
import { cleanString } from '../lib/validate.js';

// Precomputed dummy hash used only when username is not found so timing stays uniform
const DUMMY_HASH =
  'pbkdf2_sha256$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

export async function handleAuthRoutes(request, url, env, sql) {
  const ip = getClientIp(request);
  const path = url.pathname;

  if (path === '/api/auth/login' && request.method === 'POST') {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const username = cleanString(parsed.data.username);
    const password = typeof parsed.data.password === 'string' ? parsed.data.password : '';

    if (!username || !password) {
      return error(400, 'validation_error', 'Username and password are required.');
    }

    const rows = await sql`
      SELECT
        id,
        username::text AS username,
        full_name,
        email::text AS email,
        password_hash,
        role,
        is_active,
        must_change_pw,
        failed_logins,
        locked_until
      FROM users
      WHERE username = ${username}
      LIMIT 1
    `;

    const user = rows[0] || null;

    if (user && user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      await writeAudit(sql, {
        userId: user.id,
        action: 'login.fail',
        entity: 'user',
        entityId: user.id,
        details: { username, reason: 'locked' },
        ip
      });
      return error(
        429,
        'account_locked',
        'Too many failed login attempts. Try again in 15 minutes.'
      );
    }

    const t0 = performance.now();
    const isMatch = user
      ? await verifyPassword(password, user.password_hash)
      : await verifyPassword(password, DUMMY_HASH);
    const pbkdf2Ms = (performance.now() - t0).toFixed(2);

    if (!user || !user.is_active || !isMatch) {
      if (user && user.is_active) {
        const nextFailed = user.failed_logins + 1;
        if (nextFailed >= 5) {
          await sql`
            UPDATE users
            SET failed_logins = ${nextFailed},
                locked_until = now() + interval '15 minutes'
            WHERE id = ${user.id}
          `;
        } else {
          await sql`
            UPDATE users
            SET failed_logins = ${nextFailed}
            WHERE id = ${user.id}
          `;
        }
      }

      await writeAudit(sql, {
        userId: user ? user.id : null,
        action: 'login.fail',
        entity: user ? 'user' : null,
        entityId: user ? user.id : null,
        details: {
          username,
          reason: !user ? 'unknown_user' : !user.is_active ? 'inactive' : 'bad_password'
        },
        ip
      });

      return error(401, 'invalid_credentials', 'Invalid username or password.', {
        'Server-Timing': `pbkdf2;dur=${pbkdf2Ms}`
      });
    }

    await sql`
      UPDATE users
      SET failed_logins = 0,
          locked_until = NULL,
          last_login_at = now()
      WHERE id = ${user.id}
    `;

    const userAgent = request.headers.get('User-Agent');
    const { token } = await createSession(sql, {
      userId: user.id,
      ip,
      userAgent
    });

    await writeAudit(sql, {
      userId: user.id,
      action: 'login.ok',
      entity: 'user',
      entityId: user.id,
      details: { username: user.username },
      ip
    });

    return json(
      {
        user: {
          id: user.id,
          username: user.username,
          full_name: user.full_name,
          email: user.email,
          role: user.role,
          must_change_pw: user.must_change_pw
        }
      },
      200,
      {
        'Set-Cookie': sessionCookieHeader(token),
        'Server-Timing': `pbkdf2;dur=${pbkdf2Ms}`
      }
    );
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    const auth = await requireSession(request, sql);
    if (!auth.ok) return auth.response;
    const roleCheck = requireRole(auth.session, ROLES, { allowMustChangePw: true });
    if (!roleCheck.ok) return roleCheck.response;

    await deleteSession(sql, auth.session.tokenHash);
    await writeAudit(sql, {
      userId: auth.session.user.id,
      action: 'logout',
      entity: 'user',
      entityId: auth.session.user.id,
      ip
    });

    return json(
      { ok: true },
      200,
      { 'Set-Cookie': clearSessionCookieHeader() }
    );
  }

  if (path === '/api/auth/me' && request.method === 'GET') {
    const auth = await requireSession(request, sql);
    if (!auth.ok) return auth.response;
    const roleCheck = requireRole(auth.session, ROLES, { allowMustChangePw: true });
    if (!roleCheck.ok) return roleCheck.response;

    const u = auth.session.user;
    return json({
      user: {
        id: u.id,
        username: u.username,
        full_name: u.full_name,
        email: u.email,
        role: u.role,
        must_change_pw: u.must_change_pw
      }
    });
  }

  if (path === '/api/auth/change-password' && request.method === 'POST') {
    const auth = await requireSession(request, sql);
    if (!auth.ok) return auth.response;
    const roleCheck = requireRole(auth.session, ROLES, { allowMustChangePw: true });
    if (!roleCheck.ok) return roleCheck.response;

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const currentPassword =
      typeof parsed.data.current_password === 'string'
        ? parsed.data.current_password
        : typeof parsed.data.current === 'string'
          ? parsed.data.current
          : '';
    const newPassword =
      typeof parsed.data.new_password === 'string'
        ? parsed.data.new_password
        : typeof parsed.data.new === 'string'
          ? parsed.data.new
          : '';

    if (!currentPassword || !newPassword) {
      return error(400, 'validation_error', 'Current and new passwords are required.');
    }
    if (newPassword.length < 12) {
      return error(
        400,
        'weak_password',
        'New password must be at least 12 characters.'
      );
    }

    const userRows = await sql`
      SELECT id, password_hash
      FROM users
      WHERE id = ${auth.session.user.id}
      LIMIT 1
    `;
    if (userRows.length === 0) {
      return error(401, 'unauthorized', 'Account not found.');
    }

    const validCurrent = await verifyPassword(currentPassword, userRows[0].password_hash);
    if (!validCurrent) {
      return error(400, 'invalid_current_password', 'Current password is incorrect.');
    }

    const nextHash = await hashPassword(newPassword);
    await sql`
      UPDATE users
      SET password_hash = ${nextHash},
          must_change_pw = false
      WHERE id = ${auth.session.user.id}
    `;

    await deleteUserSessions(sql, auth.session.user.id);

    const { token } = await createSession(sql, {
      userId: auth.session.user.id,
      ip,
      userAgent: request.headers.get('User-Agent')
    });

    await writeAudit(sql, {
      userId: auth.session.user.id,
      action: 'auth.change_password',
      entity: 'user',
      entityId: auth.session.user.id,
      ip
    });

    return json(
      { ok: true },
      200,
      { 'Set-Cookie': sessionCookieHeader(token) }
    );
  }

  if (path === '/api/auth/benchmark' && request.method === 'GET') {
    const auth = await requireSession(request, sql);
    if (!auth.ok) return auth.response;
    const roleCheck = requireRole(auth.session, ['dev']);
    if (!roleCheck.ok) return roleCheck.response;

    const t0 = performance.now();
    await verifyPassword('benchmark-password-check', DUMMY_HASH);
    const ms = Number((performance.now() - t0).toFixed(3));
    return json({ iterations: 100000, verify_ms: ms });
  }

  return null;
}
