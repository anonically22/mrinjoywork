import { writeAudit } from '../lib/audit.js';
import { error, getClientIp, json, parseBody } from '../lib/http.js';
import { requireRole, requireSession, ROLES } from '../lib/rbac.js';
import { cleanString, isNonEmptyString } from '../lib/validate.js';

const TERM_BASES = ['from_filing', 'from_registration', 'author_life_plus'];
const RENEWAL_KINDS = ['none', 'annual_fee', 'term_renewal', 'extension'];

function parseNullableNonNegInt(val, fieldName) {
  if (val === null || val === undefined || val === '') return { ok: true, value: null };
  const n = Number(val);
  if (!Number.isInteger(n) || n < 0) {
    return {
      ok: false,
      message: `${fieldName} must be a non-negative integer or blank.`
    };
  }
  return { ok: true, value: n };
}

function parseNonNegInt(val, fieldName, fallback = 0) {
  if (val === undefined || val === null || val === '') return { ok: true, value: fallback };
  const n = Number(val);
  if (!Number.isInteger(n) || n < 0) {
    return {
      ok: false,
      message: `${fieldName} must be a non-negative integer.`
    };
  }
  return { ok: true, value: n };
}

export async function handleIpTypesRoutes(request, url, env, sql) {
  const path = url.pathname;
  if (path !== '/api/ip-types' && !path.startsWith('/api/ip-types/')) {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const actor = auth.session.user;

  // GET /api/ip-types
  if (path === '/api/ip-types' && request.method === 'GET') {
    const roleCheck = requireRole(auth.session, ROLES);
    if (!roleCheck.ok) return roleCheck.response;

    const types = await sql`
      SELECT
        code,
        name,
        term_basis,
        term_years,
        author_life_plus_years,
        renewal_kind,
        renewal_period_years,
        max_total_years,
        annual_fee_from_year,
        window_before_months,
        grace_after_months,
        notes,
        verified_on::text AS verified_on,
        verified_by,
        updated_at
      FROM ip_types
      ORDER BY array_position(ARRAY['patent','trademark','design','copyright','gi'], code), code
    `;

    const statuses = await sql`
      SELECT ip_type, code, label, sort_order, is_terminal
      FROM ip_statuses
      ORDER BY ip_type, sort_order ASC, code ASC
    `;

    const byType = new Map();
    for (const s of statuses) {
      if (!byType.has(s.ip_type)) byType.set(s.ip_type, []);
      byType.get(s.ip_type).push(s);
    }

    const enriched = types.map((t) => ({
      ...t,
      statuses: byType.get(t.code) || []
    }));

    return json({ ip_types: enriched, statuses });
  }

  // PATCH /api/ip-types/:code (dev only)
  const patchMatch = path.match(/^\/api\/ip-types\/([^/]+)$/);
  if (patchMatch && request.method === 'PATCH') {
    const roleCheck = requireRole(auth.session, ['dev']);
    if (!roleCheck.ok) return roleCheck.response;

    const code = decodeURIComponent(patchMatch[1]);
    const existingRows = await sql`
      SELECT *
      FROM ip_types
      WHERE code = ${code}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return error(404, 'not_found', 'IP type not found.');
    }
    const existing = existingRows[0];

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const b = parsed.data;

    const name = b.name !== undefined ? cleanString(b.name) : existing.name;
    if (!isNonEmptyString(name)) {
      return error(400, 'validation_error', 'Name is required.');
    }

    const termBasis = b.term_basis !== undefined ? cleanString(b.term_basis) : existing.term_basis;
    if (!TERM_BASES.includes(termBasis)) {
      return error(400, 'validation_error', 'Invalid term_basis.');
    }

    const renewalKind =
      b.renewal_kind !== undefined ? cleanString(b.renewal_kind) : existing.renewal_kind;
    if (!RENEWAL_KINDS.includes(renewalKind)) {
      return error(400, 'validation_error', 'Invalid renewal_kind.');
    }

    const intChecks = [
      ['term_years', parseNullableNonNegInt(b.term_years !== undefined ? b.term_years : existing.term_years, 'term_years')],
      ['author_life_plus_years', parseNullableNonNegInt(b.author_life_plus_years !== undefined ? b.author_life_plus_years : existing.author_life_plus_years, 'author_life_plus_years')],
      ['renewal_period_years', parseNullableNonNegInt(b.renewal_period_years !== undefined ? b.renewal_period_years : existing.renewal_period_years, 'renewal_period_years')],
      ['max_total_years', parseNullableNonNegInt(b.max_total_years !== undefined ? b.max_total_years : existing.max_total_years, 'max_total_years')],
      ['annual_fee_from_year', parseNullableNonNegInt(b.annual_fee_from_year !== undefined ? b.annual_fee_from_year : existing.annual_fee_from_year, 'annual_fee_from_year')],
      ['window_before_months', parseNonNegInt(b.window_before_months !== undefined ? b.window_before_months : existing.window_before_months, 'window_before_months', existing.window_before_months)],
      ['grace_after_months', parseNonNegInt(b.grace_after_months !== undefined ? b.grace_after_months : existing.grace_after_months, 'grace_after_months', existing.grace_after_months)]
    ];

    const nums = {};
    for (const [k, res] of intChecks) {
      if (!res.ok) return error(400, 'validation_error', res.message);
      nums[k] = res.value;
    }

    const notes =
      b.notes !== undefined
        ? (cleanString(b.notes) || null)
        : existing.notes;

    let setVerifiedOn = existing.verified_on;
    let setVerifiedBy = existing.verified_by;
    let useCurrentDate = false;
    if (b.verified === true) {
      useCurrentDate = true;
      setVerifiedBy = actor.full_name || actor.username;
    } else if (b.verified === false) {
      setVerifiedOn = null;
      setVerifiedBy = null;
    }

    const [updated] = useCurrentDate
      ? await sql`
          UPDATE ip_types
          SET
            name = ${name},
            term_basis = ${termBasis},
            term_years = ${nums.term_years},
            author_life_plus_years = ${nums.author_life_plus_years},
            renewal_kind = ${renewalKind},
            renewal_period_years = ${nums.renewal_period_years},
            max_total_years = ${nums.max_total_years},
            annual_fee_from_year = ${nums.annual_fee_from_year},
            window_before_months = ${nums.window_before_months},
            grace_after_months = ${nums.grace_after_months},
            notes = ${notes},
            verified_on = current_date,
            verified_by = ${setVerifiedBy},
            updated_at = now()
          WHERE code = ${code}
          RETURNING
            code, name, term_basis, term_years, author_life_plus_years,
            renewal_kind, renewal_period_years, max_total_years,
            annual_fee_from_year, window_before_months, grace_after_months,
            notes, verified_on::text AS verified_on, verified_by, updated_at
        `
      : await sql`
          UPDATE ip_types
          SET
            name = ${name},
            term_basis = ${termBasis},
            term_years = ${nums.term_years},
            author_life_plus_years = ${nums.author_life_plus_years},
            renewal_kind = ${renewalKind},
            renewal_period_years = ${nums.renewal_period_years},
            max_total_years = ${nums.max_total_years},
            annual_fee_from_year = ${nums.annual_fee_from_year},
            window_before_months = ${nums.window_before_months},
            grace_after_months = ${nums.grace_after_months},
            notes = ${notes},
            verified_on = ${setVerifiedOn}::date,
            verified_by = ${setVerifiedBy},
            updated_at = now()
          WHERE code = ${code}
          RETURNING
            code, name, term_basis, term_years, author_life_plus_years,
            renewal_kind, renewal_period_years, max_total_years,
            annual_fee_from_year, window_before_months, grace_after_months,
            notes, verified_on::text AS verified_on, verified_by, updated_at
        `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'ip_type.update',
      entity: 'ip_type',
      entityId: code,
      details: { verified: Boolean(updated.verified_on) },
      ip
    });

    return json({ ip_type: updated });
  }

  // POST /api/ip-types/:code/statuses (dev only)
  const statusMatch = path.match(/^\/api\/ip-types\/([^/]+)\/statuses$/);
  if (statusMatch && request.method === 'POST') {
    const roleCheck = requireRole(auth.session, ['dev']);
    if (!roleCheck.ok) return roleCheck.response;

    const ipTypeCode = decodeURIComponent(statusMatch[1]);
    const typeRows = await sql`SELECT code FROM ip_types WHERE code = ${ipTypeCode} LIMIT 1`;
    if (typeRows.length === 0) {
      return error(404, 'not_found', 'IP type not found.');
    }

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const code = cleanString(parsed.data.code);
    const label = cleanString(parsed.data.label);
    const sortOrder = Number(parsed.data.sort_order);
    const isTerminal = Boolean(parsed.data.is_terminal);

    if (!/^[a-z0-9_]{2,40}$/.test(code)) {
      return error(
        400,
        'validation_error',
        'Status code must be 2–40 lowercase letters, numbers, or underscores.'
      );
    }
    if (!isNonEmptyString(label)) {
      return error(400, 'validation_error', 'Status label is required.');
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      return error(400, 'validation_error', 'sort_order must be a non-negative integer.');
    }

    const [saved] = await sql`
      INSERT INTO ip_statuses (ip_type, code, label, sort_order, is_terminal)
      VALUES (${ipTypeCode}, ${code}, ${label}, ${sortOrder}, ${isTerminal})
      ON CONFLICT (ip_type, code) DO UPDATE
      SET label = EXCLUDED.label,
          sort_order = EXCLUDED.sort_order,
          is_terminal = EXCLUDED.is_terminal
      RETURNING ip_type, code, label, sort_order, is_terminal
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'ip_status.upsert',
      entity: 'ip_status',
      entityId: `${ipTypeCode}:${code}`,
      details: { label, sort_order: sortOrder, is_terminal: isTerminal },
      ip
    });

    return json({ status: saved });
  }

  return null;
}
