const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');
const { productImageFor } = require('../_productImages');
const withImage = (product) => ({ ...product, imagen_url: productImageFor(product) });

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function integer(value, min, max, fallback = null) {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
}
function decimal(value, min, max) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : NaN;
}
function normalize(body) {
  const marca = text(body.marca, 80);
  const modelo = text(body.modelo, 120);
  const condicion = body.condicion;
  const tipo = body.tipo || 'telefono';
  const almacenamiento = text(body.almacenamiento, 32);
  const estadoDetalle = text(body.estado_detalle, 100);
  const descripcion = text(body.descripcion, 1200);
  const bateriaPct = integer(body.bateria_pct, 1, 100, null);
  const precio = decimal(body.precio, 0, 1000000);
  const stock = integer(body.stock, 0, 1000000, NaN);
  const stockMinimo = integer(body.stock_minimo, 0, 1000000, 1);
  const imagenUrl = text(body.imagen_url, 1000);
  const orden = integer(body.orden, -1000000, 1000000, 0);
  if (!marca || !modelo || !['nuevo', 'usado'].includes(condicion) || !['telefono', 'tablet', 'portatil', 'accesorio'].includes(tipo)) return null;
  if ([bateriaPct, precio, stock, stockMinimo, orden].some(Number.isNaN)) return null;
  if (condicion === 'usado' && !estadoDetalle) return null;
  if (imagenUrl && !/^https:\/\//i.test(imagenUrl) && !/^\/api\/images\/\d+$/.test(imagenUrl)) return null;
  return { tipo, marca, modelo, almacenamiento, condicion, estado_detalle: estadoDetalle, descripcion, bateria_pct: bateriaPct, precio, stock, stock_minimo: stockMinimo, imagen_url: imagenUrl || null, publicado: body.publicado === true, orden };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    if (req.method === 'GET') {
      const products = await sql`SELECT id, tipo, marca, modelo, almacenamiento, condicion, estado_detalle, descripcion, bateria_pct, precio, stock, stock_minimo, imagen_url, publicado, orden FROM productos ORDER BY orden ASC, id DESC`;
      return res.status(200).json({ products: products.map(withImage) });
    }
    if (req.method === 'POST') {
      const item = normalize(req.body || {});
      if (!item) return res.status(400).json({ error: 'Revisa los campos del teléfono.' });
      const rows = await sql`INSERT INTO productos (tipo, marca, modelo, almacenamiento, condicion, estado_detalle, descripcion, bateria_pct, precio, stock, stock_minimo, imagen_url, publicado, orden) VALUES (${item.tipo}, ${item.marca}, ${item.modelo}, ${item.almacenamiento}, ${item.condicion}, ${item.estado_detalle}, ${item.descripcion}, ${item.bateria_pct}, ${item.precio}, ${item.stock}, ${item.stock_minimo}, ${item.imagen_url}, ${item.publicado}, ${item.orden}) RETURNING id, tipo, marca, modelo, almacenamiento, condicion, estado_detalle, descripcion, bateria_pct, precio, stock, stock_minimo, imagen_url, publicado, orden`;
      return res.status(201).json({ product: withImage(rows[0]) });
    }
    if (req.method === 'PATCH') {
      const id = text(String(req.body?.id ?? ''), 24);
      const item = normalize(req.body || {});
      if (!/^\d+$/.test(id) || !item) return res.status(400).json({ error: 'Datos de producto no válidos.' });
      const rows = await sql`UPDATE productos SET tipo=${item.tipo}, marca=${item.marca}, modelo=${item.modelo}, almacenamiento=${item.almacenamiento}, condicion=${item.condicion}, estado_detalle=${item.estado_detalle}, descripcion=${item.descripcion}, bateria_pct=${item.bateria_pct}, precio=${item.precio}, stock=${item.stock}, stock_minimo=${item.stock_minimo}, imagen_url=${item.imagen_url}, publicado=${item.publicado}, orden=${item.orden} WHERE id=${id} RETURNING id, tipo, marca, modelo, almacenamiento, condicion, estado_detalle, descripcion, bateria_pct, precio, stock, stock_minimo, imagen_url, publicado, orden`;
      if (!rows.length) return res.status(404).json({ error: 'No encontramos ese equipo.' });
      return res.status(200).json({ product: withImage(rows[0]) });
    }
    if (req.method === 'DELETE') {
      const id = text(String(req.body?.id ?? ''), 24);
      if (!/^\d+$/.test(id)) return res.status(400).json({ error: 'Identificador no válido.' });
      const rows = await sql`UPDATE productos SET publicado=false WHERE id=${id} RETURNING id`;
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
