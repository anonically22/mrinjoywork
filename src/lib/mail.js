export async function sendMail(env, { to, subject, text, replyTo }) {
  const apiKey = (env?.RESEND_API_KEY || '').trim();
  if (!apiKey || apiKey === 're_dummy_for_local_only') {
    throw new Error('RESEND_API_KEY is not configured with a live sending key.');
  }
  const from = (env?.MAIL_FROM || '').trim();
  if (!from) {
    throw new Error('MAIL_FROM is not configured.');
  }

  const payload = {
    from,
    to: [to],
    subject,
    text
  };

  const effectiveReplyTo = (replyTo || env?.MAIL_REPLY_TO || '').trim();
  if (effectiveReplyTo && effectiveReplyTo !== 'REPLACE_WITH_YOUR_GMAIL') {
    payload.reply_to = effectiveReplyTo;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.name || `Resend error ${res.status}`);
  }
  return data.id;
}
