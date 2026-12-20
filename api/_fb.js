const admin = require('firebase-admin');

/* Initialise Firebase Admin avec la clé privée stockée dans la variable FIREBASE_SERVICE_ACCOUNT
   (le contenu du fichier JSON, ou ce contenu encodé en base64). */
function init() {
  if (!admin.apps.length) {
    let raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) { /* sur un panel : fichier serviceAccountKey.json à côté de bot.js */
      try { raw = require('fs').readFileSync(require('path').join(process.cwd(), 'serviceAccountKey.json'), 'utf8'); } catch {}
    }
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT manquant (variable ou fichier serviceAccountKey.json)');
    let cred;
    try { cred = JSON.parse(raw); } catch { cred = JSON.parse(Buffer.from(raw, 'base64').toString('utf8')); }
    if (cred.private_key) cred.private_key = cred.private_key.replace(/\\n/g, '\n');
    admin.initializeApp({ credential: admin.credential.cert(cred) });
  }
  return admin;
}

module.exports = { init };
