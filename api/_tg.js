/* Petits outils Telegram (appels à l'API officielle, sans bibliothèque) */
async function call(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.json().catch(() => ({}));
}

/* Identifiants Telegram autorisés, séparés par des virgules dans ADMIN_IDS */
const admins = () => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);

const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const money = n => new Intl.NumberFormat('fr-FR').format(Number(n) || 0) + ' ' + (process.env.CURRENCY || 'FCFA');

const depositText = (id, d, username) =>
  `💳 <b>Demande de dépôt</b>\n👤 ${esc(username || d.uid)}\n💰 ${money(d.amount)}\n📲 ${esc(d.method || '—')}` +
  (d.reference ? `\n🔖 ${esc(d.reference)}` : '') + `\n🆔 <code>${esc(id)}</code>`;

const depositButtons = id => ({
  reply_markup: { inline_keyboard: [[
    { text: '✅ Valider', callback_data: 'dep:ok:' + id },
    { text: '❌ Refuser', callback_data: 'dep:no:' + id },
  ]] },
});

/* Groupe admin : reçoit chaque dépôt, achat et validation. Par défaut @devshadowmd, sinon variable GROUP_ID. */
const GROUP = process.env.GROUP_ID || '@devshadowmd';
const toGroup = (text, extra) =>
  call('sendMessage', { chat_id: GROUP, text, parse_mode: 'HTML', disable_web_page_preview: true, ...(extra || {}) });

module.exports = { call, admins, esc, money, depositText, depositButtons, toGroup, GROUP };
