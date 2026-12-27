const { neon } = require('@neondatabase/serverless');
const { randomUUID } = require('node:crypto');

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'Database is not configured yet' });
  }

  const name = clean(req.body?.name, 120);
  const phone = clean(req.body?.phone, 40);
  const brand = clean(req.body?.brand, 80);
  const model = clean(req.body?.model, 120);
  const issue = clean(req.body?.issue, 1200);
  const updatesOptIn = req.body?.whatsappUpdatesOptIn === true;

  if (!name || !phone || !brand || !model || !issue) {
    return res.status(400).json({ error: 'Name, phone, device and issue are required' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const customerRows = await sql`
      INSERT INTO customers (full_name, phone, whatsapp_opt_in)
      VALUES (${name}, ${phone}, ${updatesOptIn})
      RETURNING id
    `;
    const orderNumber = `DL-${randomUUID().slice(0, 8).toUpperCase()}`;
    const rows = await sql`
      INSERT INTO repair_orders (
        order_number, customer_id, device_brand, device_model,
        issue_description, whatsapp_updates_opt_in
      )
      VALUES (
        ${orderNumber}, ${customerRows[0].id}, ${brand}, ${model},
        ${issue}, ${updatesOptIn}
      )
      RETURNING order_number, status, created_at
    `;
    return res.status(201).json({ order: rows[0] });
  } catch (error) {
    console.error('repair request failed', error);
    return res.status(500).json({ error: 'Could not create repair request' });
  }
};
