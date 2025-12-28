const { createPoolFromEnv } = require('../services/common/db');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const pool = createPoolFromEnv();
const POLL_MS = 2000;
const EVENT_PUBLISH_URL = process.env.EVENT_PUBLISH_URL || 'http://totals:4003/events';

async function poll() {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query('SELECT * FROM outbox WHERE published = FALSE AND retries < 5 ORDER BY created_at ASC LIMIT 10');
    for (const r of rows) {
      try {
        const body = { event_type: r.event_type, payload: JSON.parse(r.payload) };
        await axios.post(EVENT_PUBLISH_URL, body, { timeout: 5000 });
        await conn.query('UPDATE outbox SET published = TRUE, published_at = CURRENT_TIMESTAMP WHERE id = ?', [r.id]);
        console.log('published outbox', r.id);
      } catch (err) {
        console.error('publish failed', r.id, err.message || err);
        await conn.query('UPDATE outbox SET retries = retries + 1 WHERE id = ?', [r.id]);
      }
    }
  } catch (err) {
    console.error('poll error', err);
  } finally {
    conn.release();
  }
}

async function loop() {
  while (true) {
    await poll();
    await new Promise(resolve => setTimeout(resolve, POLL_MS));
  }
}

loop().catch(err => { console.error('worker crash', err); process.exit(1); });
