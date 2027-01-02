'use strict';

// Returns false when the request is not one of these routes.
const UNKNOWN_PW = require('../auth').hashPw('no account has this password');

const { verseOfTheDay } = require('../lib/verses');

async function handleAccounts(ctx) {
  const { upcoming, latest, when, p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, esc, csrfField, sha, hashPw, checkPw, auth, overLimit, clientIp, tooMany, check, errPage, dup, adminSignup, stamp } = ctx;
  if (p === '/registration-status' && !post) {
    const token = (u0.searchParams.get('token') || '').trim();
    const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
    if (!/^[a-f0-9]{64}$/.test(token)) return send(res, 400, page('Invalid status link', '<div class="auth-card"><h1>Invalid status link</h1><p>This registration status link is not valid. Please use the original link or contact your group administrator.</p><a class="btn" href="/login">Back to sign in</a></div>'), headers);
    if (overLimit('registration-status|' + clientIp(req), 60, 15 * 60e3)) return send(res, 429, page('Too many attempts', '<p>Too many status checks. Please try again in a few minutes.</p>'), headers);
    const record = await Q("select u.status from registration_status_tokens t join users u on u.id=t.user_id where t.token_hash=? and t.revoked_at is null and t.expires_at>? and u.role='member'", sha(token), Date.now());
    if (!record) return send(res, 410, page('Status link expired', '<div class="auth-card"><h1>Status link unavailable</h1><p>This link may have expired or been replaced. Please contact your group administrator for help.</p><a class="btn" href="/login">Back to sign in</a></div>'), headers);
    let content;
    if (record.status === 'pending') content = '<span class="t">REGISTRATION STATUS</span><h1>Request submitted</h1><p>Your registration request has been received and is waiting for your group administrator to review it.</p><p>You can safely revisit this page using the same link to check for updates.</p>';
    else if (record.status === 'approved') content = '<span class="t">REGISTRATION STATUS</span><h1>You’re approved</h1><p>Your account has been approved. You can now sign in to the A.C.T.S. Member Portal.</p><a class="btn" href="/login">Sign in</a>';
    else content = '<span class="t">REGISTRATION STATUS</span><h1>Registration not approved</h1><p>Your registration request was not approved. Please contact your group administrator if you need assistance.</p>';
    return send(res, 200, page('Registration status', `<div class="auth-card">${content}</div>`), headers);
  }
    if (p === '/request' && !post) {
      return send(res, 200, page('Invitation required', '<div class="auth-card"><span class="t">MEMBER INVITATION</span><h1>An invitation is required</h1><p>Ask your group administrator for an invitation link to create an account.</p><p><a class="btn" href="/login">Back to log in</a></p></div>'));
    }
    if (p === '/request' && post) {
      return send(res, 403, page('Invitation required', '<h1>Invitation required</h1><p>Account creation is available by invitation only.</p>'));
    }

    // Problems are shown on the sign-in form itself, with the email kept.
    const signIn = (code, problem = '', email = '') => {
      const sent = u0.searchParams.get('msg') === 'requested' && !problem ? '<div class="success" role="status">Request sent. You can sign in after your group admin approves it.</div>' : '';
      return send(res, code, page('Sign in', `<div class="auth-card signin">${sent}<h1>Welcome back</h1><p>Sign in with your email and password.</p>${problem ? `<div class="notice" role="alert">${problem}</div>` : ''}<form method="post" action="/login"><label>Email<input name="email" type="email" required autocomplete="email" value="${esc(email)}"></label><label>Password<span class="password-field"><input name="password" type="password" required autocomplete="current-password"></span></label><button>Sign in</button></form><p class="auth-link"><a href="/forgot">Forgot password?</a></p><p class="auth-link"><a href="/privacy">Privacy notice</a> · <a href="/terms">Terms</a></p></div>`));
    };
    if (p === '/login' && !post) return signIn(200);
    if (p === '/login' && post) {
      const e = (form.email || '').trim().toLowerCase(), key = e + '|' + req.socket.remoteAddress;
      if (overLimit('login|' + clientIp(req), 600, 900e3)) return tooMany(res);
      const attempt = auth.loginFailure(key);
      if (attempt.limited) return signIn(429, 'Too many attempts. Please try again in a few minutes.', e);
      const u = (await Q('select * from users where email=?', e));
      // Check a password even for unknown emails, so both answers take as long.
      const matches = checkPw(form.password || '', u ? u.pw : UNKNOWN_PW);
      if (!(u && matches)) {
        (await log(u && u.id, 'login_failed', e));
        return signIn(401, 'Wrong email or password.', e);
      }
      if (u.status === 'pending') return signIn(403, 'Your account is waiting for approval.', e);
      if (u.status !== 'approved') return signIn(403, 'This account is not active. Please contact your group admin.', e);
      auth.clearLoginFailures(key);
      const session = (await auth.createSession(u.id));
      (await log(u.id, 'login', ''));
      return go(res, '/', { 'Set-Cookie': `sid=${session.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}` });
    }
    if (p === '/logout' && post) {
      const m = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
      if (m) (await auth.removeSession(m[1]));
      if (me) (await log(me.id, 'logout', ''));
      return go(res, '/login', { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
    }

    if (p === '/profile' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'member') return go(res, '/admin');
      const g = (await Q('select name from groups where id=?', me.group_id));
      const finished = (await Q('select count(*) n from member_course_progress where member_id=? and finished=1', me.id)).n;
      const percent = Math.round((finished / 22) * 100);
      const msg = u0.searchParams.get('msg') === 'password' ? '<div class="success" role="status">Your password was changed.</div>' : '';
      return send(res, 200, page('Profile', `${bar(me, '/profile')}<h1>Profile</h1>${msg}<section class="hero"><span class="avatar big" aria-hidden="true">${esc(String(me.name).trim().charAt(0).toUpperCase())}</span><div><h2>${esc(me.name)}</h2><p>${esc(g ? g.name : 'No group')}</p></div></section><dl class="details"><div><dt>Email</dt><dd>${esc(me.email)}</dd></div>${me.joined_at ? `<div><dt>Joined</dt><dd>${esc(stamp(me.joined_at))}</dd></div>` : ''}</dl><section class="hero"><svg class="ring" viewBox="0 0 42 42" role="img" aria-label="${finished} of 22 sessions finished"><circle class="ring-bg" cx="21" cy="21" r="18"/><circle class="ring-fill" cx="21" cy="21" r="18" pathLength="22" stroke-dasharray="${finished} 22" transform="rotate(-90 21 21)"/><text x="21" y="22.5">${finished}/22</text></svg><div><h2>Course progress</h2><p>${finished} of 22 sessions finished</p></div>${finished >= 22 ? '<a class="btn primary-action" href="/certificate">Download certificate</a>' : '<p class="span">Finish all 22 sessions to get your certificate.</p>'}</section><p><a href="/privacy">Privacy notice</a> · <a href="/terms">Terms</a></p><details class="fold"><summary>Change password</summary><form method="post" action="/profile/password">${csrfField(me.csrf_token)}<label>Current password<input name="current" type="password" autocomplete="current-password" required></label><label>New password (12 or more characters)<input name="password" type="password" autocomplete="new-password" minlength="12" required></label><label>Repeat new password<input name="confirm" type="password" autocomplete="new-password" minlength="12" required></label><button>Change password</button></form></details>`));
    }
    if (p === '/profile/password' && post) {
      if (!me || me.role !== 'member') return deny(res);
      if (overLimit('password|' + me.id, 5, 900e3)) return tooMany(res);
      const fail = text => send(res, 400, page('Change password', `${bar(me, '/profile')}<h1>Password not changed</h1><p>${text}</p><p><a href="/profile">Back to profile</a></p>`));
      const current = form.current || '', next = form.password || '';
      if (!checkPw(current, me.pw)) return fail('Your current password is not correct.');
      if (next.length < 12 || next.length > 200) return fail('Use 12 to 200 characters for the new password.');
      if (next !== (form.confirm || '')) return fail('The two new passwords do not match.');
      (await R('update users set pw=? where id=?', hashPw(next), me.id));
      // Sign out every other device that still has a session.
      const sid = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
      (await R('delete from sessions where user_id=? and token<>?', me.id, sha(sid[1])));
      (await log(me.id, 'password_changed', 'own account'));
      return go(res, '/profile?msg=password');
    }
    if (p === '/home') {
        const verse = verseOfTheDay();
      if (!me) return go(res, '/login');
      if (me.role !== 'member') return go(res, '/admin');
      const g = (await Q('select name from groups where id=?', me.group_id));
      const nextService = (await upcoming(me.group_id, 1))[0];
      const announcement = (await latest(me.group_id, 1))[0];
      const courseFinished = (await Q('select count(*) n from member_course_progress where member_id=? and finished=1', me.id)).n;
      const coursePercent = Math.round((courseFinished / 22) * 100);
      const serviceCard = nextService ? `<section class="feature-card home-service-card"><span class="eyebrow">NEXT SERVICE</span><h2>${esc(nextService.title)}</h2>${when(nextService.event_date, nextService.event_time, nextService.place)}</section>` : '<section class="feature-card home-service-card"><span class="eyebrow">NEXT SERVICE</span><p>No service is scheduled yet. Check back after your group admin posts one.</p></section>';
      const announcementCard = announcement ? `<section class="feature-card announcement-alert home-announcement-card"><span class="eyebrow">LATEST UPDATE</span><h2>${esc(announcement.title)}</h2><p class="pre">${esc(announcement.body)}</p><p class="muted">Posted ${esc(stamp(announcement.created_at))}</p><a class="quiet-link" href="/news">Read all updates →</a></section>` : '<section class="feature-card home-announcement-card"><span class="eyebrow">LATEST UPDATES</span><p>No announcements yet.</p></section>';
      const certificateLink = courseFinished === 22 ? '<a class="btn" href="/certificate">Download certificate</a>' : '';
      return send(res, 200, page('Home', `${bar(me, '/home')}<section class="hero"><svg class="ring" viewBox="0 0 42 42" role="img" aria-label="${courseFinished} of 22 sessions finished"><circle class="ring-bg" cx="21" cy="21" r="18"/><circle class="ring-fill" cx="21" cy="21" r="18" pathLength="22" stroke-dasharray="${courseFinished} 22" transform="rotate(-90 21 21)"/><text x="21" y="22.5">${courseFinished}/22</text></svg><div><p>Welcome back,</p><h1>${esc(me.name.split(' ')[0])}</h1><p>${courseFinished < 22 ? `Next: Session ${courseFinished + 1}` : 'Course completed'}</p></div><a class="btn primary-action" href="/course">${courseFinished < 22 ? 'Continue your course' : 'Review your course'}</a></section><figure class="verse"><figcaption>Verse of the day</figcaption><blockquote>${esc(verse[0])}</blockquote><cite>${esc(verse[1])} (KJV)</cite></figure><div class="home-grid">${serviceCard}${announcementCard}</div><a class="quiet-link" href="/news">See all group updates →</a>`));
    }
  return false;
}

module.exports = { handleAccounts };
