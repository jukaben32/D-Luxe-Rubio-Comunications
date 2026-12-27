const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');

function clean(value, max) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    if (req.method === 'GET') {
      const rows = await sql`SELECT nombre_tienda, whatsapp, moneda FROM ajustes WHERE id=1 LIMIT 1`;
      return res.status(200).json({ settings: rows[0] || {} });
    }
    if (req.method === 'PATCH') {
      const nombreTienda = clean(req.body?.nombre_tienda, 120);
      const whatsappRaw = clean(req.body?.whatsapp, 30);
      const whatsapp = whatsappRaw ? whatsappRaw.replace(/\\D/g, '') : null;
      const moneda = clean(req.body?.moneda, 3).toUpperCase();
      if (!nombreTienda || (whatsapp && !/^\\d{8,15}$/.test(whatsapp)) || !/^[A-Z]{3}$/.test(moneda)) {
        return res.status(400).json({ error: 'Revisa nombre, número WhatsApp y código de moneda.' });
      }
      const rows = await sql`INSERT INTO ajustes (id, nombre_tienda, whatsapp, moneda) VALUES (1, ${nombreTienda}, ${whatsapp}, ${moneda}) ON CONFLICT (id) DO UPDATE SET nombre_tienda=EXCLUDED.nombre_tienda, whatsapp=EXCLUDED.whatsapp, moneda=EXCLUDED.moneda RETURNING nombre_tienda, whatsapp, moneda`;
      return res.status(200).json({ settings: rows[0] });
    }
    res.setHeader('Allow', 'GET, PATCH');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('admin settings failed', error);
    return res.status(500).json({ error: 'No se pudieron guardar los ajustes.' });
  }
};
