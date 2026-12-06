import { writeAudit } from '../lib/audit.js';
import { db } from '../lib/db.js';
import { sendMail } from '../lib/mail.js';

const REMINDER_OFFSETS = [90, 30, 7, 1, 0];

function todayInTimezone(timeZone = 'Asia/Kolkata') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function diffDaysIso(dueIso, todayIso) {
  const dueMs = Date.parse(`${dueIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  return Math.round((dueMs - todayMs) / 86400000);
}

function formatDisplayDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

export async function runDailyReminders(env) {
  const sql = db(env);
  const todayIst = todayInTimezone(env.TEAM_TIMEZONE || 'Asia/Kolkata');

  const recipients = await sql`
    SELECT id, name, email::text AS email
    FROM notification_recipients
    WHERE is_active = true
    ORDER BY id ASC
  `;

  if (recipients.length === 0) {
    console.log('Daily reminders: no active recipients, skipping.');
    return { ok: true, sent: 0, skipped: 0, failed: 0 };
  }

  const deadlines = await sql`
    SELECT
      d.id,
      d.case_id,
      d.kind,
      d.due_date::text AS due_date,
      d.label,
      c.internal_ref,
      c.applicant_name,
      c.title,
      t.name AS ip_type_name
    FROM deadlines d
    JOIN cases c ON c.id = d.case_id
    JOIN ip_types t ON t.code = c.ip_type
    WHERE d.status = 'open'
      AND NOT c.is_archived
      AND (
        d.due_date <= ${todayIst}::date
        OR d.due_date = (${todayIst}::date + 1)
        OR d.due_date = (${todayIst}::date + 7)
        OR d.due_date = (${todayIst}::date + 30)
        OR d.due_date = (${todayIst}::date + 90)
      )
    ORDER BY d.due_date ASC, d.id ASC
  `;

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const dl of deadlines) {
    const rawDiff = diffDaysIso(dl.due_date, todayIst);
    const offsetDays = rawDiff <= 0 ? 0 : rawDiff;
    if (!REMINDER_OFFSETS.includes(offsetDays)) continue;

    const statusLine =
      offsetDays === 0
        ? rawDiff < 0
          ? `OVERDUE by ${Math.abs(rawDiff)} day(s)`
          : 'DUE TODAY'
        : `Due in ${offsetDays} day${offsetDays === 1 ? '' : 's'}`;

    const subject = `[Mrinjoy Work] ${statusLine}: ${dl.internal_ref} — ${dl.label}`;
    const text = [
      `Mrinjoy Work — Deadline Alert (${statusLine})`,
      '',
      `Case Ref:   ${dl.internal_ref}`,
      `IP Type:    ${dl.ip_type_name}`,
      `Applicant:  ${dl.applicant_name}`,
      dl.title ? `Title/Mark: ${dl.title}` : null,
      `Deadline:   ${dl.label}`,
      `Due Date:   ${formatDisplayDate(dl.due_date)} (${dl.due_date})`,
      '',
      `Open case:  https://work.mrinjoypartners.in/#/cases/${dl.case_id}`,
      '',
      'Note: Dates on Sundays or public holidays are not shifted automatically.'
    ]
      .filter((line) => line !== null)
      .join('\n');

    for (const rec of recipients) {
      const existing = await sql`
        SELECT id
        FROM notifications
        WHERE kind = 'team_alert'
          AND deadline_id = ${dl.id}
          AND offset_days = ${offsetDays}
          AND to_email = ${rec.email}
          AND status = 'sent'
        LIMIT 1
      `;
      if (existing.length > 0) {
        skipped++;
        continue;
      }

      const [notif] = await sql`
        INSERT INTO notifications (
          kind,
          deadline_id,
          case_id,
          offset_days,
          to_email,
          subject,
          body_text,
          status
        )
        VALUES (
          'team_alert',
          ${dl.id},
          ${dl.case_id},
          ${offsetDays},
          ${rec.email},
          ${subject},
          ${text},
          'draft'
        )
        RETURNING id
      `;

      try {
        const providerId = await sendMail(env, {
          to: rec.email,
          subject,
          text,
          replyTo: env.MAIL_REPLY_TO
        });
        await sql`
          UPDATE notifications
          SET status = 'sent',
              provider_id = ${providerId},
              sent_at = now()
          WHERE id = ${notif.id}
        `;
        sent++;
      } catch (err) {
        const errMsg = err?.message || 'Unknown send error';
        await sql`
          UPDATE notifications
          SET status = 'failed',
              error = ${errMsg}
          WHERE id = ${notif.id}
        `;
        await writeAudit(sql, {
          userId: null,
          action: 'notify.fail',
          entity: 'notification',
          entityId: notif.id,
          details: {
            deadline_id: dl.id,
            case_id: dl.case_id,
            offset_days: offsetDays,
            to_email: rec.email,
            error: errMsg
          }
        }).catch(() => {});
        failed++;
      }
    }
  }

  console.log(`Daily reminders (${todayIst} IST): sent=${sent}, skipped=${skipped}, failed=${failed}`);
  return { ok: true, todayIst, sent, skipped, failed };
}
