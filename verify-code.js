const { read, codeHash, safeEq, EMAIL_RE } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!process.env.CODE_SECRET) return res.status(500).json({ ok: false, error: 'config' });

  const b = req.body || {};
  const email = String(b.email || '').trim().toLowerCase();
  const code = String(b.code || '').replace(/\D/g, '');
  if (!EMAIL_RE.test(email) || code.length !== 6) {
    return res.status(400).json({ ok: false, error: 'invalid' });
  }

  const t = read(b.token);
  if (!t || t.e !== email) return res.status(400).json({ ok: false, error: 'invalid' });
  if (Date.now() > t.x) return res.status(400).json({ ok: false, error: 'expired' });
  if (!safeEq(codeHash(email, code), t.h)) return res.status(400).json({ ok: false, error: 'invalid' });

  return res.status(200).json({ ok: true });
};
