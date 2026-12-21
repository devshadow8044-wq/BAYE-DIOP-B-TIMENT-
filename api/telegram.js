/* Bot admin DEV PAPINO OTP : reçoit les messages Telegram (webhook) et modifie la base Firebase.
   Le site lit la même base, donc tout ce que tu fais ici s'affiche sur le site. */
const { init } = require('./_fb');
const { call, admins, esc, money, depositText, depositButtons, toGroup } = require('./_tg');

const send = (chat, text, extra) =>
  call('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });

async function sendLong(chat, lines, head) {
  let buf = head ? head + '\n\n' : '';
  for (const l of lines) {
    if (buf.length + l.length > 3500) { await send(chat, buf); buf = ''; }
    buf += l + '\n';
  }
  if (buf.trim()) await send(chat, buf);
}

const when = t => { try { return t.toDate().toLocaleString('fr-FR', { timeZone: 'UTC' }) + ' UTC'; } catch { return '—'; } };

const HELP = `╭─────────────────╮
   🛠 <b>ESPACE ADMIN</b>
   <i>DEV PAPINO OTP</i>
╰─────────────────╯

💼 <b>CLIENTS</b>
┣ /client <code>pseudo</code>  ·  fiche
┣ /credit <code>pseudo 5000</code>  ·  ajouter
┣ /debit <code>pseudo 2000</code>  ·  retirer
┣ /historique <code>pseudo</code>
┣ /bloquer · /debloquer <code>pseudo</code>
┗ /derniers  ·  /top

💳 <b>DÉPÔTS & ACHATS</b>
┣ /depots  ·  dépôts en attente
┣ /commandes <code>10</code>
┗ /stats  ·  chiffres du site

🛒 <b>SERVICES & PRIX</b>
┣ /services
┣ /service_ajouter <code>id Nom</code>
┣ /service_on · /service_off <code>id</code>
┣ /prix <code>id PAYS montant</code>
┣ /prix_liste <code>id</code>  ·  /prix_supprimer <code>id PAYS</code>

📢 <b>ANNONCES</b>
┣ /annonce <code>texte</code>
┗ /annonce_off

👇 <i>Utilise les boutons ci-dessous</i>`;

/* indicatifs acceptés pour les numéros */
const DIALS = { SV:'503', CI:'225', TW:'886', GR:'30', IL:'972', SN:'221', KM:'269', GH:'233', DJ:'253', ME:'382', TR:'90', PA:'507', NO:'47' };
const SVCS = [['tiktok','🎵 TikTok'],['whatsapp','💬 WhatsApp'],['telegram','✈️ Telegram'],['facebook','📘 Facebook'],['instagram','📸 Instagram']];
const flagOf = code => String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));
const grid = (items, cols = 2) => { const rows = []; for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols)); return { inline_keyboard: rows }; };
const stRef = (db, chat) => db.collection('admin_state').doc(String(chat));

/* ajoute une liste de numéros pour un service et un pays, renvoie le résumé */
async function addNumbers(db, admin, svc, code, raws, prices) {
  const dial = DIALS[code];
  let added = 0, dup = 0; const bad = [];
  for (const r of raws) {
    let n = r.replace(/[^\d+]/g, '');
    if (!n) continue;
    if (!n.startsWith('+')) n = '+' + dial + n.replace(/^0+/, '');
    if (!n.startsWith('+' + dial) || !/^\+\d{8,15}$/.test(n)) { bad.push(r); continue; }
    const ex = await db.collection('numbers').where('number', '==', n).limit(1).get();
    if (!ex.empty) { dup++; continue; }
    await db.collection('numbers').add({ service: svc, country: code, number: n, status: 'available', old: prices ? prices.old : null, now: prices ? prices.now : null, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    added++;
  }
  let msg = '✅ <b>' + added + '</b> numéro' + (added > 1 ? 's' : '') + ' ajouté' + (added > 1 ? 's' : '') + '\n📱 ' + svc + ' · ' + flagOf(code) + ' ' + code;
  if (dup) msg += '\n♻️ ' + dup + ' déjà présent' + (dup > 1 ? 's' : '');
  if (bad.length) msg += '\n⚠️ Ignoré : ' + bad.map(esc).join(', ');
  return msg;
}

const maskN = n => { const d = String(n).replace(/\D/g, ''); return d.length < 9 ? '+' + d : '+' + d.slice(0, 3) + '••••' + d.slice(-4); };

const KB = { keyboard: [
  [{ text: '➕ Ajouter' }, { text: '🗑 Supprimer' }],
  [{ text: '🗂 Numéros' }, { text: '💳 Dépôts' }],
  [{ text: '💰 Solde' }, { text: '📊 Stats' }],
  [{ text: '👥 Clients' }],
], resize_keyboard: true, is_persistent: true };
const TEXT_MAP = {
  '➕ Ajouter': 'numero_aide', '🗑 Supprimer': 'supp_aide', '🗂 Numéros': 'numeros',
  '💳 Dépôts': 'depots', '💰 Solde': 'solde_aide', '📊 Stats': 'stats', '👥 Clients': 'clients',
};
const MENU = { reply_markup: { inline_keyboard: [
  [{ text: '📊 Stats', callback_data: 'menu:stats' }, { text: '💳 Dépôts', callback_data: 'menu:depots' }],
  [{ text: '🧾 Commandes', callback_data: 'menu:commandes' }, { text: '🆕 Derniers inscrits', callback_data: 'menu:derniers' }],
  [{ text: '🛠 Services', callback_data: 'menu:services' }, { text: '🏆 Top soldes', callback_data: 'menu:top' }],
] } };

/* ───── outils base de données ───── */
async function findUser(db, key) {
  key = String(key || '').trim().toLowerCase();
  if (!key) return null;
  if (key.includes('@') && key.indexOf('@') > 0) {
    const q = await db.collection('users').where('email', '==', key).limit(1).get();
    return q.empty ? null : { id: q.docs[0].id, ref: q.docs[0].ref, data: q.docs[0].data() };
  }
  const n = await db.collection('usernames').doc(key.replace(/^@/, '')).get();
  if (!n.exists) return null;
  const ref = db.collection('users').doc(n.data().uid), s = await ref.get();
  return s.exists ? { id: s.id, ref, data: s.data() } : null;
}

async function adjust(db, admin, uid, delta, type, note, by) {
  const ref = db.collection('users').doc(uid);
  return db.runTransaction(async tx => {
    const s = await tx.get(ref);
    if (!s.exists) throw new Error('Client introuvable');
    const cur = Number(s.data().balance) || 0, next = cur + delta;
    if (next < 0) throw new Error('Solde insuffisant (' + money(cur) + ')');
    tx.update(ref, { balance: next });
    tx.set(db.collection('transactions').doc(), {
      uid, amount: delta, type, note: note || '', by: String(by), balanceAfter: next,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { before: cur, after: next, username: s.data().username };
  });
}

async function decideDeposit(db, admin, id, ok, by) {
  const dref = db.collection('deposits').doc(id);
  return db.runTransaction(async tx => {
    const d = await tx.get(dref);
    if (!d.exists) throw new Error('Dépôt introuvable');
    const dep = d.data();
    if (dep.status !== 'pending') return { already: dep.status, dep };
    const uref = db.collection('users').doc(dep.uid);
    const u = await tx.get(uref);
    const username = u.exists ? u.data().username : dep.uid;
    const ts = admin.firestore.FieldValue.serverTimestamp();
    if (ok) {
      if (!u.exists) throw new Error('Client introuvable');
      const next = (Number(u.data().balance) || 0) + Number(dep.amount);
      tx.update(uref, { balance: next });
      tx.set(db.collection('transactions').doc(), {
        uid: dep.uid, amount: Number(dep.amount), type: 'deposit', note: 'Dépôt ' + (dep.method || ''), by: String(by), balanceAfter: next, createdAt: ts,
      });
    }
    tx.update(dref, { status: ok ? 'approved' : 'refused', decidedAt: ts, decidedBy: String(by) });
    return { dep, username };
  });
}

const amountOf = v => { const n = Number(String(v || '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
const need = (cond, msg) => { if (!cond) throw new Error(msg); };

/* ───── commandes ───── */
const CMD = {
  async aide({ chat }) { await send(chat, HELP, { reply_markup: KB }); },
  async menu({ chat }) { await send(chat, '✨ <b>Menu admin prêt.</b>\nChoisis une action ci-dessous.', { reply_markup: KB }); },
  async prix_aide({ chat }) {
    await send(chat, '💲 <b>Changer un prix</b>\n\nÉcris :\n<code>/prix whatsapp SN 500</code>\n\nPays : code ISO (SN, FR, NO…) ou <code>*</code> pour tous.', { reply_markup: KB });
  },
  async numero_aide({ db, chat }) {
    await stRef(db, chat).set({ step: 'svc' });
    await send(chat, '➕ <b>Ajouter des numéros</b>\n\n1️⃣ Choisis le service :', { reply_markup: grid(SVCS.map(([k, l]) => ({ text: l, callback_data: 'ad:s:' + k }))) });
  },
  async solde_aide({ db, chat }) {
    await stRef(db, chat).set({ step: 'solde' });
    await send(chat, '💰 <b>Solde d’un client</b>\n\nEnvoie son pseudo ou son e-mail.', { reply_markup: KB });
  },
  async solde({ db, a, chat }) {
    const u = await findUser(db, a[0]); need(u, 'Client introuvable.');
    await send(chat, '💰 <b>' + esc(u.data.username) + '</b>\n' + money(u.data.balance), { reply_markup: KB });
  },
  async supp_aide({ chat }) {
    const b = SVCS.map(([k, l]) => ({ text: l, callback_data: 'dl:s:' + k }));
    await send(chat, '🗑 <b>Supprimer un numéro</b>\nChoisis le service :', { reply_markup: grid(b) });
  },
  async clients({ db, chat }) { await userList(db, chat, 0, null); },
  async annuler({ db, chat }) { await stRef(db, chat).delete().catch(() => {}); await send(chat, '↩️ Annulé.', { reply_markup: KB }); },
  async numero_aide_ancien({ chat }) {
    await send(chat, '➕ <b>Ajouter des numéros</b>\n\nÉcris :\n<code>/numero_ajouter tiktok NO +4794869778</code>\n\nTu peux en mettre plusieurs, un par ligne :\n<code>/numero_ajouter tiktok NO\n94869778\n94870530</code>\n\nPays : SN, NO, CI, GR… Sans le + , le préfixe du pays est ajouté tout seul.', { reply_markup: KB });
  },
  async numero_ajouter({ db, admin, a, chat }) {
    const svc = (a[0] || '').toLowerCase(), code = (a[1] || '').toUpperCase(), dial = DIALS[code];
    need(/^[a-z0-9_-]{2,30}$/.test(svc) && dial, 'Format : /numero_ajouter service PAYS numéros   (ex. /numero_ajouter tiktok NO +4794869778)');
    const raw = a.slice(2);
    need(raw.length, 'Ajoute au moins un numéro après le pays.');
    await send(chat, await addNumbers(db, admin, svc, code, raw, null), { reply_markup: KB });
  },
  async numeros({ db, a, chat }) {
    const svc = (a[0] || '').toLowerCase();
    const q = await db.collection('numbers').where('status', '==', 'available').get();
    let rows = q.docs.map(d => d.data()).filter(x => !svc || x.service === svc);
    if (!rows.length) return send(chat, '🗂 Aucun numéro disponible' + (svc ? ' pour ' + esc(svc) : '') + '.', { reply_markup: KB });
    const lines = rows.slice(0, 60).map(x => '• ' + esc(x.service) + ' · ' + esc(x.country) + ' · <code>' + esc(maskN(x.number)) + '</code>');
    await sendLong(chat, lines, '🗂 <b>Numéros disponibles</b> (' + rows.length + ')');
  },
  async numero_supprimer({ db, a, chat }) {
    const n = (a[0] || '').replace(/[^\d+]/g, ''); need(n, 'Format : /numero_supprimer +4794869778');
    const q = await db.collection('numbers').where('number', '==', n).where('status', '==', 'available').limit(1).get();
    need(!q.empty, 'Numéro disponible introuvable.');
    await q.docs[0].ref.update({ status: 'removed' });
    await send(chat, '🗑 Numéro retiré : <code>' + esc(maskN(n)) + '</code>', { reply_markup: KB });
  },

  async annonce_aide({ chat }) {
    await send(chat, '📢 <b>Annonce</b>\n\nÉcris :\n<code>/annonce Ton message</code>\n\nElle s’affiche à tous les clients sur le site.', { reply_markup: KB });
  },
  async start(c) { await CMD.menu(c); },

  async stats({ db, admin, chat }) {
    const users = db.collection('users');
    const [n, sum, pend, ord] = await Promise.all([
      users.count().get(),
      users.aggregate({ t: admin.firestore.AggregateField.sum('balance') }).get(),
      db.collection('deposits').where('status', '==', 'pending').count().get(),
      db.collection('orders').count().get(),
    ]);
    await send(chat, `📊 <b>Stats</b>\n👥 Clients : <b>${n.data().count}</b>\n💰 Soldes cumulés : <b>${money(sum.data().t)}</b>\n💳 Dépôts en attente : <b>${pend.data().count}</b>\n🧾 Commandes : <b>${ord.data().count}</b>`);
  },

  async client({ db, a, chat }) {
    const u = await findUser(db, a[0]); need(u, 'Client introuvable. Utilise /client pseudo');
    const d = u.data, blocked = !!d.blocked;
    await send(chat, `👤 <b>${esc(d.username)}</b>\n✉️ ${esc(d.email)}\n💰 ${money(d.balance)}\n📅 ${when(d.createdAt)}\n${blocked ? '🚫 <b>Bloqué</b>' : '✅ Actif'}\n🆔 <code>${u.id}</code>`,
      { reply_markup: { inline_keyboard: [[blocked
        ? { text: '✅ Débloquer', callback_data: 'blk:' + u.id + ':0' }
        : { text: '🚫 Bloquer', callback_data: 'blk:' + u.id + ':1' }]] } });
  },

  async credit(c) { await moveBalance(c, 1); },
  async debit(c) { await moveBalance(c, -1); },

  async bloquer(c) { await setBlocked(c, true); },
  async debloquer(c) { await setBlocked(c, false); },

  async historique({ db, a, chat }) {
    const u = await findUser(db, a[0]); need(u, 'Client introuvable.');
    const q = await db.collection('transactions').where('uid', '==', u.id).limit(100).get();
    const rows = q.docs.map(d => d.data()).sort((x, y) => (y.createdAt ? y.createdAt.toMillis() : 0) - (x.createdAt ? x.createdAt.toMillis() : 0)).slice(0, 15);
    if (!rows.length) return send(chat, 'Aucun mouvement pour ' + esc(u.data.username) + '.');
    await sendLong(chat, rows.map(r => `${r.amount > 0 ? '➕' : '➖'} ${money(Math.abs(r.amount))} · ${esc(r.type)}${r.note ? ' · ' + esc(r.note) : ''} → ${money(r.balanceAfter)}`), `🧾 <b>${esc(u.data.username)}</b>`);
  },

  async derniers({ db, chat }) {
    const q = await db.collection('users').orderBy('createdAt', 'desc').limit(10).get();
    if (q.empty) return send(chat, 'Aucun client.');
    await sendLong(chat, q.docs.map(d => { const x = d.data(); return `• <b>${esc(x.username)}</b> · ${esc(x.email)} · ${money(x.balance)}`; }), '🆕 <b>Derniers inscrits</b>');
  },

  async top({ db, chat }) {
    const q = await db.collection('users').orderBy('balance', 'desc').limit(10).get();
    if (q.empty) return send(chat, 'Aucun client.');
    await sendLong(chat, q.docs.map((d, i) => `${i + 1}. <b>${esc(d.data().username)}</b> · ${money(d.data().balance)}`), '🏆 <b>Plus gros soldes</b>');
  },

  async depots({ db, chat }) {
    const q = await db.collection('deposits').where('status', '==', 'pending').limit(20).get();
    if (q.empty) return send(chat, '✅ Aucun dépôt en attente.');
    for (const d of q.docs) {
      const u = await db.collection('users').doc(d.data().uid).get();
      await send(chat, depositText(d.id, d.data(), u.exists ? u.data().username : null), depositButtons(d.id));
    }
  },

  async commandes({ db, a, chat }) {
    const n = Math.min(Math.max(parseInt(a[0], 10) || 10, 1), 30);
    const q = await db.collection('orders').orderBy('createdAt', 'desc').limit(n).get();
    if (q.empty) return send(chat, 'Aucune commande pour le moment.');
    await sendLong(chat, q.docs.map(d => { const o = d.data(); return `• ${esc(o.service || '?')} · ${esc(o.country || '?')} · ${esc(o.status || '?')} · ${money(o.price)} · <code>${d.id}</code>`; }), '🧾 <b>Commandes</b>');
  },

  async services({ db, chat }) {
    const q = await db.collection('services').get();
    if (q.empty) return send(chat, 'Aucun service enregistré. Ajoute-en un : /service_ajouter whatsapp WhatsApp');
    await sendLong(chat, q.docs.map(d => { const s = d.data(); return `${s.active === false ? '⛔' : '✅'} <b>${esc(s.name || d.id)}</b> (<code>${esc(d.id)}</code>) · ${Object.keys(s.prices || {}).length} prix`; }), '🛠 <b>Services</b>');
  },

  async service_ajouter({ db, a, rest, chat }) {
    const id = (a[0] || '').toLowerCase(); need(/^[a-z0-9_-]{2,30}$/.test(id) && a.length >= 2, 'Format : /service_ajouter id Nom   (ex. tiktok TikTok)');
    const name = rest.slice(rest.indexOf(a[0]) + a[0].length).trim();
    await db.collection('services').doc(id).set({ name, active: true }, { merge: true });
    await send(chat, `✅ Service <b>${esc(name)}</b> ajouté (<code>${id}</code>).`);
  },
  async service_on(c) { await setActive(c, true); },
  async service_off(c) { await setActive(c, false); },

  async prix({ db, a, chat }) {
    const id = (a[0] || '').toLowerCase(), code = (a[1] || '').toUpperCase(), p = amountOf(a[2]);
    need(id && /^([A-Z]{2}|\*)$/.test(code) && p, 'Format : /prix id CODE montant   (ex. /prix whatsapp SN 500  ou  /prix whatsapp * 600)');
    await db.collection('services').doc(id).set({ prices: { [code]: p } }, { merge: true });
    await send(chat, `✅ Prix <b>${esc(id)}</b> · <b>${esc(code)}</b> : ${money(p)}`);
  },
  async prix_supprimer({ db, admin, a, chat }) {
    const id = (a[0] || '').toLowerCase(), code = (a[1] || '').toUpperCase();
    need(id && code, 'Format : /prix_supprimer id CODE');
    await db.collection('services').doc(id).update({ ['prices.' + code]: admin.firestore.FieldValue.delete() });
    await send(chat, `🗑 Prix ${esc(id)} · ${esc(code)} supprimé.`);
  },
  async prix_liste({ db, a, chat }) {
    const s = await db.collection('services').doc((a[0] || '').toLowerCase()).get(); need(s.exists, 'Service introuvable.');
    const p = s.data().prices || {}, keys = Object.keys(p).sort();
    if (!keys.length) return send(chat, 'Aucun prix défini pour ' + esc(s.id) + '.');
    await sendLong(chat, keys.map(k => `${esc(k)} : ${money(p[k])}`), `💲 <b>${esc(s.data().name || s.id)}</b>`);
  },

  async annonce({ db, admin, rest, chat }) {
    need(rest, 'Format : /annonce ton message');
    await db.collection('announcements').doc('current').set({
      id: Date.now().toString(36), text: rest.slice(0, 500), active: true, createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await send(chat, '📢 Annonce publiée : tous les clients la verront sur le site.');
  },
  async diffusion(c) { await CMD.annonce(c); },
  async numero_retirer(c) { return CMD.numero_supprimer(c); },
  async annonce_off({ db, chat }) {
    await db.collection('announcements').doc('current').set({ active: false }, { merge: true });
    await send(chat, '📢 Annonce retirée.');
  },
};

/* ───── clients : liste par pages, fiche, historique, crédit/débit, blocage ───── */
async function userList(db, chat, page, msgId) {
  const all = (await db.collection('users').orderBy('createdAt', 'desc').limit(200).get()).docs;
  const total = (await db.collection('users').count().get()).data().count;
  const per = 8, pages = Math.max(1, Math.ceil(all.length / per));
  const p = Math.min(Math.max(0, page), pages - 1);
  const rows = all.slice(p * per, p * per + per).map(d => [{ text: '👤 ' + (d.data().username || d.id), callback_data: 'us:v:' + d.id }]);
  const nav = [];
  if (p > 0) nav.push({ text: '⬅️', callback_data: 'us:p:' + (p - 1) });
  if (p < pages - 1) nav.push({ text: '➡️', callback_data: 'us:p:' + (p + 1) });
  if (nav.length) rows.push(nav);
  const text = '👥 <b>Clients : ' + total + '</b>\nPage ' + (p + 1) + ' / ' + pages + '\n\nTouche un client pour voir sa fiche.';
  if (msgId) return call('editMessageText', { chat_id: chat, message_id: msgId, parse_mode: 'HTML', text, reply_markup: { inline_keyboard: rows } });
  return send(chat, text, { reply_markup: { inline_keyboard: rows } });
}

async function userCard(db, uid, chat, msgId) {
  const s = await db.collection('users').doc(uid).get();
  if (!s.exists) return send(chat, 'Client introuvable.');
  const d = s.data();
  const deps = (await db.collection('deposits').where('uid', '==', uid).get()).docs.map(x => x.data());
  const orders = (await db.collection('orders').where('uid', '==', uid).get()).docs.length;
  const pend = deps.filter(x => x.status === 'pending').length;
  const validated = deps.filter(x => x.status === 'approved').reduce((n, x) => n + (Number(x.amount) || 0), 0);
  const text = '👤 <b>' + esc(d.username) + '</b>\n' +
    '✉️ ' + esc(d.email) + '\n' +
    '💰 Solde : <b>' + money(d.balance) + '</b>\n' +
    '📥 Dépôts validés : ' + money(validated) + '\n' +
    '⏳ Dépôts en attente : ' + pend + '\n' +
    '🛒 Achats : ' + orders + '\n' +
    '📅 Inscrit : ' + when(d.createdAt) + '\n' +
    (d.blocked ? '🚫 <b>Compte bloqué</b>' : '✅ Compte actif');
  const kb = { inline_keyboard: [
    [{ text: '➕ Crédit', callback_data: 'us:c:' + uid }, { text: '➖ Débit', callback_data: 'us:d:' + uid }],
    [{ text: '📜 Historique', callback_data: 'us:h:' + uid }, { text: d.blocked ? '✅ Débloquer' : '🚫 Bloquer', callback_data: 'us:b:' + uid }],
    [{ text: '⬅️ Liste des clients', callback_data: 'us:p:0' }],
  ] };
  if (msgId) return call('editMessageText', { chat_id: chat, message_id: msgId, parse_mode: 'HTML', text, reply_markup: kb });
  return send(chat, text, { reply_markup: kb });
}

async function moveBalance({ db, admin, a, rest, chat, from }, sign) {
  const amount = amountOf(a[1]); need(a[0] && amount, 'Format : /' + (sign > 0 ? 'credit' : 'debit') + ' pseudo montant [note]');
  const u = await findUser(db, a[0]); need(u, 'Client introuvable.');
  const note = rest.split(/\s+/).slice(2).join(' ');
  const r = await adjust(db, admin, u.id, sign * amount, sign > 0 ? 'credit' : 'debit', note, from.id);
  await send(chat, `${sign > 0 ? '➕' : '➖'} <b>${esc(r.username)}</b> : ${money(r.before)} → <b>${money(r.after)}</b>`);
}
async function setBlocked({ db, a, chat }, value) {
  const u = await findUser(db, a[0]); need(u, 'Client introuvable.');
  await u.ref.update({ blocked: value });
  await send(chat, `${value ? '🚫 Bloqué' : '✅ Débloqué'} : <b>${esc(u.data.username)}</b>`);
}
async function setActive({ db, a, chat }, value) {
  const id = (a[0] || '').toLowerCase(), ref = db.collection('services').doc(id);
  need((await ref.get()).exists, 'Service introuvable. Voir /services');
  await ref.update({ active: value });
  await send(chat, `${value ? '✅ Activé' : '⛔ Désactivé'} : <b>${esc(id)}</b>`);
}

/* ───── boutons ───── */
async function onCallback({ db, admin, cb, chat }) {
  const [kind, x, y] = String(cb.data || '').split(':');
  const ack = text => call('answerCallbackQuery', { callback_query_id: cb.id, text });
  const from = cb.from;
  if (kind === 'us') {
    const parts = String(cb.data).split(':'), op = parts[1], uid = parts[2];
    const mid = cb.message.message_id;
    if (op === 'p') { await ack(); return userList(db, chat, Number(uid), mid); }
    if (op === 'v') { await ack(); return userCard(db, uid, chat, mid); }
    if (op === 'h') {
      await ack();
      const q = (await db.collection('transactions').where('uid', '==', uid).get()).docs.map(x => x.data())
        .sort((a, b) => (b.createdAt ? b.createdAt.toMillis() : 0) - (a.createdAt ? a.createdAt.toMillis() : 0)).slice(0, 10);
      if (!q.length) return send(chat, 'Aucun mouvement pour ce client.');
      return sendLong(chat, q.map(r => (r.amount > 0 ? '➕ ' : '➖ ') + money(Math.abs(r.amount)) + ' · ' + esc(r.type) + (r.note ? ' · ' + esc(r.note) : '') + ' → ' + money(r.balanceAfter)), '🧾 <b>Derniers mouvements</b>');
    }
    if (op === 'b') {
      const ref = db.collection('users').doc(uid), s = await ref.get();
      if (!s.exists) return ack('Introuvable');
      const val = !s.data().blocked;
      await ref.update({ blocked: val });
      await ack(val ? 'Bloqué' : 'Débloqué');
      return userCard(db, uid, chat, mid);
    }
    if (op === 'c' || op === 'd') {
      await stRef(db, chat).set({ step: 'amount', uid, sign: op === 'c' ? 1 : -1 });
      await ack();
      return send(chat, (op === 'c' ? '➕ Crédit' : '➖ Débit') + ' : écris le montant (ex. <code>5000</code>).');
    }
    return ack();
  }
  if (kind === 'dl') {
    const parts = String(cb.data).split(':'), step = parts[1], svc = parts[2], code = parts[3];
    if (step === 's') {
      const q = await db.collection('numbers').where('status', '==', 'available').get();
      const countries = {};
      q.docs.forEach(d => { const x = d.data(); if (x.service === svc) countries[x.country] = (countries[x.country] || 0) + 1; });
      await ack();
      const keys = Object.keys(countries);
      if (!keys.length) return send(chat, 'Aucun numéro disponible pour ce service.', { reply_markup: KB });
      return call('editMessageText', { chat_id: chat, message_id: cb.message.message_id, parse_mode: 'HTML', text: '🌍 Choisis le pays :', reply_markup: grid(keys.map(c => ({ text: flagOf(c) + ' ' + c + ' (' + countries[c] + ')', callback_data: 'dl:c:' + svc + ':' + c })), 2) });
    }
    if (step === 'c') {
      const q = await db.collection('numbers').where('status', '==', 'available').get();
      const rows = q.docs.filter(d => d.data().service === svc && d.data().country === code);
      await ack();
      if (!rows.length) return send(chat, 'Plus aucun numéro ici.', { reply_markup: KB });
      return call('editMessageText', { chat_id: chat, message_id: cb.message.message_id, parse_mode: 'HTML', text: '🗑 Touche un numéro pour le supprimer :', reply_markup: grid(rows.map(d => ({ text: maskN(d.data().number), callback_data: 'dl:n:' + d.id })), 2) });
    }
    if (step === 'n') {
      const ref = db.collection('numbers').doc(svc);
      const snap = await ref.get();
      if (!snap.exists) return ack('Introuvable');
      await ref.update({ status: 'removed' });
      await ack('Supprimé');
      return call('editMessageText', { chat_id: chat, message_id: cb.message.message_id, parse_mode: 'HTML', text: '✅ Numéro supprimé.', reply_markup: KB });
    }
    return ack();
  }
  if (kind === 'ad') {
    if (x === 's') { await stRef(db, chat).set({ step: 'country', svc: y }); await ack(); return call('editMessageText', { chat_id: chat, message_id: cb.message.message_id, parse_mode: 'HTML', text: '2️⃣ Choisis le pays :', reply_markup: grid(Object.keys(DIALS).map(c => ({ text: flagOf(c) + ' ' + c + ' +' + DIALS[c], callback_data: 'ad:c:' + c })), 3) }); }
    if (x === 'c') { await stRef(db, chat).set({ step: 'numbers', svc: (await stRef(db, chat).get()).data().svc, code: y }); await ack(); return send(chat, '3️⃣ <b>Numéros</b>\nEnvoie-les, un par ligne ou séparés par des espaces.\nExemple : 94869778 (le préfixe est ajouté seul).\n\n<i>/annuler pour arrêter</i>'); }
    return ack();
  }
  if (kind === 'menu' && CMD[x]) { await ack(); return CMD[x]({ db, admin, a: [], rest: '', chat, from }); }
  if (kind === 'blk') {
    const ref = db.collection('users').doc(x), s = await ref.get();
    if (!s.exists) return ack('Client introuvable');
    await ref.update({ blocked: y === '1' });
    await ack(y === '1' ? 'Bloqué' : 'Débloqué');
    return send(chat, `${y === '1' ? '🚫 Bloqué' : '✅ Débloqué'} : <b>${esc(s.data().username)}</b>`);
  }
  if (kind === 'dep') {
    const ok = x === 'ok', id = y;
    try {
      const r = await decideDeposit(db, admin, id, ok, from.id);
      if (r.already) return ack('Déjà traité : ' + r.already);
      await ack(ok ? 'Dépôt validé' : 'Dépôt refusé');
      toGroup((ok ? '✅ Dépôt validé' : '❌ Dépôt refusé') + ' · ' + esc(r.username) + ' · ' + money(r.dep.amount) + ' · par ' + esc(from.first_name || from.id)).catch(() => {});
      await call('editMessageText', {
        chat_id: chat, message_id: cb.message.message_id, parse_mode: 'HTML',
        text: depositText(id, r.dep, r.username) + `\n\n${ok ? '✅ <b>Validé</b> : solde crédité' : '❌ <b>Refusé</b>'}`,
      });
    } catch (e) { await ack('Erreur : ' + e.message); }
    return;
  }
  await ack();
}

/* ───── point d'entrée ───── */
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  if (!process.env.TELEGRAM_SECRET || req.headers['x-telegram-bot-api-secret-token'] !== process.env.TELEGRAM_SECRET) return res.status(401).end();

  const up = req.body || {}, m = up.message, cb = up.callback_query;
  const from = (m || cb || {}).from, chat = m ? m.chat.id : cb && cb.message ? cb.message.chat.id : null;
  if (!from || !chat) return res.status(200).send('ok');

  if (!admins().includes(String(from.id))) {
    if (m) await send(chat, '⛔ Accès refusé.').catch(() => {});
    return res.status(200).send('ok');
  }

  try {
    const admin = init(), db = admin.firestore();
    if (cb) await onCallback({ db, admin, cb, chat });
    else if (m && m.text) {
      const tx = m.text.trim();
      const stDoc = await stRef(db, chat).get();
      if (stDoc.exists && stDoc.data().step === 'amount' && !tx.startsWith('/')) {
        const st = stDoc.data(), amt = Math.round(Number(tx.replace(/[^\d]/g, '')));
        await stRef(db, chat).delete();
        if (!amt) { await send(chat, '⚠️ Montant invalide. Recommence depuis la fiche du client.', { reply_markup: KB }); return res.status(200).send('ok'); }
        try {
          const r = await adjust(db, admin, st.uid, st.sign * amt, st.sign > 0 ? 'credit' : 'debit', 'bot', from.id);
          await send(chat, (st.sign > 0 ? '➕' : '➖') + ' <b>' + esc(r.username) + '</b> : ' + money(r.before) + ' → <b>' + money(r.after) + '</b>', { reply_markup: KB });
        } catch (e) { await send(chat, '⚠️ ' + esc(e.message), { reply_markup: KB }); }
        return res.status(200).send('ok');
      }
      if (stDoc.exists && stDoc.data().step === 'solde' && !tx.startsWith('/')) {
        await stRef(db, chat).delete();
        const u = await findUser(db, tx); 
        await send(chat, u ? '💰 <b>' + esc(u.data.username) + '</b>\n' + money(u.data.balance) : '❌ Client introuvable.', { reply_markup: KB });
        return res.status(200).send('ok');
      }
      if (stDoc.exists && ['numbers', 'old', 'now'].includes(stDoc.data().step) && !tx.startsWith('/')) {
        const st = stDoc.data();
        const amt = Math.round(Number(tx.replace(/[^\d]/g, '')));
        if (st.step === 'numbers') {
          const raws = tx.split(/[\s,;]+/).filter(Boolean);
          await stRef(db, chat).set({ step: 'old', svc: st.svc, code: st.code, raws });
          await send(chat, '4️⃣ <b>Montant barré</b> (ancien prix, ex. <code>1000</code>) :', { reply_markup: KB });
        } else if (st.step === 'old') {
          if (!amt) await send(chat, '⚠️ Écris un montant, ex. <code>1000</code>.');
          else { await stRef(db, chat).set({ ...st, step: 'now', old: amt }); await send(chat, '5️⃣ <b>Montant réel</b> (prix de vente, ex. <code>700</code>) :', { reply_markup: KB }); }
        } else {
          if (!amt || amt >= st.old) await send(chat, '⚠️ Le montant réel doit être inférieur au montant barré (' + st.old + ').');
          else {
            await stRef(db, chat).delete();
            const msg = await addNumbers(db, admin, st.svc, st.code, st.raws, { old: st.old, now: amt });
            const pct = Math.round((st.old - amt) / st.old * 100);
            await send(chat, msg + '\n💲 ' + money(st.old) + ' → <b>' + money(amt) + '</b> (-' + pct + '%)', { reply_markup: KB });
          }
        }
        return res.status(200).send('ok');
      }
      const t = tx.match(/^\/([a-z_]+)(?:@\w+)?\s*([\s\S]*)$/i);
      if (TEXT_MAP[tx]) await CMD[TEXT_MAP[tx]]({ db, admin, a: [], rest: '', chat, from });
      else if (!t || !CMD[t[1].toLowerCase()]) await send(chat, 'Commande inconnue. Envoie /aide.', { reply_markup: KB });
      else {
        const rest = t[2].trim();
        await CMD[t[1].toLowerCase()]({ db, admin, a: rest.split(/\s+/).filter(Boolean), rest, chat, from });
      }
    }
  } catch (e) {
    console.error('telegram', e && e.message);
    await send(chat, '⚠️ ' + esc(e && e.message ? e.message : 'Erreur')).catch(() => {});
  }
  return res.status(200).send('ok');
};
