const { neon } = require('@neondatabase/serverless');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  if (!/^\d+$/.test(String(req.query?.id || ''))) return res.status(400).end();
  if (!process.env.DATABASE_URL) return res.status(503).end();

  try {
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`SELECT mime_type, encode(image_data, 'base64') AS encoded
      FROM product_images WHERE id = ${String(req.query.id)} LIMIT 1`;
    if (!rows.length) return res.status(404).end();
    res.setHeader('Content-Type', rows[0].mime_type);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(Buffer.from(rows[0].encoded, 'base64'));
  } catch (error) {
    console.error('product image read failed', error);
    return res.status(500).end();
  }
};
