import { writeAudit } from '../lib/audit.js';
import {
  deleteUserSessions,
  generateTempPassword,
  hashPassword
} from '../lib/auth.js';
import { error, getClientIp, json, parseBody } from '../lib/http.js';
import { requireRole, requireSession } from '../lib/rbac.js';
import {
  cleanString,
  isNonEmptyString,
  isValidEmail,
  isValidUsername,
  isValidUuid
} from '../lib/validate.js';

const USER_SELECT_FIELDS = `
  id,
  username::text AS username,
  full_name,
  email::text AS email,
  role,
  is_active,
  must_change_pw,
  failed_logins,
  locked_until,
  created_at,
  last_login_at
`;

export async function handleUsersRoutes(request, url, env, sql) {
  const path = url.pathname;
  if (path !== '/api/users' && !path.startsWith('/api/users/')) {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;
  const roleCheck = requireRole(auth.session, ['dev', 'admin']);
  if (!roleCheck.ok) return roleCheck.response;

  const actor = auth.session.user;
  const ip = getClientIp(request);

  // GET /api/users
  if (path === '/api/users' && request.method === 'GET') {
    const rows =
      actor.role === 'dev'
        ? await sql`
            SELECT
              id,
              username::text AS username,
              full_name,
              email::text AS email,
              role,
              is_active,
              must_change_pw,
              failed_logins,
              locked_until,
              created_at,
              last_login_at
            FROM users
            ORDER BY created_at ASC
          `
        : await sql`
            SELECT
              id,
              username::text AS username,
              full_name,
              email::text AS email,
              role,
              is_active,
              must_change_pw,
              failed_logins,
              locked_until,
              created_at,
              last_login_at
            FROM users
            WHERE role = 'staff'
            ORDER BY created_at ASC
          `;

    return json({ users: rows });
  }

  // POST /api/users
  if (path === '/api/users' && request.method === 'POST') {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const username = cleanString(parsed.data.username);
    const fullName = cleanString(parsed.data.full_name);
    const email = cleanString(parsed.data.email);
    const requestedRole = cleanString(parsed.data.role || 'staff');

    if (!isValidUsername(username)) {
      return error(
        400,
        'validation_error',
        'Username must be 2–40 characters (letters, numbers, ., _, -).'
      );
    }
    if (!isNonEmptyString(fullName)) {
      return error(400, 'validation_error', 'Full name is required.');
    }
    if (!isValidEmail(email)) {
      return error(400, 'validation_error', 'Valid email address is required.');
    }

    if (requestedRole === 'dev') {
      return error(403, 'forbidden', 'Dev accounts cannot be created via the API.');
    }
    if (requestedRole !== 'admin' && requestedRole !== 'staff') {
      return error(400, 'validation_error', 'Role must be admin or staff.');
    }
    if (actor.role === 'admin' && requestedRole !== 'staff') {
      return error(403, 'forbidden', 'Admins can only create staff accounts.');
    }

    const tempPassword = generateTempPassword(14);
    const passwordHash = await hashPassword(tempPassword);

    try {
      const [created] = await sql`
        INSERT INTO users (
          username,
          full_name,
          email,
          password_hash,
          role,
          is_active,
          must_change_pw,
          created_by
        )
        VALUES (
          ${username},
          ${fullName},
          ${email},
          ${passwordHash},
          ${requestedRole},
          true,
          true,
          ${actor.id}
        )
        RETURNING
          id,
          username::text AS username,
          full_name,
          email::text AS email,
          role,
          is_active,
          must_change_pw,
          failed_logins,
          locked_until,
          created_at,
          last_login_at
      `;

      await writeAudit(sql, {
        userId: actor.id,
        action: 'user.create',
        entity: 'user',
        entityId: created.id,
        details: { username: created.username, role: created.role },
        ip
      });

      return json({ user: created, temporary_password: tempPassword }, 201);
    } catch (err) {
      if (err?.code === '23505') {
        return error(
          409,
          'duplicate_user',
          'A user with that username or email already exists.'
        );
      }
      throw err;
    }
  }

  // PATCH /api/users/:id
  const patchMatch = path.match(/^\/api\/users\/([^/]+)$/);
  if (patchMatch && request.method === 'PATCH') {
    const targetId = patchMatch[1];
    if (!isValidUuid(targetId)) {
      return error(400, 'invalid_id', 'Invalid user id.');
    }

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const existingRows = await sql`
      SELECT id, username::text AS username, full_name, email::text AS email, role, is_active
      FROM users
      WHERE id = ${targetId}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return error(404, 'not_found', 'User not found.');
    }
    const target = existingRows[0];

    if (actor.role === 'admin' && target.role !== 'staff') {
      return error(403, 'forbidden', 'Admins can only manage staff accounts.');
    }

    if (parsed.data.role !== undefined) {
      if (actor.role !== 'dev') {
        return error(403, 'forbidden', 'Only dev can change user roles.');
      }
      if (target.role === 'dev') {
        return error(403, 'forbidden', 'The dev account role cannot be changed.');
      }
      if (parsed.data.role !== 'admin' && parsed.data.role !== 'staff') {
        return error(400, 'validation_error', 'Role must be admin or staff.');
      }
    }

    if (parsed.data.is_active !== undefined && typeof parsed.data.is_active !== 'boolean') {
      return error(400, 'validation_error', 'is_active must be a boolean.');
    }

    if (target.role === 'dev' && parsed.data.is_active === false) {
      return error(403, 'forbidden', 'The dev account cannot be disabled.');
    }

    const nextFullName =
      parsed.data.full_name !== undefined ? cleanString(parsed.data.full_name) : target.full_name;
    const nextEmail =
      parsed.data.email !== undefined ? cleanString(parsed.data.email) : target.email;
    const nextActive =
      parsed.data.is_active !== undefined ? parsed.data.is_active : target.is_active;
    const nextRole =
      parsed.data.role !== undefined && actor.role === 'dev' ? parsed.data.role : target.role;

    if (!isNonEmptyString(nextFullName)) {
      return error(400, 'validation_error', 'Full name cannot be empty.');
    }
    if (!isValidEmail(nextEmail)) {
      return error(400, 'validation_error', 'Valid email address is required.');
    }

    try {
      const [updated] = await sql`
        UPDATE users
        SET full_name = ${nextFullName},
            email = ${nextEmail},
            is_active = ${nextActive},
            role = ${nextRole}
        WHERE id = ${targetId}
        RETURNING
          id,
          username::text AS username,
          full_name,
          email::text AS email,
          role,
          is_active,
          must_change_pw,
          failed_logins,
          locked_until,
          created_at,
          last_login_at
      `;

      if (!nextActive) {
        await deleteUserSessions(sql, targetId);
      }

      await writeAudit(sql, {
        userId: actor.id,
        action: 'user.update',
        entity: 'user',
        entityId: targetId,
        details: {
          username: updated.username,
          is_active: updated.is_active,
          role: updated.role
        },
        ip
      });

      return json({ user: updated });
    } catch (err) {
      if (err?.code === '23505') {
        return error(409, 'duplicate_email', 'That email address is already in use.');
      }
      throw err;
    }
  }

  // POST /api/users/:id/reset-password
  const resetMatch = path.match(/^\/api\/users\/([^/]+)\/reset-password$/);
  if (resetMatch && request.method === 'POST') {
    const targetId = resetMatch[1];
    if (!isValidUuid(targetId)) {
      return error(400, 'invalid_id', 'Invalid user id.');
    }

    const existingRows = await sql`
      SELECT id, username::text AS username, role
      FROM users
      WHERE id = ${targetId}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return error(404, 'not_found', 'User not found.');
    }
    const target = existingRows[0];

    if (actor.role === 'admin' && target.role !== 'staff') {
      return error(
        403,
        'forbidden',
        'Admins can only reset passwords for staff accounts.'
      );
    }
    if (target.role === 'dev') {
      return error(
        403,
        'forbidden',
        'Dev password cannot be reset through this endpoint.'
      );
    }

    const tempPassword = generateTempPassword(14);
    const passwordHash = await hashPassword(tempPassword);

    await sql`
      UPDATE users
      SET password_hash = ${passwordHash},
          must_change_pw = true,
          failed_logins = 0,
          locked_until = NULL
      WHERE id = ${targetId}
    `;

    await deleteUserSessions(sql, targetId);

    await writeAudit(sql, {
      userId: actor.id,
      action: 'user.reset_password',
      entity: 'user',
      entityId: targetId,
      details: { username: target.username },
      ip
    });

    return json({ ok: true, temporary_password: tempPassword });
  }

  return null;
}
