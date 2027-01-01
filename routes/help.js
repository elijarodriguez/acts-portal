'use strict';

// Forgot password, password reset and the privacy notice.
// Returns false when the request is not one of these routes.
const RESET_MINUTES = 30;

async function handleHelp(ctx) {
  const { p, post, me, form, u0, req, res, Q, R, send, log, page, esc, csrfField, randomToken, sha, hashPw, overLimit, clientIp, tooMany, sendMail } = ctx;
  const csrf = csrfField(me ? me.csrf_token : '');
  const card = (title, inner) => `<div class="auth-card signin"><h1>${title}</h1>${inner}</div>`;
  const findReset = async token => /^[a-f0-9]{64}$/.test(token) && (await Q("select r.id,r.user_id from password_resets r join users u on u.id=r.user_id where r.token_hash=? and r.used_at is null and r.expires_at>? and u.status='approved'", sha(token), Date.now()));
  const badLink = () => send(res, 410, page('Link expired', card('Link not valid', '<p>This link has expired or was already used.</p><p class="auth-link"><a href="/forgot">Get a new link</a></p>')));

  if (p === '/forgot' && !post) {
    return send(res, 200, page('Forgot password', card('Forgot password?', `<p>Enter your email and we will send a link to set a new password.</p><form method="post" action="/forgot">${csrf}<label>Email<input name="email" type="email" required maxlength="200" autocomplete="email"></label><button>Send link</button></form><p class="auth-link"><a href="/login">Back to sign in</a></p>`)));
  }
  if (p === '/forgot' && post) {
    const email = (form.email || '').trim().toLowerCase();
    if (overLimit('forgot|' + clientIp(req), 20, 3600e3)) return tooMany(res);
    const user = (await Q("select id,email from users where email=? and status='approved'", email));
    // Links are built from PUBLIC_URL only: a request header could point them somewhere else.
    const origin = process.env.PUBLIC_URL || (process.env.NODE_ENV === 'production' ? '' : `http://${req.headers.host}`);
    if (user && origin && !overLimit('forgot|' + email, 3, 3600e3)) {
      const token = randomToken();
      (await R('delete from password_resets where user_id=? or expires_at<?', user.id, Date.now()));
      (await R('insert into password_resets(user_id,token_hash,expires_at) values(?,?,?)', user.id, sha(token), Date.now() + RESET_MINUTES * 60000));
      (await log(user.id, 'password_reset_requested', ''));
      // Not awaited, so the reply takes the same time whether or not the account exists.
      Promise.resolve(sendMail({ to: user.email, subject: 'Set a new password', text: `Open this link to set a new password:\n\n${origin.replace(/\/$/, '')}/reset?token=${token}\n\nIt works once and expires in ${RESET_MINUTES} minutes. If you did not ask for this, ignore this email.` }))
        .then(sent => { if (!sent) console.warn('Password reset email not sent: RESEND_API_KEY is not set.'); })
        .catch(error => console.error('Password reset email failed:', error.message));
    }
    return send(res, 200, page('Check your email', card('Check your email', '<p>If that email has an account, a link is on its way. Look in your spam folder too.</p><p>No email? Ask your group admin for help.</p><p class="auth-link"><a href="/login">Back to sign in</a></p>')));
  }
  if (p === '/reset' && !post) {
    const token = u0.searchParams.get('token') || '';
    if (!(await findReset(token))) return badLink();
    return send(res, 200, page('New password', card('New password', `<form method="post" action="/reset">${csrf}<input type="hidden" name="token" value="${esc(token)}"><label>New password <span class="label-help">12 or more characters</span><input name="password" type="password" minlength="12" maxlength="200" required autocomplete="new-password"></label><label>Repeat new password<input name="confirm" type="password" minlength="12" maxlength="200" required autocomplete="new-password"></label><button>Save password</button></form>`)));
  }
  if (p === '/reset' && post) {
    const token = form.token || '', reset = (await findReset(token)), password = form.password || '';
    if (!reset) return badLink();
    if (password.length < 12 || password.length > 200 || password !== (form.confirm || '')) return send(res, 400, page('New password', card('Check your password', `<p>Use 12 or more characters and type the same password twice.</p><p class="auth-link"><a href="/reset?token=${esc(token)}">Try again</a></p>`)));
    (await R('update users set pw=? where id=?', hashPw(password), reset.user_id));
    (await R('update password_resets set used_at=? where user_id=?', Date.now(), reset.user_id));
    (await R('delete from sessions where user_id=?', reset.user_id));
    (await log(reset.user_id, 'password_reset', 'by email link'));
    return send(res, 200, page('Password saved', card('Password saved', '<p>You can now sign in with your new password.</p><p class="auth-link"><a href="/login">Sign in</a></p>')));
  }
  // Set PRIVACY_CONTACT in the hosting settings once the client names one.
  const contact = process.env.PRIVACY_CONTACT ? `Write to ${esc(process.env.PRIVACY_CONTACT)}, or ask your group admin.` : 'Ask your group admin, who will pass your request to the main administrator.';
  if (p === '/terms' && !post) {
    const part = (title, text, open) => `<details class="fold"${open ? ' open' : ''}><summary>${title}</summary><p>${text}</p></details>`;
    // Signed-out visitors can read this, so it must not name the organization.
    return send(res, 200, page('Terms of use', `<h1>Terms of use</h1><p class="muted">Draft. Waiting for approval.</p>${part('Who may use this', 'Only people who were invited and approved. Do not forward your invitation to anyone who was not meant to join.', true)}${part('Your account', 'Give your real details, keep your password private and tell your group admin if someone else may be using your account.')}${part('Be respectful and private', 'Do not share other members’ names, schedules, screenshots or course materials outside your group.')}${part('Course materials', 'Videos and materials are for your own learning. Do not copy or publish them without permission.')}${part('Access', 'An admin may remove an account that breaks these terms. The app may change or be unavailable at times.')}${part('Questions', contact)}<p><a href="/privacy">Privacy notice</a></p><p><a href="/">Back</a></p>`));
  }
  if (p === '/privacy' && !post) {
    const section = (title, text, open) => `<details class="fold"${open ? ' open' : ''}><summary>${title}</summary><p>${text}</p></details>`;
    // Signed-out visitors can read this, so it must not name the organization.
    return send(res, 200, page('Privacy notice', `<h1>Privacy notice</h1><p class="muted">Draft. Waiting for approval.</p>${section('What we keep', 'Your name, email, group and password (stored scrambled, never as plain text). Also your attendance, course progress and a record of important account actions.')}${section('Why', 'To check who may sign in, run your group, record attendance, track the course and give certificates.')}${section('Who can see it', 'Your group admins see the details and attendance of their group. The main administrator can see all groups. The people who maintain the app can reach the data to keep it working.')}${section('Services we use', 'A hosting company stores and runs the app. An email company delivers password emails. These may be outside the country where you live.')}${section('Cookies', 'One cookie keeps you signed in. Your browser also remembers whether you chose light or dark mode. We use no advertising or tracking cookies.')}${section('How long', 'We keep your information while your account is in use. You can ask for it to be corrected or deleted.')}${section('Questions', contact)}<p><a href="/terms">Terms of use</a></p><p><a href="/">Back</a></p>`));
  }
  return false;
}

module.exports = { handleHelp };
