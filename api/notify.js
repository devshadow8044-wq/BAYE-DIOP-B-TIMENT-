/* Appelé par le site quand un client envoie une demande de dépôt : prévient les admins sur Telegram. */
const { init } = require('./_fb');
const { call, admins, depositText, depositButtons, toGroup } = require('./_tg');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  try {
    const admin = init(), db = admin.firestore();
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const decoded = await admin.auth().verifyIdToken(token);
    const id = String((req.body || {}).depositId || '');
    if (!id) return res.status(400).json({ ok: false });

    const ref = db.collection('deposits').doc(id), snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ ok: false });
    const dep = snap.data();
    if (dep.uid !== decoded.uid || dep.status !== 'pending' || dep.notified) return res.status(403).json({ ok: false });

    const u = await db.collection('users').doc(dep.uid).get();
    const text = depositText(id, dep, u.exists ? u.data().username : null);
    let dupLine = '';
    if (dep.reference) {
      const same = await db.collection('deposits').where('reference', '==', dep.reference).get();
      if (same.size > 1) dupLine = '\n\n⚠️ <b>ID déjà utilisé ' + same.size + ' fois</b> : vérifie avant de valider.';
    }
    for (const a of admins()) {
      await call('sendMessage', { chat_id: a, text: text + dupLine, parse_mode: 'HTML', ...depositButtons(id) });
    }
    await toGroup(text + dupLine, depositButtons(id)).catch(e => console.error('groupe', e && e.message));
    await ref.update({ notified: true });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('notify', e && e.message);
    return res.status(500).json({ ok: false });
  }
};
