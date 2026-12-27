const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  try {
    const sql = neon(process.env.DATABASE_URL);
    const [summaryRows, settingsRows, recentRepairs, recentSales] = await Promise.all([
      sql`SELECT ventas_mes, reparaciones_activas, reparaciones_listas, unidades_inventario, productos_poco_stock, clientes_nuevos_mes FROM resumen_panel LIMIT 1`,
      sql`SELECT nombre_tienda, whatsapp, moneda FROM ajustes WHERE id=1 LIMIT 1`,
      sql`SELECT r.id, r.codigo, r.equipo, r.servicio, r.estado, r.recibido_at, c.nombre FROM reparaciones r LEFT JOIN clientes c ON c.id=r.cliente_id ORDER BY r.recibido_at DESC LIMIT 5`,
      sql`SELECT v.id, v.cantidad, v.total, v.vendido_at, p.marca, p.modelo FROM ventas v LEFT JOIN productos p ON p.id=v.producto_id ORDER BY v.vendido_at DESC LIMIT 5`
    ]);
    return res.status(200).json({ summary: summaryRows[0] || {}, settings: settingsRows[0] || {}, recentRepairs, recentSales });
  } catch (error) {
    console.error('admin summary failed', error);
    return res.status(500).json({ error: 'No se pudo cargar el resumen.' });
  }
};
