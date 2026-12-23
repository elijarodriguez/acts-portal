const test = require('node:test'), assert = require('node:assert');
const { openDb, seed, createApp } = require('./server');
let srv, base, db;
test.before(async () => { db = openDb(':memory:'); seed(db); srv = createApp(db); await new Promise(r => srv.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + srv.address().port; });
test.after(() => srv.close());
const call = (path, { body, cookie } = {}) => fetch(base + path, { method: body ? 'POST' : 'GET', redirect: 'manual', headers: { ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body ? new URLSearchParams(body).toString() : undefined });
const login = async (email, password = 'Local-pass-123') => { const r = await call('/login', { body: { email, password } }); const c = r.headers.get('set-cookie'); return { r, cookie: c && c.split(';')[0] }; };
const status = email => db.prepare('select status from users where email=?').get(email).status;
const uid = email => db.prepare('select id from users where email=?').get(email).id;

test('a new request is pending and cannot log in', async () => {
  const g1 = db.prepare("select id from groups where name='Group 1'").get().id;
  const r = await call('/request', { body: { name: 'Test Member', email: 'm1@example.local', password: 'member-pass-1234', group: String(g1) } });
  assert.equal(r.status, 200);
  assert.equal(status('m1@example.local'), 'pending');
  assert.equal((await login('m1@example.local', 'member-pass-1234')).r.status, 403);
});

test('an admin cannot approve a member of another group', async () => {
  const id = uid('m1@example.local');
  const a2 = await login('admin2@example.local');
  const r = await call('/admin/decide', { cookie: a2.cookie, body: { id: String(id), decision: 'approve' } });
  assert.equal(r.status, 404);
  assert.equal(status('m1@example.local'), 'pending');
});

test('the own-group admin approves, then the member logs in', async () => {
  const a1 = await login('admin1@example.local');
  const r = await call('/admin/decide', { cookie: a1.cookie, body: { id: String(uid('m1@example.local')), decision: 'approve' } });
  assert.equal(r.status, 303);
  assert.equal(status('m1@example.local'), 'approved');
  const m = await login('m1@example.local', 'member-pass-1234');
  assert.equal(m.r.status, 303);
  const home = await call('/home', { cookie: m.cookie });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Test Member/);
  assert.equal((await call('/admin', { cookie: m.cookie })).status, 403);
});

test('pages need a login', async () => {
  const r = await call('/admin');
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/login');
});

test('five wrong passwords lock the account for a while', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await login('admin3@example.local', 'wrong-password-1')).r.status, 401);
  assert.equal((await login('admin3@example.local')).r.status, 429);
});

test('the audit log cannot be edited or deleted', () => {
  assert.ok(db.prepare('select count(*) n from audit').get().n > 0);
  assert.throws(() => db.prepare('delete from audit').run());
  assert.throws(() => db.prepare("update audit set action='x'").run());
});

test('sign-up errors name the problem and a repeat email is explained', async () => {
  let r = await call('/request', { body: { name: '', email: 'bad', password: 'short', group: '1' } });
  assert.equal(r.status, 400);
  const txt = await r.text();
  assert.match(txt, /full name/); assert.match(txt, /full email address/); assert.match(txt, /12 or more/);
  r = await call('/request', { body: { name: 'Test Member', email: 'm1@example.local', password: 'member-pass-1234', group: '1' } });
  assert.equal(r.status, 409);
});

test('a group admin sees only own members and can remove one', async () => {
  const a1 = await login('admin1@example.local'), a2 = await login('admin2@example.local');
  assert.match(await (await call('/admin/members', { cookie: a1.cookie })).text(), /Test Member/);
  assert.doesNotMatch(await (await call('/admin/members', { cookie: a2.cookie })).text(), /Test Member/);
  const id = uid('m1@example.local');
  assert.equal((await call('/admin/remove', { cookie: a2.cookie, body: { id: String(id) } })).status, 404);
  assert.equal(status('m1@example.local'), 'approved');
  const m = await login('m1@example.local', 'member-pass-1234');
  assert.equal((await call('/home', { cookie: m.cookie })).status, 200);
  assert.equal((await call('/admin/remove', { cookie: a1.cookie, body: { id: String(id) } })).status, 303);
  assert.equal(status('m1@example.local'), 'removed');
  assert.equal((await call('/home', { cookie: m.cookie })).status, 303);
  assert.equal((await login('m1@example.local', 'member-pass-1234')).r.status, 403);
  assert.ok(db.prepare("select count(*) n from audit where action='member_removed'").get().n >= 1);
});

test('only the main admin can add a group admin', async () => {
  const main = await login('main@example.local'), a2 = await login('admin2@example.local');
  const g2 = db.prepare("select id from groups where name='Group 2'").get().id;
  const body = { name: 'New Admin', email: 'newadmin@example.local', password: 'admin-pass-12345', group: String(g2) };
  assert.equal((await call('/admin/add-admin', { cookie: a2.cookie, body })).status, 403);
  assert.equal((await call('/admin/add-admin', { cookie: main.cookie, body })).status, 303);
  const n = await login('newadmin@example.local', 'admin-pass-12345');
  assert.equal(n.r.status, 303);
  assert.match(await (await call('/admin', { cookie: n.cookie })).text(), /Pending requests/);
  assert.equal((await call('/admin/add-admin', { cookie: main.cookie, body })).status, 409);
});
