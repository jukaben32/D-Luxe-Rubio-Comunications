const { neon } = require('@neondatabase/serverless');
const { isAuthenticated, unauthorized } = require('../_adminAuth');

const ASSET_BASE = 'https://d-luxe-rubio-comunications.vercel.app/img/accesorios/';
const DEMO_ACCESSORIES = [
  { model: 'Cover transparente', image: 'cover-transparente.jpg', price: 500, description: 'Artículo de demostración. Ajusta precio y stock desde el panel antes de vender.' },
  { model: 'Covers variados', image: 'covers-variados.jpg', price: 600, description: 'Artículo de demostración. Foto ilustrativa; confirma colores y compatibilidad.' },
  { model: 'Cargadores', image: 'cargadores-blancos.jpg', price: 750, description: 'Artículo de demostración. Confirma potencia y conector antes de vender.' },
  { model: 'Adaptadores USB-C', image: 'adaptadores-usb-c.jpg', price: 500, description: 'Artículo de demostración. Confirma el tipo de puerto antes de vender.' },
  { model: 'Audífonos inalámbricos', image: 'audifonos-inalambricos.jpg', price: 1200, description: 'Artículo de demostración. Ajusta precio y stock desde el panel.' },
  { model: 'Audífonos de diadema', image: 'audifonos-grandes.jpg', price: 1800, description: 'Artículo de demostración. Ajusta precio y stock desde el panel.' },
  { model: 'Bocina portátil compacta', image: 'bocina-bluetooth-compacta.jpg', price: 1500, description: 'Artículo de demostración. Ajusta precio y stock desde el panel.' },
  { model: 'Bocina blanca', image: 'bocina-blanca.jpg', price: 1200, description: 'Artículo de demostración. Ajusta precio y stock desde el panel.' }
];

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  if (!isAuthenticated(req)) return unauthorized(res);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'La base de datos todavía no está conectada.' });

  try {
    const sql = neon(process.env.DATABASE_URL);
    let added = 0;
    for (let index = 0; index < DEMO_ACCESSORIES.length; index++) {
      const item = DEMO_ACCESSORIES[index];
      const rows = await sql`INSERT INTO productos
        (tipo, marca, modelo, almacenamiento, condicion, estado_detalle, descripcion, bateria_pct, precio, stock, stock_minimo, imagen_url, publicado, orden)
        SELECT 'accesorio', 'Accesorios', ${item.model}, '', 'nuevo', '', ${item.description}, NULL, ${item.price}, 5, 1,
          ${ASSET_BASE + item.image}, true, ${10000 + index}
        WHERE NOT EXISTS (
          SELECT 1 FROM productos
          WHERE tipo = 'accesorio' AND marca = 'Accesorios' AND modelo = ${item.model}
        )
        RETURNING id`;
      if (rows.length) added++;
    }
    return res.status(200).json({ added, total: DEMO_ACCESSORIES.length });
  } catch (error) {
    console.error('demo accessory seed failed', error);
    return res.status(500).json({ error: 'No se pudieron preparar los accesorios de demostración.' });
  }
};
