const { neon } = require('@neondatabase/serverless');
const { productImageFor } = require('./_productImages');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Database is not configured yet' });
  try {
    const sql = neon(process.env.DATABASE_URL);
    const [products, store] = await Promise.all([
      sql`SELECT id, tipo AS type, marca AS brand, modelo AS model, almacenamiento AS storage, condicion AS condition, estado_detalle AS condition_detail, descripcion AS description, bateria_pct AS battery_pct, precio AS price, stock, imagen_url AS image_url FROM productos WHERE publicado=true AND stock > 0 ORDER BY orden ASC, id DESC`,
      sql`SELECT nombre_tienda AS name, whatsapp, moneda AS currency FROM ajustes WHERE id=1 LIMIT 1`
    ]);
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    return res.status(200).json({ products: products.map(product => ({ ...product, image_url: productImageFor(product) })), store: store[0] || null });
  } catch (error) {
    console.error('products query failed', error);
    return res.status(500).json({ error: 'Could not load products' });
  }
};
