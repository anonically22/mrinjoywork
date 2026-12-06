export async function writeAudit(
  sql,
  { userId = null, action, entity = null, entityId = null, details = null, ip = null }
) {
  await sql`
    INSERT INTO audit_log (user_id, action, entity, entity_id, details, ip)
    VALUES (
      ${userId},
      ${action},
      ${entity},
      ${entityId !== null && entityId !== undefined ? String(entityId) : null},
      ${details ? JSON.stringify(details) : null}::jsonb,
      ${ip}::inet
    )
  `;
}
