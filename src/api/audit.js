import { error, json } from '../lib/http.js';
import { requireRole, requireSession } from '../lib/rbac.js';
import { cleanString, isIsoDate, isValidUuid } from '../lib/validate.js';

export async function handleAuditRoutes(request, url, env, sql) {
  if (url.pathname !== '/api/audit' || request.method !== 'GET') {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;
  const roleCheck = requireRole(auth.session, ['dev']);
  if (!roleCheck.ok) return roleCheck.response;

  const userId = cleanString(url.searchParams.get('user_id') || '');
  const action = cleanString(url.searchParams.get('action') || '');
  const fromDate = cleanString(url.searchParams.get('from') || '');
  const toDate = cleanString(url.searchParams.get('to') || '');
  const limit = Math.min(
    250,
    Math.max(1, Number.parseInt(url.searchParams.get('limit') || '100', 10) || 100)
  );

  if (userId && !isValidUuid(userId)) {
    return error(400, 'validation_error', 'Invalid user_id filter.');
  }
  if (fromDate && !isIsoDate(fromDate)) {
    return error(400, 'validation_error', 'Invalid from date.');
  }
  if (toDate && !isIsoDate(toDate)) {
    return error(400, 'validation_error', 'Invalid to date.');
  }

  const entries = await sql`
    SELECT
      a.id,
      a.user_id,
      u.username::text AS username,
      u.full_name,
      a.action,
      a.entity,
      a.entity_id,
      a.details,
      host(a.ip) AS ip,
      a.created_at
    FROM audit_log a
    LEFT JOIN users u ON u.id = a.user_id
    WHERE (${userId || null}::uuid IS NULL OR a.user_id = ${userId || null}::uuid)
      AND (${action || null}::text IS NULL OR a.action ILIKE ${action ? `%${action}%` : null})
      AND (${fromDate || null}::date IS NULL OR a.created_at >= ${fromDate || null}::date)
      AND (${toDate || null}::date IS NULL OR a.created_at < (${toDate || null}::date + 1))
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT ${limit}
  `;

  return json({ entries });
}
