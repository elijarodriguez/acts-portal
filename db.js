'use strict';

const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');

const hashPw = password => {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + crypto.scryptSync(password, salt, 32).toString('hex');
};

function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    create table if not exists groups(id integer primary key, name text unique);
    create table if not exists users(id integer primary key, name text, email text unique, pw text, group_id integer, role text default 'member', status text default 'pending');
    create table if not exists sessions(token text primary key, user_id integer, expires integer);
    create table if not exists audit(id integer primary key, at text default current_timestamp, user_id integer, action text, detail text);
    create table if not exists news(id integer primary key, group_id integer not null, kind text, title text, body text, place text, event_date text, event_time text, created_by integer, created_at text default current_timestamp, updated_at text);
    create index if not exists users_group_status_idx on users(group_id, status);
    create index if not exists news_group_kind_date_idx on news(group_id, kind, event_date);
    create index if not exists sessions_expires_idx on sessions(expires);
    create index if not exists audit_id_idx on audit(id);
    create trigger if not exists audit_no_update before update on audit begin select raise(abort, 'audit log is append-only'); end;
    create trigger if not exists audit_no_delete before delete on audit begin select raise(abort, 'audit log is append-only'); end;`);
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

// Dummy local accounts only. Never use these passwords anywhere real.
function seed(db) {
  if (db.prepare('select count(*) n from groups').get().n) return;
  const groups = db.prepare('insert into groups(name) values(?)');
  const users = db.prepare("insert into users(name,email,pw,group_id,role,status) values(?,?,?,?,?,'approved')");
  const passwordHash = hashPw('Local-pass-123');
  users.run('Main Admin', 'main@example.local', passwordHash, null, 'main_admin');
  for (const number of Array.from({ length: 15 }, (_, index) => index + 1)) {
    const groupId = Number(groups.run('Group ' + number).lastInsertRowid);
    users.run('Admin ' + number, `admin${number}@example.local`, passwordHash, groupId, 'group_admin');
  }
}

module.exports = { openDb, seed };
