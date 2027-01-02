const test = require('node:test'), assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs'), path = require('path');
const { openDb, seed, createApp } = require('./server');
const { sha } = require('./auth');
let srv, base, db, m1StatusUrl;
// Set TEST_DATABASE_URL to run the same tests against an empty Postgres database.
const openTestDb = async (schema = 'portal_test') => {
  if (!process.env.TEST_DATABASE_URL) return openDb(':memory:');
  const { openPostgres } = require('./pg-db');
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  await pool.query(`drop schema if exists ${schema} cascade`);
  await pool.end();
  return openPostgres(process.env.TEST_DATABASE_URL, { schema });
};
test.before(async () => { db = await openTestDb(); await seed(db, { production: false }); srv = createApp(db); await new Promise(r => srv.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + srv.address().port; });
test.after(async () => { srv.close(); if (db.close && process.env.TEST_DATABASE_URL) await db.close(); });
const call = async (path, { body, cookie, csrf = true } = {}) => {
  const values = body && { ...body };
  if (values && cookie && csrf) {
    const sid = cookie.split('=')[1];
    const session = (await db.prepare('select csrf_token from sessions where token=?').get(sha(sid)));
    if (session && session.csrf_token) values._csrf = session.csrf_token;
  }
  return fetch(base + path, { method: body ? 'POST' : 'GET', redirect: 'manual', headers: { ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: values ? new URLSearchParams(values).toString() : undefined });
};
const login = async (email, password = 'Local-pass-123') => { const r = await call('/login', { body: { email, password } }); const c = r.headers.get('set-cookie'); return { r, cookie: c && c.split(';')[0] }; };
// Accounts are created through an invitation for the chosen group.
const signup = async ({ body }) => {
  const token = crypto.randomBytes(32).toString('hex');
  const admin = (await db.prepare("select id from users where role='main_admin'").get()).id;
  (await db.prepare('insert into member_invites(group_id,token_hash,created_by,expires_at,max_uses) values(?,?,?,?,1)').run(Number(body.group), sha(token), admin, Date.now() + 60000));
  const { group, ...details } = body;
  return (await call('/invite', { body: { token, consent: 'yes', ...details } }));
};
const status = async email => (await db.prepare('select status from users where email=?').get(email)).status;
const uid = async email => (await db.prepare('select id from users where email=?').get(email)).id;

test('a new request is pending and cannot log in', async () => {
  const g1 = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  const r = await signup({ body: { name: 'Test Member', email: 'm1@example.local', password: 'member-pass-1234', group: String(g1) } });
  m1StatusUrl = r.headers.get('location');
  assert.match(m1StatusUrl, /^\/registration-status\?token=[a-f0-9]{64}$/);
  assert.equal((await status('m1@example.local')), 'pending');
  const statusPage = await call(m1StatusUrl);
  assert.equal(statusPage.status, 200);
  assert.match(await statusPage.text(), /Request submitted/);
  assert.equal(statusPage.headers.get('set-cookie'), null);
  assert.equal(statusPage.headers.get('referrer-policy'), 'no-referrer');
  assert.equal((await call('/home')).status, 303);
  assert.equal((await call(m1StatusUrl)).status, 200);
  assert.equal((await login('m1@example.local', 'member-pass-1234')).r.status, 403);
});

test('registration status links reject invalid, expired, and rejected requests', async () => {
  const g3 = (await db.prepare("select id from groups where name='Group 3'").get()).id;
  const created = await signup({ body: { name: 'Status Test', email: 'status@example.local', password: 'member-pass-1234', group: String(g3) } });
  const statusUrl = created.headers.get('location');
  const token = new URL(statusUrl, base).searchParams.get('token');
  const savedStatusToken = await db.prepare('select token_hash, expires_at from registration_status_tokens where user_id=?').get(await uid('status@example.local'));
  assert.equal(savedStatusToken.token_hash, sha(token));
  assert.notEqual(savedStatusToken.token_hash, token);
  assert.ok(savedStatusToken.expires_at > Date.now() + 13 * 24 * 60 * 60 * 1000);
  assert.equal((await call('/registration-status')).status, 400);
  assert.equal((await call('/registration-status?token=' + 'a'.repeat(64))).status, 410);
  await db.prepare('update registration_status_tokens set expires_at=? where token_hash=?').run(Date.now() - 1, sha(token));
  assert.equal((await call(statusUrl)).status, 410);
  const rejected = await signup({ body: { name: 'Rejected Test', email: 'rejected@example.local', password: 'member-pass-1234', group: String(g3) } });
  await db.prepare("update users set status='rejected' where email='rejected@example.local'").run();
  const rejectedPage = await call(rejected.headers.get('location'));
  assert.equal(rejectedPage.status, 200);
  assert.match(await rejectedPage.text(), /Registration not approved/);
  assert.equal((await call('/home')).status, 303);
});

test('an admin cannot approve a member of another group', async () => {
  const id = (await uid('m1@example.local'));
  const a2 = await login('admin2@example.local');
  const r = await call('/admin/decide', { cookie: a2.cookie, body: { id: String(id), decision: 'approve' } });
  assert.equal(r.status, 404);
  assert.equal((await status('m1@example.local')), 'pending');
});

test('the own-group admin approves, then the member logs in', async () => {
  const a1 = await login('admin1@example.local');
  const r = await call('/admin/decide', { cookie: a1.cookie, body: { id: String((await uid('m1@example.local'))), decision: 'approve' } });
  assert.equal(r.status, 303);
  assert.equal((await status('m1@example.local')), 'approved');
  const approvedStatus = await call(m1StatusUrl);
  assert.equal(approvedStatus.status, 200);
  const approvedText = await approvedStatus.text();
  assert.match(approvedText, /You’re approved/);
  assert.match(approvedText, /href="\/login"/);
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

test('the audit log cannot be edited or deleted', async () => {
  assert.ok((await db.prepare('select count(*) n from audit').get()).n > 0);
  await assert.rejects(async () => db.prepare('delete from audit').run());
  await assert.rejects(async () => db.prepare("update audit set action='x'").run());
});

test('sign-up errors name the problem and a repeat email is explained', async () => {
  let r = await signup({ body: { name: '', email: 'bad', password: 'short', group: '1' } });
  assert.equal(r.status, 400);
  const txt = await r.text();
  assert.match(txt, /full name/); assert.match(txt, /full email address/); assert.match(txt, /12 or more/);
  r = await signup({ body: { name: 'Test Member', email: 'm1@example.local', password: 'member-pass-1234', group: '1' } });
  assert.equal(r.status, 409);
});

test('a group admin sees only own members and can remove one', async () => {
  const a1 = await login('admin1@example.local'), a2 = await login('admin2@example.local');
  assert.match(await (await call('/admin/members', { cookie: a1.cookie })).text(), /Test Member/);
  assert.doesNotMatch(await (await call('/admin/members', { cookie: a2.cookie })).text(), /Test Member/);
  const id = (await uid('m1@example.local'));
  assert.equal((await call('/admin/remove', { cookie: a2.cookie, body: { id: String(id) } })).status, 404);
  assert.equal((await status('m1@example.local')), 'approved');
  const m = await login('m1@example.local', 'member-pass-1234');
  assert.equal((await call('/home', { cookie: m.cookie })).status, 200);
  assert.equal((await call('/admin/remove', { cookie: a1.cookie, body: { id: String(id) } })).status, 303);
  assert.equal((await status('m1@example.local')), 'removed');
  assert.equal((await call('/home', { cookie: m.cookie })).status, 303);
  assert.equal((await login('m1@example.local', 'member-pass-1234')).r.status, 403);
  assert.ok((await db.prepare("select count(*) n from audit where action='member_removed'").get()).n >= 1);
});

test('only the main admin can promote an approved member to group admin', async () => {
  const main = await login('main@example.local'), a2 = await login('admin2@example.local');
  const g2 = (await db.prepare("select id from groups where name='Group 2'").get()).id;
  await signup({ body: { name: 'Promotable Member', email: 'promote@example.local', password: 'member-pass-1234', group: String(g2) } });
  const memberId = (await uid('promote@example.local'));
  await call('/admin/decide', { cookie: a2.cookie, body: { id: String(memberId), decision: 'approve' } });
  const body = { member: String(memberId) };
  assert.equal((await call('/admin/add-admin', { cookie: a2.cookie, body })).status, 403);
  assert.equal((await call('/admin/add-admin', { cookie: main.cookie, body })).status, 303);
  const promoted = (await db.prepare('select role,group_id from users where id=?').get(memberId));
  assert.equal(promoted.role, 'group_admin');
  assert.equal(promoted.group_id, g2);
  assert.equal((await login('promote@example.local', 'member-pass-1234')).r.status, 303);
  assert.ok((await db.prepare("select count(*) n from audit where action='group_admin_added' and detail like ?").get(`%user ${memberId}%`)).n >= 1);
});

const gid = async n => (await db.prepare('select id from groups where name=?').get(n)).id;
async function member(email, group, adminEmail) {
  await signup({ body: { name: 'M ' + email, email, password: 'member-pass-1234', group: String((await gid(group))) } });
  const a = await login(adminEmail);
  await call('/admin/decide', { cookie: a.cookie, body: { id: String((await uid(email))), decision: 'approve' } });
  return (await login(email, 'member-pass-1234')).cookie;
}

test('news is visible only to members of the same group, and past events are hidden', async () => {
  const a1 = await login('admin1@example.local');
  const c1 = await member('n1@example.local', 'Group 1', 'admin1@example.local');
  const c2 = await member('n2@example.local', 'Group 2', 'admin2@example.local');
  const date = new Date(Date.now() + 864e5 * 7).toISOString().slice(0, 10);
  assert.equal((await call('/admin/news/add', { cookie: a1.cookie, body: { kind: 'announcement', title: 'Hello group one', body: 'First message' } })).status, 303);
  assert.equal((await call('/admin/news/add', { cookie: a1.cookie, body: { kind: 'event', title: 'Sunday service', date, time: '09:00', place: 'Main hall', body: '' } })).status, 303);
  assert.equal((await call('/admin/news/add', { cookie: a1.cookie, body: { kind: 'event', title: 'Old event', date: '2020-01-01', time: '', place: '', body: '' } })).status, 303);
  const h1 = await (await call('/home', { cookie: c1 })).text();
  assert.match(h1, /Hello group one/); assert.match(h1, /Sunday service/);
  const n1 = await (await call('/news', { cookie: c1 })).text();
  assert.doesNotMatch(n1, /Old event/);
  assert.doesNotMatch(await (await call('/home', { cookie: c2 })).text(), /Hello group one|Sunday service/);
  assert.doesNotMatch(await (await call('/news', { cookie: c2 })).text(), /Hello group one/);
  const adminPage = await (await call('/admin/news', { cookie: a1.cookie })).text();
  assert.match(adminPage, /Post an announcement/); assert.doesNotMatch(adminPage, /Old event/);
  const schedulePage = await (await call('/admin/schedule', { cookie: a1.cookie })).text();
  assert.match(schedulePage, /Upcoming events[\s\S]*Sunday service[\s\S]*Past events[\s\S]*Old event/);
  const id = (await db.prepare("select id from news where title='Hello group one'").get()).id;
  assert.equal((await call('/admin/news/edit?id=' + id, { cookie: a1.cookie })).status, 200);
});

test('only the own group admin can change news, and every change is logged', async () => {
  const a1 = await login('admin1@example.local'), a2 = await login('admin2@example.local');
  const m = await login('n1@example.local', 'member-pass-1234');
  const id = (await db.prepare("select id from news where title='Hello group one'").get()).id;
  assert.equal((await call('/admin/news/add', { cookie: m.cookie, body: { kind: 'announcement', title: 'x', body: 'y' } })).status, 403);
  assert.equal((await call('/admin/news/edit', { cookie: a2.cookie, body: { id: String(id), title: 'Hacked', body: 'z' } })).status, 404);
  assert.equal((await call('/admin/news/edit?id=' + id, { cookie: a2.cookie })).status, 404);
  assert.equal((await call('/admin/news/delete', { cookie: a2.cookie, body: { id: String(id) } })).status, 404);
  assert.equal((await db.prepare('select title from news where id=?').get(id)).title, 'Hello group one');
  assert.equal((await call('/admin/news/edit', { cookie: a1.cookie, body: { id: String(id), title: 'Hello again', body: 'Changed' } })).status, 303);
  assert.equal((await db.prepare('select title from news where id=?').get(id)).title, 'Hello again');
  assert.equal((await call('/admin/news/delete', { cookie: a1.cookie, body: { id: String(id) } })).status, 303);
  assert.equal((await db.prepare('select count(*) n from news where id=?').get(id)).n, 0);
  const acts = (await db.prepare("select action from audit where action like 'news_%'").all()).map(r => r.action);
  for (const a of ['news_created', 'news_edited', 'news_deleted']) assert.ok(acts.includes(a), a);
});

test('news forms are checked', async () => {
  const a1 = await login('admin1@example.local');
  const post = body => call('/admin/news/add', { cookie: a1.cookie, body });
  assert.equal((await post({ kind: 'event', title: 'No date', date: '', time: '', place: '', body: '' })).status, 400);
  assert.equal((await post({ kind: 'announcement', title: '', body: '' })).status, 400);
  assert.equal((await post({ kind: 'other', title: 't', body: 'b' })).status, 400);
});

test('a removed member can sign up again, but a pending or approved one cannot', async () => {
  assert.equal((await status('m1@example.local')), 'removed');
  const body = { name: 'Test Member Again', email: 'm1@example.local', password: 'member-pass-1234', group: String((await gid('Group 2'))) };
  const resubmitted = await signup({ body });
  const newStatusUrl = resubmitted.headers.get('location');
  assert.match(newStatusUrl, /^\/registration-status\?token=[a-f0-9]{64}$/);
  assert.equal((await call(m1StatusUrl)).status, 410);
  assert.equal((await call(newStatusUrl)).status, 200);
  assert.equal((await status('m1@example.local')), 'pending');
  assert.equal((await db.prepare("select group_id g from users where email='m1@example.local'").get()).g, (await gid('Group 2')));
  assert.equal((await signup({ body })).status, 409);
  assert.equal((await login('m1@example.local', 'member-pass-1234')).r.status, 403);
  const a2 = await login('admin2@example.local');
  await call('/admin/decide', { cookie: a2.cookie, body: { id: String((await uid('m1@example.local'))), decision: 'approve' } });
  assert.equal((await login('m1@example.local', 'member-pass-1234')).r.status, 303);
  assert.equal((await signup({ body })).status, 409);
  assert.equal((await signup({ body: { name: 'X', email: 'admin1@example.local', password: 'member-pass-1234', group: '1' } })).status, 409);
});

test('the About page needs a login and shows the client wording', async () => {
  assert.equal((await call('/about')).status, 303);
  const m = await login('n1@example.local', 'member-pass-1234');
  const txt = await (await call('/about', { cookie: m.cookie })).text();
  assert.match(txt, /Core values/); assert.match(txt, /By His Grace/); assert.match(txt, /class="nav"/);
});

test('authenticated state-changing requests require a valid CSRF token', async () => {
  const a1 = await login('admin1@example.local');
  const body = { id: String((await uid('n1@example.local'))), decision: 'approve' };
  assert.equal((await call('/admin/decide', { cookie: a1.cookie, body, csrf: false })).status, 403);
  assert.equal((await call('/admin/decide', { cookie: a1.cookie, body: { ...body, _csrf: 'invalid' }, csrf: false })).status, 403);
});

test('main admin can view the audit log, but members cannot', async () => {
  const main = await login('main@example.local');
  const memberCookie = (await login('n1@example.local', 'member-pass-1234')).cookie;
  assert.equal((await call('/admin/audit', { cookie: main.cookie })).status, 200);
  assert.equal((await call('/admin/audit', { cookie: memberCookie })).status, 403);
});

test('QR attendance accepts a valid group token and rejects invalid reuse or access', async () => {
  const group1 = (await gid('Group 1'));
  const serviceId = Number((await db.prepare('insert into services(group_id,name,service_date,service_time,venue,created_by) values(?,?,?,?,?,?)').run(group1, 'Test service', '2099-12-24', '15:45', 'Test venue', (await uid('admin1@example.local')))).lastInsertRowid);
  const token = crypto.randomBytes(32).toString('hex');
  (await db.prepare('insert into qr_tokens(service_id,token_hash,created_at,expires_at) values(?,?,?,?)').run(serviceId, sha(token), Date.now(), Date.now() + 1800000));
  const memberCookie = (await login('n1@example.local', 'member-pass-1234')).cookie;
  const checkInUrl = `/check-in?service=${serviceId}&token=${token}`;
  assert.equal((await call(checkInUrl, { cookie: memberCookie })).status, 200);
  const submitted = await call('/check-in', { cookie: memberCookie, body: { service: String(serviceId), token } });
  assert.equal(submitted.status, 303);
  const record = (await db.prepare('select status,source from attendance where service_id=? and member_id=?').get(serviceId, (await uid('n1@example.local'))));
  assert.deepEqual(record, { status: 'present', source: 'qr' });
  assert.match(await (await call(checkInUrl, { cookie: memberCookie })).text(), /Already checked in/);
  const otherMemberCookie = (await login('n2@example.local', 'member-pass-1234')).cookie;
  assert.equal((await call(checkInUrl, { cookie: otherMemberCookie })).status, 400);

  const expiredServiceId = Number((await db.prepare('insert into services(group_id,name,service_date,created_by) values(?,?,?,?)').run(group1, 'Expired service', '2099-12-24', (await uid('admin1@example.local')))).lastInsertRowid);
  const expiredToken = crypto.randomBytes(32).toString('hex');
  (await db.prepare('insert into qr_tokens(service_id,token_hash,created_at,expires_at) values(?,?,?,?)').run(expiredServiceId, sha(expiredToken), Date.now() - 1800000, Date.now() - 1));
  assert.equal((await call(`/check-in?service=${expiredServiceId}&token=${expiredToken}`, { cookie: memberCookie })).status, 400);

  const revokedServiceId = Number((await db.prepare('insert into services(group_id,name,service_date,created_by) values(?,?,?,?)').run(group1, 'Revoked service', '2099-12-24', (await uid('admin1@example.local')))).lastInsertRowid);
  const revokedToken = crypto.randomBytes(32).toString('hex');
  (await db.prepare('insert into qr_tokens(service_id,token_hash,created_at,expires_at,revoked_at) values(?,?,?,?,?)').run(revokedServiceId, sha(revokedToken), Date.now(), Date.now() + 1800000, Date.now()));
  assert.equal((await call(`/check-in?service=${revokedServiceId}&token=${revokedToken}`, { cookie: memberCookie })).status, 400);

  const removedCookie = await member('removed@example.local', 'Group 1', 'admin1@example.local');
  const removedId = (await uid('removed@example.local'));
  assert.equal((await call('/admin/remove', { cookie: (await login('admin1@example.local')).cookie, body: { id: String(removedId) } })).status, 303);
  const removedServiceId = Number((await db.prepare('insert into services(group_id,name,service_date,created_by) values(?,?,?,?)').run(group1, 'Removed member service', '2099-12-24', (await uid('admin1@example.local')))).lastInsertRowid);
  const removedToken = crypto.randomBytes(32).toString('hex');
  (await db.prepare('insert into qr_tokens(service_id,token_hash,created_at,expires_at) values(?,?,?,?)').run(removedServiceId, sha(removedToken), Date.now(), Date.now() + 1800000));
  assert.equal((await call(`/check-in?service=${removedServiceId}&token=${removedToken}`, { cookie: removedCookie })).status, 303);
});

test('attendance dashboard toggles manual status and keeps changes group-scoped', async () => {
  const group1 = (await gid('Group 1'));
  const serviceId = Number((await db.prepare('insert into services(group_id,name,service_date,created_by) values(?,?,?,?)').run(group1, 'Manual attendance service', '2099-12-25', (await uid('admin1@example.local')))).lastInsertRowid);
  const adminCookie = (await login('admin1@example.local')).cookie;
  const memberId = (await uid('n1@example.local'));
  const otherMemberId = (await uid('n2@example.local'));
  const dashboard = await (await call(`/admin/attendance?service=${serviceId}`, { cookie: adminCookie })).text();
  assert.match(dashboard, /Manual attendance service/);
  assert.match(dashboard, /NOT YET/);
  assert.equal((await call('/admin/attendance/update', { cookie: adminCookie, body: { service: String(serviceId), member: String(memberId), status: 'present' } })).status, 303);
  let record = (await db.prepare('select status,source from attendance where service_id=? and member_id=?').get(serviceId, memberId));
  assert.deepEqual(record, { status: 'present', source: 'manual' });
  assert.ok((await db.prepare("select count(*) n from audit where action='attendance_manual_change' and detail like ?").get(`%service ${serviceId} member ${memberId} status present%`)).n >= 1);
  assert.equal((await call('/admin/attendance/update', { cookie: adminCookie, body: { service: String(serviceId), member: String(memberId), status: 'absent' } })).status, 303);
  record = (await db.prepare('select status,source from attendance where service_id=? and member_id=?').get(serviceId, memberId));
  assert.deepEqual(record, { status: 'absent', source: 'manual' });
  const afterAbsent = await (await call(`/admin/attendance?service=${serviceId}`, { cookie: adminCookie })).text();
  assert.match(afterAbsent, /Marked absent/);
  assert.equal((await call('/admin/attendance/update', { cookie: adminCookie, body: { service: String(serviceId), member: String(otherMemberId), status: 'present' } })).status, 404);
});

test('group admins can close only their own attendance session and revoke its QR code', async () => {
  const group1 = await gid('Group 1');
  const serviceId = Number((await db.prepare('insert into services(group_id,name,service_date,created_by) values(?,?,?,?)').run(group1, 'Closeable service', '2099-12-26', await uid('admin1@example.local'))).lastInsertRowid);
  const token = crypto.randomBytes(32).toString('hex');
  (await db.prepare('insert into qr_tokens(service_id,token_hash,created_at,expires_at) values(?,?,?,?)').run(serviceId, sha(token), Date.now(), Date.now() + 1800000));
  const admin = (await login('admin1@example.local')).cookie;
  const otherAdmin = (await login('admin2@example.local')).cookie;
  assert.equal((await call('/admin/services/complete', { cookie: otherAdmin, body: { id: String(serviceId) } })).status, 404);
  assert.equal((await call('/admin/services/complete', { cookie: admin, body: { id: String(serviceId) } })).status, 303);
  const service = await db.prepare('select status from services where id=?').get(serviceId);
  const qr = await db.prepare('select revoked_at from qr_tokens where service_id=?').get(serviceId);
  assert.equal(service.status, 'completed');
  assert.ok(qr.revoked_at);
  const member = (await login('n1@example.local', 'member-pass-1234')).cookie;
  assert.equal((await call(`/check-in?service=${serviceId}&token=${token}`, { cookie: member })).status, 400);
  const dashboard = await (await call(`/admin/attendance?service=${serviceId}&msg=closed`, { cookie: admin })).text();
  assert.match(dashboard, /Attendance session closed/);
});

test('course sessions unlock in order and locked pages explain the prerequisite', async () => {
  const member = await login('n1@example.local', 'member-pass-1234');
  let r = await call('/course?session=2', { cookie: member.cookie });
  assert.equal(r.status, 403);
  assert.match(await r.text(), /Finish Session 1 first/);

  r = await call('/course/finish', { cookie: member.cookie, body: { session: '1' } });
  assert.equal(r.status, 303);
  r = await call('/course?session=2', { cookie: member.cookie });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Understanding the Mission/);

  r = await call('/course?session=3', { cookie: member.cookie });
  assert.equal(r.status, 403);
  assert.match(await r.text(), /Finish Session 2 first/);
});

test('finished course sessions can be rewatched without duplicate progress', async () => {
  const member = await login('n1@example.local', 'member-pass-1234');
  const before = (await db.prepare('select count(*) n from member_course_progress where member_id=? and session_id=1').get((await uid('n1@example.local')))).n;
  const r = await call('/course/finish', { cookie: member.cookie, body: { session: '1' } });
  assert.equal(r.status, 303);
  const after = (await db.prepare('select count(*) n from member_course_progress where member_id=? and session_id=1').get((await uid('n1@example.local')))).n;
  assert.equal(before, 1);
  assert.equal(after, 1);
});

test('course video access is protected by session progression', async () => {
  const member = await login('n1@example.local', 'member-pass-1234');
  const fixture = path.join(__dirname, 'media', 'session-2-demo.mp4');
  fs.mkdirSync(path.dirname(fixture), { recursive: true });
  fs.writeFileSync(fixture, Buffer.from('demo video fixture'));
  (await db.prepare("update course_sessions set video_key='session-2-demo.mp4' where session_number=2").run());
  await call('/course/finish', { cookie: member.cookie, body: { session: '1' } });
  let r = await call('/course/video?session=2', { cookie: member.cookie });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'video/mp4');
  r = await call('/course/video?session=3', { cookie: member.cookie });
  assert.equal(r.status, 403);
  fs.rmSync(fixture, { force: true });
});

test('course downloads require completion of the exact session', async () => {
  const member = await login('n1@example.local', 'member-pass-1234');
  const fixture = path.join(__dirname, 'media', 'session-1-demo.mp4');
  fs.mkdirSync(path.dirname(fixture), { recursive: true });
  fs.writeFileSync(fixture, Buffer.from('demo video fixture'));
  (await db.prepare("update course_sessions set video_key='session-1-demo.mp4' where session_number=1").run());
  let r = await call('/course/download?session=1', { cookie: member.cookie });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-disposition'), /attachment/);
  assert.equal(r.headers.get('content-type'), 'video/mp4');
  r = await call('/course/download?session=2', { cookie: member.cookie });
  assert.equal(r.status, 403);
  fs.rmSync(fixture, { force: true });
});

test('main admin can edit course content and changes are audited', async () => {
  const admin = await login('main@example.local');
  let r = await call('/admin/course', { cookie: admin.cookie });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Course content/);
  r = await call('/admin/course/update', { cookie: admin.cookie, body: { session: '1', title: 'Demo Orientation Updated', video_key: '' } });
  assert.equal(r.status, 303);
  assert.equal((await db.prepare('select title from course_sessions where session_number=1').get()).title, 'Demo Orientation Updated');
  assert.ok((await db.prepare("select count(*) n from audit where action='course_session_updated'").get()).n >= 1);
});

test('non-main-admins cannot access or edit course content', async () => {
  const member = await login('n1@example.local', 'member-pass-1234');
  assert.equal((await call('/admin/course', { cookie: member.cookie })).status, 403);
  assert.equal((await call('/admin/course/update', { cookie: member.cookie, body: { session: '1', title: 'Unauthorized', video_key: '' } })).status, 403);
});

test('course sessions no longer have QR codes', async () => {
  const admin = await login('main@example.local');
  assert.equal((await call('/admin/course/qr?session=3', { cookie: admin.cookie })).status, 404);
});

test('the main admin can see and approve a request from any group', async () => {
  const group = (await db.prepare("select id from groups where name='Group 15'").get()).id;
  await signup({ body: { name: 'Fifteen', email: 'g15@example.local', password: 'member-pass-1234', group: String(group) } });
  const admin = await login('main@example.local');
  assert.match(await (await call('/admin', { cookie: admin.cookie })).text(), /g15@example\.local/);
  const r = await call('/admin/decide', { cookie: admin.cookie, body: { id: String((await uid('g15@example.local'))), decision: 'approve' } });
  assert.equal(r.status, 303);
  assert.equal((await status('g15@example.local')), 'approved');
});

test('dates, times and locations are shown in a readable form', async () => {
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  const admin = await login('admin1@example.local');
  (await db.prepare("insert into services(group_id,name,service_date,service_time,venue,created_by) values(?,?,?,?,?,?)").run(group, 'Format check', '2027-01-01', '19:00', 'Church Hall', (await uid('admin1@example.local'))));
  const html = await (await call('/admin/attendance', { cookie: admin.cookie })).text();
  assert.match(html, /Friday, January 1, 2027<br>Time: 7:00 PM/);
  assert.match(html, /Location: Church Hall/);
});

test('past services move to their own section and cannot get a check-in code', async () => {
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  const id = Number((await db.prepare('insert into services(group_id,name,service_date,created_by) values(?,?,?,?)').run(group, 'Old gathering', '2020-01-05', (await uid('admin1@example.local')))).lastInsertRowid);
  const admin = await login('admin1@example.local');
  const html = await (await call('/admin/attendance', { cookie: admin.cookie })).text();
  assert.match(html, /Past services \(\d+\)[\s\S]*Old gathering/);
  const r = await call('/admin/services/qr', { cookie: admin.cookie, body: { id: String(id) } });
  assert.equal(r.status, 409);
  assert.ok((await db.prepare('select id from services where id=?').get(id)));
});

test('a member can see the profile and change the password', async () => {
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  (await db.prepare("insert into users(name,email,pw,group_id,role,status) values('Profile Person','profile@example.local',?,?,'member','approved')").run(require('./auth').hashPw('old-password-123'), group));
  const member = await login('profile@example.local', 'old-password-123');
  const other = await login('profile@example.local', 'old-password-123');
  const html = await (await call('/profile', { cookie: member.cookie })).text();
  assert.match(html, /Group 1[\s\S]*0 of 22 sessions finished[\s\S]*Change password/);
  const change = body => call('/profile/password', { cookie: member.cookie, body });
  assert.equal((await change({ current: 'wrong', password: 'new-password-456', confirm: 'new-password-456' })).status, 400);
  assert.equal((await change({ current: 'old-password-123', password: 'new-password-456', confirm: 'different-456789' })).status, 400);
  assert.equal((await change({ current: 'old-password-123', password: 'new-password-456', confirm: 'new-password-456' })).status, 303);
  assert.equal((await call('/profile', { cookie: member.cookie })).status, 200);
  assert.equal((await call('/profile', { cookie: other.cookie })).status, 303);
  assert.ok((await login('profile@example.local', 'new-password-456')).cookie);
});

test('the main admin can remove a group admin, and others cannot', async () => {
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  const id = Number((await db.prepare("insert into users(name,email,pw,group_id,role,status) values('Old Leader','leader@example.local',?,?,'group_admin','approved')").run(require('./auth').hashPw('leader-pass-123'), group)).lastInsertRowid);
  const leader = await login('leader@example.local', 'leader-pass-123');
  assert.equal((await call('/admin/remove-admin', { cookie: leader.cookie, body: { id: String(id) } })).status, 403);
  const main = await login('main@example.local');
  assert.equal((await call('/admin/remove-admin?id=' + id, { cookie: main.cookie })).status, 200);
  assert.equal((await call('/admin/remove-admin', { cookie: main.cookie, body: { id: String(id) } })).status, 303);
  assert.equal((await db.prepare('select role from users where id=?').get(id)).role, 'member');
  assert.equal((await db.prepare('select count(*) n from sessions where user_id=?').get(id)).n, 0);
});

test('invitations: create, join, and keep outsiders from seeing the organization', async () => {
  for (const path of ['/login', '/request', '/nope']) assert.doesNotMatch(await (await call(path)).text(), /A\.C\.T\.S|ALLIANCE|acts_logo/);
  assert.equal((await call('/acts_logo.png')).status, 404);
  assert.equal((await call('/request', { body: { name: 'X' } })).status, 403);
  const main = await login('main@example.local');
  assert.equal((await call('/admin/invites', { cookie: main.cookie })).status, 200);
  assert.match(await (await call('/admin', { cookie: main.cookie })).text(), /href="\/admin\/invites"/);
  const group = (await db.prepare("select id from groups where name='Group 4'").get()).id;
  const made = await call('/admin/invites', { cookie: main.cookie, body: { group_id: String(group), max_uses: '1' } });
  assert.equal(made.status, 200);
  const token = /token=([a-f0-9]{64})/.exec(await made.text())[1];
  assert.equal((await call('/admin/invites/qr?token=' + token, { cookie: main.cookie })).status, 200);
  assert.equal((await call('/invite?token=' + token)).status, 200);
  const join = email => call('/invite', { body: { token, consent: 'yes', name: 'Leader', email, password: 'leader-pass-123' } });
  const joined = await join('first@example.local');
  assert.match(joined.headers.get('location'), /^\/registration-status\?token=[a-f0-9]{64}$/);
  assert.equal((await call(joined.headers.get('location'))).status, 200);
  assert.equal((await status('first@example.local')), 'pending');
  assert.equal((await join('second@example.local')).status, 410);
  const second = await call('/admin/invites', { cookie: main.cookie, body: { group_id: String(group), max_uses: '5' } });
  const other = /token=([a-f0-9]{64})/.exec(await second.text())[1];
  const id = (await db.prepare('select max(id) id from member_invites').get()).id;
  assert.equal((await call('/admin/invites/revoke', { cookie: main.cookie, body: { id: String(id) } })).status, 303);
  assert.equal((await call('/invite?token=' + other)).status, 410);
});

test('forgot password emails a single-use link and reveals nothing', async () => {
  const sent = [];
  const app = createApp(db, { sendMail: async mail => { sent.push(mail); return true; } });
  await new Promise(r => app.listen(0, '127.0.0.1', r));
  const at = 'http://127.0.0.1:' + app.address().port;
  const post = (path, body) => fetch(at + path, { method: 'POST', redirect: 'manual', body: new URLSearchParams(body) });
  (await db.prepare("insert into users(name,email,pw,group_id,role,status) values('Forgetful','forgot@example.local',?,1,'member','approved')").run(require('./auth').hashPw('old-password-123')));
  const known = await (await post('/forgot', { email: 'forgot@example.local' })).text();
  const unknown = await (await post('/forgot', { email: 'nobody@example.local' })).text();
  assert.equal(known, unknown);
  assert.equal(sent.length, 1);
  const token = /token=([a-f0-9]{64})/.exec(sent[0].text)[1];
  assert.doesNotMatch(sent[0].subject + sent[0].text, /A\.C\.T\.S|ALLIANCE|church/i);
  assert.equal((await post('/reset', { token, password: 'short', confirm: 'short' })).status, 400);
  assert.equal((await post('/reset', { token, password: 'new-password-456', confirm: 'new-password-456' })).status, 200);
  assert.equal((await post('/reset', { token, password: 'other-password-789', confirm: 'other-password-789' })).status, 410);
  assert.ok((await login('forgot@example.local', 'new-password-456')).cookie);
  app.close();
});

test('joining needs consent and the privacy notice is readable without naming the organization', async () => {
  const notice = await call('/privacy');
  assert.equal(notice.status, 200);
  assert.doesNotMatch(await notice.text(), /A\.C\.T\.S|ALLIANCE|church/i);
  const r = await signup({ body: { name: 'No Consent', email: 'noconsent@example.local', password: 'member-pass-1234', group: '1', consent: '' } });
  assert.equal(r.status, 400);
});

test('sign-in problems are shown on the sign-in form', async () => {
  const r = await call('/login', { body: { email: 'who@example.local', password: 'nope' } });
  assert.equal(r.status, 401);
  const html = await r.text();
  assert.match(html, /role="alert">Wrong email or password/);
  assert.match(html, /value="who@example.local"/);
  assert.match(html, /name="password"/);
});

test('each admin role gets the same menu on every page', async () => {
  const menu = async (path, cookie) => [...(await (await call(path, { cookie })).text()).split('<nav class="tabs"')[1].split('</nav>')[0].matchAll(/<span>([^<]+)<\/span>/g)].map(m => m[1]).join();
  const main = await login('main@example.local');
  for (const path of ['/admin', '/admin/invites', '/admin/course', '/admin/audit', '/admin/certificates']) assert.equal(await menu(path, main.cookie), 'Overview,Invitations,Course content,Audit log,Certificates', path);
  const group = await login('admin1@example.local');
  for (const path of ['/admin', '/admin/invites', '/admin/attendance', '/admin/news', '/admin/schedule', '/admin/members']) assert.equal(await menu(path, group.cookie), 'Requests,Invitations,Attendance,Announcements,Schedule,Members', path);
});

test('a finished session offers the next one', async () => {
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  await db.prepare("insert into users(name,email,pw,group_id,role,status) values('Next Person','next@example.local',?,?,'member','approved')").run(require('./auth').hashPw('member-pass-1234'), group);
  const member = await login('next@example.local', 'member-pass-1234');
  await call('/course/finish', { cookie: member.cookie, body: { session: '1' } });
  const html = await (await call('/course?session=1', { cookie: member.cookie })).text();
  assert.match(html, /href="\/course\?session=2">Next session/);
  assert.match(html, /<button disabled>Finished/);
});

test('invitation history shows active links first and can be filtered', async () => {
  const admin = await login('admin1@example.local');
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  const by = await uid('admin1@example.local');
  await db.prepare('delete from member_invites where group_id=?').run(group);
  for (const [hash, expires, revoked] of [['h-active', Date.now() + 60000, null], ['h-expired', Date.now() - 60000, null], ['h-cancelled', Date.now() + 60000, Date.now()]]) {
    await db.prepare('insert into member_invites(group_id,token_hash,created_by,expires_at,revoked_at,max_uses) values(?,?,?,?,?,1)').run(group, hash, by, expires, revoked);
  }
  const rows = async query => ((await (await call('/admin/invites' + query, { cookie: admin.cookie })).text()).match(/<li><span class="invite-state (\w+)/g) || []).map(x => x.split(' ').pop());
  assert.deepEqual(await rows(''), ['active']);
  assert.deepEqual(await rows('?status=expired'), ['expired']);
  assert.deepEqual(await rows('?status=cancelled'), ['cancelled']);
  assert.equal((await rows('?status=all')).length, 3);
});

test('a typed number overrides the chosen invite size', async () => {
  const admin = await login('admin1@example.local');
  const latest = async () => (await db.prepare('select max_uses from member_invites order by id desc limit 1').get()).max_uses;
  await call('/admin/invites', { cookie: admin.cookie, body: { max_uses: '10' } });
  assert.equal(await latest(), 10);
  await call('/admin/invites', { cookie: admin.cookie, body: { max_uses: '10', custom_uses: '42' } });
  assert.equal(await latest(), 42);
  await call('/admin/invites', { cookie: admin.cookie, body: { max_uses: '1', custom_uses: '500' } });
  assert.equal(await latest(), 100);
});

test('attendance history shows present or absent clearly', async () => {
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  await db.prepare("insert into users(name,email,pw,group_id,role,status) values('Record Person','record@example.local',?,?,'member','approved')").run(require('./auth').hashPw('member-pass-1234'), group);
  const me = await uid('record@example.local'), by = await uid('admin1@example.local');
  for (const status of ['present', 'absent']) {
    const id = (await db.prepare("insert into services(group_id,name,service_date,created_by) values(?,?,'2099-01-01',?)").run(group, status + ' record', by)).lastInsertRowid;
    await db.prepare("insert into attendance(service_id,member_id,status,source,checked_in_at) values(?,?,?,'manual','2026-12-29 10:00:00')").run(Number(id), me, status);
  }
  const member = await login('record@example.local', 'member-pass-1234');
  const html = await (await call('/check-in', { cookie: member.cookie })).text();
  assert.match(html, /✓ Present/);
  assert.match(html, /✕ Absent/);
  assert.equal(html.match(/Checked in /g).length, 1);
});

test('join problems stay on the create account form', async () => {
  const group = String((await db.prepare("select id from groups where name='Group 1'").get()).id);
  const r = await signup({ body: { name: 'Kept Name', email: 'admin1@example.local', password: 'member-pass-1234', group } });
  assert.equal(r.status, 409);
  const html = await r.text();
  assert.match(html, /role="alert">This email cannot be used/);
  assert.match(html, /action="\/invite"/);
  assert.match(html, /value="Kept Name"/);
});

test('a faked forwarding header does not reset the attempt limits', async () => {
  const before = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const app = createApp(db);
    await new Promise(r => app.listen(0, '127.0.0.1', r));
    let last;
    for (let i = 0; i < 21; i++) {
      last = await fetch('http://127.0.0.1:' + app.address().port + '/forgot', { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.' + i }, body: new URLSearchParams({ email: 'x' + i + '@example.local' }) });
    }
    assert.equal(last.status, 429);
    app.close();
  } finally {
    if (before === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = before;
  }
});

test('an over-long signup email is refused', async () => {
  const group = String((await db.prepare("select id from groups where name='Group 1'").get()).id);
  const r = await signup({ body: { name: 'Long', email: 'a'.repeat(250) + '@example.local', password: 'member-pass-1234', group } });
  assert.equal(r.status, 400);
});

test('terms are readable before signing up and name no organization', async () => {
  const r = await call('/terms');
  assert.equal(r.status, 200);
  assert.doesNotMatch(await r.text(), /A\.C\.T\.S|ALLIANCE|church/i);
  assert.match(await (await call('/login')).text(), /href="\/terms"/);
});

test('members see a verse on Home, and signed-out pages do not', async () => {
  const group = (await db.prepare("select id from groups where name='Group 1'").get()).id;
  await db.prepare("insert into users(name,email,pw,group_id,role,status) values('Verse Person','verse@example.local',?,?,'member','approved')").run(require('./auth').hashPw('member-pass-1234'), group);
  const member = await login('verse@example.local', 'member-pass-1234');
  assert.match(await (await call('/home', { cookie: member.cookie })).text(), /Verse of the day[\s\S]*\(KJV\)/);
  assert.doesNotMatch(await (await call('/login')).text(), /Verse of the day/);
});
