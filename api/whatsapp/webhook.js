const { createHmac, timingSafeEqual } = require('node:crypto');

function validSignature(rawBody, header, appSecret) {
  if (typeof header !== 'string' || !header.startsWith('sha256=') || !appSecret) return false;
  const expected = Buffer.from(
    'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex')
  );
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Meta signs the exact bytes it sends. Vercel's Node runtime does not expose
// req.rawBody, so read the request stream ourselves. Do not touch req.body
// before this: Vercel's body getter consumes the stream.
async function readRawBody(req) {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

async function handler(req, res) {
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
  let rawBody;
  try {
    rawBody = await readRawBody(req);
  } catch (error) {
    console.error('WhatsApp webhook body could not be read', error);
    return res.status(400).json({ error: 'Invalid webhook payload' });
  }
  if (!rawBody.length || !validSignature(rawBody, req.headers['x-hub-signature-256'], process.env.WHATSAPP_APP_SECRET)) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }
  try {
    JSON.parse(rawBody.toString('utf8'));
    return res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('WhatsApp webhook payload was invalid', error);
    return res.status(400).json({ error: 'Invalid webhook payload' });
  }
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
