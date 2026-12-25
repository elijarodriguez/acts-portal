'use strict';

const { Pool } = require('pg');
const config = require('./config');

// PostgreSQL uses $1-style parameters; this keeps SQL in one place and avoids
// concatenating user input into queries during the migration.
function toPostgresParams(sql, params) {
  let index = 0;
  return {
    text: sql.replace(/\?/g, () => `$${++index}`),
    values: params
  };
}

function createPostgresDb(connectionString = config.databaseUrl) {
  if (!connectionString) throw new Error('DATABASE_URL is required for PostgreSQL mode.');
  const pool = new Pool({ connectionString, ssl: { rejectUnauthorized: false }, max: 10 });

  return {
    async get(sql, ...params) {
      const result = await pool.query(toPostgresParams(sql, params));
      return result.rows[0];
    },
    async all(sql, ...params) {
      const result = await pool.query(toPostgresParams(sql, params));
      return result.rows;
    },
    async run(sql, ...params) {
      const result = await pool.query(toPostgresParams(sql, params));
      return { rowCount: result.rowCount, rows: result.rows };
    },
    async close() {
      await pool.end();
    }
  };
}

module.exports = { createPostgresDb, toPostgresParams };
