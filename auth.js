'use strict';

const crypto = require('crypto');

const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const hashPw = password => {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + crypto.scryptSync(password, salt, 32).toString('hex');
};
const checkPw = (password, stored) => {
  const [salt, hash] = stored.split(':');
  return crypto.timingSafeEqual(
    crypto.scryptSync(password, Buffer.from(salt, 'hex'), 32),
    Buffer.from(hash, 'hex')
  );
};

const randomToken = () => crypto.randomBytes(32).toString('hex');

function createAuth(db, query) {
  const failedLogins = new Map();

  const currentUser = request => {
    const match = /(?:^|; )sid=([a-f0-9]{64})/.exec(request.headers.cookie || '');
    if (!match) return null;
    return query("select u.* from sessions s join users u on u.id=s.user_id where s.token=? and s.expires>? and u.status='approved'", sha(match[1]), Date.now());
  };

  const csrfToken = async request => {
    const match = /(?:^|; )sid=([a-f0-9]{64})/.exec(request.headers.cookie || '');
    if (!match) return null;
    const session = await query('select csrf_token from sessions where token=? and expires>?', sha(match[1]), Date.now());
    if (!session) return null;
    if (session.csrf_token) return session.csrf_token;
    const token = crypto.randomBytes(32).toString('hex');
    (await db.prepare('update sessions set csrf_token=? where token=?').run(token, sha(match[1])));
    return token;
  };

  const validCsrf = async (request, submitted) => {
    const expected = await csrfToken(request);
    return Boolean(expected && submitted && expected.length === submitted.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(submitted)));
  };

  const loginFailure = key => {
    const failure = failedLogins.get(key) || { n: 0, until: 0 };
    if (failure.until > Date.now()) return { limited: true, failure };
    failure.n++;
    if (failure.n >= 5) { failure.until = Date.now() + 300000; failure.n = 0; }
    failedLogins.set(key, failure);
    return { limited: false, failure };
  };

  const clearLoginFailures = key => failedLogins.delete(key);
  const createSession = async userId => {
    const token = crypto.randomBytes(32).toString('hex');
    const csrf = crypto.randomBytes(32).toString('hex');
    (await db.prepare('insert into sessions(token,user_id,expires,csrf_token) values(?,?,?,?)').run(sha(token), userId, Date.now() + 8 * 3600e3, csrf));
    return { token, csrf };
  };
  const removeSession = async token => db.prepare('delete from sessions where token=?').run(sha(token));

  return { currentUser, csrfToken, validCsrf, loginFailure, clearLoginFailures, createSession, removeSession };
}

module.exports = { sha, hashPw, checkPw, randomToken, createAuth };
