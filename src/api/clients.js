import { writeAudit } from '../lib/audit.js';
import { error, getClientIp, json, parseBody } from '../lib/http.js';
import { requireRole, requireSession, ROLES } from '../lib/rbac.js';
import { cleanString, isNonEmptyString, isValidEmail } from '../lib/validate.js';

export async function handleClientsRoutes(request, url, env, sql) {
  const path = url.pathname;
  if (path !== '/api/clients' && !path.startsWith('/api/clients/')) {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;
  const roleCheck = requireRole(auth.session, ROLES);
  if (!roleCheck.ok) return roleCheck.response;

  const actor = auth.session.user;
  const ip = getClientIp(request);

  // GET /api/clients
  if (path === '/api/clients' && request.method === 'GET') {
    const q = cleanString(url.searchParams.get('q') || '');
    const pattern = q ? `%${q}%` : null;

    const rows = pattern
      ? await sql`
          SELECT id, name, email::text AS email, phone, address, notes, created_at
          FROM clients
          WHERE name ILIKE ${pattern}
             OR email::text ILIKE ${pattern}
             OR COALESCE(phone, '') ILIKE ${pattern}
          ORDER BY name ASC, id DESC
        `
      : await sql`
          SELECT id, name, email::text AS email, phone, address, notes, created_at
          FROM clients
          ORDER BY name ASC, id DESC
        `;

    return json({ clients: rows });
  }

  // POST /api/clients
  if (path === '/api/clients' && request.method === 'POST') {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const name = cleanString(parsed.data.name);
    const emailRaw = cleanString(parsed.data.email || '');
    const phone = cleanString(parsed.data.phone || '') || null;
    const address = cleanString(parsed.data.address || '') || null;
    const notes = cleanString(parsed.data.notes || '') || null;

    if (!isNonEmptyString(name)) {
      return error(400, 'validation_error', 'Client name is required.');
    }
    if (emailRaw && !isValidEmail(emailRaw)) {
      return error(400, 'validation_error', 'Client email is invalid.');
    }

    const [created] = await sql`
      INSERT INTO clients (name, email, phone, address, notes, created_by)
      VALUES (${name}, ${emailRaw || null}, ${phone}, ${address}, ${notes}, ${actor.id})
      RETURNING id, name, email::text AS email, phone, address, notes, created_at
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'client.create',
      entity: 'client',
      entityId: created.id,
      details: { name: created.name },
      ip
    });

    return json({ client: created }, 201);
  }

  // PATCH /api/clients/:id
  const patchMatch = path.match(/^\/api\/clients\/(\d+)$/);
  if (patchMatch && request.method === 'PATCH') {
    const id = Number(patchMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid client id.');
    }

    const existingRows = await sql`
      SELECT id, name, email::text AS email, phone, address, notes
      FROM clients
      WHERE id = ${id}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return error(404, 'not_found', 'Client not found.');
    }
    const existing = existingRows[0];

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const b = parsed.data;

    const name = b.name !== undefined ? cleanString(b.name) : existing.name;
    if (!isNonEmptyString(name)) {
      return error(400, 'validation_error', 'Client name cannot be empty.');
    }

    const emailVal =
      b.email !== undefined ? cleanString(b.email || '') : (existing.email || '');
    if (emailVal && !isValidEmail(emailVal)) {
      return error(400, 'validation_error', 'Client email is invalid.');
    }

    const phone =
      b.phone !== undefined ? (cleanString(b.phone || '') || null) : existing.phone;
    const address =
      b.address !== undefined ? (cleanString(b.address || '') || null) : existing.address;
    const notes =
      b.notes !== undefined ? (cleanString(b.notes || '') || null) : existing.notes;

    const [updated] = await sql`
      UPDATE clients
      SET name = ${name},
          email = ${emailVal || null},
          phone = ${phone},
          address = ${address},
          notes = ${notes}
      WHERE id = ${id}
      RETURNING id, name, email::text AS email, phone, address, notes, created_at
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'client.update',
      entity: 'client',
      entityId: id,
      details: { name: updated.name },
      ip
    });

    return json({ client: updated });
  }

  return null;
}
