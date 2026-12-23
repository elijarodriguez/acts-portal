'use strict';
const http = require('http'), crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPw = pw => { const s = crypto.randomBytes(16); return s.toString('hex') + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
const checkPw = (pw, st) => { const [s, h] = st.split(':'); return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex')); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = 'body{margin:0;background:#F7F6F2;font-family:system-ui,sans-serif;color:#1B2430}main{max-width:480px;margin:0 auto;padding:24px;display:flex;flex-direction:column;gap:14px}label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:14px}input,select{min-height:44px;font-size:16px;padding:0 10px;border:1px solid #B9B4A8;border-radius:8px}button{min-height:44px;padding:0 16px;border:0;border-radius:8px;background:#2F5D8A;color:#fff;font-size:16px;font-weight:600}a{color:#2F5D8A}form{display:flex;flex-direction:column;gap:12px}.card{background:#fff;border:1px solid #DDD9CF;border-radius:10px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:8px}.card form{flex-direction:row}.bar{display:flex;justify-content:space-between;align-items:center}.btn{display:flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;border:1px solid #2F5D8A;border-radius:8px;color:#2F5D8A;font-weight:600;text-decoration:none;background:#fff}';

function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    create table if not exists groups(id integer primary key, name text unique);
    create table if not exists users(id integer primary key, name text, email text unique, pw text, group_id integer, role text default 'member', status text default 'pending');
    create table if not exists sessions(token text primary key, user_id integer, expires integer);
    create table if not exists audit(id integer primary key, at text default current_timestamp, user_id integer, action text, detail text);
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
  const page = (t, b) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(t)}</title><link rel="stylesheet" href="/style.css"></head><body><main>${b}</main></body></html>`;
  const send = (res, code, body, h = {}) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'self'", ...h }); res.end(body); };
  const go = (res, to, h = {}) => send(res, 303, '', { Location: to, ...h });
  const readBody = req => new Promise((ok, no) => { let d = ''; req.on('data', c => { d += c; if (d.length > 10000) { no(new Error('too big')); req.destroy(); } }); req.on('end', () => ok(Object.fromEntries(new URLSearchParams(d)))); });
  const who = req => {
    const m = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
    if (!m) return null;
    return Q("select u.* from sessions s join users u on u.id=s.user_id where s.token=? and s.expires>? and u.status='approved'", sha(m[1]), Date.now());
  };
  const bar = u => `<div class="bar"><strong>${esc(u.name)}</strong><form method="post" action="/logout"><button>Log out</button></form></div>`;
  const deny = res => send(res, 403, page('Not allowed', '<p>Not allowed.</p>'));
  const tabs = (cur, items) => `<p>${items.map(([h, t]) => h === cur ? `<strong>${t}</strong>` : `<a href="${h}">${t}</a>`).join(' · ')}</p>`;
  const post1 = (action, fields, label) => `<form method="post" action="${action}">${Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('')}<button>${label}</button></form>`;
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
        if (Q('select id from users where email=?', e)) return send(res, 409, page('Already registered', dup));
        const id = Number(R('insert into users(name,email,pw,group_id) values(?,?,?,?)', name, e, hashPw(pw), Number(g)).lastInsertRowid);
        log(id, 'account_requested', 'group ' + g);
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
        return send(res, 200, page('Home', `${bar(me)}<h1>Welcome, ${esc(me.name)}</h1><p>Group: ${esc(g && g.name)}</p><p>Schedule, check-in, and the course will appear here in later steps.</p>`));
      }

      if (p === '/admin' || p === '/admin/members') {
        if (!me) return go(res, '/login');
        const msg = { added: 'Group admin added.', removed: 'Member removed.' }[u0.searchParams.get('msg')];
        const note = msg ? `<p><strong>${msg}</strong></p>` : '';
        if (me.role === 'group_admin') {
          const g = Q('select name from groups where id=?', me.group_id);
          const t = tabs(p, [['/admin', 'Requests'], ['/admin/members', 'Members']]);
          if (p === '/admin/members') {
            const rows = A("select id,name,email from users where group_id=? and status='approved' and role='member' order by name", me.group_id);
            return send(res, 200, page('Members', `${bar(me)}<h1>Members</h1><p>${esc(g.name)}</p>${t}${note}${rows.map(r => `<div class="card"><span>${esc(r.name)}<br>${esc(r.email)}</span><a class="btn" style="padding:0 14px" href="/admin/remove?id=${r.id}">Remove</a></div>`).join('') || '<p>No members yet.</p>'}`));
          }
          const rows = A("select id,name,email from users where group_id=? and status='pending' and role='member'", me.group_id);
          const btn = (id, d, tx) => post1('/admin/decide', { id, decision: d }, tx);
          return send(res, 200, page('Requests', `${bar(me)}<h1>Pending requests</h1><p>${esc(g.name)}</p>${t}${note}${rows.map(r => `<div class="card"><span>${esc(r.name)}<br>${esc(r.email)}</span><span style="display:flex;gap:6px">${btn(r.id, 'approve', 'Approve')}${btn(r.id, 'reject', 'Reject')}</span></div>`).join('') || '<p>No pending requests.</p>'}`));
        }
        if (me.role === 'main_admin' && p === '/admin') {
          const rows = A("select g.name, (select count(*) from users where group_id=g.id and role='member' and status='approved') a, (select count(*) from users where group_id=g.id and status='pending') p from groups g");
          const admins = A("select u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='group_admin' and u.status='approved' order by g.name,u.name");
          const opts = A('select * from groups').map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
          return send(res, 200, page('All groups', `${bar(me)}<h1>All groups</h1>${note}${rows.map(r => `<div class="card"><span>${esc(r.name)}</span><span>${r.a} members, ${r.p} waiting</span></div>`).join('')}<h2>Group admins</h2>${admins.map(a => `<div class="card"><span>${esc(a.name)}<br>${esc(a.email)}</span><span>${esc(a.gname)}</span></div>`).join('')}<h2>Add a group admin</h2><form method="post" action="/admin/add-admin"><label>Full name<input name="name" required maxlength="100"></label><label>Email<input name="email" type="email" required maxlength="200"></label><label>Password (12 or more characters)<input name="password" type="password" minlength="12" required></label><label>Group<select name="group" required>${opts}</select></label><button>Add group admin</button></form>`));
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
