const { neon } = require('@neondatabase/serverless');

function clean(value, max) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Database is not configured yet' });

  const nombre = clean(req.body?.name, 120);
  const telefono = clean(req.body?.phone, 30);
  const marca = clean(req.body?.brand, 80);
  const modelo = clean(req.body?.model, 120);
  const servicio = clean(req.body?.service, 120) || 'Diagnóstico';
  const falla = clean(req.body?.issue, 1200);
  if (!nombre || !telefono || !marca || !modelo || !falla) {
    return res.status(400).json({ error: 'Name, phone, device and issue are required' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const customerRows = await sql`INSERT INTO clientes (nombre, telefono) VALUES (${nombre}, ${telefono}) ON CONFLICT (telefono) DO UPDATE SET nombre=EXCLUDED.nombre RETURNING id`;
    const equipo = [marca, modelo].filter(Boolean).join(' ');
    const rows = await sql`INSERT INTO reparaciones (cliente_id, equipo, servicio, falla_reportada) VALUES (${customerRows[0].id}, ${equipo}, ${servicio}, ${falla}) RETURNING codigo, estado, recibido_at`;
    return res.status(201).json({ order: rows[0] });
  } catch (error) {
    console.error('repair request failed', error);
    return res.status(500).json({ error: 'Could not create repair request' });
  }
};
