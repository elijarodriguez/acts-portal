'use strict';

const crypto = require('crypto');
const { sha } = require('../auth');

function createAuthRepository(db) {
  return {
    async currentUser(token) {
      if (!token) return null;
      return db.get(
        "select u.* from sessions s join users u on u.id=s.user_id where s.token=? and s.expires>? and u.status='approved'",
        sha(token), Date.now()
      );
    },

    async csrfToken(token) {
      if (!token) return null;
      const hashed = sha(token);
      const session = await db.get('select csrf_token from sessions where token=? and expires>?', hashed, Date.now());
      if (!session) return null;
      if (session.csrf_token) return session.csrf_token;
      const csrf = crypto.randomBytes(32).toString('hex');
      await db.run('update sessions set csrf_token=? where token=?', csrf, hashed);
      return csrf;
    },

    async createSession(userId) {
      const token = crypto.randomBytes(32).toString('hex');
      const csrf = crypto.randomBytes(32).toString('hex');
      await db.run(
        'insert into sessions(token,user_id,expires,csrf_token) values(?,?,?,?)',
        sha(token), userId, Date.now() + 8 * 3600e3, csrf
      );
      return { token, csrf };
    },

    async removeSession(token) {
      return db.run('delete from sessions where token=?', sha(token));
    }
  };
}

module.exports = { createAuthRepository };
