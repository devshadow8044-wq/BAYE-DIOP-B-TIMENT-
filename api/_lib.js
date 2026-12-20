const crypto = require('crypto');

const SECRET = process.env.CODE_SECRET || '';
const b64u = (s) => Buffer.from(s).toString('base64url');
const mac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');

function sign(payload) {
  const p = b64u(JSON.stringify(payload));
  return p + '.' + mac(p);
}

function read(token) {
  const [p, s] = String(token || '').split('.');
  if (!p || !s) return null;
  const a = Buffer.from(s), b = Buffer.from(mac(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()); } catch { return null; }
}

const codeHash = (email, code) =>
  crypto.createHmac('sha256', SECRET).update(email + ':' + code).digest('hex');

const safeEq = (x, y) => {
  const a = Buffer.from(String(x)), b = Buffer.from(String(y));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

module.exports = { crypto, sign, read, codeHash, safeEq, EMAIL_RE };
