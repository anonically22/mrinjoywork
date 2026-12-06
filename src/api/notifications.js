import { writeAudit } from '../lib/audit.js';
import { error, getClientIp, json, parseBody } from '../lib/http.js';
import { sendMail } from '../lib/mail.js';
import { requireRole, requireSession, ROLES } from '../lib/rbac.js';
import { cleanString, isNonEmptyString, isValidEmail } from '../lib/validate.js';

export async function handleNotificationsRoutes(request, url, env, sql) {
  const path = url.pathname;
  const isRecipients =
    path === '/api/notification-recipients' ||
    path.startsWith('/api/notification-recipients/');
  const isNotices = path === '/api/notices' || path.startsWith('/api/notices/');

  if (!isRecipients && !isNotices) {
    return null;
  }

  const auth = await requireSession(request, sql);
  if (!auth.ok) return auth.response;

  const actor = auth.session.user;
  const ip = getClientIp(request);

  // ---------------- Notification Recipients (dev & admin only) ----------------
  if (isRecipients) {
    const roleCheck = requireRole(auth.session, ['dev', 'admin']);
    if (!roleCheck.ok) return roleCheck.response;

    if (path === '/api/notification-recipients' && request.method === 'GET') {
      const rows = await sql`
        SELECT id, name, email::text AS email, is_active, created_at
        FROM notification_recipients
        ORDER BY created_at ASC, id ASC
      `;
      return json({ recipients: rows });
    }

    if (path === '/api/notification-recipients' && request.method === 'POST') {
      const parsed = await parseBody(request);
      if (!parsed.ok) return parsed.response;

      const name = cleanString(parsed.data.name);
      const email = cleanString(parsed.data.email);
      if (!isNonEmptyString(name)) {
        return error(400, 'validation_error', 'Recipient name is required.');
      }
      if (!isValidEmail(email)) {
        return error(400, 'validation_error', 'Valid recipient email is required.');
      }

      try {
        const [created] = await sql`
          INSERT INTO notification_recipients (name, email, is_active)
          VALUES (${name}, ${email}, true)
          RETURNING id, name, email::text AS email, is_active, created_at
        `;
        await writeAudit(sql, {
          userId: actor.id,
          action: 'recipient.create',
          entity: 'notification_recipient',
          entityId: created.id,
          details: { name: created.name, email: created.email },
          ip
        });
        return json({ recipient: created }, 201);
      } catch (err) {
        if (err?.code === '23505') {
          return error(409, 'duplicate_email', 'That recipient email already exists.');
        }
        throw err;
      }
    }

    const recPatch = path.match(/^\/api\/notification-recipients\/(\d+)$/);
    if (recPatch && request.method === 'PATCH') {
      const id = Number(recPatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return error(400, 'invalid_id', 'Invalid recipient id.');
      }

      const existingRows = await sql`
        SELECT id, name, email::text AS email, is_active
        FROM notification_recipients
        WHERE id = ${id}
        LIMIT 1
      `;
      if (existingRows.length === 0) {
        return error(404, 'not_found', 'Recipient not found.');
      }
      const existing = existingRows[0];

      const parsed = await parseBody(request);
      if (!parsed.ok) return parsed.response;
      const b = parsed.data;

      const name = b.name !== undefined ? cleanString(b.name) : existing.name;
      const email = b.email !== undefined ? cleanString(b.email) : existing.email;
      const isActive =
        b.is_active !== undefined ? Boolean(b.is_active) : existing.is_active;

      if (!isNonEmptyString(name)) {
        return error(400, 'validation_error', 'Recipient name cannot be empty.');
      }
      if (!isValidEmail(email)) {
        return error(400, 'validation_error', 'Valid recipient email is required.');
      }

      try {
        const [updated] = await sql`
          UPDATE notification_recipients
          SET name = ${name},
              email = ${email},
              is_active = ${isActive}
          WHERE id = ${id}
          RETURNING id, name, email::text AS email, is_active, created_at
        `;

        await writeAudit(sql, {
          userId: actor.id,
          action: 'recipient.update',
          entity: 'notification_recipient',
          entityId: id,
          details: { email: updated.email, is_active: updated.is_active },
          ip
        });

        return json({ recipient: updated });
      } catch (err) {
        if (err?.code === '23505') {
          return error(409, 'duplicate_email', 'That recipient email already exists.');
        }
        throw err;
      }
    }

    return null;
  }

  // ---------------- Client Notices (dev, admin, staff) ----------------
  const roleCheck = requireRole(auth.session, ROLES);
  if (!roleCheck.ok) return roleCheck.response;

  // POST /api/notices (create draft)
  if (path === '/api/notices' && request.method === 'POST') {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;

    const deadlineId = Number(parsed.data.deadline_id);
    const toEmail = cleanString(parsed.data.to_email);
    const subject = cleanString(parsed.data.subject);
    const bodyText =
      typeof parsed.data.body_text === 'string' ? parsed.data.body_text.trim() : '';

    if (!Number.isSafeInteger(deadlineId) || deadlineId <= 0) {
      return error(400, 'validation_error', 'Valid deadline_id is required.');
    }
    if (!isValidEmail(toEmail)) {
      return error(400, 'validation_error', 'Valid recipient email (to_email) is required.');
    }
    if (!isNonEmptyString(subject)) {
      return error(400, 'validation_error', 'Subject is required.');
    }
    if (!isNonEmptyString(bodyText)) {
      return error(400, 'validation_error', 'Email body is required.');
    }

    const dlRows = await sql`
      SELECT id, case_id
      FROM deadlines
      WHERE id = ${deadlineId}
      LIMIT 1
    `;
    if (dlRows.length === 0) {
      return error(404, 'not_found', 'Deadline not found.');
    }
    const caseId = dlRows[0].case_id;

    const [created] = await sql`
      INSERT INTO notifications (
        kind,
        deadline_id,
        case_id,
        to_email,
        subject,
        body_text,
        status,
        created_by
      )
      VALUES (
        'client_notice',
        ${deadlineId},
        ${caseId},
        ${toEmail},
        ${subject},
        ${bodyText},
        'draft',
        ${actor.id}
      )
      RETURNING
        id, kind, deadline_id, case_id, to_email::text AS to_email,
        subject, body_text, status, provider_id, error, created_at, sent_at
    `;

    await writeAudit(sql, {
      userId: actor.id,
      action: 'notice.draft',
      entity: 'notification',
      entityId: created.id,
      details: { case_id: caseId, deadline_id: deadlineId, to_email: toEmail },
      ip
    });

    return json({ notice: created }, 201);
  }

  // PATCH /api/notices/:id (update draft or failed notice before sending)
  const patchNoticeMatch = path.match(/^\/api\/notices\/(\d+)$/);
  if (patchNoticeMatch && request.method === 'PATCH') {
    const id = Number(patchNoticeMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid notice id.');
    }

    const rows = await sql`
      SELECT id, kind, status, to_email::text AS to_email, subject, body_text
      FROM notifications
      WHERE id = ${id} AND kind = 'client_notice'
      LIMIT 1
    `;
    if (rows.length === 0) {
      return error(404, 'not_found', 'Notice not found.');
    }
    const existing = rows[0];
    if (existing.status === 'sent') {
      return error(409, 'already_sent', 'Sent notices cannot be edited.');
    }

    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const b = parsed.data;

    const toEmail = b.to_email !== undefined ? cleanString(b.to_email) : existing.to_email;
    const subject = b.subject !== undefined ? cleanString(b.subject) : existing.subject;
    const bodyText =
      b.body_text !== undefined ? String(b.body_text || '').trim() : existing.body_text;

    if (!isValidEmail(toEmail)) {
      return error(400, 'validation_error', 'Valid recipient email is required.');
    }
    if (!isNonEmptyString(subject)) {
      return error(400, 'validation_error', 'Subject is required.');
    }
    if (!isNonEmptyString(bodyText)) {
      return error(400, 'validation_error', 'Email body is required.');
    }

    const [updated] = await sql`
      UPDATE notifications
      SET to_email = ${toEmail},
          subject = ${subject},
          body_text = ${bodyText}
      WHERE id = ${id}
      RETURNING
        id, kind, deadline_id, case_id, to_email::text AS to_email,
        subject, body_text, status, provider_id, error, created_at, sent_at
    `;

    return json({ notice: updated });
  }

  // POST /api/notices/:id/send
  const sendMatch = path.match(/^\/api\/notices\/(\d+)\/send$/);
  if (sendMatch && request.method === 'POST') {
    const id = Number(sendMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return error(400, 'invalid_id', 'Invalid notice id.');
    }

    const rows = await sql`
      SELECT
        id, kind, deadline_id, case_id,
        to_email::text AS to_email, subject, body_text, status
      FROM notifications
      WHERE id = ${id} AND kind = 'client_notice'
      LIMIT 1
    `;
    if (rows.length === 0) {
      return error(404, 'not_found', 'Notice not found.');
    }
    const notice = rows[0];
    if (notice.status === 'sent') {
      return error(409, 'already_sent', 'This notice has already been sent.');
    }

    // Allow optional inline edits on send/retry
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const b = parsed.data;

    const toEmail = b.to_email !== undefined ? cleanString(b.to_email) : notice.to_email;
    const subject = b.subject !== undefined ? cleanString(b.subject) : notice.subject;
    const bodyText =
      b.body_text !== undefined ? String(b.body_text || '').trim() : notice.body_text;

    if (!isValidEmail(toEmail)) {
      return error(400, 'validation_error', 'Valid recipient email is required.');
    }
    if (!isNonEmptyString(subject) || !isNonEmptyString(bodyText)) {
      return error(400, 'validation_error', 'Subject and body are required.');
    }

    if (
      toEmail !== notice.to_email ||
      subject !== notice.subject ||
      bodyText !== notice.body_text
    ) {
      await sql`
        UPDATE notifications
        SET to_email = ${toEmail},
            subject = ${subject},
            body_text = ${bodyText}
        WHERE id = ${id}
      `;
    }

    try {
      const providerId = await sendMail(env, {
        to: toEmail,
        subject,
        text: bodyText,
        replyTo: env.MAIL_REPLY_TO
      });

      const [updated] = await sql`
        UPDATE notifications
        SET status = 'sent',
            provider_id = ${providerId},
            error = NULL,
            sent_at = now()
        WHERE id = ${id}
        RETURNING
          id, kind, deadline_id, case_id, to_email::text AS to_email,
          subject, body_text, status, provider_id, error, created_at, sent_at
      `;

      await writeAudit(sql, {
        userId: actor.id,
        action: 'notice.send',
        entity: 'notification',
        entityId: id,
        details: {
          case_id: notice.case_id,
          to_email: toEmail,
          provider_id: providerId
        },
        ip
      });

      return json({ notice: updated });
    } catch (err) {
      const errMsg = err?.message || 'Failed to send email.';
      const [failed] = await sql`
        UPDATE notifications
        SET status = 'failed',
            error = ${errMsg}
        WHERE id = ${id}
        RETURNING
          id, kind, deadline_id, case_id, to_email::text AS to_email,
          subject, body_text, status, provider_id, error, created_at, sent_at
      `;

      await writeAudit(sql, {
        userId: actor.id,
        action: 'notice.fail',
        entity: 'notification',
        entityId: id,
        details: { case_id: notice.case_id, to_email: toEmail, error: errMsg },
        ip
      });

      return json(
        {
          error: 'mail_send_failed',
          message: errMsg,
          notice: failed
        },
        502
      );
    }
  }

  return null;
}
