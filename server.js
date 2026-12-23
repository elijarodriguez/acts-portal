'use strict';
const http = require('http'), crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPw = pw => { const s = crypto.randomBytes(16); return s.toString('hex') + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
const checkPw = (pw, st) => { const [s, h] = st.split(':'); return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex')); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = 'body{margin:0;background:#0B1626;color:#F2EEE3;font-family:system-ui,sans-serif;line-height:1.45}header.brand{display:flex;align-items:center;gap:12px;padding:16px 24px;border-bottom:1px solid #6B6244;background:#070E19}.mark{width:44px;height:44px;border:1.5px solid #D3BA68;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#D3BA68;font-size:22px;flex:none}.bn{font-family:Georgia,serif;font-size:22px;letter-spacing:2px}.bs{font-size:10px;letter-spacing:1px;color:#D3BA68;font-weight:700}main{max-width:520px;margin:0 auto;padding:24px 24px 96px;display:flex;flex-direction:column;gap:14px}h1,h2{font-family:Georgia,serif;margin:0}h1{font-size:26px}h2{font-size:17px}p{margin:0;color:#B9C2CE}label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:14px}input,select,textarea{min-height:46px;box-sizing:border-box;font-size:16px;padding:0 12px;border:1px solid #6F7F94;border-radius:10px;background:#12233A;color:#F2EEE3;font-family:inherit;color-scheme:dark}textarea{min-height:90px;padding:10px}button{min-height:46px;padding:0 18px;border:0;border-radius:10px;background:#D3BA68;color:#0B1626;font-size:16px;font-weight:700;cursor:pointer}button.ghost{background:transparent;color:#D3BA68;border:1px solid #D3BA68}a{color:#D3BA68}form{display:flex;flex-direction:column;gap:12px}.btn{display:flex;align-items:center;justify-content:center;min-height:46px;box-sizing:border-box;border:1px solid #D3BA68;border-radius:10px;color:#D3BA68;font-weight:700;text-decoration:none;background:transparent}.pad{padding:0 16px}.card,.item{background:#12233A;border:1px solid #6B6244;border-radius:12px;padding:14px}.card{display:flex;justify-content:space-between;align-items:center;gap:10px}.card form{flex-direction:row}.item h2{margin:0 0 4px;font-size:16px}.item p{margin:4px 0;color:#F2EEE3}.t{font-size:12px;color:#D3BA68;font-weight:700;letter-spacing:1px}.muted{color:#B9C2CE;font-size:14px}.pre{white-space:pre-wrap}.row2{display:flex;gap:6px}.bar{display:flex;justify-content:space-between;align-items:center}.bar form{flex-direction:row}.nav{position:fixed;left:0;right:0;bottom:0;display:flex;justify-content:space-around;background:#070E19;border-top:1px solid #6B6244;padding:6px 0}.nav a{padding:12px 18px;text-decoration:none;color:#B9C2CE;font-weight:600}.nav a.on{color:#D3BA68}.tabs{display:flex;gap:6px;flex-wrap:wrap}.tabs a,.tabs strong{padding:8px 14px;border-radius:8px;text-decoration:none}.tabs a{border:1px solid #6B6244}.tabs strong{background:#D3BA68;color:#0B1626}.vals{display:flex;gap:12px;align-items:flex-start}.num{width:30px;height:30px;border:1.5px solid #D3BA68;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#D3BA68;font-family:Georgia,serif;flex:none}@media(min-width:900px){body:has(.tabs) main{max-width:720px;margin-left:240px;padding-bottom:40px}body:has(.tabs) .tabs{position:fixed;left:0;top:77px;bottom:0;width:200px;flex-direction:column;flex-wrap:nowrap;justify-content:flex-start;background:#070E19;padding:20px 14px;border-right:1px solid #6B6244}body:has(.tabs) .tabs a,body:has(.tabs) .tabs strong{display:block}}';

function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    create table if not exists groups(id integer primary key, name text unique);
    create table if not exists users(id integer primary key, name text, email text unique, pw text, group_id integer, role text default 'member', status text default 'pending');
    create table if not exists sessions(token text primary key, user_id integer, expires integer);
    create table if not exists audit(id integer primary key, at text default current_timestamp, user_id integer, action text, detail text);
    create table if not exists news(id integer primary key, group_id integer not null, kind text, title text, body text, place text, event_date text, event_time text, created_by integer, created_at text default current_timestamp, updated_at text);
    create trigger if not exists audit_no_update before update on audit begin select raise(abort, 'audit log is append-only'); end;
    create trigger if not exists audit_no_delete before delete on audit begin select raise(abort, 'audit log is append-only'); end;`);
  return db;
}

// Dummy local accounts only. Never use these passwords anywhere real.
function seed(db) {
  if (db.prepare('select count(*) n from groups').get().n) return;
  const g = db.prepare('insert into groups(name) values(?)');
  const u = db.prepare("insert into users(name,email,pw,group_id,role,status) values(?,?,?,?,?,'approved')");
  const pw = hashPw('Local-pass-123');
  u.run('Main Admin', 'main@example.local', pw, null, 'main_admin');
  for (const i of [1, 2, 3]) {
    const id = Number(g.run('Group ' + i).lastInsertRowid);
    u.run('Admin ' + i, `admin${i}@example.local`, pw, id, 'group_admin');
  }
}

function createApp(db) {
  const fails = new Map();
  const Q = (s, ...a) => db.prepare(s).get(...a);
  const A = (s, ...a) => db.prepare(s).all(...a);
  const R = (s, ...a) => db.prepare(s).run(...a);
  const log = (uid, a, d) => R('insert into audit(user_id,action,detail) values(?,?,?)', uid ?? null, a, d ?? '');
  const page = (t, b) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(t)}</title><link rel="stylesheet" href="/style.css"></head><body><header class="brand"><div class="mark">&#10013;</div><div><div class="bn">A.C.T.S.</div><div class="bs">ALLIANCE OF CHRISTIAN TEAMS IN SAUDI ARABIA</div></div></header><main>${b}</main></body></html>`;
  const send = (res, code, body, h = {}) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'self'", ...h }); res.end(body); };
  const go = (res, to, h = {}) => send(res, 303, '', { Location: to, ...h });
  const readBody = req => new Promise((ok, no) => { let d = ''; req.on('data', c => { d += c; if (d.length > 10000) { no(new Error('too big')); req.destroy(); } }); req.on('end', () => ok(Object.fromEntries(new URLSearchParams(d)))); });
  const who = req => {
    const m = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
    if (!m) return null;
    return Q("select u.* from sessions s join users u on u.id=s.user_id where s.token=? and s.expires>? and u.status='approved'", sha(m[1]), Date.now());
  };
  const bar = (u, cur) => `<div class="bar"><strong>${esc(u.name)}</strong><form method="post" action="/logout"><button class="ghost">Log out</button></form></div>${u.role === 'member' ? `<nav class="nav">${[['/home', 'Home'], ['/news', 'News'], ['/about', 'About']].map(([h, t]) => `<a href="${h}"${h === cur ? ' class="on"' : ''}>${t}</a>`).join('')}</nav>` : ''}`;
  const deny = res => send(res, 403, page('Not allowed', '<p>Not allowed.</p>'));
  const tabs = (cur, items) => `<nav class="tabs">${items.map(([h, t]) => h === cur ? `<strong>${t}</strong>` : `<a href="${h}">${t}</a>`).join('')}</nav>`;
  const post1 = (action, fields, label, cls = '') => `<form method="post" action="${action}">${Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('')}<button class="${cls}">${label}</button></form>`;
  const dup = '<h1>Already registered</h1><p>An account or request with this email already exists. Try logging in, or use a different email.</p><p><a href="/login">Log in</a></p>';
  const check = (name, e, pw, g) => {
    const errs = [];
    if (!name || name.length > 100) errs.push('Please enter a full name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) errs.push('Please enter a full email address like name@example.com.');
    if (pw.length < 12) errs.push('The password needs 12 or more characters.');
    if (!/^\d+$/.test(g) || !Q('select id from groups where id=?', Number(g))) errs.push('Please choose a group.');
    return errs;
  };
  const errPage = errs => page('Check your details', `<h1>Please fix this</h1>${errs.map(x => `<p>${esc(x)}</p>`).join('')}<p><a href="/request">Back</a></p>`);

  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const upcoming = (gid, n) => A("select * from news where group_id=? and kind='event' and event_date>=? order by event_date,event_time limit ?", gid, today(), n);
  const latest = (gid, n) => A("select * from news where group_id=? and kind='announcement' order by id desc limit ?", gid, n);
  const evHtml = e => `<div class="item"><span class="t">SCHEDULE</span><h2>${esc(e.title)}</h2><p class="muted">${esc(e.event_date)}${e.event_time ? ' at ' + esc(e.event_time) : ''}${e.place ? ' · ' + esc(e.place) : ''}</p>${e.body ? `<p class="pre">${esc(e.body)}</p>` : ''}</div>`;
  const anHtml = a => `<div class="item"><span class="t">ANNOUNCEMENT</span><h2>${esc(a.title)}</h2><p class="pre">${esc(a.body)}</p><p class="muted">${esc(String(a.created_at).slice(0, 10))}</p></div>`;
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
      if (p === '/style.css') { res.writeHead(200, { 'Content-Type': 'text/css' }); return res.end(CSS); }
      if (post) { const o = req.headers.origin; if (o && new URL(o).host !== req.headers.host) return deny(res); }
      const me = who(req), form = post ? await readBody(req) : {};

      if (p === '/') return go(res, me ? (me.role === 'member' ? '/home' : '/admin') : '/login');

      if (p === '/request' && !post) {
        const opts = A('select * from groups').map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
        return send(res, 200, page('Request account', `<h1>Request an account</h1><p>A group administrator must approve you before you can log in.</p><form method="post"><label>Full name<input name="name" required maxlength="100"></label><label>Email<input name="email" type="email" required maxlength="200"></label><label>Password (12 or more characters)<input name="password" type="password" minlength="12" required></label><label>Your group<select name="group" required>${opts}</select></label><button>Send request</button></form><p><a href="/login">Log in</a></p>`));
      }
      if (p === '/request' && post) {
        const name = (form.name || '').trim(), e = (form.email || '').trim().toLowerCase(), pw = form.password || '', g = form.group || '';
        const errs = check(name, e, pw, g);
        if (errs.length) return send(res, 400, errPage(errs));
        const old = Q('select id,role,status from users where email=?', e);
        if (old && !(old.role === 'member' && (old.status === 'removed' || old.status === 'rejected'))) return send(res, 409, page('Already registered', dup));
        if (old) {
          R("update users set name=?,pw=?,group_id=?,status='pending' where id=?", name, hashPw(pw), Number(g), old.id);
          R('delete from sessions where user_id=?', old.id);
          log(old.id, 'account_requested_again', 'group ' + g);
        } else {
          const id = Number(R('insert into users(name,email,pw,group_id) values(?,?,?,?)', name, e, hashPw(pw), Number(g)).lastInsertRowid);
          log(id, 'account_requested', 'group ' + g);
        }
        return send(res, 200, page('Request sent', '<h1>Request sent</h1><p>A group administrator will review it. You can log in once approved.</p>'));
      }

      if (p === '/login' && !post)
        return send(res, 200, page('Log in', '<h1>Log in</h1><form method="post"><label>Email<input name="email" type="email" required></label><label>Password<input name="password" type="password" required></label><button>Log in</button></form><p>New here? New members need approval from their group admin.</p><a class="btn" href="/request">Sign up</a>'));
      if (p === '/login' && post) {
        const e = (form.email || '').trim().toLowerCase(), key = e + '|' + req.socket.remoteAddress;
        const f = fails.get(key) || { n: 0, until: 0 };
        if (f.until > Date.now()) return send(res, 429, page('Too many attempts', '<p>Too many attempts. Please try again in a few minutes.</p>'));
        const u = Q('select * from users where email=?', e);
        if (!(u && checkPw(form.password || '', u.pw))) {
          f.n++; if (f.n >= 5) { f.until = Date.now() + 300000; f.n = 0; }
          fails.set(key, f); log(u && u.id, 'login_failed', e);
          return send(res, 401, page('Log in', '<p>Wrong email or password.</p><p><a href="/login">Try again</a></p>'));
        }
        if (u.status === 'pending') return send(res, 403, page('Waiting', '<p>Your account is waiting for approval.</p>'));
        if (u.status !== 'approved') return send(res, 403, page('Not active', '<p>This account is not active. Please contact your group admin.</p>'));
        fails.delete(key);
        const t = crypto.randomBytes(32).toString('hex');
        R('insert into sessions values(?,?,?)', sha(t), u.id, Date.now() + 8 * 3600e3);
        log(u.id, 'login', '');
        return go(res, '/', { 'Set-Cookie': `sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}` });
      }
      if (p === '/logout' && post) {
        const m = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
        if (m) R('delete from sessions where token=?', sha(m[1]));
        if (me) log(me.id, 'logout', '');
        return go(res, '/login', { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
      }

      if (p === '/home') {
        if (!me) return go(res, '/login');
        if (me.role !== 'member') return go(res, '/admin');
        const g = Q('select name from groups where id=?', me.group_id);
        return send(res, 200, page('Home', `${bar(me, '/home')}<h1>Welcome back</h1><p>${esc(g && g.name)}</p><h2>Coming up</h2>${upcoming(me.group_id, 3).map(evHtml).join('') || '<p>Nothing scheduled yet.</p>'}<h2>Announcements</h2>${latest(me.group_id, 3).map(anHtml).join('') || '<p>No announcements yet.</p>'}<a class="btn" href="/news">See all news</a><div class="item"><span class="t">OUR PHILOSOPHY</span><h2>By His Grace, Our Jobs, For His Glory</h2></div>`));
      }

      if (p === '/admin' || p === '/admin/members') {
        if (!me) return go(res, '/login');
        const msg = { added: 'Group admin added.', removed: 'Member removed.' }[u0.searchParams.get('msg')];
        const note = msg ? `<p><strong>${msg}</strong></p>` : '';
        if (me.role === 'group_admin') {
          const g = Q('select name from groups where id=?', me.group_id);
          const t = tabs(p, [['/admin', 'Requests'], ['/admin/members', 'Members'], ['/admin/news', 'News']]);
          if (p === '/admin/members') {
            const rows = A("select id,name,email from users where group_id=? and status='approved' and role='member' order by name", me.group_id);
            return send(res, 200, page('Members', `${bar(me)}<h1>Members</h1><p>${esc(g.name)}</p>${t}${note}${rows.map(r => `<div class="card"><span>${esc(r.name)}<br>${esc(r.email)}</span><a class="btn pad" href="/admin/remove?id=${r.id}">Remove</a></div>`).join('') || '<p>No members yet.</p>'}`));
          }
          const rows = A("select id,name,email from users where group_id=? and status='pending' and role='member'", me.group_id);
          const btn = (id, d, tx) => post1('/admin/decide', { id, decision: d }, tx, d === 'reject' ? 'ghost' : '');
          return send(res, 200, page('Requests', `${bar(me)}<h1>Pending requests</h1><p>${esc(g.name)}</p>${t}${note}${rows.map(r => `<div class="card"><span>${esc(r.name)}<br>${esc(r.email)}</span><span class="row2">${btn(r.id, 'approve', 'Approve')}${btn(r.id, 'reject', 'Reject')}</span></div>`).join('') || '<p>No pending requests.</p>'}`));
        }
        if (me.role === 'main_admin' && p === '/admin') {
          const rows = A("select g.name, (select count(*) from users where group_id=g.id and role='member' and status='approved') a, (select count(*) from users where group_id=g.id and status='pending') p, (select count(*) from news where group_id=g.id) n from groups g");
          const admins = A("select u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='group_admin' and u.status='approved' order by g.name,u.name");
          const opts = A('select * from groups').map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
          return send(res, 200, page('All groups', `${bar(me)}<h1>All groups</h1>${tabs('/admin', [['/admin', 'Overview']])}${note}${rows.map(r => `<div class="card"><span>${esc(r.name)}</span><span>${r.a} members, ${r.p} waiting, ${r.n} posts</span></div>`).join('')}<h2>Group admins</h2>${admins.map(a => `<div class="card"><span>${esc(a.name)}<br>${esc(a.email)}</span><span>${esc(a.gname)}</span></div>`).join('')}<h2>Add a group admin</h2><form method="post" action="/admin/add-admin"><label>Full name<input name="name" required maxlength="100"></label><label>Email<input name="email" type="email" required maxlength="200"></label><label>Password (12 or more characters)<input name="password" type="password" minlength="12" required></label><label>Group<select name="group" required>${opts}</select></label><button>Add group admin</button></form>`));
        }
        return deny(res);
      }
      if (p === '/admin/decide' && post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const st = form.decision === 'approve' ? 'approved' : form.decision === 'reject' ? 'rejected' : null;
        const id = /^\d+$/.test(form.id || '') ? Number(form.id) : -1;
        const r = st && R("update users set status=? where id=? and group_id=? and role='member' and status='pending'", st, id, me.group_id);
        if (!r || !r.changes) return send(res, 404, page('Not found', '<p>Request not found.</p>'));
        log(me.id, 'request_' + st, 'user ' + id);
        return go(res, '/admin');
      }
      if (p === '/admin/remove' && !post) {
        if (!me || me.role !== 'group_admin') return deny(res);
        const q = u0.searchParams.get('id') || '', id = /^\d+$/.test(q) ? Number(q) : -1;
        const m = Q("select id,name from users where id=? and group_id=? and role='member' and status='approved'", id, me.group_id);
        if (!m) return send(res, 404, page('Not found', '<p>Member not found.</p>'));
        return send(res, 200, page('Remove member', `${bar(me)}<h1>Remove ${esc(m.name)}?</h1><p>This ends their access right away. They will no longer be able to log in.</p>${post1('/admin/remove', { id: m.id }, 'Remove member')}<a class="btn" href="/admin/members">Cancel</a>`));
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
        const name = (form.name || '').trim(), e = (form.email || '').trim().toLowerCase(), pw = form.password || '', g = form.group || '';
        const errs = check(name, e, pw, g);
        if (errs.length) return send(res, 400, errPage(errs).replace('href="/request"', 'href="/admin"'));
        if (Q('select id from users where email=?', e)) return send(res, 409, page('Already registered', dup));
        const id = Number(R("insert into users(name,email,pw,group_id,role,status) values(?,?,?,?,'group_admin','approved')", name, e, hashPw(pw), Number(g)).lastInsertRowid);
        log(me.id, 'group_admin_added', `user ${id} group ${g}`);
        return go(res, '/admin?msg=added');
      }
      if (p === '/about') {
        if (!me) return go(res, '/login');
        const vals = [['A', "ALIGN WITH GOD'S WORD", 'We uphold the Bible as the final authority for our faith, teaching, character, and ministry.'], ['C', 'CONNECT IN CHRISTLIKE UNITY', 'We pursue love, fellowship, humility, and cooperation, serving together as one body in Christ.'], ['T', 'TRAIN TO EQUIP FAITHFUL DISCIPLES', 'We strengthen churches, develop servant leaders, and equip every believer for spiritual growth and disciple-making.'], ['S', 'SEND TO PROCLAIM AND MULTIPLY', 'We empower every believer through the Holy Spirit to proclaim the Gospel, make disciples, and multiply faithful witnesses throughout the nations.']];
        const goals = ['Open Communication and Accountability', 'Leadership Journey', 'Discipleship Journey'];
        return send(res, 200, page('About', `${bar(me, '/about')}<h1>About A.C.T.S.</h1><div class="item"><span class="t">VISION</span><p>The Alliance of Christian Teams in Saudi Arabia, otherwise known as A.C.T.S. sending out armies of missionaries to reach the unreached in the Middle East, and in the Continent of Asia, especially in the Philippines and Beyond for the Lord Jesus Christ, as the waters cover the sea.</p></div><div class="item"><span class="t">MISSION</span><p>Uniting small churches. While equipping them for ministries. To plant more churches, And further building and strengthening up the body of Christ for the Evangelization of the Philippines of the Continent of Asia, of the Middle East and Beyond.</p></div><div class="item"><span class="t">OUR PHILOSOPHY</span><p>By His Grace, Our Jobs, For His Glory</p></div><h2>Core values</h2>${vals.map(v => `<div class="item vals"><span class="num">${v[0]}</span><div><span class="t">${esc(v[1])}</span><p>${esc(v[2])}</p></div></div>`).join('')}<h2>2027 goals</h2>${goals.map((x, i) => `<div class="item vals"><span class="num">${i + 1}</span><h2>${esc(x)}</h2></div>`).join('')}`));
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
        const t = tabs(p, [['/admin', 'Requests'], ['/admin/members', 'Members'], ['/admin/news', 'News']]);
        const msg = { saved: 'Saved.', deleted: 'Deleted.' }[u0.searchParams.get('msg')];
        const ans = A("select * from news where group_id=? and kind='announcement' order by id desc", me.group_id);
        const evs = A("select * from news where group_id=? and kind='event' order by event_date desc, event_time desc", me.group_id);
        const row = x => `<div class="card"><span>${esc(x.title)}<br><span class="muted">${x.kind === 'event' ? esc(x.event_date) + (x.event_date < today() ? ' (past)' : '') : esc(String(x.created_at).slice(0, 10))}</span></span><a class="btn pad" href="/admin/news/edit?id=${x.id}">Edit</a></div>`;
        return send(res, 200, page('News', `${bar(me)}<h1>News</h1><p>${esc(g.name)}</p>${t}${msg ? `<p><strong>${msg}</strong></p>` : ''}<h2>Post an announcement</h2><form method="post" action="/admin/news/add"><input type="hidden" name="kind" value="announcement"><label>Title<input name="title" required maxlength="120"></label><label>Message<textarea name="body" required maxlength="2000"></textarea></label><button>Post</button></form><h2>Add to the schedule</h2><form method="post" action="/admin/news/add"><input type="hidden" name="kind" value="event"><label>Title<input name="title" required maxlength="120"></label><label>Date<input name="date" type="date" required></label><label>Time<input name="time" type="time"></label><label>Place<input name="place" maxlength="120"></label><label>Notes<textarea name="body" maxlength="1000"></textarea></label><button>Add</button></form><h2>Announcements</h2>${ans.map(row).join('') || '<p>None yet.</p>'}<h2>Schedule</h2>${evs.map(row).join('') || '<p>None yet.</p>'}`));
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
        return send(res, 200, page('Edit', `${bar(me)}<h1>Edit ${ev ? 'schedule entry' : 'announcement'}</h1><form method="post" action="/admin/news/edit"><input type="hidden" name="id" value="${n.id}"><label>Title<input name="title" required maxlength="120" value="${esc(n.title)}"></label>${ev ? `<label>Date<input name="date" type="date" required value="${esc(n.event_date)}"></label><label>Time<input name="time" type="time" value="${esc(n.event_time)}"></label><label>Place<input name="place" maxlength="120" value="${esc(n.place)}"></label>` : ''}<label>${ev ? 'Notes' : 'Message'}<textarea name="body" maxlength="2000"${ev ? '' : ' required'}>${esc(n.body)}</textarea></label><button>Save</button></form><h2>Delete</h2><p>Deleting removes it for everyone in your group.</p>${post1('/admin/news/delete', { id: n.id }, 'Delete')}<a class="btn" href="/admin/news">Cancel</a>`));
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
      send(res, 404, page('Not found', '<p>Page not found.</p>'));
    } catch (err) {
      console.error(err);
      send(res, 500, page('Error', '<p>Something went wrong.</p>'));
    }
  });
}

module.exports = { openDb, seed, createApp };

if (require.main === module) {
  const db = openDb('data.db'); seed(db);
  createApp(db).listen(3000, '127.0.0.1', () => console.log('Open http://localhost:3000'));
}
