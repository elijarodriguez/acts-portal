'use strict';

const config = require('./config');
const { openDb, seed } = require('./db');
const { createPostgresDb } = require('./postgres-db');

function createDatabase(options = {}) {
  const usePostgres = options.usePostgres ?? Boolean(config.databaseUrl);
  if (usePostgres) {
    const db = createPostgresDb();
    return {
      kind: 'postgres',
      db,
      async initialize() {},
      async close() { await db.close(); }
    };
  }

  const db = openDb(options.sqliteFile || `${__dirname}/data.db`);
  seed(db);
  return {
    kind: 'sqlite',
    db,
    async initialize() {},
    async close() {}
  };
}

module.exports = { createDatabase };
