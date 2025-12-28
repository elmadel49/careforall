const express = require('express');
const bodyParser = require('body-parser');
const { createPoolFromEnv } = require('../common/db');

const pool = createPoolFromEnv();
const app = express();
app.use(bodyParser.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/events', async (req, res) => {
  const { event_type, payload } = req.body;
  try {
    if (event_type === 'pledge.created') {
      const { campaign_id, amount } = payload;
      await pool.execute(
        `INSERT INTO campaign_totals (campaign_id, total_amount, donations_count, last_updated)
         VALUES (?, ?, 1, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE
           total_amount = total_amount + VALUES(total_amount),
           donations_count = donations_count + 1,
           last_updated = CURRENT_TIMESTAMP`,
        [campaign_id, amount]
      );
    } else if (event_type.startsWith('payment.')) {
      // optional: handle payment state events
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('events error', err);
    return res.status(500).json({ error: 'internal' });
  }
});

app.get('/api/campaigns/:id/totals', async (req, res) => {
  const id = req.params.id;
  const [rows] = await pool.execute('SELECT campaign_id, total_amount, donations_count, last_updated FROM campaign_totals WHERE campaign_id = ?', [id]);
  if (!rows[0]) return res.json({ campaign_id: id, total_amount: 0, donations_count: 0 });
  return res.json(rows[0]);
});

// admin activity endpoint (reads from outbox)
app.get('/admin/activity', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT created_at as ts, CONCAT(event_type,": ", payload) AS msg FROM outbox ORDER BY created_at DESC LIMIT 50');
    return res.json(rows.map(r => ({ ts: r.ts, msg: r.msg })));
  } catch (e) {
    console.error(e);
    return res.status(500).json([]);
  }
});

// admin recompute totals: recompute from pledges table
app.post('/admin/recompute', async (req, res) => {
  const id = req.query.campaign_id;
  if (!id) return res.status(400).json({ error: 'campaign_id required' });
  try {
    const [rows] = await pool.execute('SELECT COALESCE(SUM(amount),0) as total, COUNT(*) as cnt FROM pledges WHERE campaign_id = ?', [id]);
    await pool.execute('INSERT INTO campaign_totals (campaign_id, total_amount, donations_count, last_updated) VALUES (?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE total_amount=VALUES(total_amount), donations_count=VALUES(donations_count), last_updated=NOW()', [id, rows[0].total, rows[0].cnt]);
    return res.json({ ok: true, total: rows[0].total, count: rows[0].cnt });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'err' });
  }
});

const PORT = process.env.PORT || 4003;
app.listen(PORT, () => console.log('totals listening', PORT));
