const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');
const { ensureSalesSchema } = require('../_salesSchema');

const PAYMENT_METHODS = new Set(['efectivo', 'transferencia', 'tarjeta', 'otro']);

function text(value, max = 240) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function integer(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 1000 ? number : null;
}
function money(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 1000000
    ? Math.round(number * 100) / 100
    : null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    await ensureSalesSchema(sql);

    if (req.method === 'GET') {
      const [productRows, manualRows] = await Promise.all([
        sql`SELECT v.id, 'producto' AS tipo_operacion, v.producto_id, v.cliente_id, v.cantidad,
          v.precio_unit, v.total, v.vendido_at, v.metodo_pago, v.referencia_comprobante,
          p.tipo AS tipo_producto, p.marca, p.modelo, c.nombre AS cliente_nombre
          FROM ventas v
          LEFT JOIN productos p ON p.id = v.producto_id
          LEFT JOIN clientes c ON c.id = v.cliente_id
          ORDER BY v.vendido_at DESC LIMIT 100`,
        sql`SELECT c.id, c.tipo AS tipo_operacion, c.descripcion, c.reparacion_id, c.cliente_id,
          c.cantidad, c.precio_unit, c.total, c.metodo_pago, c.referencia_comprobante,
          c.cobrado_at AS vendido_at, cl.nombre AS cliente_nombre, r.codigo AS reparacion_codigo
          FROM cobros_manual c
          LEFT JOIN clientes cl ON cl.id = c.cliente_id
          LEFT JOIN reparaciones r ON r.id = c.reparacion_id
          ORDER BY c.cobrado_at DESC LIMIT 100`
      ]);
      const products = productRows.map(row => ({
        ...row,
        id: 'V-' + row.id,
        descripcion: [row.marca, row.modelo].filter(Boolean).join(' '),
        tipo: row.tipo_producto
      }));
      const manual = manualRows.map(row => ({
        ...row,
        id: 'C-' + row.id,
        descripcion: row.reparacion_codigo
          ? 'Reparación ' + row.reparacion_codigo + ' · ' + row.descripcion
          : row.descripcion
      }));
      const sales = [...products, ...manual]
        .sort((a, b) => new Date(b.vendido_at) - new Date(a.vendido_at))
        .slice(0, 100);
      return res.status(200).json({ sales });
    }

    if (req.method === 'POST') {
      const operation = text(req.body?.tipo_operacion, 32);
      const method = text(req.body?.metodo_pago, 32);
      const reference = text(req.body?.referencia_comprobante, 80) || null;
      const clientId = text(String(req.body?.cliente_id ?? ''), 24);
      const quantity = integer(req.body?.cantidad);
      const unitPrice = money(req.body?.precio_unit);
      if (!PAYMENT_METHODS.has(method) || (clientId && !/^\d+$/.test(clientId)) || !quantity || unitPrice === null) {
        return res.status(400).json({ error: 'Revisa el precio cobrado, la cantidad y el método de pago.' });
      }

      if (operation === 'producto') {
        const productId = text(String(req.body?.producto_id ?? ''), 24);
        if (!/^\d+$/.test(productId)) return res.status(400).json({ error: 'Selecciona un producto del inventario.' });
        const rows = await sql`INSERT INTO ventas
          (producto_id, cliente_id, cantidad, precio_unit, metodo_pago, referencia_comprobante)
          SELECT p.id, ${clientId || null}, ${quantity}, ${unitPrice}, ${method}, ${reference}
          FROM productos p
          WHERE p.id = ${productId} AND p.publicado = true AND p.stock >= ${quantity}
          RETURNING id, producto_id, cliente_id, cantidad, precio_unit, total, vendido_at, metodo_pago, referencia_comprobante`;
        if (!rows.length) return res.status(409).json({ error: 'El producto no está publicado o no hay unidades suficientes.' });
        return res.status(201).json({ sale: rows[0] });
      }

      if (!['reparacion', 'pieza', 'servicio'].includes(operation)) {
        return res.status(400).json({ error: 'Selecciona producto, reparación, pieza o servicio.' });
      }
      const description = text(req.body?.descripcion, 240);
      if (!description) return res.status(400).json({ error: 'Escribe el concepto cobrado.' });
      const total = Math.round(quantity * unitPrice * 100) / 100;
      const repairId = text(String(req.body?.reparacion_id ?? ''), 24);
      if (operation === 'reparacion' && !/^\d+$/.test(repairId)) {
        return res.status(400).json({ error: 'Selecciona la orden de reparación correspondiente.' });
      }

      let rows;
      if (/^\d+$/.test(repairId)) {
        rows = await sql`INSERT INTO cobros_manual
          (tipo, descripcion, reparacion_id, cliente_id, cantidad, precio_unit, total, metodo_pago, referencia_comprobante)
          SELECT ${operation}, ${description}, r.id, r.cliente_id, ${quantity}, ${unitPrice},
            ${total}, ${method}, ${reference}
          FROM reparaciones r WHERE r.id = ${repairId}
          RETURNING id, tipo, descripcion, reparacion_id, cliente_id, cantidad, precio_unit, total,
            metodo_pago, referencia_comprobante, cobrado_at AS vendido_at`;
      } else {
        rows = await sql`INSERT INTO cobros_manual
          (tipo, descripcion, reparacion_id, cliente_id, cantidad, precio_unit, total, metodo_pago, referencia_comprobante)
          VALUES (${operation}, ${description}, NULL, ${clientId || null}, ${quantity}, ${unitPrice},
            ${total}, ${method}, ${reference})
          RETURNING id, tipo, descripcion, reparacion_id, cliente_id, cantidad, precio_unit, total,
            metodo_pago, referencia_comprobante, cobrado_at AS vendido_at`;
      }
      if (!rows.length) return res.status(404).json({ error: 'No encontramos esa orden de reparación.' });
      return res.status(201).json({ sale: rows[0] });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('admin sales request failed', error);
    const message = String(error?.message || '');
    if (/stock|quantity|inventory/i.test(message)) return res.status(409).json({ error: 'No hay unidades suficientes para completar esa venta.' });
    return res.status(500).json({ error: 'No se pudo registrar la operación.' });
  }
};
