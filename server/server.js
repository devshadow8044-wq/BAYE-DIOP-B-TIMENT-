const express = require('express'), cors = require('cors'), fs = require('fs'), pino = require('pino')
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys')

const DIR = process.env.SESSIONS_DIR || './sessions'
fs.mkdirSync(DIR, { recursive: true })
const socks = new Map()
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function connect(id, number) {
  const { state, saveCreds } = await useMultiFileAuthState(`${DIR}/${id}`)
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({ version, auth: state, logger: pino({ level: 'silent' }), browser: ['Ubuntu', 'Chrome', '20.0.04'] })
  const entry = { sock, open: false }
  socks.set(id, entry)
  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') entry.open = true
    if (connection === 'close') {
      entry.open = false
      const code = lastDisconnect?.error?.output?.statusCode
      const dead = code === DisconnectReason.loggedOut || (!state.creds.registered && code !== DisconnectReason.restartRequired)
      if (dead) { socks.delete(id); fs.rmSync(`${DIR}/${id}`, { recursive: true, force: true }) }
      else setTimeout(() => connect(id).catch(() => {}), 3000)
    }
  })
  if (number && !state.creds.registered) {
    await sleep(2500)
    return sock.requestPairingCode(number)
  }
}

const app = express()
app.use(cors(), express.json())

app.get('/api/status', (q, r) => r.json({ connected: [...socks.values()].filter(e => e.open).length }))

app.post('/api/pair', async (q, r) => {
  const number = String(q.body.number || '').replace(/\D/g, '')
  if (number.length < 8) return r.status(400).json({ error: 'Numéro invalide (avec indicatif, sans +).' })
  if (socks.get(number)?.open) return r.status(409).json({ error: 'Ce numéro est déjà connecté.' })
  try { r.json({ code: await connect(number, number) }) }
  catch { r.status(500).json({ error: 'Impossible de générer le code.' }) }
})

app.post('/api/react', async (q, r) => {
  const m = String(q.body.link || '').match(/channel\/([\w-]+)\/(\d+)/)
  const emoji = String(q.body.emoji || ''), count = Math.min(parseInt(q.body.count) || 0, 100)
  if (!m || !emoji || count < 1) return r.status(400).json({ error: 'Lien, emoji ou nombre invalide.' })
  const pool = [...socks.values()].filter(e => e.open)
  if (!pool.length) return r.status(503).json({ error: 'Aucun numéro connecté.' })
  const used = pool.slice(0, count)
  let meta
  try { meta = await used[0].sock.newsletterMetadata('invite', m[1]) }
  catch { return r.status(404).json({ error: 'Chaîne introuvable.' }) }
  let sent = 0
  for (const e of used) {
    try {
      await e.sock.newsletterFollow(meta.id).catch(() => {})
      await e.sock.newsletterReactMessage(meta.id, m[2], emoji)
      sent++
    } catch {}
    await sleep(1000 + Math.random() * 2000)
  }
  r.json({ sent, failed: used.length - sent, available: pool.length })
})

fs.readdirSync(DIR).forEach(id => connect(id).catch(() => {}))
app.listen(process.env.PORT || 3000, () => console.log('Serveur prêt'))
