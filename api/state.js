import { neon } from '@neondatabase/serverless';

let ready = false;
const sql = neon(process.env.DATABASE_URL);

async function ensure() {
  if (ready) return;
  await sql`CREATE TABLE IF NOT EXISTS office_state (
    id text PRIMARY KEY,
    state jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  ready = true;
}

const KEY = 'h-company';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await ensure();
    if (req.method === 'GET') {
      const rows = await sql`SELECT state, updated_at FROM office_state WHERE id = ${KEY}`;
      if (!rows.length) return res.status(200).json({ state: null, updatedAt: null });
      return res.status(200).json({ state: rows[0].state, updatedAt: rows[0].updated_at });
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!body || typeof body.state !== 'object' || body.state === null) {
        return res.status(400).json({ error: 'state object required' });
      }
      const payload = JSON.stringify(body.state);
      if (payload.length > 900000) return res.status(413).json({ error: 'state too large' });
      const rows = await sql`INSERT INTO office_state (id, state, updated_at)
        VALUES (${KEY}, ${payload}::jsonb, now())
        ON CONFLICT (id) DO UPDATE SET state = ${payload}::jsonb, updated_at = now()
        RETURNING updated_at`;
      return res.status(200).json({ ok: true, updatedAt: rows[0].updated_at });
    }
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'method not allowed' });
  } catch (err) {
    console.error('state api error', err);
    return res.status(500).json({ error: String(err && err.message ? err.message : err) });
  }
}
