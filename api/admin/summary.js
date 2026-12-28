const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');
const { ensureSalesSchema } = require('../_salesSchema');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  try {
    const sql = neon(process.env.DATABASE_URL);
    await ensureSalesSchema(sql);
    const [summaryRows, settingsRows, recentRepairs, productSales, manualSales, manualMonth] = await Promise.all([
      sql`SELECT ventas_mes, reparaciones_activas, reparaciones_listas, unidades_inventario, productos_poco_stock, clientes_nuevos_mes FROM resumen_panel LIMIT 1`,
      sql`SELECT nombre_tienda, whatsapp, moneda FROM ajustes WHERE id=1 LIMIT 1`,
      sql`SELECT r.id, r.codigo, r.equipo, r.servicio, r.estado, r.recibido_at, c.nombre FROM reparaciones r LEFT JOIN clientes c ON c.id=r.cliente_id ORDER BY r.recibido_at DESC LIMIT 5`,
      sql`SELECT v.id, v.cantidad, v.total, v.vendido_at, p.marca, p.modelo FROM ventas v LEFT JOIN productos p ON p.id=v.producto_id ORDER BY v.vendido_at DESC LIMIT 5`,
      sql`SELECT c.id, c.tipo AS tipo_operacion, c.descripcion, c.cantidad, c.total, c.cobrado_at AS vendido_at, r.codigo AS reparacion_codigo FROM cobros_manual c LEFT JOIN reparaciones r ON r.id=c.reparacion_id ORDER BY c.cobrado_at DESC LIMIT 5`,
      sql`SELECT COALESCE(SUM(total), 0) AS total FROM cobros_manual WHERE cobrado_at >= date_trunc('month', NOW())`
    ]);
    const recentSales = [
      ...productSales.map(row => ({ ...row, tipo_operacion: 'producto', descripcion: [row.marca, row.modelo].filter(Boolean).join(' ') })),
      ...manualSales.map(row => ({ ...row, descripcion: row.reparacion_codigo ? 'Reparación ' + row.reparacion_codigo + ' · ' + row.descripcion : row.descripcion }))
    ].sort((a, b) => new Date(b.vendido_at) - new Date(a.vendido_at)).slice(0, 5);
    const base = summaryRows[0] || {};
    const summary = { ...base, ventas_mes: Number(base.ventas_mes || 0) + Number(manualMonth[0]?.total || 0) };
    return res.status(200).json({ summary, settings: settingsRows[0] || {}, recentRepairs, recentSales });
  } catch (error) {
    console.error('admin summary failed', error);
    return res.status(500).json({ error: 'No se pudo cargar el resumen.' });
  }
};
