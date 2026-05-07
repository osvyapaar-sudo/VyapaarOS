const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
app.whenReady().then(() => {
  try {
    console.log('READY');
    console.log('SAFE', safeStorage.isEncryptionAvailable());
    const p = path.join(process.env.APPDATA, 'vyapaaros-pro', 'security-meta.json');
    const m = JSON.parse(fs.readFileSync(p, 'utf8'));
    const txt = safeStorage.decryptString(Buffer.from(m.dbKey.data, 'base64'));
    console.log('KEYLEN', txt.length);
  } catch (e) {
    console.error('ERR', e && e.stack ? e.stack : e);
  }
  app.quit();
});
