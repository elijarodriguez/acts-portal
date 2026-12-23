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

function createAuth(db, query) {
  const failedLogins = new Map();

  const currentUser = request => {
    const match = /(?:^|; )sid=([a-f0-9]{64})/.exec(request.headers.cookie || '');
    if (!match) return null;
    return query("select u.* from sessions s join users u on u.id=s.user_id where s.token=? and s.expires>? and u.status='approved'", sha(match[1]), Date.now());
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
  const createSession = userId => {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('insert into sessions values(?,?,?)').run(sha(token), userId, Date.now() + 8 * 3600e3);
    return token;
  };
  const removeSession = token => db.prepare('delete from sessions where token=?').run(sha(token));

  return { currentUser, loginFailure, clearLoginFailures, createSession, removeSession };
}

module.exports = { sha, hashPw, checkPw, createAuth };
