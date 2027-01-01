'use strict';
const http = require('http'), fs = require('fs');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
require('./config');
const { esc, page, bar, tabs, post1, uiIcon } = require('./views');
const { openDb, seed } = require('./db');
const net = require('net');
const { sha, hashPw, checkPw, randomToken, createAuth } = require('./auth');
const { createStorage } = require('./storage');
const { createCourseRepository } = require('./repositories/course-repository');
const { createNewsRoute } = require('./routes/news');
const { handleAccounts } = require('./routes/accounts');
const { handleCourse } = require('./routes/course');
const { handleAdmin } = require('./routes/admin');
const { createAttendanceRoute } = require('./routes/attendance');
const mailer = require('./lib/mailer');
const { openPostgres } = require('./pg-db');
const { handleHelp } = require('./routes/help');
const { handleInvites } = require('./routes/invites');

// Landscape award layout. Positions are fixed so the certificate is always one page.
function resolveCertificate(doc, member, reference, completedOn) {
  const navy = '#10233D', gold = '#B08D24', grey = '#4A5260';
  const { width, height } = doc.page;
  const centered = (text, y, size, color, font = 'Times-Roman', options = {}) => doc.font(font).fontSize(size).fillColor(color).text(text, 0, y, { width, align: 'center', lineBreak: false, ...options });

  doc.rect(0, 0, width, height).fill('#FFFDF6');
  doc.lineWidth(10).rect(22, 22, width - 44, height - 44).stroke(navy);
  doc.lineWidth(2).rect(36, 36, width - 72, height - 72).stroke(gold);
  doc.lineWidth(.75).rect(43, 43, width - 86, height - 86).stroke(gold);
  for (const [x, y] of [[36, 36], [width - 36, 36], [36, height - 36], [width - 36, height - 36]]) doc.polygon([x, y - 12], [x + 12, y], [x, y + 12], [x - 12, y]).fill(gold);

  const logo = __dirname + '/acts_logo.png';
  if (fs.existsSync(logo)) doc.image(logo, width / 2 - 35, 58, { fit: [70, 70], align: 'center' });
  centered('ALLIANCE OF CHRISTIAN TEAMS IN SAUDI ARABIA', 138, 11, gold, 'Times-Bold', { characterSpacing: 2 });
  centered('Certificate of Completion', 164, 40, navy, 'Times-Bold');
  centered('This certificate is proudly presented to', 228, 15, grey, 'Times-Italic');

  let size = 38;
  doc.font('Times-BoldItalic');
  while (size > 18 && doc.fontSize(size).widthOfString(member.name) > width - 160) size -= 1;
  centered(member.name, 258 + (38 - size) / 2, size, navy, 'Times-BoldItalic');
  doc.lineWidth(1.5).moveTo(180, 310).lineTo(width - 180, 310).stroke(gold);

  centered('for faithfully completing all 22 sessions of the', 328, 14, grey);
  centered('A.C.T.S. Online Christian Leadership Course', 350, 22, navy, 'Times-Bold');
  centered('By His Grace, Our Jobs, For His Glory', 384, 12, gold, 'Times-Italic');

  const column = (x, value, label) => {
    doc.font('Times-Roman').fontSize(13).fillColor(navy).text(value, x, 452, { width: 200, align: 'center', lineBreak: false });
    doc.lineWidth(1).moveTo(x, 472).lineTo(x + 200, 472).stroke(navy);
    doc.fontSize(11).fillColor(grey).text(label, x, 479, { width: 200, align: 'center', lineBreak: false });
  };
  column(90, completedOn, 'Date of completion');
  column(width - 290, '', 'Main Administrator');

  const sx = width / 2, sy = 458;
  doc.polygon([sx - 22, sy + 20], [sx - 34, sy + 68], [sx - 18, sy + 58], [sx - 8, sy + 72], [sx - 2, sy + 28]).fill(navy);
  doc.polygon([sx + 22, sy + 20], [sx + 34, sy + 68], [sx + 18, sy + 58], [sx + 8, sy + 72], [sx + 2, sy + 28]).fill(navy);
  doc.circle(sx, sy, 37).fill(gold);
  doc.lineWidth(1.5).circle(sx, sy, 31).stroke('#FFFDF6');
  doc.font('Times-Bold').fontSize(20).fillColor('#FFFDF6').text('22', sx - 30, sy - 16, { width: 60, align: 'center', lineBreak: false });
  doc.fontSize(7).text('SESSIONS', sx - 30, sy + 8, { width: 60, align: 'center', lineBreak: false });

  centered(`Certificate reference: ${reference}`, 535, 9, grey);
  doc.end();
}

function createApp(db, { sendMail = mailer.sendMail } = {}) {
  const Q = (s, ...a) => db.prepare(s).get(...a);
  const A = (s, ...a) => db.prepare(s).all(...a);
  const R = (s, ...a) => db.prepare(s).run(...a);
  const auth = createAuth(db, Q);
  const storage = createStorage(undefined, { forceLocal: process.env.VIDEO_STORAGE !== 'supabase' });
  const courseRepo = createCourseRepository(db);
  const handleNews = createNewsRoute();
  const handleAttendance = createAttendanceRoute();
  const hits = new Map();
  const overLimit = (key, max, windowMs) => { const now = Date.now(); let entry = hits.get(key); if (!entry || entry.until <= now) hits.set(key, entry = { n: 0, until: now + windowMs }); return ++entry.n > max; };
  // X-Forwarded-For can be faked by the visitor. On Render, Cloudflare overwrites
  // CF-Connecting-IP, so only that header is trusted, and only in production.
  const clientIp = req => {
    const edge = String(req.headers['cf-connecting-ip'] || '');
    return process.env.NODE_ENV === 'production' && net.isIP(edge) ? edge : req.socket.remoteAddress;
  };
  const tooMany = res => send(res, 429, page('Too many attempts', '<p>Too many attempts. Please try again later.</p>'));
  const log = (uid, a, d) => R('insert into audit(user_id,action,detail) values(?,?,?)', uid ?? null, a, d ?? '');
  const csrfField = token => `<input type="hidden" name="_csrf" value="${esc(token || '')}">`;
  const send = (res, code, body, h = {}) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:", ...h }); res.end(body); };
  const go = (res, to, h = {}) => send(res, 303, '', { Location: to, ...h });
  const readBody = req => new Promise((ok, no) => { let d = ''; req.on('data', c => { d += c; if (d.length > 10000) { no(new Error('too big')); req.destroy(); } }); req.on('end', () => ok(Object.fromEntries(new URLSearchParams(d)))); });
  const deny = res => send(res, 403, page('Not allowed', '<div class="state-card error-state"><span class="t">ACCESS RESTRICTED</span><h1>Not allowed</h1><p>You do not have permission to access this page or perform this action.</p><a class="btn" href="/">Return to portal</a></div>'));
  const dup = '<h1>One account per email</h1><p>This email already has an account or request. Each email can be used for only one account and one group.</p><p><a href="/login">Log in instead</a></p>';
  const adminSignup = '<h1>Administrator account</h1><p>This email belongs to an administrator account. Group administrators and main administrators do not need to sign up as members.</p><p><a href="/login">Log in instead</a></p>';
  const check = async (name, e, pw, g) => {
    const errs = [];
    if (!name || name.length > 100) errs.push('Please enter a full name.');
    if (e.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) errs.push('Please enter a full email address like name@example.com.');
    if (pw.length < 12) errs.push('The password needs 12 or more characters.');
    if (!/^\d+$/.test(g) || !(await Q('select id from groups where id=?', Number(g)))) errs.push('Please choose a group.');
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
  const when = (date, time, place) => `<div class="meta-list"><span class="meta-row">${uiIcon('calendar')}<span>${esc(longDate(date))}</span></span>${clock(time) ? `<span class="meta-row">${uiIcon('clock')}<span>${esc(clock(time))}</span></span>` : ''}${place ? `<span class="meta-row">${uiIcon('pin')}<span>${esc(place)}</span></span>` : ''}</div>`;
  const dateTile = d => { const date = new Date(d + 'T00:00:00Z'); if (Number.isNaN(date.getTime())) return ''; return `<span class="date-tile" aria-hidden="true"><b>${date.getUTCDate()}</b>${date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}</span>`; };
  const upcoming = (gid, n) => A("select * from news where group_id=? and kind='event' and event_date>=? order by event_date,event_time limit ?", gid, today(), n);
  const latest = (gid, n) => A("select * from news where group_id=? and kind='announcement' order by id desc limit ?", gid, n);
  const evHtml = e => `<article class="event news-event">${dateTile(e.event_date)}<div class="news-card-content"><h3>${esc(e.title)}</h3><div class="news-event-details"><div class="news-meta" aria-label="Date">${uiIcon('calendar', 'news-meta-icon')}<span class="sr-only">Date</span><span class="news-meta-value">${esc(longDate(e.event_date))}</span></div>${clock(e.event_time) ? `<div class="news-meta" aria-label="Time">${uiIcon('clock', 'news-meta-icon')}<span class="sr-only">Time</span><span class="news-meta-value">${esc(clock(e.event_time))}</span></div>` : ''}${e.place ? `<div class="news-meta" aria-label="Location">${uiIcon('pin', 'news-meta-icon')}<span class="sr-only">Location</span><span class="news-meta-value">${esc(e.place)}</span></div>` : ''}</div>${e.body ? `<p class="pre news-event-notes">${esc(e.body)}</p>` : ''}</div></article>`;
  const anHtml = a => `<article class="announcement-card news-announcement"><span class="news-card-kicker">Group Announcement</span><h3>${esc(a.title)}</h3><p class="muted news-posted metadata-line">${uiIcon('calendar')}<span>Posted ${esc(stamp(a.created_at))}</span></p><p class="pre news-announcement-body">${esc(a.body)}</p><p class="metadata-line news-audience">${uiIcon('users')}<span>For members of your group</span></p></article>`;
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
      if (p === '/theme.js') { res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=86400' }); return res.end(fs.readFileSync(__dirname + '/public/theme.js')); }
      if (p === '/app.js') { res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=86400' }); return res.end(fs.readFileSync(__dirname + '/public/app.js')); }
      if (p === '/acts_logo.png') {
        // The logo names the organization, so signed-out visitors do not get it.
        if (!(await auth.currentUser(req))) { res.writeHead(404, { 'Cache-Control': 'no-store' }); return res.end(); }
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' }); return res.end(fs.readFileSync(__dirname + '/acts_logo.png'));
      }
      if (post) { const o = req.headers.origin; if (o && new URL(o).host !== req.headers.host) return deny(res); }
      const me = (await auth.currentUser(req)), form = post ? await readBody(req) : {};
      if (me) me.csrf_token = (await auth.csrfToken(req));
      if (post && me && !(await auth.validCsrf(req, form._csrf))) return deny(res);

      if (p === '/') return go(res, me ? (me.role === 'member' ? '/home' : '/admin') : '/login');

      const ctx = { p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, csrfField, randomToken, sha, hashPw, checkPw, auth, storage, courseRepo, overLimit, clientIp, tooMany, check, errPage, dup, adminSignup, today, stamp, upcoming, latest, when, fs, PDFDocument, QRCode, resolveCertificate, sendMail };
      for (const handle of [handleHelp, handleInvites, handleAccounts, handleCourse, handleAdmin]) {
        if (await handle(ctx) !== false) return;
      }

      if (p === '/check-in' || p === '/admin/attendance' || p === '/admin/attendance/update' || p === '/admin/services/add' || p === '/admin/services/qr' || p === '/admin/services/complete') {
        if (await handleAttendance({ p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, csrfField, sha, randomToken, QRCode, when, longDate, clock, stamp, today }) || res.writableEnded) return;
      }
      if (p === '/about') {
        if (!me) return go(res, '/login');
        const vals = [['A', "ALIGN WITH GOD'S WORD", 'We uphold the Bible as the final authority for our faith, teaching, character, and ministry.'], ['C', 'CONNECT IN CHRISTLIKE UNITY', 'We pursue love, fellowship, humility, and cooperation, serving together as one body in Christ.'], ['T', 'TRAIN TO EQUIP FAITHFUL DISCIPLES', 'We strengthen churches, develop servant leaders, and equip every believer for spiritual growth and disciple-making.'], ['S', 'SEND TO PROCLAIM AND MULTIPLY', 'We empower every believer through the Holy Spirit to proclaim the Gospel, make disciples, and multiply faithful witnesses throughout the nations.']];
        const goals = ['Open Communication and Accountability', 'Leadership Journey', 'Discipleship Journey'];
        return send(res, 200, page('About', `${bar(me, '/about')}<h1>About us</h1><section class="about-hero"><img src="/acts_logo.png" alt="A.C.T.S. logo" width="84" height="84"><p>Our philosophy</p><h2>By His Grace, Our Jobs, For His Glory</h2><nav class="acts-letters" aria-label="Jump to a core value">${vals.map(v => `<a href="#value-${v[0]}"><b aria-hidden="true">${v[0]}</b><span>${esc(String(v[1]).split(' ')[0].toLowerCase())}</span></a>`).join('')}</nav><p class="acts-hint">Tap a letter to see our core value</p></section><section class="about-card"><span class="about-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z"/></svg></span><h2>Vision</h2><p>The Alliance of Christian Teams in Saudi Arabia, otherwise known as A.C.T.S. sending out armies of missionaries to reach the unreached in the Middle East, and in the Continent of Asia, especially in the Philippines and Beyond for the Lord Jesus Christ, as the waters cover the sea.</p></section><section class="about-card"><span class="about-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg></span><h2>Mission</h2><p>Uniting small churches. While equipping them for ministries. To plant more churches, And further building and strengthening up the body of Christ for the Evangelization of the Philippines of the Continent of Asia, of the Middle East and Beyond.</p></section><h2 class="about-title">Core values</h2><ol class="about-values">${vals.map(v => `<li id="value-${v[0]}"><span class="letter" aria-hidden="true">${v[0]}</span><h3>${esc(v[1])}</h3><p>${esc(v[2])}</p></li>`).join('')}</ol><h2 class="about-title">2027 goals</h2><ol class="about-goals">${goals.map((x, i) => `<li><span aria-hidden="true">${i + 1}</span><strong>${esc(x)}</strong></li>`).join('')}</ol>`));
      }
      if (p === '/news' || p === '/admin/schedule' || p.startsWith('/admin/news')) {
        if ((await handleNews({ p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, today, longDate, stamp, newsCheck, upcoming, latest, evHtml, anHtml, errPage, when })) || res.writableEnded) return;
      }
      send(res, 404, page('Not found', '<div class="state-card error-state"><span class="t">PAGE NOT FOUND</span><h1>This page is unavailable</h1><p>The page may have moved or the link may be incorrect.</p><a class="btn" href="/">Return to portal</a></div>'));
    } catch (err) {
      console.error(err);
      send(res, 500, page('Error', '<p>Something went wrong.</p>'));
    }
  });
}

module.exports = { openDb, seed, createApp };

async function start() {
  // Postgres is opt-in, so local work keeps using the SQLite file.
  const db = process.env.DB_PROVIDER === 'postgres' ? await openPostgres(process.env.DATABASE_URL) : openDb(__dirname + '/data.db');
  await seed(db);
  const PORT = Number(process.env.PORT || 3000);
  const HOST = '0.0.0.0';
  createApp(db).listen(PORT, HOST, () => console.log(`Server running on ${HOST}:${PORT} using ${db.kind || 'sqlite'}`));
}

if (require.main === module) {
  start().catch(error => { console.error('Could not start:', error.message); process.exit(1); });
}
