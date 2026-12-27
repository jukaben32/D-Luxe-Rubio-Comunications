const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function number(value, min, max, fallback = null) {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
}
function normalize(body) {
  const name = text(body.name, 160);
  const brand = text(body.brand, 80);
  const model = text(body.model, 120);
  const condition = body.condition;
  const storage = number(body.storage_gb, 1, 4096, null);
  const battery = number(body.battery_health, 1, 100, null);
  const price = number(body.price_cents, 0, 100000000, NaN);
  const stock = number(body.stock, 0, 1000000, NaN);
  const warranty = number(body.warranty_days, 0, 3650, 0);
  const image = text(body.image_url, 1000);
  if (!name || !brand || !model || !['new', 'used'].includes(condition)) return null;
  if ([storage, battery, price, stock, warranty].some(Number.isNaN)) return null;
  if (condition === 'used' && battery !== null && (battery < 1 || battery > 100)) return null;
  if (image && !/^https:\/\//i.test(image)) return null;
  return { name, brand, model, condition, storage_gb: storage, battery_health: battery, price_cents: price, stock, warranty_days: warranty, image_url: image || null };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });

  const sql = neon(process.env.DATABASE_URL);
  try {
    if (req.method === 'GET') {
      const products = await sql`SELECT id, name, brand, model, condition, storage_gb, battery_health, price_cents, stock, warranty_days, image_url, is_active, created_at, updated_at FROM products WHERE is_active = true ORDER BY updated_at DESC`;
      return res.status(200).json({ products });
    }
    if (req.method === 'POST') {
      const item = normalize(req.body || {});
      if (!item) return res.status(400).json({ error: 'Revisa los campos del teléfono. Nombre, marca, modelo, precio y stock son obligatorios.' });
      const rows = await sql`INSERT INTO products (name, brand, model, condition, storage_gb, battery_health, price_cents, stock, warranty_days, image_url) VALUES (${item.name}, ${item.brand}, ${item.model}, ${item.condition}, ${item.storage_gb}, ${item.battery_health}, ${item.price_cents}, ${item.stock}, ${item.warranty_days}, ${item.image_url}) RETURNING id, name, brand, model, condition, storage_gb, battery_health, price_cents, stock, warranty_days, image_url, is_active, created_at, updated_at`;
      return res.status(201).json({ product: rows[0] });
    }
    if (req.method === 'PATCH') {
      const id = text(req.body?.id, 80);
      const item = normalize(req.body || {});
      if (!id || !item) return res.status(400).json({ error: 'Datos de producto no válidos.' });
      const rows = await sql`UPDATE products SET name=${item.name}, brand=${item.brand}, model=${item.model}, condition=${item.condition}, storage_gb=${item.storage_gb}, battery_health=${item.battery_health}, price_cents=${item.price_cents}, stock=${item.stock}, warranty_days=${item.warranty_days}, image_url=${item.image_url}, updated_at=now() WHERE id=${id} AND is_active=true RETURNING id, name, brand, model, condition, storage_gb, battery_health, price_cents, stock, warranty_days, image_url, is_active, created_at, updated_at`;
      if (!rows.length) return res.status(404).json({ error: 'No encontramos ese equipo.' });
      return res.status(200).json({ product: rows[0] });
    }
    if (req.method === 'DELETE') {
      const id = text(req.body?.id, 80);
      if (!id) return res.status(400).json({ error: 'Falta el identificador del equipo.' });
      const rows = await sql`UPDATE products SET is_active=false, updated_at=now() WHERE id=${id} AND is_active=true RETURNING id`;
      if (!rows.length) return res.status(404).json({ error: 'No encontramos ese equipo.' });
      return res.status(200).json({ archived: true, id });
    }
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('admin products request failed', error);
    return res.status(500).json({ error: 'No se pudo completar la operación.' });
  }
};
