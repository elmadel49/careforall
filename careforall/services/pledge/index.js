const express = require('express');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(bodyParser.json());

const DB_HOST = process.env.DATABASE_HOST || process.env.DB_HOST || 'db';
const DB_USER = process.env.DATABASE_USER || process.env.DB_USER || 'app';
const DB_PASSWORD = process.env.DATABASE_PASSWORD || process.env.DB_PASSWORD || 'apppass';
const DB_NAME = process.env.DATABASE_NAME || process.env.DB_NAME || 'careforall';

let pool;
(async function initPool(){
  pool = mysql.createPool({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
  });
  console.log('Pledge DB pool created...');
})();

app.use((req, res, next) => {
  try {
    const headerKey = req.headers['idempotency-key'] || req.headers['Idempotency-Key'] || (req.get && req.get('Idempotency-Key'));
    const bodyKey = req.body && req.body.idempotency_key;
    const key = headerKey || bodyKey || ('auto-' + Date.now() + '-' + Math.random().toString(36).slice(2,8));
    req.headers['idempotency-key'] = key;
    req.idempotencyKey = key;
  } catch (e) {
    req.idempotencyKey = 'auto-' + Date.now();
  }
  next();
});

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/api/pledges', async (req, res) => {
  try {
    const { campaign_id, donor, amount, currency = 'USD', user_id } = req.body || {};
    if (!campaign_id || !amount) {
      return res.status(400).json({ error: 'Missing fields' });
    }

    const pledgeId = uuidv4();
    const idemKey = req.idempotencyKey;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Insert pledge row (same as before)
      await conn.execute(
        `INSERT INTO pledges (id, campaign_id, user_id, amount, currency, status, external_payment_id, idempotency_key, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'CREATED', NULL, ?, NOW(), NOW())`,
        [pledgeId, campaign_id, user_id || null, amount, currency, idemKey]
      );

      // INSERT into existing outbox schema (use processed/attempts fields)
      const outboxPayload = JSON.stringify({ pledge_id: pledgeId, amount, campaign_id });
      await conn.execute(
        `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload, processed, attempts, created_at)
         VALUES (?, ?, ?, ?, 0, 0, NOW())`,
        ['pledge', pledgeId, 'pledge.created', outboxPayload]
      );

      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }

    return res.status(201).json({
      id: pledgeId,
      campaign_id,
      amount,
      currency,
      user_id: user_id || null,
      status: 'CREATED',
      idempotency_key: idemKey
    });
  } catch (err) {
    console.error('pledge create error', err);
    return res.status(500).json({ error: 'internal' });
  }
});

app.get('/api/pledges/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM pledges WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows || rows.length === 0) return res.status(404).json({ error: 'not_found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('pledge get error', err);
    res.status(500).json({ error: 'internal' });
  }
});

const PORT = process.env.PORT || 4001;
app.listen(PORT, () => console.log('pledge service listening on', PORT));
