const { createHmac, timingSafeEqual } = require('node:crypto');
const { neon } = require('@neondatabase/serverless');

function validSignature(rawBody, header, appSecret) {
  if (!header?.startsWith('sha256=') || !appSecret) return false;
  const expected = Buffer.from(
    'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex')
  );
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Verification failed');
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  }
  if (!process.env.WHATSAPP_APP_SECRET || !process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'Webhook is not configured yet' });
  }

  // Vercel exposes the raw request body for signature validation when configured
  // with a Node.js function; fail closed if the runtime does not provide it.
  const rawBody = req.rawBody;
  if (!rawBody || !validSignature(rawBody, req.headers['x-hub-signature-256'], process.env.WHATSAPP_APP_SECRET)) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }
  try {
    const body = typeof req.body === 'object' ? req.body : JSON.parse(rawBody.toString('utf8'));
    const entries = body.entry || [];
    const sql = neon(process.env.DATABASE_URL);
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        for (const message of change.value?.messages || []) {
          await sql`
            INSERT INTO whatsapp_events (meta_message_id, sender_phone, event_type, payload)
            VALUES (${message.id || null}, ${message.from || null}, ${message.type || 'message'}, ${JSON.stringify(message)}::jsonb)
            ON CONFLICT (meta_message_id) DO NOTHING
          `;
        }
      }
    }
    return res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('WhatsApp webhook handling failed', error);
    return res.status(500).json({ error: 'Could not process webhook event' });
  }
};
