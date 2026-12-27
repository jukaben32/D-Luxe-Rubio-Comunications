const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');

const STATUSES = new Set(['recibido', 'diagnostico', 'en_reparacion', 'esperando_repuesto', 'listo', 'entregado', 'cancelado']);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    if (req.method === 'GET') {
      const repairs = await sql`SELECT r.id, r.codigo, r.equipo, r.servicio, r.falla_reportada, r.estado, r.precio_estimado, r.precio_final, r.notas, r.recibido_at, r.entregado_at, c.nombre, c.telefono FROM reparaciones r LEFT JOIN clientes c ON c.id = r.cliente_id ORDER BY r.recibido_at DESC LIMIT 100`;
      return res.status(200).json({ repairs });
    }
    if (req.method === 'PATCH') {
      const id = String(req.body?.id ?? '').trim();
      const estado = req.body?.estado;
      if (!/^\\d+$/.test(id) || !STATUSES.has(estado)) return res.status(400).json({ error: 'Estado de reparación no válido.' });
      const rows = await sql`UPDATE reparaciones SET estado=${estado}, entregado_at=CASE WHEN ${estado}='entregado' THEN COALESCE(entregado_at, now()) WHEN ${estado}='cancelado' THEN entregado_at ELSE NULL END WHERE id=${id} RETURNING id, codigo, estado, precio_estimado, precio_final, recibido_at, entregado_at`;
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
