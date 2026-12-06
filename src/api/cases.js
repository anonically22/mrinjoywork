import { validateTypeData } from '../../public/shared/ip-fields.js';
import { writeAudit } from '../lib/audit.js';
import { computeDeadlines } from '../lib/deadlines.js';
import { error, getClientIp, json, parseBody } from '../lib/http.js';
import { requireRole, requireSession, ROLES } from '../lib/rbac.js';
import { cleanString, isIsoDate, isNonEmptyString } from '../lib/validate.js';

const REF_PREFIX = {
  patent: 'PAT',
  trademark: 'TM',
  design: 'DES',
  copyright: 'COP',
  gi: 'GI'
};

function todayIsoUtc() {
  return new Date().toISOString().slice(0, 10);
}

async function syncGeneratedDeadlines(sql, caseRow, ipTypeRow) {
  const { deadlines, markers } = computeDeadlines(caseRow, ipTypeRow);

  const preservedRows = await sql`
    SELECT kind, due_date::text AS due_date
    FROM deadlines
    WHERE case_id = ${caseRow.id}
      AND generated = true
      AND status IN ('done', 'waived')
  `;
  const preservedKeys = new Set(preservedRows.map((r) => `${r.kind}|${r.due_date}`));

  await sql`
    DELETE FROM deadlines
    WHERE case_id = ${caseRow.id}
      AND generated = true
      AND status = 'open'
  `;

  const toInsert = deadlines.filter((d) => !preservedKeys.has(`${d.kind}|${d.due_date}`));
  if (toInsert.length > 0) {
    await sql.transaction((tx) =>
      toInsert.map((d) =>
        tx.query(
          `INSERT INTO deadlines (case_id, kind, due_date, label, status, generated)
           VALUES ($1, $2, $3::date, $4, 'open', true)`,
          [caseRow.id, d.kind, d.due_date, d.label]
        )
      )
    );
  }

  return markers;
}

export async function handleCasesRoutes(request, url, env, sql) {
  const path = url.pathname;
  if (path !== '/api/cases' && !path.startsWith('/api/cases/')) {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;
  const baseRole = requireRole(auth.session, ROLES);
  if (!baseRole.ok) return baseRole.response;

  const actor = auth.session.user;
  const ip = getClientIp(request);

  // GET /api/cases
  if (path === '/api/cases' && request.method === 'GET') {
    const typeFilter = cleanString(url.searchParams.get('type') || '');
    const statusFilter = cleanString(url.searchParams.get('status') || '');
    const q = cleanString(url.searchParams.get('q') || '');
    const archivedParam = url.searchParams.get('archived');
    const isArchived = archivedParam === 'true';

    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(url.searchParams.get('limit') || '25', 10) || 25)
    );
    const offset = (page - 1) * limit;

    const pattern = q ? `%${q}%` : null;

    const [{ total }] = await sql`
      SELECT count(*)::int AS total
      FROM cases c
      WHERE c.is_archived = ${isArchived}
        AND (${typeFilter || null}::text IS NULL OR c.ip_type = ${typeFilter || null})
        AND (${statusFilter || null}::text IS NULL OR c.current_status = ${statusFilter || null})
        AND (
          ${pattern}::text IS NULL
          OR c.internal_ref ILIKE ${pattern}
          OR c.applicant_name ILIKE ${pattern}
          OR COALESCE(c.application_no, '') ILIKE ${pattern}
          OR COALESCE(c.title, '') ILIKE ${pattern}
        )
    `;

    const rows = await sql`
      SELECT
        c.id,
        c.internal_ref,
        c.ip_type,
        t.name AS ip_type_name,
        c.client_id,
        cl.name AS client_name,
        c.applicant_name,
        c.application_no,
        c.application_date::text AS application_date,
        c.title,
        c.jurisdiction,
        c.current_status,
        s.label AS status_label,
        s.is_terminal AS status_is_terminal,
        c.status_changed_at::text AS status_changed_at,
        c.grant_date::text AS grant_date,
        c.is_archived,
        c.updated_at
      FROM cases c
      JOIN ip_types t ON t.code = c.ip_type
      LEFT JOIN ip_statuses s ON s.ip_type = c.ip_type AND s.code = c.current_status
      LEFT JOIN clients cl ON cl.id = c.client_id
      WHERE c.is_archived = ${isArchived}
        AND (${typeFilter || null}::text IS NULL OR c.ip_type = ${typeFilter || null})
        AND (${statusFilter || null}::text IS NULL OR c.current_status = ${statusFilter || null})
        AND (
          ${pattern}::text IS NULL
          OR c.internal_ref ILIKE ${pattern}
          OR c.applicant_name ILIKE ${pattern}
          OR COALESCE(c.application_no, '') ILIKE ${pattern}
          OR COALESCE(c.title, '') ILIKE ${pattern}
        )
      ORDER BY c.updated_at DESC, c.id DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    return json({ cases: rows, total, page, limit });
  }

  // POST /api/cases
  if (path === '/api/cases' && request.method === 'POST') {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const b = parsed.data;

    const ipType = cleanString(b.ip_type);
    const applicationNo = cleanString(b.application_no || '') || null;
    const applicationDate = cleanString(b.application_date);
    const applicantName = cleanString(b.applicant_name);
    const title = cleanString(b.title);
    const jurisdiction = cleanString(b.jurisdiction || 'IN') || 'IN';
    const grantDate = b.grant_date ? cleanString(b.grant_date) : null;
    const notes = cleanString(b.notes || '') || null;
    const clientId =
      b.client_id === undefined || b.client_id === null || b.client_id === ''
        ? null
        : Number(b.client_id);

    if (!ipType) {
      return error(400, 'validation_error', 'IP type is required.');
    }
    if (!isIsoDate(applicationDate)) {
      return error(400, 'validation_error', 'Valid application_date (YYYY-MM-DD) is required.');
    }
    if (grantDate !== null && !isIsoDate(grantDate)) {
      return error(400, 'validation_error', 'grant_date must be a valid YYYY-MM-DD date.');
    }
    if (!isNonEmptyString(applicantName)) {
      return error(400, 'validation_error', 'Applicant name is required.');
    }
    if (!isNonEmptyString(title)) {
      return error(400, 'validation_error', 'Title or mark is required.');
    }
    if (clientId !== null && (!Number.isSafeInteger(clientId) || clientId <= 0)) {
      return error(400, 'validation_error', 'Invalid client_id.');
    }

    const typeRows = await sql`
      SELECT *
      FROM ip_types
      WHERE code = ${ipType}
      LIMIT 1
    `;
    if (typeRows.length === 0) {
      return error(400, 'validation_error', `Unknown IP type: ${ipType}`);
    }
    const ipTypeRow = typeRows[0];

    const typeValidation = validateTypeData(ipType, b.type_data || {});
    if (!typeValidation.ok) {
      return json(
        {
          error: 'validation_error',
          field: typeValidation.field,
          message: typeValidation.message
        },
        400
      );
    }

    if (clientId !== null) {
      const clientCheck = await sql`SELECT id FROM clients WHERE id = ${clientId} LIMIT 1`;
      if (clientCheck.length === 0) {
        return error(400, 'validation_error', 'Selected client does not exist.');
      }
    }

    const statusRows = await sql`
      SELECT code
      FROM ip_statuses
      WHERE ip_type = ${ipType}
      ORDER BY sort_order ASC, code ASC
      LIMIT 1
    `;
    if (statusRows.length === 0) {
      return error(500, 'missing_statuses', `No statuses configured for ${ipType}.`);
    }
    const initialStatus = statusRows[0].code;

    const year = Number(applicationDate.slice(0, 4));
    const prefix = REF_PREFIX[ipType] || ipType.toUpperCase().slice(0, 3);
    const [counterRow] = await sql`
      INSERT INTO case_ref_counters (ip_type, year, last_num)
      VALUES (${ipType}, ${year}, 1)
      ON CONFLICT (ip_type, year) DO UPDATE
      SET last_num = case_ref_counters.last_num + 1
      RETURNING last_num
    `;
    const internalRef = `${prefix}-${year}-${String(counterRow.last_num).padStart(4, '0')}`;

    const [created] = await sql`
      INSERT INTO cases (
        internal_ref,
        ip_type,
        client_id,
        applicant_name,
        application_no,
        application_date,
        title,
        jurisdiction,
        current_status,
        status_changed_at,
        grant_date,
        type_data,
        notes,
        created_by,
        updated_by
      )
      VALUES (
        ${internalRef},
        ${ipType},
        ${clientId},
        ${applicantName},
        ${applicationNo},
        ${applicationDate}::date,
        ${title},
        ${jurisdiction},
        ${initialStatus},
        ${applicationDate}::date,
        ${grantDate}::date,
        ${JSON.stringify(typeValidation.data)}::jsonb,
        ${notes},
        ${actor.id},
        ${actor.id}
      )
      RETURNING
        id, internal_ref, ip_type, client_id, applicant_name, application_no,
        application_date::text AS application_date, title, jurisdiction,
        current_status, status_changed_at::text AS status_changed_at,
        grant_date::text AS grant_date, type_data, notes, is_archived,
        created_at, updated_at
    `;

    await sql`
      INSERT INTO case_events (case_id, status_code, event_date, note, changed_by)
      VALUES (${created.id}, ${initialStatus}, ${applicationDate}::date, 'Case created', ${actor.id})
    `;

    const markers = await syncGeneratedDeadlines(sql, created, ipTypeRow);

    const deadlines = await sql`
      SELECT id, case_id, kind, due_date::text AS due_date, label, status, generated, completed_at, completed_by
      FROM deadlines
      WHERE case_id = ${created.id}
      ORDER BY due_date ASC, id ASC
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'case.create',
      entity: 'case',
      entityId: created.id,
      details: { internal_ref: created.internal_ref, ip_type: created.ip_type },
      ip
    });

    return json({ case: created, deadlines, deadline_markers: markers }, 201);
  }

  // GET /api/cases/:id
  const detailMatch = path.match(/^\/api\/cases\/(\d+)$/);
  if (detailMatch && request.method === 'GET') {
    const id = Number(detailMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid case id.');
    }

    const caseRows = await sql`
      SELECT
        c.id,
        c.internal_ref,
        c.ip_type,
        c.client_id,
        cl.name AS client_name,
        cl.email::text AS client_email,
        c.applicant_name,
        c.application_no,
        c.application_date::text AS application_date,
        c.title,
        c.jurisdiction,
        c.current_status,
        c.status_changed_at::text AS status_changed_at,
        c.grant_date::text AS grant_date,
        c.type_data,
        c.notes,
        c.is_archived,
        c.created_at,
        c.updated_at
      FROM cases c
      LEFT JOIN clients cl ON cl.id = c.client_id
      WHERE c.id = ${id}
      LIMIT 1
    `;
    if (caseRows.length === 0) {
      return error(404, 'not_found', 'Case not found.');
    }
    const caseRow = caseRows[0];

    const [ipTypeRow] = await sql`
      SELECT *, verified_on::text AS verified_on
      FROM ip_types
      WHERE code = ${caseRow.ip_type}
      LIMIT 1
    `;

    const statuses = await sql`
      SELECT ip_type, code, label, sort_order, is_terminal
      FROM ip_statuses
      WHERE ip_type = ${caseRow.ip_type}
      ORDER BY sort_order ASC, code ASC
    `;

    const events = await sql`
      SELECT
        ce.id,
        ce.case_id,
        ce.status_code,
        s.label AS status_label,
        ce.event_date::text AS event_date,
        ce.note,
        ce.changed_at,
        u.full_name AS changed_by_name
      FROM case_events ce
      LEFT JOIN ip_statuses s ON s.ip_type = ${caseRow.ip_type} AND s.code = ce.status_code
      LEFT JOIN users u ON u.id = ce.changed_by
      WHERE ce.case_id = ${id}
      ORDER BY ce.event_date DESC, ce.id DESC
    `;

    const deadlines = await sql`
      SELECT
        d.id,
        d.case_id,
        d.kind,
        d.due_date::text AS due_date,
        d.label,
        d.status,
        d.generated,
        d.completed_at,
        u.full_name AS completed_by_name
      FROM deadlines d
      LEFT JOIN users u ON u.id = d.completed_by
      WHERE d.case_id = ${id}
      ORDER BY d.due_date ASC, d.id ASC
    `;

    const notices = await sql`
      SELECT
        id, kind, deadline_id, case_id, to_email::text AS to_email,
        subject, body_text, status, provider_id, error, created_at, sent_at
      FROM notifications
      WHERE case_id = ${id} AND kind = 'client_notice'
      ORDER BY created_at DESC
    `;

    const { markers } = computeDeadlines(caseRow, ipTypeRow);

    return json({
      case: caseRow,
      ip_type: ipTypeRow,
      statuses,
      events,
      deadlines,
      notices,
      deadline_markers: markers
    });
  }

  // PATCH /api/cases/:id
  if (detailMatch && request.method === 'PATCH') {
    const id = Number(detailMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid case id.');
    }

    const existingRows = await sql`
      SELECT
        id, internal_ref, ip_type, client_id, applicant_name, application_no,
        application_date::text AS application_date, title, jurisdiction,
        current_status, status_changed_at::text AS status_changed_at,
        grant_date::text AS grant_date, type_data, notes, is_archived
      FROM cases
      WHERE id = ${id}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return error(404, 'not_found', 'Case not found.');
    }
    const existing = existingRows[0];

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const b = parsed.data;

    const applicationNo =
      b.application_no !== undefined
        ? (cleanString(b.application_no || '') || null)
        : existing.application_no;
    const applicationDate =
      b.application_date !== undefined
        ? cleanString(b.application_date)
        : existing.application_date;
    const applicantName =
      b.applicant_name !== undefined
        ? cleanString(b.applicant_name)
        : existing.applicant_name;
    const title = b.title !== undefined ? cleanString(b.title) : existing.title;
    const jurisdiction =
      b.jurisdiction !== undefined
        ? (cleanString(b.jurisdiction) || 'IN')
        : existing.jurisdiction;
    const grantDate =
      b.grant_date !== undefined
        ? (b.grant_date ? cleanString(b.grant_date) : null)
        : existing.grant_date;
    const notes =
      b.notes !== undefined ? (cleanString(b.notes || '') || null) : existing.notes;
    const clientId =
      b.client_id !== undefined
        ? (b.client_id === null || b.client_id === '' ? null : Number(b.client_id))
        : existing.client_id;

    if (!isIsoDate(applicationDate)) {
      return error(400, 'validation_error', 'Valid application_date (YYYY-MM-DD) is required.');
    }
    if (grantDate !== null && !isIsoDate(grantDate)) {
      return error(400, 'validation_error', 'grant_date must be a valid YYYY-MM-DD date.');
    }
    if (!isNonEmptyString(applicantName)) {
      return error(400, 'validation_error', 'Applicant name is required.');
    }
    if (!isNonEmptyString(title)) {
      return error(400, 'validation_error', 'Title or mark is required.');
    }
    if (clientId !== null && (!Number.isSafeInteger(clientId) || clientId <= 0)) {
      return error(400, 'validation_error', 'Invalid client_id.');
    }

    if (clientId !== null && clientId !== existing.client_id) {
      const clientCheck = await sql`SELECT id FROM clients WHERE id = ${clientId} LIMIT 1`;
      if (clientCheck.length === 0) {
        return error(400, 'validation_error', 'Selected client does not exist.');
      }
    }

    const rawTypeData = b.type_data !== undefined ? b.type_data : existing.type_data;
    const typeValidation = validateTypeData(existing.ip_type, rawTypeData || {});
    if (!typeValidation.ok) {
      return json(
        {
          error: 'validation_error',
          field: typeValidation.field,
          message: typeValidation.message
        },
        400
      );
    }

    const [updated] = await sql`
      UPDATE cases
      SET
        client_id = ${clientId},
        applicant_name = ${applicantName},
        application_no = ${applicationNo},
        application_date = ${applicationDate}::date,
        title = ${title},
        jurisdiction = ${jurisdiction},
        grant_date = ${grantDate}::date,
        type_data = ${JSON.stringify(typeValidation.data)}::jsonb,
        notes = ${notes},
        updated_by = ${actor.id},
        updated_at = now()
      WHERE id = ${id}
      RETURNING
        id, internal_ref, ip_type, client_id, applicant_name, application_no,
        application_date::text AS application_date, title, jurisdiction,
        current_status, status_changed_at::text AS status_changed_at,
        grant_date::text AS grant_date, type_data, notes, is_archived,
        created_at, updated_at
    `;

    const [ipTypeRow] = await sql`
      SELECT *, verified_on::text AS verified_on
      FROM ip_types
      WHERE code = ${updated.ip_type}
      LIMIT 1
    `;

    const datesOrDeathChanged =
      applicationDate !== existing.application_date ||
      grantDate !== existing.grant_date ||
      (typeValidation.data?.author_death_date || null) !==
        (existing.type_data?.author_death_date || null);

    let markers;
    if (datesOrDeathChanged) {
      markers = await syncGeneratedDeadlines(sql, updated, ipTypeRow);
    } else {
      markers = computeDeadlines(updated, ipTypeRow).markers;
    }

    const deadlines = await sql`
      SELECT id, case_id, kind, due_date::text AS due_date, label, status, generated, completed_at, completed_by
      FROM deadlines
      WHERE case_id = ${id}
      ORDER BY due_date ASC, id ASC
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'case.update',
      entity: 'case',
      entityId: id,
      details: {
        internal_ref: updated.internal_ref,
        regenerated_deadlines: datesOrDeathChanged
      },
      ip
    });

    return json({ case: updated, deadlines, deadline_markers: markers });
  }

  // POST /api/cases/:id/status
  const statusMatch = path.match(/^\/api\/cases\/(\d+)\/status$/);
  if (statusMatch && request.method === 'POST') {
    const id = Number(statusMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid case id.');
    }

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const statusCode = cleanString(parsed.data.status_code);
    const eventDate = cleanString(parsed.data.event_date || todayIsoUtc());
    const note = cleanString(parsed.data.note || '') || null;

    if (!statusCode) {
      return error(400, 'validation_error', 'status_code is required.');
    }
    if (!isIsoDate(eventDate)) {
      return error(400, 'validation_error', 'event_date must be a valid YYYY-MM-DD date.');
    }

    const caseRows = await sql`
      SELECT id, internal_ref, ip_type
      FROM cases
      WHERE id = ${id}
      LIMIT 1
    `;
    if (caseRows.length === 0) {
      return error(404, 'not_found', 'Case not found.');
    }
    const existingCase = caseRows[0];

    const validStatus = await sql`
      SELECT code, label
      FROM ip_statuses
      WHERE ip_type = ${existingCase.ip_type} AND code = ${statusCode}
      LIMIT 1
    `;
    if (validStatus.length === 0) {
      return error(400, 'invalid_status', 'Status code is not valid for this IP type.');
    }

    const [event] = await sql`
      INSERT INTO case_events (case_id, status_code, event_date, note, changed_by)
      VALUES (${id}, ${statusCode}, ${eventDate}::date, ${note}, ${actor.id})
      RETURNING id, case_id, status_code, event_date::text AS event_date, note, changed_at
    `;

    const [updated] = await sql`
      UPDATE cases
      SET current_status = ${statusCode},
          status_changed_at = ${eventDate}::date,
          updated_by = ${actor.id},
          updated_at = now()
      WHERE id = ${id}
      RETURNING
        id, internal_ref, ip_type, current_status,
        status_changed_at::text AS status_changed_at, updated_at
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'case.status',
      entity: 'case',
      entityId: id,
      details: {
        internal_ref: existingCase.internal_ref,
        status_code: statusCode,
        event_date: eventDate
      },
      ip
    });

    return json({ case: updated, event });
  }

  // POST /api/cases/:id/archive or /restore (dev and admin only)
  const archiveMatch = path.match(/^\/api\/cases\/(\d+)\/(archive|restore)$/);
  if (archiveMatch && request.method === 'POST') {
    const adminCheck = requireRole(auth.session, ['dev', 'admin']);
    if (!adminCheck.ok) return adminCheck.response;

    const id = Number(archiveMatch[1]);
    const actionKind = archiveMatch[2];
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid case id.');
    }

    const nextArchived = actionKind === 'archive';
    const rows = await sql`
      UPDATE cases
      SET is_archived = ${nextArchived},
          updated_by = ${actor.id},
          updated_at = now()
      WHERE id = ${id}
      RETURNING id, internal_ref, is_archived
    `;
    if (rows.length === 0) {
      return error(404, 'not_found', 'Case not found.');
    }

    await writeAudit(sql, {
      userId: actor.id,
      action: nextArchived ? 'case.archive' : 'case.restore',
      entity: 'case',
      entityId: id,
      details: { internal_ref: rows[0].internal_ref },
      ip
    });

    return json({ case: rows[0] });
  }

  return null;
}
