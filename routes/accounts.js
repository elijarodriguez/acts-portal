'use strict';

// Returns false when the request is not one of these routes.
async function handleAccounts(ctx) {
  const { upcoming, latest, when, p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, esc, csrfField, sha, hashPw, checkPw, auth, overLimit, clientIp, tooMany, check, errPage, dup, adminSignup, stamp } = ctx;
    if (p === '/request' && !post) {
      const opts = A('select * from groups').map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
      return send(res, 200, page('Request account', `<div class="auth-card"><span class="t">NEW MEMBER</span><h1>Request an account</h1><p>A group administrator must approve you before you can log in.</p><form method="post"><label>Full name<input name="name" required maxlength="100" autocomplete="name"></label><label>Email<input name="email" type="email" required maxlength="200" autocomplete="email"></label><label>Password <span class="label-help">12 or more characters</span><span class="password-field"><input name="password" type="password" minlength="12" required autocomplete="new-password"></span></label><label>Your group<select name="group" required>${opts}</select></label><button>Send request</button></form><p class="auth-link"><a href="/login">Already approved? Log in</a></p></div>`));
    }
    if (p === '/request' && post) {
      if (overLimit('signup|' + clientIp(req), 30, 3600e3) || overLimit('signup|all', 200, 3600e3)) return tooMany(res);
      const name = (form.name || '').trim(), e = (form.email || '').trim().toLowerCase(), pw = form.password || '', g = form.group || '';
      const errs = check(name, e, pw, g);
      if (errs.length) return send(res, 400, errPage(errs));
      const old = Q('select id,role,status,pw from users where email=?', e);
      if (old && old.role !== 'member') return send(res, 409, page('Administrator account', adminSignup));
      if (old && !(old.role === 'member' && (old.status === 'removed' || old.status === 'rejected'))) return send(res, 409, page('One account per email', dup));
      if (old && !checkPw(pw, old.pw)) return send(res, 409, page('One account per email', dup));
      if (old) {
        R("update users set name=?,group_id=?,status='pending',requested_at=current_timestamp where id=?", name, Number(g), old.id);
        R('delete from sessions where user_id=?', old.id);
        log(old.id, 'account_requested_again', 'group ' + g);
      } else {
        const id = Number(R('insert into users(name,email,pw,group_id,requested_at) values(?,?,?,?,current_timestamp)', name, e, hashPw(pw), Number(g)).lastInsertRowid);
        log(id, 'account_requested', 'group ' + g);
      }
      return send(res, 200, page('Request sent', '<h1>Request sent</h1><p>A group administrator will review it. You can log in once approved.</p>'));
    }

    if (p === '/login' && !post)
      return send(res, 200, page('Log in', '<div class="auth-card"><span class="t">MEMBER PORTAL</span><h1>Welcome back</h1><p>Log in to access your group portal.</p><form method="post"><label>Email<input name="email" type="email" required autocomplete="email"></label><label>Password<span class="password-field"><input name="password" type="password" required autocomplete="current-password"></span></label><button>Log in</button></form><p class="auth-note">New members need approval from their group administrator.</p><a class="btn" href="/request">Request an account</a></div>'));
    if (p === '/login' && post) {
      const e = (form.email || '').trim().toLowerCase(), key = e + '|' + req.socket.remoteAddress;
      if (overLimit('login|' + clientIp(req), 100, 900e3)) return tooMany(res);
      const attempt = auth.loginFailure(key);
      if (attempt.limited) return send(res, 429, page('Too many attempts', '<p>Too many attempts. Please try again in a few minutes.</p>'));
      const u = Q('select * from users where email=?', e);
      if (!(u && checkPw(form.password || '', u.pw))) {
        log(u && u.id, 'login_failed', e);
        return send(res, 401, page('Log in', '<p>Wrong email or password.</p><p><a href="/login">Try again</a></p>'));
      }
      if (u.status === 'pending') return send(res, 403, page('Waiting', '<p>Your account is waiting for approval.</p>'));
      if (u.status !== 'approved') return send(res, 403, page('Not active', '<p>This account is not active. Please contact your group admin.</p>'));
      auth.clearLoginFailures(key);
      const session = auth.createSession(u.id);
      log(u.id, 'login', '');
      return go(res, '/', { 'Set-Cookie': `sid=${session.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}` });
    }
    if (p === '/logout' && post) {
      const m = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
      if (m) auth.removeSession(m[1]);
      if (me) log(me.id, 'logout', '');
      return go(res, '/login', { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
    }

    if (p === '/profile' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'member') return go(res, '/admin');
      const g = Q('select name from groups where id=?', me.group_id);
      const finished = Q('select count(*) n from member_course_progress where member_id=? and finished=1', me.id).n;
      const percent = Math.round((finished / 22) * 100);
      const msg = u0.searchParams.get('msg') === 'password' ? '<div class="success" role="status">Your password was changed.</div>' : '';
      return send(res, 200, page('Profile', `${bar(me, '/profile')}<h1>Profile</h1>${msg}<div class="item"><span class="t">MEMBER INFORMATION</span><p>${esc(me.name)}</p><p>${esc(me.email)}</p><p>Group: ${esc(g ? g.name : 'Not assigned')}</p>${me.joined_at ? `<p>Joined: ${esc(stamp(me.joined_at))}</p>` : ''}</div><div class="item"><span class="t">COURSE PROGRESS</span><h2>${finished} of 22 sessions finished</h2><div class="progress-track" role="progressbar" aria-label="Course progress" aria-valuenow="${finished}" aria-valuemin="0" aria-valuemax="22"><span style="width:${percent}%"></span></div>${finished >= 22 ? '<a class="btn" href="/certificate">Download certificate</a>' : '<p>Your certificate unlocks when all 22 sessions are finished.</p>'}</div><h2>Change password</h2><form method="post" action="/profile/password">${csrfField(me.csrf_token)}<label>Current password<input name="current" type="password" autocomplete="current-password" required></label><label>New password (12 or more characters)<input name="password" type="password" autocomplete="new-password" minlength="12" required></label><label>Repeat new password<input name="confirm" type="password" autocomplete="new-password" minlength="12" required></label><button>Change password</button></form>`));
    }
    if (p === '/profile/password' && post) {
      if (!me || me.role !== 'member') return deny(res);
      if (overLimit('password|' + me.id, 5, 900e3)) return tooMany(res);
      const fail = text => send(res, 400, page('Change password', `${bar(me, '/profile')}<h1>Password not changed</h1><p>${text}</p><p><a href="/profile">Back to profile</a></p>`));
      const current = form.current || '', next = form.password || '';
      if (!checkPw(current, me.pw)) return fail('Your current password is not correct.');
      if (next.length < 12 || next.length > 200) return fail('Use 12 to 200 characters for the new password.');
      if (next !== (form.confirm || '')) return fail('The two new passwords do not match.');
      R('update users set pw=? where id=?', hashPw(next), me.id);
      // Sign out every other device that still has a session.
      const sid = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
      R('delete from sessions where user_id=? and token<>?', me.id, sha(sid[1]));
      log(me.id, 'password_changed', 'own account');
      return go(res, '/profile?msg=password');
    }
    if (p === '/home') {
      if (!me) return go(res, '/login');
      if (me.role !== 'member') return go(res, '/admin');
      const g = Q('select name from groups where id=?', me.group_id);
      const nextService = upcoming(me.group_id, 1)[0];
      const announcement = latest(me.group_id, 1)[0];
      const courseFinished = Q('select count(*) n from member_course_progress where member_id=? and finished=1', me.id).n;
      const coursePercent = Math.round((courseFinished / 22) * 100);
      const serviceCard = nextService ? `<div class="feature-card"><span class="t">NEXT SERVICE</span><h2>${esc(nextService.title)}</h2>${when(nextService.event_date, nextService.event_time, nextService.place)}</div>` : '<div class="feature-card"><span class="t">NEXT SERVICE</span><p>Nothing scheduled yet.</p></div>';
      const announcementCard = announcement ? `<div class="feature-card"><span class="t">LATEST ANNOUNCEMENT</span><h2>${esc(announcement.title)}</h2><p class="pre">${esc(announcement.body)}</p><p class="muted">Posted ${esc(stamp(announcement.created_at))}</p></div>` : '<div class="feature-card"><span class="t">LATEST ANNOUNCEMENT</span><p>No announcements yet.</p></div>';
      const certificateLink = courseFinished === 22 ? '<a class="btn" href="/certificate">Download certificate</a>' : '';
      const courseCard = `<div class="feature-card course-progress-card"><span class="t">COURSE PROGRESS</span><h2>${courseFinished} of 22 sessions finished</h2><div class="course-progress-header"><span>${coursePercent}% complete</span><a href="/course">Open course</a></div><div class="progress-track" role="progressbar" aria-label="Course progress" aria-valuenow="${courseFinished}" aria-valuemin="0" aria-valuemax="22"><span style="width:${coursePercent}%"></span></div>${certificateLink}</div>`;
      return send(res, 200, page('Home', `${bar(me, '/home')}<h1>Welcome back, ${esc(me.name)}</h1><p>${esc(g && g.name)}</p>${serviceCard}${announcementCard}${courseCard}<div class="item"><span class="t">OUR PHILOSOPHY</span><h2>By His Grace, Our Jobs, For His Glory</h2></div><a class="btn" href="/news">See all group news</a>`));
    }
  return false;
}

module.exports = { handleAccounts };
