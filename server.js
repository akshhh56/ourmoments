const express = require('express');
const { Pool } = require('pg');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false }
});

// Verify 4-digit PIN directly against SQL
app.post('/api/verify-pin', async (req, res) => {
  try {
    const pin = String(req.body?.pin || '').trim();
    if (!pin) return res.status(400).json({ ok: false, error: 'PIN required' });

    const { rows } = await pool.query('SELECT pin_code FROM site_auth WHERE id = 1');
    const validPin = rows[0]?.pin_code;

    if (validPin && pin === validPin) {
      return res.json({ ok: true });
    }
    return res.status(401).json({ ok: false, error: 'Wrong PIN' });
  } catch (err) {
    console.error('verify-pin error:', err);
    return res.status(500).json({ ok: false, error: 'Database error' });
  }
});

// Send batched "I miss you" hearts (prevents getting stuck on rapid clicks like 38 taps)
app.post('/api/miss-you', async (req, res) => {
  try {
    const sender = req.body?.sender === 'Pari' ? 'Pari' : 'Aksh';
    const recipient = sender === 'Aksh' ? 'Pari' : 'Aksh';
    const amount = Math.max(1, Math.min(999, parseInt(req.body?.amount, 10) || 1));

    await pool.query(
      'INSERT INTO miss_you_hearts (sender, recipient, amount) VALUES ($1, $2, $3)',
      [sender, recipient, amount]
    );

    const { rows } = await pool.query(
      `SELECT
        COALESCE(SUM(CASE WHEN sender = 'Aksh' THEN amount ELSE 0 END), 0) AS aksh_sent,
        COALESCE(SUM(CASE WHEN sender = 'Pari' THEN amount ELSE 0 END), 0) AS pari_sent
       FROM miss_you_hearts`
    );

    return res.json({
      ok: true,
      akshSent: Number(rows[0].aksh_sent),
      pariSent: Number(rows[0].pari_sent)
    });
  } catch (err) {
    console.error('miss-you POST error:', err);
    return res.status(500).json({ ok: false, error: 'Database error' });
  }
});

// Fetch total hearts sent by each person
app.get('/api/miss-you', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
        COALESCE(SUM(CASE WHEN sender = 'Aksh' THEN amount ELSE 0 END), 0) AS aksh_sent,
        COALESCE(SUM(CASE WHEN sender = 'Pari' THEN amount ELSE 0 END), 0) AS pari_sent
       FROM miss_you_hearts`
    );
    return res.json({
      ok: true,
      akshSent: Number(rows[0].aksh_sent),
      pariSent: Number(rows[0].pari_sent)
    });
  } catch (err) {
    console.error('miss-you GET error:', err);
    return res.status(500).json({ ok: false, error: 'Database error' });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Our Moments running on port ${PORT}`));
