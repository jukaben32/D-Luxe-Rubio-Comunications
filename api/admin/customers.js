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
    const customers = await sql`SELECT c.id, c.nombre, c.telefono, c.email, c.notas,
      COALESCE(operaciones.compras, 0)::int AS compras,
      COALESCE(operaciones.total_comprado, 0) AS total_comprado
      FROM clientes c
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS compras, COALESCE(SUM(registro.total), 0) AS total_comprado
        FROM (
          SELECT total FROM ventas WHERE cliente_id = c.id
          UNION ALL
          SELECT total FROM cobros_manual WHERE cliente_id = c.id
        ) registro
      ) operaciones ON true
      ORDER BY c.id DESC LIMIT 200`;
    return res.status(200).json({ customers });
  } catch (error) {
    console.error('admin customers failed', error);
    return res.status(500).json({ error: 'No se pudieron cargar los clientes.' });
  }
};
