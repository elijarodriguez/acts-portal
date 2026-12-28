'use strict';

// Sends one plain-text email through Resend. Returns false when email is not set up.
async function sendMail({ to, subject, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const address = process.env.RESEND_FROM_EMAIL || process.env.EMAIL_FROM || 'onboarding@resend.dev';
  const from = address.includes('<') ? address : `Member Portal <${address}>`;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text }),
    signal: AbortSignal.timeout(10000)
  });
  // The body can echo addresses, so only the status is reported.
  if (!response.ok) throw new Error(`email service answered ${response.status}`);
  return true;
}

module.exports = { sendMail };
