'use strict';
const http = require('http'), fs = require('fs');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
require('./config');
const { esc, page, bar, tabs, post1 } = require('./views');
const { openDb, seed } = require('./db');
const { sha, hashPw, checkPw, randomToken, createAuth } = require('./auth');
const { createStorage } = require('./storage');
const { createCourseRepository } = require('./repositories/course-repository');
const { createNewsRoute } = require('./routes/news');
const { createAttendanceRoute } = require('./routes/attendance');

function resolveCertificate(doc, member, reference) {
  const logo = __dirname + '/acts_logo.png';
  if (fs.existsSync(logo)) doc.image(logo, 54, 48, { fit: [90, 90], align: 'center' });
  doc.fontSize(26).fillColor('#10233D').text('A.C.T.S.', 0, 70, { align: 'center' });
  doc.fontSize(11).fillColor('#B08D24').text('ALLIANCE OF CHRISTIAN TEAMS IN SAUDI ARABIA', { align: 'center' });
  doc.moveDown(4).fontSize(28).fillColor('#10233D').text('CERTIFICATE OF COMPLETION', { align: 'center' });
  doc.moveDown(1).fontSize(14).fillColor('#333333').text('This certificate is presented to', { align: 'center' });
  doc.moveDown(.5).fontSize(30).fillColor('#10233D').text(member.name, { align: 'center' });
  doc.moveDown(1).fontSize(14).fillColor('#333333').text('for successfully completing all 22 sessions of the', { align: 'center' });
  doc.moveDown(.5).fontSize(20).fillColor('#10233D').text('A.C.T.S. Online Christian Leadership Course', { align: 'center' });
  doc.moveDown(2).fontSize(11).fillColor('#555555').text(`Completion date: ${new Date().toISOString().slice(0, 10)}`, { align: 'center' });
  doc.text(`Certificate reference: ${reference}`, { align: 'center' });
  doc.moveDown(4).fontSize(13).fillColor('#10233D').text('Sample Administrator', { align: 'center' });
  doc.fontSize(11).fillColor('#555555').text('Main Administrator (demo signatory)', { align: 'center' });
  doc.end();
}

function createApp(db) {
  const Q = (s, ...a) => db.prepare(s).get(...a);
  const A = (s, ...a) => db.prepare(s).all(...a);
  const R = (s, ...a) => db.prepare(s).run(...a);
  const auth = createAuth(db, Q);
  const storage = createStorage(undefined, { forceLocal: db && db.constructor && db.constructor.name === 'DatabaseSync' });
  const courseRepo = createCourseRepository(db);
  const handleNews = createNewsRoute();
  const handleAttendance = createAttendanceRoute();
  const hits = new Map();
  const overLimit = (key, max, windowMs) => { const now = Date.now(); let entry = hits.get(key); if (!entry || entry.until <= now) hits.set(key, entry = { n: 0, until: now + windowMs }); return ++entry.n > max; };
  const clientIp = req => (process.env.NODE_ENV === 'production' && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;
  const tooMany = res => send(res, 429, page('Too many attempts', '<p>Too many attempts. Please try again later.</p>'));
  const log = (uid, a, d) => R('insert into audit(user_id,action,detail) values(?,?,?)', uid ?? null, a, d ?? '');
  const csrfField = token => `<input type="hidden" name="_csrf" value="${esc(token || '')}">`;
  const send = (res, code, body, h = {}) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:", ...h }); res.end(body); };
  const go = (res, to, h = {}) => send(res, 303, '', { Location: to, ...h });
  const readBody = req => new Promise((ok, no) => { let d = ''; req.on('data', c => { d += c; if (d.length > 10000) { no(new Error('too big')); req.destroy(); } }); req.on('end', () => ok(Object.fromEntries(new URLSearchParams(d)))); });
  const deny = res => send(res, 403, page('Not allowed', '<div class="state-card error-state"><span class="t">ACCESS RESTRICTED</span><h1>Not allowed</h1><p>You do not have permission to access this page or perform this action.</p><a class="btn" href="/">Return to portal</a></div>'));
  const dup = '<h1>One account per email</h1><p>This email already has an account or request. Each email can be used for only one account and one group.</p><p><a href="/login">Log in instead</a></p>';
  const adminSignup = '<h1>Administrator account</h1><p>This email belongs to an administrator account. Group administrators and main administrators do not need to sign up as members.</p><p><a href="/login">Log in instead</a></p>';
  const check = (name, e, pw, g) => {
    const errs = [];
    if (!name || name.length > 100) errs.push('Please enter a full name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) errs.push('Please enter a full email address like name@example.com.');
    if (pw.length < 12) errs.push('The password needs 12 or more characters.');
    if (!/^\d+$/.test(g) || !Q('select id from groups where id=?', Number(g))) errs.push('Please choose a group.');
    return errs;
  };
  const errPage = errs => page('Check your details', `<h1>Please fix this</h1>${errs.map(x => `<p>${esc(x)}</p>`).join('')}<p><a href="/request">Back</a></p>`);

  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  // Stored dates and times are shown as written; UTC timestamps are converted to Saudi time.
  const longDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(d + 'T00:00:00Z')) : String(d || '');
  const clock = t => { const m = /^(\d{2}):(\d{2})/.exec(t || ''); return m ? `${(Number(m[1]) % 12) || 12}:${m[2]} ${Number(m[1]) < 12 ? 'AM' : 'PM'}` : ''; };
  const stamp = (value, withTime) => {
    const d = new Date(String(value || '').replace(' ', 'T') + 'Z');
    if (Number.isNaN(d.getTime())) return String(value || '');
    return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: 'long', day: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'long' }) }).format(d);
  };
  const when = (date, time, place) => `<p class="muted">${esc(longDate(date))}${clock(time) ? '<br>Time: ' + esc(clock(time)) : ''}${place ? '<br>Location: ' + esc(place) : ''}</p>`;
  const upcoming = (gid, n) => A("select * from news where group_id=? and kind='event' and event_date>=? order by event_date,event_time limit ?", gid, today(), n);
  const latest = (gid, n) => A("select * from news where group_id=? and kind='announcement' order by id desc limit ?", gid, n);
  const evHtml = e => `<div class="item"><span class="t">SCHEDULE</span><h2>${esc(e.title)}</h2>${when(e.event_date, e.event_time, e.place)}${e.body ? `<p class="pre">${esc(e.body)}</p>` : ''}</div>`;
  const anHtml = a => `<article class="announcement-card"><span class="t">ANNOUNCEMENT</span><h2>${esc(a.title)}</h2><p class="pre">${esc(a.body)}</p><p class="muted">Posted ${esc(stamp(a.created_at))}</p></article>`;
  const newsCheck = (kind, f) => {
    const title = (f.title || '').trim(), body = (f.body || '').trim(), place = (f.place || '').trim(), date = f.date || '', time = f.time || '';
    const errs = [];
    if (!title || title.length > 120) errs.push('Please enter a title (up to 120 characters).');
    if (kind === 'announcement' && (!body || body.length > 2000)) errs.push('Please enter a message (up to 2000 characters).');
    if (kind === 'event') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) errs.push('Please choose a date.');
      if (time && !/^\d{2}:\d{2}$/.test(time)) errs.push('Please enter a valid time.');
      if (place.length > 120 || body.length > 1000) errs.push('The place or notes are too long.');
    }
    const ev = kind === 'event';
    return { errs, v: { title, body, place: ev ? place : '', date: ev ? date : null, time: ev ? (time || null) : null } };
  };
  return http.createServer(async (req, res) => {
    try {
      const u0 = new URL(req.url, 'http://x'), p = u0.pathname, post = req.method === 'POST';
      if (p === '/style.css') { res.writeHead(200, { 'Content-Type': 'text/css', 'Cache-Control': 'public, max-age=86400' }); return res.end(fs.readFileSync(__dirname + '/public/style.css')); }
      if (p === '/app.js') { res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=86400' }); return res.end(fs.readFileSync(__dirname + '/public/app.js')); }
      if (p === '/acts_logo.png') { res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }); return res.end(fs.readFileSync('acts_logo.png')); }
      if (post) { const o = req.headers.origin; if (o && new URL(o).host !== req.headers.host) return deny(res); }
      const me = auth.currentUser(req), form = post ? await readBody(req) : {};
      if (me) me.csrf_token = auth.csrfToken(req);
      if (post && me && !auth.validCsrf(req, form._csrf)) return deny(res);

      if (p === '/') return go(res, me ? (me.role === 'member' ? '/home' : '/admin') : '/login');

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

      if (p === '/certificate' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'member') return deny(res);
        const finished = Q('select count(*) n from member_course_progress where member_id=? and finished=1', me.id).n;
        if (finished < 22) return send(res, 403, page('Certificate unavailable', `<div class="state-card error-state"><span class="t">CERTIFICATE LOCKED</span><h1>Complete all 22 sessions first</h1><p>You have completed ${finished} of 22 sessions.</p><a class="btn" href="/course">Return to course</a></div>`));
        const reference = `ACTS-${new Date().getFullYear()}-${String(me.id).padStart(4, '0')}`;
        const doc = new PDFDocument({ size: 'A4', margin: 54 });
        const chunks = [];
        doc.on('data', chunk => chunks.push(chunk));
        await new Promise(resolve => { doc.on('end', resolve); resolveCertificate(doc, me, reference); });
        const pdf = Buffer.concat(chunks);
        res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="acts-certificate-${reference}.pdf"`, 'Content-Length': pdf.length, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
        return res.end(pdf);
      }

      if (p === '/course/video' && !post) {
        if (!me) return send(res, 401, page('Log in required', '<h1>Log in required</h1><p>Please log in to watch this session.</p>'));
        if (me.role !== 'member') return deny(res);
        const number = Number(u0.searchParams.get('session'));
        const session = Q('select id,session_number,video_key from course_sessions where session_number=?', number);
        if (!session || !Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Video not found', '<h1>Video not found</h1>'));
        if (number > 1) {
          const progress = Q('select count(*) n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=1 and cs.session_number<?', me.id, number);
          if (!progress || progress.n < number - 1) return send(res, 403, page('Session locked', `<h1>Session locked</h1><p>Finish Session ${number - 1} first.</p>`));
        }
        const filePath = storage.localPath(session.video_key);
        if (storage.kind === 'supabase') return go(res, await storage.getPlaybackUrl(session.video_key));
        if (!filePath) return send(res, 404, page('Video unavailable', '<h1>Video unavailable</h1><p>This demo video has not been uploaded yet.</p>'));
        const stat = fs.statSync(filePath);
        const range = req.headers.range;
        const commonHeaders = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
        if (range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (!match) return send(res, 416, page('Invalid video range', '<h1>Invalid video range</h1>'));
          const start = match[1] ? Number(match[1]) : 0;
          const requestedEnd = match[2] ? Number(match[2]) : stat.size - 1;
          const end = Math.min(requestedEnd, stat.size - 1);
          if (start >= stat.size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
          res.writeHead(206, { ...commonHeaders, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${stat.size}` });
          return fs.createReadStream(filePath, { start, end }).pipe(res);
        }
        res.writeHead(200, { ...commonHeaders, 'Content-Length': stat.size });
        return fs.createReadStream(filePath).pipe(res);
      }

      if (p === '/course/download' && !post) {
        if (!me) return send(res, 401, page('Log in required', '<h1>Log in required</h1><p>Please log in to download this session.</p>'));
        if (me.role !== 'member') return deny(res);
        const number = Number(u0.searchParams.get('session'));
        const session = Q('select id,session_number,video_key from course_sessions where session_number=?', number);
        if (!session || !Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Video not found', '<h1>Video not found</h1>'));
        const progress = Q('select finished from member_course_progress where member_id=? and session_id=?', me.id, session.id);
        if (!progress || !progress.finished) return send(res, 403, page('Download unavailable', `<div class="state-card error-state"><span class="t">DOWNLOAD UNAVAILABLE</span><h1>Finish Session ${number} first</h1><p>You can download this video after completing the session.</p><a class="btn" href="/course?session=${number}">Back to session</a></div>`));
        const filePath = storage.localPath(session.video_key);
        if (storage.kind === 'supabase') return go(res, await storage.getDownloadUrl(session.video_key));
        if (!filePath) return send(res, 404, page('Video unavailable', '<h1>Video unavailable</h1><p>This video has not been uploaded yet.</p>'));
        const stat = fs.statSync(filePath);
        res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': stat.size, 'Content-Disposition': `attachment; filename="session-${number}.mp4"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
        return fs.createReadStream(filePath).pipe(res);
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

      if (p === '/check-in' || p === '/admin/attendance' || p === '/admin/attendance/update' || p === '/admin/services/add' || p === '/admin/services/qr') {
        if (await handleAttendance({ p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, csrfField, sha, randomToken, QRCode, when, longDate, clock, stamp }) || res.writableEnded) return;
      }
      if (p === '/check-in' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'member') return go(res, '/admin');
        const records = A("select a.status,a.checked_in_at,s.name,s.service_date,s.service_time,s.venue from attendance a join services s on s.id=a.service_id where a.member_id=? order by a.created_at desc limit 10", me.id);
        const history = records.map(r => `<div class="card"><span>${esc(r.name)}<br>${when(r.service_date, r.service_time, r.venue)}<span class="muted">${esc(r.status)}${r.checked_in_at ? ' · Checked in ' + esc(stamp(r.checked_in_at, true)) : ''}</span></span></div>`).join('') || '<p>No attendance records yet.</p>';
        const serviceId = /^\d+$/.test(u0.searchParams.get('service') || '') ? Number(u0.searchParams.get('service')) : -1;
        const token = u0.searchParams.get('token') || '';
        if (serviceId < 0 || !/^[a-f0-9]{64}$/.test(token)) return send(res, 200, page('Check in', `${bar(me, '/check-in')}<h1>Check in</h1><p>Check-in is optional and is not required to take the course.</p><div class="item"><span class="t">SCAN A SERVICE CODE</span><p>Scan the QR code displayed by your group administrator to check in.</p></div><h2>Recent attendance</h2>${history}`));
        const tokenHash = sha(token), now = Date.now();
        const service = Q("select s.id,s.name,s.service_date,s.service_time,s.venue from services s join qr_tokens q on q.service_id=s.id where s.id=? and s.group_id=? and q.token_hash=? and q.revoked_at is null and q.expires_at>?", serviceId, me.group_id, tokenHash, now);
        if (!service) return send(res, 400, page('Invalid check-in code', `${bar(me, '/check-in')}<h1>Invalid check-in code</h1><p>This code is expired, revoked, or not for your group.</p><p><a href="/check-in">Back to check in</a></p>`));
        const existing = Q('select id from attendance where service_id=? and member_id=?', service.id, me.id);
        if (existing) return send(res, 200, page('Already checked in', `${bar(me, '/check-in')}<h1>Already checked in</h1><p>You already checked in for ${esc(service.name)}.</p><p><a href="/check-in">View attendance</a></p>`));
        return send(res, 200, page('Confirm check in', `${bar(me, '/check-in')}<h1>Confirm check in</h1><div class="item"><span class="t">${esc(service.name)}</span>${when(service.service_date, service.service_time, service.venue)}</div><form method="post" action="/check-in">${csrfField(me.csrf_token)}<input type="hidden" name="service" value="${service.id}"><input type="hidden" name="token" value="${esc(token)}"><button>Confirm check in</button></form><p><a href="/check-in">Cancel</a></p>`));
      }

      if (p === '/check-in' && post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'member') return deny(res);
        const serviceId = /^\d+$/.test(form.service || '') ? Number(form.service) : -1;
        const token = form.token || '', now = Date.now();
        const service = Q("select s.id,s.name from services s join qr_tokens q on q.service_id=s.id where s.id=? and s.group_id=? and q.token_hash=? and q.revoked_at is null and q.expires_at>?", serviceId, me.group_id, sha(token), now);
        if (!service) return send(res, 400, page('Invalid check-in code', `${bar(me, '/check-in')}<h1>Invalid check-in code</h1><p>This code is expired, revoked, or not for your group.</p><p><a href="/check-in">Back to check in</a></p>`));
        try {
          R("insert into attendance(service_id,member_id,status,source,checked_in_at) values(?,?, 'present','qr',current_timestamp)", service.id, me.id);
        } catch (error) {
          if (!String(error.message).includes('UNIQUE')) throw error;
          return send(res, 200, page('Already checked in', `${bar(me, '/check-in')}<h1>Already checked in</h1><p>You already checked in for ${esc(service.name)}.</p><p><a href="/check-in">View attendance</a></p>`));
        }
        log(me.id, 'attendance_checked_in', `service ${service.id}`);
        return go(res, '/check-in');
      }

      if (p === '/check-in' || p === '/course' || p === '/course/finish' || p === '/profile') {
        if (!me) return go(res, '/login');
        if (me.role !== 'member') return go(res, '/admin');
        if (p === '/course/finish' && post) {
          const number = Number(form.session);
          const session = courseRepo.findByNumber(number);
          if (!session || !Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Session not found', '<div class="state-card error-state"><h1>Session not found</h1></div>'));
          if (number > 1) {
            const progress = Q('select count(*) n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=1 and cs.session_number=?', me.id, number - 1);
            if (!progress || progress.n < 1) return send(res, 403, page('Session locked', `<div class="state-card error-state"><h1>Session locked</h1><p>Finish Session ${number - 1} first.</p><a class="btn" href="/course">Back to course</a></div>`));
          }
          courseRepo.markFinished(me.id, session.id);
          log(me.id, 'course_session_finished', `session ${number}`);
          return go(res, `/course?session=${number}&finished=1`);
        }
        if (p === '/course' && u0.searchParams.has('session')) {
          const number = Number(u0.searchParams.get('session'));
          if (!Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Session not found', `<div class="state-card error-state"><span class="t">SESSION NOT FOUND</span><h1>This session is unavailable</h1><p>Choose a session from the course list.</p><a class="btn" href="/course">Back to course</a></div>`));
          const session = courseRepo.findByNumber(number);
          const isFinished = courseRepo.isFinished(me.id, session.id);
          const finishedBefore = Q('select count(*) n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=1 and cs.session_number=?', me.id, number - 1);
          if (number > 1 && finishedBefore.n < 1) return send(res, 403, page('Session locked', `${bar(me, '/course')}<div class="state-card course-locked-state"><span class="t">SESSION ${number} LOCKED</span><h1>Finish Session ${number - 1} first</h1><p>This session will open after you mark Session ${number - 1} as finished.</p><a class="btn" href="/course">Back to course</a></div>`));
          const videoReady = storage.exists(session.video_key);
          const videoPlayer = videoReady ? `<video class="course-video" controls preload="metadata" src="/course/video?session=${number}"></video>` : '<div class="video-placeholder"><span class="video-icon">▶</span><strong>Video player placeholder</strong><span>Add a demo video to the media directory to enable playback.</span></div>';
          const downloadAction = isFinished ? `<a class="btn pad" href="/course/download?session=${number}">Download video</a>` : '<button class="ghost" disabled>Finish to download</button>';
          const certificateAction = number === 22 && isFinished ? '<a class="btn certificate-action" href="/certificate">Download certificate</a>' : '';
          return send(res, 200, page(`Session ${number}`, `${bar(me, '/course')}<div class="session-detail"><a class="back-link" href="/course">← All sessions</a><div class="session-heading"><span class="t">SESSION ${number} OF 22</span><h1>${esc(session.title)}</h1><p>${isFinished ? 'You have finished this session. You can rewatch it anytime.' : 'Watch this session, then mark it finished when you are ready.'}</p></div>${videoPlayer}<div class="session-actions"><form method="post" action="/course/finish"><input type="hidden" name="session" value="${number}"><button ${isFinished ? 'disabled' : ''}>${isFinished ? 'Finished' : 'Mark as finished'}</button></form>${downloadAction}</div>${certificateAction}<p class="muted session-note">${isFinished ? 'Rewatching does not change your progress.' : `Finish Session ${number} to unlock Session ${number + 1 <= 22 ? number + 1 : number}.`}</p></div>`));
        }
        const courseRows = courseRepo.listForMember(me.id);
        const finishedCount = courseRows.filter(session => session.finished).length;
        const courseSessions = courseRows.map(session => {
          const number = session.session_number;
          const title = esc(session.title);
          const finished = Boolean(session.finished), available = finished || number === finishedCount + 1;
          const state = finished ? 'finished' : available ? 'available' : 'locked';
          return available ? `<a class="course-session course-${state}" href="/course?session=${number}"><div class="course-session-number">${number}</div><div class="course-session-info"><span class="t">SESSION ${number}</span><h2>${title}</h2><p>${finished ? 'Finished. Rewatch this session anytime.' : 'Ready to begin this session.'}</p></div><span class="course-state">${finished ? 'Finished' : 'Available'}</span></a>` : `<article class="course-session course-${state}"><div class="course-session-number">${number}</div><div class="course-session-info"><span class="t">SESSION ${number}</span><h2>${title}</h2><p>Finish Session ${number - 1} to unlock this session.</p></div><span class="course-state">Locked</span></article>`;
        }).join('');
        const nextNumber = Math.min(22, finishedCount + 1), progressPercent = Math.round((finishedCount / 22) * 100);
        const courseContent = `<section class="course-hero"><span class="t">A.C.T.S. ONLINE COURSE</span><h1>22-session course</h1><p>Complete each session in order. Finished sessions remain available for rewatching.</p><div class="course-progress-header"><strong>${finishedCount} of 22 sessions finished</strong><span>${progressPercent}%</span></div><div class="progress-track" role="progressbar" aria-label="Course progress" aria-valuenow="${finishedCount}" aria-valuemin="0" aria-valuemax="22"><span style="width:${progressPercent}%"></span></div></section><div class="course-next"><span class="t">NEXT SESSION</span><strong>Session ${nextNumber}</strong><span>${finishedCount === 22 ? 'You have completed the course.' : `Continue with Session ${nextNumber}.`}</span></div><section class="course-session-list"><div class="section-heading"><h2>All sessions</h2><span class="count-badge">22</span></div>${courseSessions}</section>`;
        const content = {
          '/check-in': '<h1>Check in</h1><p>Service check-in will be available here. Check-in is optional and is not required to take the course.</p><div class="item"><span class="t">ATTENDANCE</span><p>No attendance records yet.</p></div>',
          '/course': courseContent,
          '/profile': `<h1>Profile</h1><div class="item"><span class="t">MEMBER INFORMATION</span><p>${esc(me.name)}</p><p>${esc(me.email)}</p><p>Profile editing and certificates will be added after the requirements are confirmed.</p></div>`
        }[p];
        return send(res, 200, page(p.slice(1), `${bar(me, p)}${content}`));
      }

      if (p === '/admin/course/qr' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'main_admin') return deny(res);
        const number = Number(u0.searchParams.get('session'));
        const session = Q('select session_number,title from course_sessions where session_number=?', number);
        if (!session) return send(res, 404, page('Session not found', '<h1>Session not found</h1>'));
        const publicOrigin = process.env.PUBLIC_URL || `http://${req.headers.host}`;
        const sessionUrl = `${publicOrigin}/course?session=${number}`;
        const qrImage = await QRCode.toDataURL(sessionUrl, { errorCorrectionLevel: 'M', margin: 2, width: 320 });
        return send(res, 200, page('Course session QR code', `${bar(me)}<div class="item qr-card"><span class="t">COURSE SESSION ${number}</span><h1>${esc(session.title)}</h1><img class="qr" src="${qrImage}" alt="QR code for course session ${number}"><p class="muted">Members can scan this code to open the session. The server still checks login and course progression.</p></div><a class="btn" href="/admin">Back to overview</a>`));
      }

      if (p === '/admin/course/update' && post) {
        if (!me || me.role !== 'main_admin') return deny(res);
        const number = Number(form.session), title = (form.title || '').trim(), videoKey = (form.video_key || '').trim();
        const session = Q('select id,title,video_key from course_sessions where session_number=?', number);
        if (!session || !Number.isInteger(number) || number < 1 || number > 22 || !title || title.length > 160) return send(res, 400, page('Invalid course session', '<div class="state-card error-state"><h1>Invalid course session</h1><p>Provide a valid session and title.</p><a class="btn" href="/admin/course">Back to course editor</a></div>'));
        if (videoKey && !/^[a-zA-Z0-9._-]+$/.test(videoKey)) return send(res, 400, page('Invalid video filename', '<div class="state-card error-state"><h1>Invalid video filename</h1><p>Use only letters, numbers, dots, dashes, and underscores.</p><a class="btn" href="/admin/course">Back to course editor</a></div>'));
        if (videoKey && !storage.exists(videoKey)) return send(res, 400, page('Video not found', '<div class="state-card error-state"><h1>Video file not found</h1><p>Place the video inside the media directory before assigning it to a session.</p><a class="btn" href="/admin/course">Back to course editor</a></div>'));
        R('update course_sessions set title=?,video_key=?,updated_at=current_timestamp where id=?', title, videoKey || null, session.id);
        log(me.id, 'course_session_updated', `session ${number}; title changed: ${session.title !== title}; video changed: ${(session.video_key || '') !== videoKey}`);
        return go(res, '/admin/course?msg=saved');
      }

      if (p === '/admin/course' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'main_admin') return deny(res);
        const sessions = A('select session_number,title,video_key,updated_at from course_sessions order by session_number');
        const msg = u0.searchParams.get('msg') === 'saved' ? '<div class="toast" role="status" aria-live="polite">Course session saved.</div>' : '';
        const editorTabs = tabs('/admin/course', [['/admin', 'Overview'], ['/admin/course', 'Course content'], ['/admin/audit', 'Audit log']]);
        const rows = sessions.map(s => `<form class="course-editor-card" method="post" action="/admin/course/update"><input type="hidden" name="session" value="${s.session_number}"><div class="course-editor-number">${s.session_number}</div><div class="course-editor-fields"><span class="t">SESSION ${s.session_number}</span><label>Title<input name="title" value="${esc(s.title)}" required maxlength="160"></label><label>Video filename<input name="video_key" value="${esc(s.video_key || '')}" placeholder="session-${s.session_number}-demo.mp4" pattern="[A-Za-z0-9._-]+"><span class="label-help">Assign an uploaded local video filename.</span></label><span class="editor-status ${s.video_key ? 'is-ready' : ''}">${s.video_key ? 'Video assigned' : 'No video assigned'}</span><div class="row2 editor-actions"><button>Save session</button><a class="btn pad" href="/admin/course/qr?session=${s.session_number}">Generate QR</a><a class="btn pad" href="/course?session=${s.session_number}">Preview</a></div></div></form>`).join('');
        return send(res, 200, page('Course content', `${bar(me)}<h1>Course content</h1><p class="muted">Manage the 22 session titles and local video references. Every change is recorded in the audit log.</p>${editorTabs}${msg}<div class="course-editor-list">${rows}</div>`));
      }

      if (p === '/admin' || p === '/admin/members') {
        if (!me) return go(res, '/login');
        const msg = { added: 'Group admin added.', removed: 'Member removed.' }[u0.searchParams.get('msg')];
        const note = msg ? `<p><strong>${msg}</strong></p>` : '';
        if (me.role === 'group_admin') {
          const g = Q('select name from groups where id=?', me.group_id);
          const t = tabs(p, [['/admin', 'Requests'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']]);
          if (p === '/admin/members') {
            const rows = A("select id,name,email,status,joined_at from users where group_id=? and status='approved' and role='member' order by name", me.group_id);
            return send(res, 200, page('Members', `${bar(me)}<h1>Members</h1><p>${esc(g.name)}</p>${t}${note}${rows.map(r => `<div class="card"><span>${esc(r.name)}<br>${esc(r.email)}<br><span class="muted">Joined ${esc(r.joined_at ? stamp(r.joined_at) : 'date unavailable')} · ${esc(r.status)}</span></span><a class="btn pad" href="/admin/remove?id=${r.id}">Remove</a></div>`).join('') || '<p>No members yet.</p>'}`));
          }
          const rows = A("select id,name,email,requested_at from users where group_id=? and status='pending' and role='member' order by requested_at,id", me.group_id);
          const approvedCount = Q("select count(*) n from users where group_id=? and status='approved' and role='member'", me.group_id).n;
          const serviceCount = Q("select count(*) n from services where group_id=? and status='scheduled'", me.group_id).n;
          const btn = (id, d, tx) => post1('/admin/decide', { id, decision: d }, tx, d === 'reject' ? 'ghost' : '', me.csrf_token);
          return send(res, 200, page('Requests', `${bar(me)}<h1>Group overview</h1><p>${esc(g.name)}</p>${t}<div class="overview-stats"><div class="overview-stat"><span>Pending requests</span><strong>${rows.length}</strong></div><div class="overview-stat"><span>Approved members</span><strong>${approvedCount}</strong></div><div class="overview-stat"><span>Scheduled services</span><strong>${serviceCount}</strong></div></div>${note}<h2>Pending requests</h2>${rows.map(r => `<div class="card"><span>${esc(r.name)}<br>${esc(r.email)}<br><span class="muted">Requested ${esc(r.requested_at || 'date unavailable')}</span></span><span class="row2">${btn(r.id, 'approve', 'Approve')}${btn(r.id, 'reject', 'Reject')}</span></div>`).join('') || '<p class="empty-state">No pending requests. New requests will appear here.</p>'}`));
        }
        if (me.role === 'main_admin' && p === '/admin') {
          const rows = A("select g.name, (select count(*) from users where group_id=g.id and role='member' and status='approved') a, (select count(*) from users where group_id=g.id and status='pending') p, (select count(*) from news where group_id=g.id) n, (select count(*) from attendance at join services sv on sv.id=at.service_id where sv.group_id=g.id and at.status='present') att, (select count(*) from member_course_progress cp join users u on u.id=cp.member_id where u.group_id=g.id and cp.finished=1) prog from groups g");
          const admins = A("select u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='group_admin' and u.status='approved' order by g.name,u.name");
          const members = A("select u.id,u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='member' and u.status='approved' order by g.name,u.name");
          const waiting = A("select u.id,u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='member' and u.status='pending' order by u.requested_at,u.id");
          const requestCards = waiting.map(r => `<div class="card"><span>${esc(r.name)}<br>${esc(r.email)}<br><span class="muted">${esc(r.gname)}</span></span><span class="row2">${post1('/admin/decide', { id: r.id, decision: 'approve' }, 'Approve', '', me.csrf_token)}${post1('/admin/decide', { id: r.id, decision: 'reject' }, 'Reject', 'ghost', me.csrf_token)}</span></div>`).join('') || '<p class="empty-state">No pending requests.</p>';
          const totalMembers = members.length, pendingRequests = Q("select count(*) n from users where role='member' and status='pending'").n, activeGroups = rows.length;
          const presentAttendance = Q("select count(*) n from attendance a join services s on s.id=a.service_id where a.status='present'").n;
          const finishedProgress = Q("select count(*) n from member_course_progress where finished=1").n;
          const progressPercent = totalMembers ? Math.round((finishedProgress / (totalMembers * 22)) * 100) : 0;
          const memberOpts = members.reduce((html, member, index, list) => {
            const previous = list[index - 1];
            if (!previous || previous.gname !== member.gname) html += `${previous ? '</optgroup>' : ''}<optgroup label="${esc(member.gname)}">`;
            html += `<option value="${member.id}">${esc(member.name)} — ${esc(member.email)}</option>`;
            return index === list.length - 1 ? html + '</optgroup>' : html;
          }, '');
          return send(res, 200, page('All groups', `${bar(me)}<h1>Administrator overview</h1>${tabs('/admin', [['/admin', 'Overview'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']])}<div class="overview-stats"><div class="overview-stat"><span>Members</span><strong>${totalMembers}</strong></div><div class="overview-stat"><span>Pending requests</span><strong>${pendingRequests}</strong></div><div class="overview-stat"><span>Active groups</span><strong>${activeGroups} / 15</strong></div><div class="overview-stat"><span>Group admins</span><strong>${admins.length}</strong></div><div class="overview-stat"><span>Present records</span><strong>${presentAttendance}</strong></div><div class="overview-stat"><span>Course progress</span><strong>${progressPercent}%</strong></div></div>${note}<h2>Pending requests</h2>${requestCards}<h2>Groups</h2>${rows.map(r => `<div class="card"><span>${esc(r.name)}</span><span>${r.a} members, ${r.p} waiting, ${r.n} posts · ${r.att} present · ${r.prog} sessions finished</span></div>`).join('')}<h2>Group admins</h2>${admins.map(a => `<div class="card"><span>${esc(a.name)}<br>${esc(a.email)}</span><span>${esc(a.gname)} · <span class="status-approved">Verified: approved</span></span></div>`).join('')}<h2>Promote a member to group admin</h2><p class="muted">Only approved members can be promoted, and they remain assigned to their current group.</p><form method="post" action="/admin/add-admin"><label>Member<select name="member" required><option value="">Choose a member</option>${memberOpts}</select></label><button>Promote to group admin</button></form>`));
        }
        return deny(res);
      }
      if (p === '/admin/certificates' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'main_admin') return deny(res);
        const members = A("select u.id,u.name,u.email,g.name gname,(select count(*) from member_course_progress cp where cp.member_id=u.id and cp.finished=1) finished from users u left join groups g on g.id=u.group_id where u.role='member' and u.status='approved' order by g.name,u.name");
        const rows = members.map(m => `<div class="card"><span>${esc(m.name)}<br>${esc(m.email)}<br><span class="muted">${esc(m.gname || 'No group')} · ${m.finished} of 22 sessions</span></span>${m.finished >= 22 ? '<span class="status-approved">Eligible</span>' : '<span class="course-state">Incomplete</span>'}</div>`).join('');
        return send(res, 200, page('Certificates', `${bar(me)}<h1>Certificates</h1>${tabs('/admin/certificates', [['/admin', 'Overview'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']])}<p>Members become eligible after completing all 22 sessions.</p>${rows || '<p>No approved members yet.</p>'}`));
      }
      if (p === '/admin/audit' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'main_admin') return deny(res);
        const action = (u0.searchParams.get('action') || '').trim(), actor = (u0.searchParams.get('actor') || '').trim(), pageNumber = Math.max(1, Number(u0.searchParams.get('page') || 1) || 1), offset = (pageNumber - 1) * 25;
        const entries = A("select a.at,a.action,a.detail,u.name actor from audit a left join users u on u.id=a.user_id where a.action like ? and coalesce(u.name,'System') like ? order by a.id desc limit 25 offset ?", `%${action}%`, `%${actor}%`, offset);
        const query = (next) => `/admin/audit?action=${encodeURIComponent(action)}&actor=${encodeURIComponent(actor)}&page=${next}`;
        return send(res, 200, page('Audit log', `${bar(me)}<h1>Audit log</h1>${tabs('/admin/audit', [['/admin', 'Overview'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']])}<form class="filter-form" method="get"><label>Action<input name="action" value="${esc(action)}" placeholder="login, attendance..."></label><label>Actor<input name="actor" value="${esc(actor)}" placeholder="Name"></label><button>Filter</button></form>${entries.map(a => `<div class="item"><span class="t">${esc(a.action)}</span><p>${esc(a.detail)}</p><p class="muted">${esc(a.actor || 'System')} · ${esc(a.at)}</p></div>`).join('') || '<p>No audit events found.</p>'}<div class="pagination">${pageNumber > 1 ? `<a class="btn pad" href="${query(pageNumber - 1)}">Previous</a>` : ''}${entries.length === 25 ? `<a class="btn pad" href="${query(pageNumber + 1)}">Next</a>` : ''}</div>`));
      }
      if (p === '/admin/decide' && post) {
        if (!me || (me.role !== 'group_admin' && me.role !== 'main_admin')) return deny(res);
        const st = form.decision === 'approve' ? 'approved' : form.decision === 'reject' ? 'rejected' : null;
        const id = /^\d+$/.test(form.id || '') ? Number(form.id) : -1;
        const r = st && R("update users set status=?,joined_at=case when ?='approved' then current_timestamp else joined_at end where id=? and (?='main_admin' or group_id=?) and role='member' and status='pending'", st, st, id, me.role, me.group_id);
        if (!r || !r.changes) return send(res, 404, page('Not found', '<p>Request not found.</p>'));
        log(me.id, 'request_' + st, 'user ' + id);
        return go(res, '/admin');
      }
      if (p === '/admin/remove' && !post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const q = u0.searchParams.get('id') || '', id = /^\d+$/.test(q) ? Number(q) : -1;
        const m = Q("select id,name from users where id=? and group_id=? and role='member' and status='approved'", id, me.group_id);
        if (!m) return send(res, 404, page('Not found', '<p>Member not found.</p>'));
        return send(res, 200, page('Remove member', `${bar(me)}<h1>Remove ${esc(m.name)}?</h1><p>This ends their access right away. They will no longer be able to log in.</p>${post1('/admin/remove', { id: m.id }, 'Remove member', 'danger', me.csrf_token)}<a class="btn" href="/admin/members">Cancel</a>`));
      }
      if (p === '/admin/remove' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const id = /^\d+$/.test(form.id || '') ? Number(form.id) : -1;
        const r = R("update users set status='removed' where id=? and group_id=? and role='member' and status='approved'", id, me.group_id);
        if (!r.changes) return send(res, 404, page('Not found', '<p>Member not found.</p>'));
        R('delete from sessions where user_id=?', id);
        log(me.id, 'member_removed', 'user ' + id);
        return go(res, '/admin/members?msg=removed');
      }
      if (p === '/admin/add-admin' && post) {
        if (!me || me.role !== 'main_admin') return deny(res);
        const id = /^\d+$/.test(form.member || '') ? Number(form.member) : -1;
        const member = Q("select id,group_id from users where id=? and role='member' and status='approved'", id);
        if (!member) return send(res, 404, page('Member not found', '<p>Choose an approved member.</p><p><a href="/admin">Back</a></p>'));
        R("update users set role='group_admin' where id=? and role='member' and status='approved'", id);
        log(me.id, 'group_admin_added', `user ${id} group ${member.group_id}`);
        return go(res, '/admin?msg=added');
      }
      if (p === '/about') {
        if (!me) return go(res, '/login');
        const vals = [['A', "ALIGN WITH GOD'S WORD", 'We uphold the Bible as the final authority for our faith, teaching, character, and ministry.'], ['C', 'CONNECT IN CHRISTLIKE UNITY', 'We pursue love, fellowship, humility, and cooperation, serving together as one body in Christ.'], ['T', 'TRAIN TO EQUIP FAITHFUL DISCIPLES', 'We strengthen churches, develop servant leaders, and equip every believer for spiritual growth and disciple-making.'], ['S', 'SEND TO PROCLAIM AND MULTIPLY', 'We empower every believer through the Holy Spirit to proclaim the Gospel, make disciples, and multiply faithful witnesses throughout the nations.']];
        const goals = ['Open Communication and Accountability', 'Leadership Journey', 'Discipleship Journey'];
        return send(res, 200, page('About', `${bar(me, '/about')}<h1>About A.C.T.S.</h1><div class="item"><span class="t">VISION</span><p>The Alliance of Christian Teams in Saudi Arabia, otherwise known as A.C.T.S. sending out armies of missionaries to reach the unreached in the Middle East, and in the Continent of Asia, especially in the Philippines and Beyond for the Lord Jesus Christ, as the waters cover the sea.</p></div><div class="item"><span class="t">MISSION</span><p>Uniting small churches. While equipping them for ministries. To plant more churches, And further building and strengthening up the body of Christ for the Evangelization of the Philippines of the Continent of Asia, of the Middle East and Beyond.</p></div><div class="item"><span class="t">OUR PHILOSOPHY</span><p>By His Grace, Our Jobs, For His Glory</p></div><h2>Core values</h2>${vals.map(v => `<div class="item vals"><span class="num">${v[0]}</span><div><span class="t">${esc(v[1])}</span><p>${esc(v[2])}</p></div></div>`).join('')}<h2>2027 goals</h2>${goals.map((x, i) => `<div class="item vals"><span class="num">${i + 1}</span><h2>${esc(x)}</h2></div>`).join('')}`));
      }
      if (p === '/news' || p.startsWith('/admin/news')) {
        if (handleNews({ p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, today, longDate, stamp, newsCheck, upcoming, latest, evHtml, anHtml, errPage }) || res.writableEnded) return;
      }
      if (p === '/check-in' || p === '/admin/attendance' || p === '/admin/attendance/update' || p === '/admin/services/add' || p === '/admin/services/qr') {
        if (await handleAttendance({ p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, csrfField, sha, randomToken, QRCode, when, longDate, clock, stamp })) return;
      }
      const back = errs => errPage(errs).replace('href="/request"', 'href="/admin/news"');
      const nid = v => /^\d+$/.test(v || '') ? Number(v) : -1;
      if (p === '/news') {
        if (!me) return go(res, '/login');
        if (me.role !== 'member') return go(res, '/admin');
        return send(res, 200, page('News', `${bar(me, '/news')}<h1>News</h1><h2>Schedule</h2>${upcoming(me.group_id, 100).map(evHtml).join('') || '<p>Nothing scheduled yet.</p>'}<h2>Announcements</h2>${latest(me.group_id, 100).map(anHtml).join('') || '<p>No announcements yet.</p>'}`));
      }
      if (p === '/admin/news' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'group_admin') return deny(res);
        const g = Q('select name from groups where id=?', me.group_id);
        const t = tabs(p, [['/admin', 'Requests'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']]);
        const msg = { saved: 'Saved.', deleted: 'Deleted.' }[u0.searchParams.get('msg')];
        const ans = A("select * from news where group_id=? and kind='announcement' order by id desc", me.group_id);
        const evs = A("select * from news where group_id=? and kind='event' order by event_date desc, event_time desc", me.group_id);
        const row = x => `<div class="card"><span>${esc(x.title)}<br><span class="muted">${x.kind === 'event' ? esc(longDate(x.event_date)) + (x.event_date < today() ? ' (past)' : '') : 'Posted ' + esc(stamp(x.created_at))}</span></span><a class="btn pad" href="/admin/news/edit?id=${x.id}">Edit</a></div>`;
        return send(res, 200, page('News', `${bar(me)}<h1>News</h1><p>${esc(g.name)}</p>${t}${msg ? `<p><strong>${msg}</strong></p>` : ''}<h2>Post an announcement</h2><form method="post" action="/admin/news/add"><input type="hidden" name="kind" value="announcement"><label>Title<input name="title" required maxlength="120"></label><label>Message<textarea name="body" required maxlength="2000"></textarea></label><button>Post</button></form><h2>Add to the schedule</h2><form method="post" action="/admin/news/add"><input type="hidden" name="kind" value="event"><label>Title<input name="title" required maxlength="120"></label><label>Date<input name="date" type="date" required></label><label>Time<input name="time" type="time"></label><label>Location<input name="place" maxlength="120"></label><label>Notes<textarea name="body" maxlength="1000"></textarea></label><button>Add</button></form><h2>Announcements</h2>${ans.map(row).join('') || '<p>None yet.</p>'}<h2>Schedule</h2>${evs.map(row).join('') || '<p>None yet.</p>'}`));
      }
      if (p === '/admin/attendance' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'group_admin') return deny(res);
        const g = Q('select name from groups where id=?', me.group_id);
        const t = tabs(p, [['/admin', 'Requests'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']]);
        const services = A("select id,name,service_date,service_time,venue,status from services where group_id=? order by service_date desc,service_time desc", me.group_id);
        const selectedId = /^\d+$/.test(u0.searchParams.get('service') || '') ? Number(u0.searchParams.get('service')) : (services[0] && services[0].id);
        const selected = selectedId && Q('select id,name,service_date,service_time,venue,status from services where id=? and group_id=?', selectedId, me.group_id);
        const serviceRows = services.map(s => `<div class="card service-card${selectedId === s.id ? ' selected' : ''}"><span><strong>${esc(s.name)}</strong><br><span class="service-date">${esc(longDate(s.service_date))}${clock(s.service_time) ? '<br>Time: ' + esc(clock(s.service_time)) : ''}</span>${s.venue ? `<br><span class="muted">Location: ${esc(s.venue)}</span>` : ''}<br><span class="status-badge status-${esc(s.status)}">${esc(s.status.toUpperCase())}</span></span><span class="row2"><a class="btn pad" href="/admin/attendance?service=${s.id}">View</a>${post1('/admin/services/qr', { id: s.id }, 'Generate code', '', me.csrf_token)}</span></div>`).join('');
        let dashboard = '', attendanceSearch = '';
        if (selected) {
          const members = A("select u.id,u.name,u.email,coalesce(a.status,'not yet') attendance_status,a.checked_in_at from users u left join attendance a on a.member_id=u.id and a.service_id=? where u.group_id=? and u.role='member' and u.status='approved' order by u.name", selected.id, me.group_id);
          const presentMembers = members.filter(member => member.attendance_status === 'present');
          const waitingMembers = members.filter(member => member.attendance_status !== 'present');
          const memberCard = (member, action, label) => `<div class="card attendance-member"><span><strong>${esc(member.name)}</strong><br><span class="muted">${esc(member.email)}</span><br><span class="status-badge status-${esc(member.attendance_status.replace(/\s+/g, '-'))}">${esc(member.attendance_status.toUpperCase())}</span>${member.checked_in_at ? ` <span class="muted">${esc(stamp(member.checked_in_at, true))}</span>` : ''}</span><form method="post" action="/admin/attendance/update"><input type="hidden" name="service" value="${selected.id}"><input type="hidden" name="member" value="${member.id}"><input type="hidden" name="status" value="${action}"><button class="ghost">${label}</button></form></div>`;
          const message = u0.searchParams.get('msg') === 'updated' ? '<div class="toast" role="status" aria-live="polite">Attendance updated successfully.</div>' : '';
          const attendancePercent = members.length ? Math.round((presentMembers.length / members.length) * 100) : 0;
          attendanceSearch = '<label class="attendance-search">Search members<input data-member-search="#attendance-list" type="search" placeholder="Search by name or email" autocomplete="off"></label>';
          dashboard = `<div class="attendance-summary"><div class="summary-header"><div><span class="t">ATTENDANCE OVERVIEW</span><h2>${esc(selected.name)}</h2>${when(selected.service_date, selected.service_time, selected.venue)}</div><span class="status-badge status-${esc(selected.status)}">${esc(selected.status.toUpperCase())}</span></div><div class="attendance-stats"><div class="stat"><span class="stat-label">Present</span><strong>${presentMembers.length}</strong></div><div class="stat"><span class="stat-label">Remaining</span><strong>${waitingMembers.length}</strong></div><div class="stat"><span class="stat-label">Attendance</span><strong>${attendancePercent}%</strong></div></div><div class="progress-track" role="progressbar" aria-label="Attendance percentage" aria-valuenow="${attendancePercent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${attendancePercent}%"></span></div></div>${message}<div id="attendance-list" class="attendance-list"><section class="attendance-section"><div class="section-heading"><h2>Not yet checked in</h2><span class="count-badge">${waitingMembers.length}</span></div>${waitingMembers.map(member => memberCard(member, 'present', 'Mark present')).join('') || '<p class="empty-state">Everyone is marked present.</p>'}</section><section class="attendance-section"><div class="section-heading"><h2>Present</h2><span class="count-badge present-count">${presentMembers.length}</span></div>${presentMembers.map(member => memberCard(member, 'absent', 'Mark absent')).join('') || '<p class="empty-state">No members marked present yet.</p>'}</section></div>`;
        }
        return send(res, 200, page('Attendance', `${bar(me)}<h1>Attendance</h1><p>${esc(g.name)}</p>${t}<h2>Create a service</h2><form method="post" action="/admin/services/add"><label>Service name<input name="name" required maxlength="120"></label><label>Date<input name="date" type="date" required></label><label>Time<input name="time" type="time"></label><label>Location<input name="venue" maxlength="160"></label><button>Create service</button></form><h2>Services</h2>${serviceRows || '<p class="empty-state">No services created yet.</p>'}${attendanceSearch}${dashboard}`));
      }
      if ((p === '/admin/attendance' || p === '/admin/schedule') && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'group_admin') return deny(res);
        const g = Q('select name from groups where id=?', me.group_id);
        const t = tabs(p, [['/admin', 'Requests'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']]);
        const title = p === '/admin/attendance' ? 'Attendance' : 'Schedule';
        const text = p === '/admin/attendance' ? 'Service creation, QR check-in, and attendance management will be added in Phase 2.' : 'Schedule management is currently available through the Announcements area and will be separated in a later step.';
        return send(res, 200, page(title, `${bar(me)}<h1>${title}</h1><p>${esc(g.name)}</p>${t}<div class="item"><span class="t">PHASE 1</span><p>${text}</p></div>`));
      }
      if (p === '/admin/services/add' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const name = (form.name || '').trim(), date = form.date || '', time = form.time || '', venue = (form.venue || '').trim();
        const errors = [];
        if (!name || name.length > 120) errors.push('Please enter a service name (up to 120 characters).');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) errors.push('Please choose a valid date.');
        if (time && !/^\d{2}:\d{2}$/.test(time)) errors.push('Please enter a valid time.');
        if (venue.length > 160) errors.push('The venue is too long.');
        if (errors.length) return send(res, 400, page('Check service details', `<h1>Please fix this</h1>${errors.map(error => `<p>${esc(error)}</p>`).join('')}<p><a href="/admin/attendance">Back</a></p>`));
        const id = Number(R('insert into services(group_id,name,service_date,service_time,venue,created_by) values(?,?,?,?,?,?)', me.group_id, name, date, time || null, venue || null, me.id).lastInsertRowid);
        log(me.id, 'service_created', `service ${id} group ${me.group_id}`);
        return go(res, '/admin/attendance');
      }
      if (p === '/admin/attendance/update' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const serviceId = /^\d+$/.test(form.service || '') ? Number(form.service) : -1;
        const memberId = /^\d+$/.test(form.member || '') ? Number(form.member) : -1;
        const status = form.status === 'present' ? 'present' : form.status === 'absent' ? 'absent' : null;
        if (!status) return send(res, 400, page('Check attendance change', '<h1>Invalid attendance status</h1><p><a href="/admin/attendance">Back</a></p>'));
        const service = Q('select id from services where id=? and group_id=?', serviceId, me.group_id);
        const member = Q("select id from users where id=? and group_id=? and role='member' and status='approved'", memberId, me.group_id);
        if (!service || !member) return send(res, 404, page('Not found', '<p>The service or member was not found in your group.</p>'));
        const existing = Q('select id from attendance where service_id=? and member_id=?', serviceId, memberId);
        if (existing) {
          R("update attendance set status=?,source='manual',manual_reason=null,changed_by=?,updated_at=current_timestamp where id=?", status, me.id, existing.id);
        } else {
          R("insert into attendance(service_id,member_id,status,source,changed_by) values(?,?,?,'manual',?)", serviceId, memberId, status, me.id);
        }
        log(me.id, 'attendance_manual_change', `service ${serviceId} member ${memberId} status ${status}`);
        return go(res, `/admin/attendance?service=${serviceId}&msg=updated#attendance-list`);
      }
      if (p === '/admin/services/qr' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const id = /^\d+$/.test(form.id || '') ? Number(form.id) : -1;
        const service = Q('select id,name,group_id,status from services where id=? and group_id=?', id, me.group_id);
        if (!service) return send(res, 404, page('Service not found', '<p>Service not found.</p>'));
        if (service.status !== 'scheduled') return send(res, 409, page('QR unavailable', `<div class="state-card"><span class="t">QR CODE UNAVAILABLE</span><h1>Service is ${esc(service.status)}</h1><p>QR codes can only be generated for scheduled services. Use the attendance dashboard for manual attendance if needed.</p><a class="btn" href="/admin/attendance">Back to attendance</a></div>`));
        const token = randomToken(), now = Date.now(), expires = now + 30 * 60 * 1000;
        R('update qr_tokens set revoked_at=? where service_id=? and revoked_at is null and expires_at>?', now, id, now);
        R('insert into qr_tokens(service_id,token_hash,created_at,expires_at) values(?,?,?,?)', id, sha(token), now, expires);
        log(me.id, 'qr_token_created', `service ${id}`);
        const publicOrigin = process.env.PUBLIC_URL || `http://${req.headers.host}`;
        const checkInUrl = `${publicOrigin}/check-in?service=${id}&token=${token}`;
        const qrImage = await QRCode.toDataURL(checkInUrl, { errorCorrectionLevel: 'M', margin: 2, width: 320 });
        return send(res, 200, page('Check-in code', `${bar(me)}<h1>Check-in code</h1><p>${esc(service.name)}</p><div class="item qr-card"><span class="t">VALID FOR 30 MINUTES</span><span class="qr-countdown" data-expires="${esc(expires)}">Checking expiry…</span><img class="qr" src="${qrImage}" alt="Check-in QR code for ${esc(service.name)}"><p class="muted">Members can scan this code from the Check in page. The code expires automatically after 30 minutes.</p></div><a class="btn" href="/admin/attendance">Back to attendance</a>`));
      }
      if (p === '/admin/news/add' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const kind = form.kind;
        if (kind !== 'announcement' && kind !== 'event') return send(res, 400, back(['Unknown type.']));
        const { errs, v } = newsCheck(kind, form);
        if (errs.length) return send(res, 400, back(errs));
        const id = Number(R('insert into news(group_id,kind,title,body,place,event_date,event_time,created_by) values(?,?,?,?,?,?,?,?)', me.group_id, kind, v.title, v.body, v.place, v.date, v.time, me.id).lastInsertRowid);
        log(me.id, 'news_created', `${kind} ${id}`);
        return go(res, '/admin/news?msg=saved');
      }
      if (p === '/admin/news/edit' && !post) {
        if (!me) return go(res, '/login');
        if (me.role !== 'group_admin') return deny(res);
        const n = Q('select * from news where id=? and group_id=?', nid(u0.searchParams.get('id')), me.group_id);
        if (!n) return send(res, 404, page('Not found', '<p>Not found.</p>'));
        const ev = n.kind === 'event';
        return send(res, 200, page('Edit', `${bar(me)}<h1>Edit ${ev ? 'schedule entry' : 'announcement'}</h1><form method="post" action="/admin/news/edit"><input type="hidden" name="id" value="${n.id}"><label>Title<input name="title" required maxlength="120" value="${esc(n.title)}"></label>${ev ? `<label>Date<input name="date" type="date" required value="${esc(n.event_date)}"></label><label>Time<input name="time" type="time" value="${esc(n.event_time)}"></label><label>Location<input name="place" maxlength="120" value="${esc(n.place)}"></label>` : ''}<label>${ev ? 'Notes' : 'Message'}<textarea name="body" maxlength="2000"${ev ? '' : ' required'}>${esc(n.body)}</textarea></label><button>Save</button></form><h2>Delete</h2><p>Deleting removes it for everyone in your group.</p>${post1('/admin/news/delete', { id: n.id }, 'Delete', 'danger', me.csrf_token)}<a class="btn" href="/admin/news">Cancel</a>`));
      }
      if (p === '/admin/news/edit' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const id = nid(form.id), n = Q('select * from news where id=? and group_id=?', id, me.group_id);
        if (!n) return send(res, 404, page('Not found', '<p>Not found.</p>'));
        const { errs, v } = newsCheck(n.kind, form);
        if (errs.length) return send(res, 400, back(errs));
        R('update news set title=?,body=?,place=?,event_date=?,event_time=?,updated_at=current_timestamp where id=? and group_id=?', v.title, v.body, v.place, v.date, v.time, id, me.group_id);
        log(me.id, 'news_edited', `${n.kind} ${id}`);
        return go(res, '/admin/news?msg=saved');
      }
      if (p === '/admin/news/delete' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const id = nid(form.id), n = Q('select kind from news where id=? and group_id=?', id, me.group_id);
        if (!n) return send(res, 404, page('Not found', '<p>Not found.</p>'));
        R('delete from news where id=? and group_id=?', id, me.group_id);
        log(me.id, 'news_deleted', `${n.kind} ${id}`);
        return go(res, '/admin/news?msg=deleted');
      }
      send(res, 404, page('Not found', '<div class="state-card error-state"><span class="t">PAGE NOT FOUND</span><h1>This page is unavailable</h1><p>The page may have moved or the link may be incorrect.</p><a class="btn" href="/">Return to portal</a></div>'));
    } catch (err) {
      console.error(err);
      send(res, 500, page('Error', '<p>Something went wrong.</p>'));
    }
  });
}

module.exports = { openDb, seed, createApp };

if (require.main === module) {
  const db = openDb(__dirname + '/data.db'); seed(db);
  const PORT = Number(process.env.PORT || 3000);
  const HOST = '0.0.0.0';
  const server = createApp(db);
  server.listen(PORT, HOST, () => console.log(`Server running on ${HOST}:${PORT}`));
}
