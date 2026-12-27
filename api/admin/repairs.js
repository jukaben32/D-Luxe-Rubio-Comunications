const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');

const STATUSES = new Set(['received', 'diagnosing', 'waiting_parts', 'in_repair', 'ready', 'delivered', 'cancelled']);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    if (req.method === 'GET') {
      const repairs = await sql`SELECT r.id, r.order_number, r.device_brand, r.device_model, r.issue_description, r.status, r.quote_cents, r.notes, r.whatsapp_updates_opt_in, r.created_at, r.updated_at, c.full_name, c.phone FROM repair_orders r LEFT JOIN customers c ON c.id = r.customer_id ORDER BY r.created_at DESC LIMIT 100`;
      return res.status(200).json({ repairs });
    }
    if (req.method === 'PATCH') {
      const id = typeof req.body?.id === 'string' ? req.body.id.slice(0, 80) : '';
      const status = req.body?.status;
      const quote = req.body?.quote_cents;
      if (!id || !STATUSES.has(status)) return res.status(400).json({ error: 'Estado de reparación no válido.' });
      const quoteCents = quote === '' || quote === null || quote === undefined ? null : Number(quote);
      if (quoteCents !== null && (!Number.isInteger(quoteCents) || quoteCents < 0 || quoteCents > 100000000)) return res.status(400).json({ error: 'Cotización no válida.' });
      const rows = await sql`UPDATE repair_orders SET status=${status}, quote_cents=${quoteCents}, updated_at=now() WHERE id=${id} RETURNING id, order_number, status, quote_cents, updated_at`;
      if (!rows.length) return res.status(404).json({ error: 'No encontramos esa orden.' });
      return res.status(200).json({ repair: rows[0] });
    }
    res.setHeader('Allow', 'GET, PATCH');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('admin repairs request failed', error);
    return res.status(500).json({ error: 'No se pudo completar la operación.' });
  }
};
