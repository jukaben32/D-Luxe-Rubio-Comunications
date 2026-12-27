const { createHmac, timingSafeEqual } = require('node:crypto');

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
  if (!process.env.WHATSAPP_APP_SECRET) {
    return res.status(503).json({ error: 'Webhook is not configured yet' });
  }

  // Validate Meta's signature before acknowledging an event. Conversation storage
  // is intentionally not assumed: the production Neon schema has no message table.
  const rawBody = req.rawBody;
  if (!rawBody || !validSignature(rawBody, req.headers['x-hub-signature-256'], process.env.WHATSAPP_APP_SECRET)) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }
  try {
    if (typeof req.body !== 'object' && rawBody) JSON.parse(rawBody.toString('utf8'));
    return res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('WhatsApp webhook payload was invalid', error);
    return res.status(400).json({ error: 'Invalid webhook payload' });
  }
};
