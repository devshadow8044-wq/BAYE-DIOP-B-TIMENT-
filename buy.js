/* Achat d'un numéro depuis le solde du client.
   Vérifie le client, son solde, débite, crée la commande. Refuse si le solde est insuffisant. */
const { init } = require('./_fb');
const { toGroup, esc, money } = require('./_tg');

/* Prix officiels (à garder identiques à PRICE_NUM dans numero.html) */
const PRICES = {
  tiktok: { NO: 700 },
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(500).json({ ok: false, error: 'server', detail: 'FIREBASE_SERVICE_ACCOUNT absent sur Vercel' });
  try {
    const admin = init(), db = admin.firestore();
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const decoded = await admin.auth().verifyIdToken(token);
    const uid = decoded.uid;

    const b = req.body || {};
    const service = String(b.service || '').toLowerCase();
    const country = String(b.country || '').toUpperCase();
    const number = String(b.number || '').replace(/[^\d+]/g, '').slice(0, 20);
    if (!/^\+\d{6,15}$/.test(number)) return res.status(400).json({ ok: false, error: 'invalid' });
    let price = 0;

    const uref = db.collection('users').doc(uid);
    const orderRef = db.collection('orders').doc();
    const result = await db.runTransaction(async tx => {
      /* le numéro doit encore être disponible, puis il est marqué vendu */
      const nq = db.collection('numbers').where('number', '==', number).where('status', '==', 'available').limit(1);
      const ns = await tx.get(nq);
      if (ns.empty) throw Object.assign(new Error('sold'), { code: 'sold' });
      price = Number(ns.docs[0].data().now) || 0;
      if (!price) throw Object.assign(new Error('noprice'), { code: 'noprice' });
      const u = await tx.get(uref);
      if (!u.exists) throw Object.assign(new Error('user'), { code: 'user' });
      const d = u.data();
      if (d.blocked) throw Object.assign(new Error('blocked'), { code: 'blocked' });
      const cur = Number(d.balance) || 0;
      if (cur < price) throw Object.assign(new Error('funds'), { code: 'funds', balance: cur });
      const next = cur - price;
      tx.update(uref, { balance: next });
      tx.update(ns.docs[0].ref, { status: 'sold', soldTo: uid, soldAt: admin.firestore.FieldValue.serverTimestamp() });
      tx.set(db.collection('transactions').doc(), {
        uid, amount: -price, type: 'purchase', note: service + ' · ' + country + ' · ' + number,
        by: 'site', balanceAfter: next, createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      tx.set(orderRef, {
        uid, service, country, number, price, status: 'paid',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return { balance: next, username: d.username || uid };
    });
    const mask = n => n.length < 9 ? n : n.slice(0, 4) + '••••' + n.slice(-4);
    await toGroup([
      '🛒 <b>Achat payé</b>',
      '👤 ' + esc(result.username),
      '📱 ' + esc(service) + ' · ' + esc(country),
      '🔢 <code>' + esc(mask(number)) + '</code>',
      '💰 ' + money(price),
      '💼 Solde restant : ' + money(result.balance),
      '🧾 <code>' + orderRef.id + '</code>',
    ].join('\n')).catch(e => console.error('groupe', e && e.message));
    return res.status(200).json({ ok: true, orderId: orderRef.id, balance: result.balance });
  } catch (e) {
    if (e.code === 'funds') return res.status(402).json({ ok: false, error: 'funds', balance: e.balance });
    if (e.code === 'blocked') return res.status(403).json({ ok: false, error: 'blocked' });
    if (e.code === 'sold') return res.status(409).json({ ok: false, error: 'sold' });
    if (e.code === 'noprice') return res.status(400).json({ ok: false, error: 'noprice' });
    if (e.code === 'user') return res.status(404).json({ ok: false, error: 'user' });
    console.error('buy', e && e.message);
    return res.status(500).json({ ok: false, error: 'server', detail: String((e && e.message) || 'erreur').slice(0, 140) });
  }
};
