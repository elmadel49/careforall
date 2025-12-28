/**
 * Patched payment service
 * - Robust DB pool from env with sensible defaults (app/apppass)
 * - Uses pledge_id for pledge lookup
 * - Inserts outbox rows using existing DB schema (no uuid id)
 */
const express = require('express');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(bodyParser.json());

// DB config: prefer explicit env vars, fallback to safe defaults for demo
const DB_HOST = process.env.DATABASE_HOST || process.env.DB_HOST || 'db';
const DB_USER = process.env.DATABASE_USER || process.env.DB_USER || 'app';
const DB_PASSWORD = process.env.DATABASE_PASSWORD || process.env.DB_PASS || 'apppass';
const DB_NAME = process.env.DATABASE_NAME || process.env.DB_NAME || 'careforall';
const DB_PORT = process.env.DATABASE_PORT || process.env.DB_PORT || 3306;

const pool = mysql.createPool({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  port: DB_PORT,
  waitForConnections: true,
  connectionLimit: 10
});

async function testDb() {
  try {
    const conn = await pool.getConnection();
    await conn.query('SELECT 1');
    conn.release();
    console.log('payment: DB connection OK');
  } catch (e) {
    console.error('payment: DB connection FAILED:', e.message || e);
  }
}
testDb();

const statusOrder = { 'PENDING':0, 'AUTHORIZED':1, 'CAPTURED':2, 'REFUNDED':3, 'FAILED':4 };

async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const res = await fn(conn);
    await conn.commit();
    return res;
  } catch(e) {
    try { await conn.rollback(); } catch(err){/*ignore*/ }
    throw e;
  } finally {
    conn.release();
  }
}

app.get('/health', (_req, res) => res.json({ ok: true }));

// Webhook expects pledge_id (we will use that), provider_id, provider_event_id, status, amount
app.post('/api/payments/webhook', async (req, res) => {
  const { pledge_id, provider_id, provider_event_id, status, amount } = req.body;
  if (!pledge_id || !provider_id || !provider_event_id || !status) return res.status(400).json({ error: 'invalid' });

  try {
    await withTransaction(async (conn) => {
      // insert payment (ignore duplicates on provider_event_id)
      try {
        await conn.execute(
          'INSERT INTO payments (id, pledge_id, provider_id, provider_event_id, status, amount, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
          [uuidv4(), pledge_id, provider_id, provider_event_id, status, amount || 0]
        );
      } catch (e) {
        // If duplicate provider_event_id (unique constraint), ignore insertion error
        console.warn('payment: payment insert ignored (possible duplicate event)', e.message || e);
      }

      // lock pledge row by id
      const [rows] = await conn.execute('SELECT status FROM pledges WHERE id = ? FOR UPDATE', [pledge_id]);
      if (!rows || !rows[0]) {
        // no pledge found — don't crash, return a clear response
        return res.status(200).json({ ok: true, note: 'no pledge' });
      }
      const current = rows[0].status || 'PENDING';

      if ((statusOrder[status] || 0) < (statusOrder[current] || 0)) {
        // ignore backward state
        return res.json({ ok: true, ignored: true, status, current });
      }

      // update pledge status
      await conn.execute('UPDATE pledges SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, pledge_id]);

      // Insert into outbox using the DB's existing schema (do NOT provide id if it's auto-increment)
      const payload = JSON.stringify({ pledge_id, status, amount, provider_id, provider_event_id });
      // Attempt to insert with fields expected by current schema (processed, attempts, created_at)
      await conn.execute(
        'INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload, processed, attempts, created_at) VALUES (?, ?, ?, ?, 0, 0, NOW())',
        ['payment', pledge_id, `payment.${(status || '').toLowerCase()}`, payload]
      );

      return res.json({ ok: true, pledge_id, status });
    });
  } catch (err) {
    console.error('webhook err', err && err.message ? err.message : err);
    return res.status(500).json({ error: 'internal' });
  }
});

const PORT = process.env.PORT || 4002;
app.listen(PORT, '0.0.0.0', () => console.log('payment service listening', PORT));
