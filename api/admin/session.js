const { timingSafeEqual } = require('node:crypto');
const { configured, isAuthenticated, setSession, clearSession } = require('../_adminAuth');
const { neon } = require('@neondatabase/serverless');
const { ensureSalesSchema } = require('../_salesSchema');

const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 6;

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

function matchesPassword(input, expected) {
  const a = Buffer.from(String(input || ''));
  const b = Buffer.from(String(expected || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const authenticated = isAuthenticated(req);
    if (authenticated && process.env.DATABASE_URL) {
      try { await ensureSalesSchema(neon(process.env.DATABASE_URL)); }
      catch (error) { console.error('sales schema setup failed', error); return res.status(503).json({ error: 'No se pudo preparar el registro de ventas.' }); }
    }
    return res.status(200).json({ configured: configured(), authenticated });
  }
  if (req.method === 'DELETE') {
    clearSession(res);
    return res.status(200).json({ authenticated: false });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido.' });
  if (!configured()) return res.status(503).json({ error: 'Configura ADMIN_PASSWORD y ADMIN_SESSION_SECRET en Vercel.' });

  const now = Date.now();
  const key = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const recent = (attempts.get(key) || []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    res.setHeader('Retry-After', '900');
    return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos.' });
  }
  recent.push(now);
  attempts.set(key, recent);

  if (!matchesPassword(req.body?.password, process.env.ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'La contraseña no coincide.' });
  }
  attempts.delete(key);
  if (process.env.DATABASE_URL) {
    try { await ensureSalesSchema(neon(process.env.DATABASE_URL)); }
    catch (error) { console.error('sales schema setup failed', error); return res.status(503).json({ error: 'No se pudo preparar el registro de ventas.' }); }
  }
  setSession(res);
  return res.status(200).json({ authenticated: true });
};
