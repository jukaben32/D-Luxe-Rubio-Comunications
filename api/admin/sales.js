const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    if (req.method === 'GET') {
      const sales = await sql`SELECT v.id, v.producto_id, v.cliente_id, v.cantidad, v.precio_unit, v.total, v.vendido_at, p.marca, p.modelo, c.nombre AS cliente_nombre FROM ventas v LEFT JOIN productos p ON p.id = v.producto_id LEFT JOIN clientes c ON c.id = v.cliente_id ORDER BY v.vendido_at DESC LIMIT 100`;
      return res.status(200).json({ sales });
    }
    if (req.method === 'POST') {
      const productId = String(req.body?.producto_id ?? '').trim();
      const clientId = String(req.body?.cliente_id ?? '').trim();
      const quantity = Number(req.body?.cantidad);
      if (!/^\\d+$/.test(productId) || (clientId && !/^\\d+$/.test(clientId)) || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
        return res.status(400).json({ error: 'Producto o cantidad no válidos.' });
      }
      const rows = await sql`INSERT INTO ventas (producto_id, cliente_id, cantidad, precio_unit) SELECT p.id, ${clientId || null}, ${quantity}, p.precio FROM productos p WHERE p.id=${productId} AND p.publicado=true RETURNING id, producto_id, cliente_id, cantidad, precio_unit, total, vendido_at`;
      if (!rows.length) return res.status(404).json({ error: 'El teléfono no está publicado o ya no existe.' });
      return res.status(201).json({ sale: rows[0] });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('admin sales request failed', error);
    const message = String(error?.message || '');
    if (/stock|quantity|inventory/i.test(message)) return res.status(409).json({ error: 'No hay unidades suficientes para completar esa venta.' });
    return res.status(500).json({ error: 'No se pudo registrar la venta.' });
  }
};
