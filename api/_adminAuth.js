const { createHmac, timingSafeEqual } = require('node:crypto');

const COOKIE = 'dluxe_admin';
const SESSION_SECONDS = 60 * 60 * 8;

function configured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_SESSION_SECRET);
}

function signature(value) {
  return createHmac('sha256', process.env.ADMIN_SESSION_SECRET).update(value).digest('base64url');
}

function cookieValue(req) {
  const raw = req.headers.cookie || '';
  const pair = raw.split(';').map(v => v.trim()).find(v => v.startsWith(COOKIE + '='));
  return pair ? decodeURIComponent(pair.slice(COOKIE.length + 1)) : '';
}

function isAuthenticated(req) {
  if (!configured()) return false;
  const token = cookieValue(req);
  const dot = token.lastIndexOf('.');
  if (dot < 1) return false;
  const payload = token.slice(0, dot);
  const received = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(signature(payload));
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function setSession(res) {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString('base64url');
  const token = payload + '.' + signature(payload);
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_SECONDS}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
}

function unauthorized(res) {
  return res.status(401).json({ error: 'Inicia sesión para continuar.' });
}

module.exports = { configured, isAuthenticated, setSession, clearSession, unauthorized };
