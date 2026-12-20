const { crypto, sign, codeHash, EMAIL_RE } = require('./_lib');

const TTL_MS = 10 * 60 * 1000;

/* Envoie l'e-mail avec le premier service configuré :
   Brevo (BREVO_API_KEY + BREVO_SENDER), sinon Gmail (GMAIL_USER + GMAIL_APP_PASSWORD), sinon Resend (RESEND_API_KEY + MAIL_FROM).
   Renvoie true si envoyé, false si échec, null si rien n'est configuré. */
async function sendMail({ to, subject, html, text }) {
  const { BREVO_API_KEY, BREVO_SENDER, GMAIL_USER, GMAIL_APP_PASSWORD, RESEND_API_KEY, MAIL_FROM } = process.env;

  if (BREVO_API_KEY && BREVO_SENDER) {
    try {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': BREVO_API_KEY.trim(), 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'DEV PAPINO OTP', email: BREVO_SENDER.trim() },
          to: [{ email: to }],
          subject,
          htmlContent: html,
          textContent: text,
        }),
      });
      if (!r.ok) console.error('Brevo error:', r.status, await r.text());
      return r.ok;
    } catch (e) {
      console.error('Brevo error:', e && e.message);
      return false;
    }
  }

  if (GMAIL_USER && GMAIL_APP_PASSWORD) {
    try {
      const nodemailer = require('nodemailer');
      const t = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s+/g, '') },
      });
      await t.sendMail({ from: `DEV PAPINO OTP <${GMAIL_USER}>`, to, subject, html, text });
      return true;
    } catch (e) {
      console.error('Gmail error:', e && e.message);
      return false;
    }
  }

  if (RESEND_API_KEY && MAIL_FROM) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, html, text }),
      });
      if (!r.ok) console.error('Resend error:', r.status, await r.text());
      return r.ok;
    } catch (e) {
      console.error('Resend error:', e && e.message);
      return false;
    }
  }
  return null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  /* Diagnostic : ouvre /api/send-code dans le navigateur pour voir ce qui est configuré (aucun secret affiché) */
  if (req.method === 'GET') {
    const e = process.env;
    return res.status(200).json({
      ok: true,
      api: 'en ligne',
      CODE_SECRET: !!e.CODE_SECRET,
      brevo: !!(e.BREVO_API_KEY && e.BREVO_SENDER),
      gmail: !!(e.GMAIL_USER && e.GMAIL_APP_PASSWORD),
      resend: !!(e.RESEND_API_KEY && e.MAIL_FROM),
    });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });

  if (!process.env.CODE_SECRET) {
    console.error('CODE_SECRET manquant');
    return res.status(500).json({ ok: false, error: 'config' });
  }

  const email = String((req.body || {}).email || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ ok: false, error: 'email' });
  }

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const spaced = code.slice(0, 3) + ' ' + code.slice(3);

  const html = `
  <div style="background:#05030f;padding:32px 16px;font-family:Arial,sans-serif">
    <div style="max-width:420px;margin:0 auto;background:#120a33;border:1px solid #5b3fb5;border-radius:24px;padding:32px 24px;text-align:center;color:#ece9ff">
      <div style="font-size:20px;font-weight:800;letter-spacing:.5px;color:#d9a9ff">DEV PAPINO OTP</div>
      <p style="color:#b9b2e6;font-size:15px;margin:18px 0 6px">Ton code de vérification</p>
      <div style="font-size:38px;font-weight:800;letter-spacing:8px;color:#ffffff;background:#1d1250;border:1px solid #7c3aed;border-radius:16px;padding:16px 8px;margin:10px 0">${spaced}</div>
      <p style="color:#9a93c4;font-size:13px;margin:16px 0 0">Il expire dans 10 minutes. Si tu n'as rien demandé, ignore cet e-mail.</p>
    </div>
  </div>`;

  const sent = await sendMail({
    to: email,
    subject: 'Ton code DEV PAPINO OTP : ' + spaced,
    html,
    text: 'Ton code DEV PAPINO OTP : ' + spaced + '. Il expire dans 10 minutes.',
  });

  if (sent === null) return res.status(500).json({ ok: false, error: 'config' });
  if (!sent) return res.status(502).json({ ok: false, error: 'mail' });

  const token = sign({ e: email, h: codeHash(email, code), x: Date.now() + TTL_MS });
  return res.status(200).json({ ok: true, token });
};
