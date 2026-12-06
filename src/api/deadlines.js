import { writeAudit } from '../lib/audit.js';
import { error, getClientIp, json, parseBody } from '../lib/http.js';
import { requireRole, requireSession, ROLES } from '../lib/rbac.js';
import { cleanString, isIsoDate, isNonEmptyString } from '../lib/validate.js';

const DEADLINE_KINDS = [
  'renewal_window_opens',
  'annual_fee_due',
  'renewal_due',
  'grace_ends',
  'term_expiry',
  'custom'
];

export async function handleDeadlinesRoutes(request, url, env, sql) {
  const path = url.pathname;
  if (path !== '/api/deadlines' && !path.startsWith('/api/deadlines/')) {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;
  const baseRole = requireRole(auth.session, ROLES);
  if (!baseRole.ok) return baseRole.response;

  const actor = auth.session.user;
  const ip = getClientIp(request);

  // GET /api/deadlines
  if (path === '/api/deadlines' && request.method === 'GET') {
    const windowParam = cleanString(url.searchParams.get('window') || 'all');
    const caseIdRaw = url.searchParams.get('case_id');
    const caseId = caseIdRaw ? Number(caseIdRaw) : null;
    if (caseIdRaw && (!Number.isSafeInteger(caseId) || caseId <= 0)) {
      return error(400, 'invalid_id', 'Invalid case_id.');
    }

    const rows = await sql`
      SELECT
        d.id,
        d.case_id,
        d.kind,
        d.due_date::text AS due_date,
        d.label,
        d.status,
        d.generated,
        d.completed_at,
        c.internal_ref,
        c.ip_type,
        c.applicant_name,
        c.title
      FROM deadlines d
      JOIN cases c ON c.id = d.case_id
      WHERE d.status = 'open'
        AND NOT c.is_archived
        AND (${caseId}::bigint IS NULL OR d.case_id = ${caseId})
        AND (
          ${windowParam} = 'all'
          OR (${windowParam} = 'overdue' AND d.due_date < current_date)
          OR (${windowParam} = '7d' AND d.due_date >= current_date AND d.due_date <= current_date + 7)
          OR (${windowParam} = '30d' AND d.due_date >= current_date AND d.due_date <= current_date + 30)
        )
      ORDER BY d.due_date ASC, d.id ASC
      LIMIT 200
    `;

    return json({ deadlines: rows });
  }

  // POST /api/deadlines (manual deadline)
  if (path === '/api/deadlines' && request.method === 'POST') {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const caseId = Number(parsed.data.case_id);
    const kind = cleanString(parsed.data.kind || 'custom');
    const dueDate = cleanString(parsed.data.due_date);
    const label = cleanString(parsed.data.label);

    if (!Number.isSafeInteger(caseId) || caseId <= 0) {
      return error(400, 'validation_error', 'Valid case_id is required.');
    }
    if (!DEADLINE_KINDS.includes(kind)) {
      return error(400, 'validation_error', 'Invalid deadline kind.');
    }
    if (!isIsoDate(dueDate)) {
      return error(400, 'validation_error', 'due_date must be a valid YYYY-MM-DD date.');
    }
    if (!isNonEmptyString(label)) {
      return error(400, 'validation_error', 'Deadline label is required.');
    }

    const caseCheck = await sql`SELECT id, internal_ref FROM cases WHERE id = ${caseId} LIMIT 1`;
    if (caseCheck.length === 0) {
      return error(404, 'not_found', 'Case not found.');
    }

    const [created] = await sql`
      INSERT INTO deadlines (case_id, kind, due_date, label, status, generated)
      VALUES (${caseId}, ${kind}, ${dueDate}::date, ${label}, 'open', false)
      RETURNING id, case_id, kind, due_date::text AS due_date, label, status, generated, completed_at
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'deadline.create',
      entity: 'deadline',
      entityId: created.id,
      details: { case_id: caseId, internal_ref: caseCheck[0].internal_ref, due_date: dueDate },
      ip
    });

    return json({ deadline: created }, 201);
  }

  // POST /api/deadlines/:id/complete
  const completeMatch = path.match(/^\/api\/deadlines\/(\d+)\/complete$/);
  if (completeMatch && request.method === 'POST') {
    const id = Number(completeMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid deadline id.');
    }

    const rows = await sql`
      UPDATE deadlines
      SET status = 'done',
          completed_at = now(),
          completed_by = ${actor.id}
      WHERE id = ${id}
      RETURNING id, case_id, kind, due_date::text AS due_date, label, status, generated, completed_at
    `;
    if (rows.length === 0) {
      return error(404, 'not_found', 'Deadline not found.');
    }

    await writeAudit(sql, {
      userId: actor.id,
      action: 'deadline.complete',
      entity: 'deadline',
      entityId: id,
      details: { case_id: rows[0].case_id, label: rows[0].label },
      ip
    });

    return json({ deadline: rows[0] });
  }

  // POST /api/deadlines/:id/waive (dev and admin only)
  const waiveMatch = path.match(/^\/api\/deadlines\/(\d+)\/waive$/);
  if (waiveMatch && request.method === 'POST') {
    const adminCheck = requireRole(auth.session, ['dev', 'admin']);
    if (!adminCheck.ok) return adminCheck.response;

    const id = Number(waiveMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid deadline id.');
    }

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const note = cleanString(parsed.data.note || '') || null;

    const rows = await sql`
      UPDATE deadlines
      SET status = 'waived',
          completed_at = now(),
          completed_by = ${actor.id}
      WHERE id = ${id}
      RETURNING id, case_id, kind, due_date::text AS due_date, label, status, generated, completed_at
    `;
    if (rows.length === 0) {
      return error(404, 'not_found', 'Deadline not found.');
    }

    await writeAudit(sql, {
      userId: actor.id,
      action: 'deadline.waive',
      entity: 'deadline',
      entityId: id,
      details: { case_id: rows[0].case_id, label: rows[0].label, note },
      ip
    });

    return json({ deadline: rows[0] });
  }

  return null;
}
