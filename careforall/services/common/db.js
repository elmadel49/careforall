const mysql = require('mysql2/promise');
function createPoolFromEnv() {
  const host = process.env.DATABASE_HOST || 'db';
  const user = process.env.DATABASE_USER || 'app';
  const password = process.env.DATABASE_PASSWORD || 'apppass';
  const database = process.env.DATABASE_NAME || 'careforall';
  return mysql.createPool({ host, user, password, database, waitForConnections: true, connectionLimit: 10 });
}
module.exports = { createPoolFromEnv };
