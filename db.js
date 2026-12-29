'use strict';

const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');

const hashPw = password => {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + crypto.scryptSync(password, salt, 32).toString('hex');
};

function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec('pragma foreign_keys = on');
  db.exec(`
    create table if not exists groups(id integer primary key, name text unique);
    create table if not exists users(id integer primary key, name text, email text unique, pw text, group_id integer, role text default 'member', status text default 'pending');
    create table if not exists sessions(token text primary key, user_id integer, expires integer);
    create table if not exists audit(id integer primary key, at text default current_timestamp, user_id integer, action text, detail text);
    create table if not exists news(id integer primary key, group_id integer not null, kind text, title text, body text, place text, event_date text, event_time text, created_by integer, created_at text default current_timestamp, updated_at text);
    create table if not exists services(id integer primary key, group_id integer not null references groups(id), name text not null, service_date text not null, service_time text, venue text, status text not null default 'scheduled' check(status in ('scheduled','completed','cancelled')), created_by integer not null references users(id), created_at text default current_timestamp);
    create table if not exists attendance(id integer primary key, service_id integer not null references services(id), member_id integer not null references users(id), status text not null default 'present' check(status in ('present','absent')), source text not null default 'qr' check(source in ('qr','manual')), checked_in_at text, manual_reason text, changed_by integer references users(id), created_at text default current_timestamp, updated_at text, unique(service_id, member_id));
    create table if not exists qr_tokens(id integer primary key, service_id integer not null references services(id), token_hash text not null unique, created_at integer not null, expires_at integer not null, used_at integer, revoked_at integer);
    create table if not exists course_sessions(id integer primary key, session_number integer not null unique check(session_number between 1 and 22), title text not null, video_key text, created_at text default current_timestamp, updated_at text);
    create table if not exists member_course_progress(id integer primary key, member_id integer not null references users(id), session_id integer not null references course_sessions(id), finished integer not null default 0 check(finished in (0,1)), finished_at text, unique(member_id, session_id));
    create table if not exists member_invites(id integer primary key, group_id integer not null references groups(id), token_hash text not null unique, created_by integer not null references users(id), expires_at integer not null, used_at integer, revoked_at integer, redeemed_user_id integer references users(id), created_at text default current_timestamp);
    create index if not exists users_group_status_idx on users(group_id, status);
    create index if not exists news_group_kind_date_idx on news(group_id, kind, event_date);
    create index if not exists sessions_expires_idx on sessions(expires);
    create index if not exists audit_id_idx on audit(id);
    create trigger if not exists audit_no_update before update on audit begin select raise(abort, 'audit log is append-only'); end;
    create trigger if not exists audit_no_delete before delete on audit begin select raise(abort, 'audit log is append-only'); end;
    create index if not exists services_group_date_idx on services(group_id, service_date, service_time);
    create index if not exists attendance_service_idx on attendance(service_id, status);
    create index if not exists attendance_member_idx on attendance(member_id, created_at);
    create index if not exists qr_tokens_service_expiry_idx on qr_tokens(service_id, expires_at);`);
  db.exec('create table if not exists password_resets(id integer primary key, user_id integer not null references users(id), token_hash text not null unique, expires_at integer not null, used_at integer)');
  db.exec('create table if not exists registration_status_tokens(id integer primary key, user_id integer not null references users(id), token_hash text not null unique, expires_at integer not null, revoked_at integer, created_at text default current_timestamp)');
  db.exec('create index if not exists registration_status_tokens_user_expiry_idx on registration_status_tokens(user_id, expires_at)');
  db.exec('create index if not exists member_invites_group_idx on member_invites(group_id, expires_at)');
  for (const [name, definition] of [['max_uses', 'integer not null default 1'], ['use_count', 'integer not null default 0']]) {
    if (!db.prepare('pragma table_info(member_invites)').all().some(column => column.name === name)) db.exec(`alter table member_invites add column ${name} ${definition}`);
  }
  const demoTitles = ['Welcome and Orientation', 'Understanding the Mission', 'Faith and Service', 'Christian Leadership', 'Teamwork and Unity'];
  const sessionInsert = db.prepare('insert or ignore into course_sessions(session_number,title) values(?,?)');
  for (let number = 1; number <= 22; number += 1) sessionInsert.run(number, demoTitles[number - 1] || `Demo Session ${number}`);
  if (!db.prepare('pragma table_info(users)').all().some(column => column.name === 'requested_at')) {
    db.exec('alter table users add column requested_at text');
  }
  if (!db.prepare('pragma table_info(users)').all().some(column => column.name === 'joined_at')) {
    db.exec('alter table users add column joined_at text');
  }
  if (!db.prepare('pragma table_info(sessions)').all().some(column => column.name === 'csrf_token')) {
    db.exec('alter table sessions add column csrf_token text');
  }
  return db;
}

const GROUP_COUNT = 15;

async function setupProduction(db, adminEmail, adminPassword) {
  const addGroup = db.prepare('insert or ignore into groups(name) values(?)');
  for (let number = 1; number <= GROUP_COUNT; number += 1) await addGroup.run('Group ' + number);
  (await db.prepare("delete from sessions where user_id in (select id from users where email like '%@example.local')").run());
  (await db.prepare("update users set status='removed' where email like '%@example.local'").run());
  if ((await db.prepare("select 1 from users where role='main_admin' and status='approved'").get())) return;
  const email = (adminEmail || '').trim().toLowerCase(), password = adminPassword || '';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.endsWith('@example.local') || password.length < 12) {
    console.warn('No main admin created: set ADMIN_EMAIL and ADMIN_PASSWORD (12 or more characters).');
    return;
  }
  if ((await db.prepare('select 1 from users where email=?').get(email))) return;
  (await db.prepare("insert into users(name,email,pw,role,status) values('Main Admin',?,?,'main_admin','approved')").run(email, hashPw(password)));
}

// Dummy local accounts only. Never use these passwords anywhere real.
async function seed(db, options = {}) {
  if (options.production ?? process.env.NODE_ENV === 'production') return (await setupProduction(db, options.adminEmail ?? process.env.ADMIN_EMAIL, options.adminPassword ?? process.env.ADMIN_PASSWORD));
  if ((await db.prepare('select count(*) n from groups').get()).n) return;
  const groups = db.prepare('insert into groups(name) values(?)');
  const users = db.prepare("insert into users(name,email,pw,group_id,role,status) values(?,?,?,?,?,'approved')");
  const passwordHash = hashPw('Local-pass-123');
  await users.run('Main Admin', 'main@example.local', passwordHash, null, 'main_admin');
  for (const number of Array.from({ length: 15 }, (_, index) => index + 1)) {
    const groupId = Number((await groups.run('Group ' + number)).lastInsertRowid);
    await users.run('Admin ' + number, `admin${number}@example.local`, passwordHash, groupId, 'group_admin');
  }
}

module.exports = { openDb, seed, GROUP_COUNT };
