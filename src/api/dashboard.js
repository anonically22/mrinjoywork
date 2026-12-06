import { json } from '../lib/http.js';
import { requireRole, requireSession, ROLES } from '../lib/rbac.js';

function todayInTimezone(timeZone = 'Asia/Kolkata') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

export async function handleDashboardRoutes(request, url, env, sql) {
  if (url.pathname !== '/api/dashboard' || request.method !== 'GET') {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;
  const roleCheck = requireRole(auth.session, ROLES);
  if (!roleCheck.ok) return roleCheck.response;

  const today = todayInTimezone(env.TEAM_TIMEZONE || 'Asia/Kolkata');

  const casesByType = await sql`
    SELECT
      t.code,
      t.name,
      count(c.id)::int AS count
    FROM ip_types t
    LEFT JOIN cases c
      ON c.ip_type = t.code
     AND NOT c.is_archived
    GROUP BY t.code, t.name
    ORDER BY array_position(ARRAY['patent','trademark','design','copyright','gi'], t.code), t.code
  `;

  const [deadlineCounts] = await sql`
    SELECT
      count(*) FILTER (WHERE d.due_date < ${today}::date)::int AS overdue,
      count(*) FILTER (
        WHERE d.due_date >= ${today}::date
          AND d.due_date <= (${today}::date + 7)
      )::int AS due_7d,
      count(*) FILTER (
        WHERE d.due_date >= ${today}::date
          AND d.due_date <= (${today}::date + 30)
      )::int AS due_30d
    FROM deadlines d
    JOIN cases c ON c.id = d.case_id
    WHERE d.status = 'open'
      AND NOT c.is_archived
  `;

  const upcomingDeadlines = await sql`
    SELECT
      d.id,
      d.case_id,
      d.kind,
      d.due_date::text AS due_date,
      d.label,
      d.status,
      d.generated,
      c.internal_ref,
      c.ip_type,
      c.applicant_name,
      c.title
    FROM deadlines d
    JOIN cases c ON c.id = d.case_id
    WHERE d.status = 'open'
      AND NOT c.is_archived
      AND d.due_date <= (${today}::date + 30)
    ORDER BY d.due_date ASC, d.id ASC
    LIMIT 50
  `;

  const recentChanges = await sql`
    SELECT
      ce.id,
      ce.case_id,
      ce.status_code,
      s.label AS status_label,
      ce.event_date::text AS event_date,
      ce.note,
      ce.changed_at,
      c.internal_ref,
      c.ip_type,
      c.applicant_name,
      u.full_name AS changed_by_name
    FROM case_events ce
    JOIN cases c ON c.id = ce.case_id
    LEFT JOIN ip_statuses s ON s.ip_type = c.ip_type AND s.code = ce.status_code
    LEFT JOIN users u ON u.id = ce.changed_by
    ORDER BY ce.changed_at DESC, ce.id DESC
    LIMIT 20
  `;

  return json({
    today,
    cases_by_type: casesByType,
    deadline_counts: deadlineCounts || { overdue: 0, due_7d: 0, due_30d: 0 },
    upcoming_deadlines: upcomingDeadlines,
    recent_changes: recentChanges
  });
}
