const { neon } = require('@neondatabase/serverless');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'Database is not configured yet' });
  }
  try {
    const sql = neon(process.env.DATABASE_URL);
    const products = await sql`
      SELECT id, name, brand, model, condition, storage_gb, battery_health,
             price_cents, stock, warranty_days, image_url
      FROM products
      WHERE is_active = true AND stock > 0
      ORDER BY created_at DESC
    `;
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    return res.status(200).json({ products });
  } catch (error) {
    console.error('products query failed', error);
    return res.status(500).json({ error: 'Could not load products' });
  }
};
