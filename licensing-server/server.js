const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');

function loadDotEnv(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, 'utf8');
  text.split(/\r?\n/).forEach((line) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const i = t.indexOf('=');
    if (i <= 0) return;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  });
}

loadDotEnv(path.join(__dirname, '.env'));

const config = {
  port: Number(process.env.PORT || 8787),
  host: String(process.env.HOST || '0.0.0.0'),
  dataFile: path.resolve(process.env.DATABASE_FILE || path.join(__dirname, 'data', 'licenses.json')),
  adminUsername: String(process.env.ADMIN_USERNAME || '').trim(),
  adminPasswordHash: String(process.env.ADMIN_PASSWORD_HASH || '').trim(),
  adminSessionSecret: String(process.env.ADMIN_SESSION_SECRET || '').trim(),
  adminAllowIps: String(process.env.ADMIN_ALLOW_IPS || '').split(',').map((x) => x.trim()).filter(Boolean),
  licenseIssuer: String(process.env.LICENSE_ISSUER || 'vyapaaros-license'),
  licenseAudience: String(process.env.LICENSE_AUDIENCE || 'vyapaaros-app'),
  tokenTtlHours: Math.max(1, Number(process.env.TOKEN_TTL_HOURS || 1)), // Default 1 hour
  privateKeyPath: path.resolve(process.env.LICENSE_PRIVATE_KEY_PATH || path.join(__dirname, 'keys', 'license-private.pem')),
  publicKeyPath: path.resolve(process.env.LICENSE_PUBLIC_KEY_PATH || path.join(__dirname, 'keys', 'license-public.pem'))
};

if (!config.adminUsername || !config.adminPasswordHash || !config.adminSessionSecret) {
  console.error('Missing admin config. Set ADMIN_USERNAME, ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET');
  process.exit(1);
}
if (!fs.existsSync(config.privateKeyPath) || !fs.existsSync(config.publicKeyPath)) {
  console.error('Missing keypair. Run: npm run gen:keys');
  process.exit(1);
}

const privateKeyPem = fs.readFileSync(config.privateKeyPath, 'utf8');
const publicKeyPem = fs.readFileSync(config.publicKeyPath, 'utf8');

function nowMs() { return Date.now(); }

function randomId(prefix) {
  return String(prefix || 'id') + '_' + crypto.randomBytes(8).toString('hex');
}

function b64urlEncode(input) {
  return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64urlDecode(input) {
  const normalized = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(pad), 'base64');
}

function parseJsonSafe(text, fallback) {
  try { return JSON.parse(String(text || '')); } catch (error) { return fallback; }
}

function signJwt(payload, expiresAtMs) {
  const nowSec = Math.floor(nowMs() / 1000);
  const expSec = Math.max(nowSec + 60, Math.floor((expiresAtMs || nowMs() + 86400000) / 1000));
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = Object.assign({}, payload || {}, {
    iss: config.licenseIssuer,
    aud: config.licenseAudience,
    iat: nowSec,
    nbf: nowSec - 30,
    exp: expSec
  });
  const encHeader = b64urlEncode(Buffer.from(JSON.stringify(header), 'utf8'));
  const encPayload = b64urlEncode(Buffer.from(JSON.stringify(claims), 'utf8'));
  const unsigned = encHeader + '.' + encPayload;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const sig = signer.sign(privateKeyPem);
  return unsigned + '.' + b64urlEncode(sig);
}

function verifyJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return { ok: false, error: 'invalid-format' };
  const unsigned = parts[0] + '.' + parts[1];
  const payload = parseJsonSafe(b64urlDecode(parts[1]).toString('utf8'), null);
  if (!payload) return { ok: false, error: 'invalid-payload' };
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(unsigned);
  verifier.end();
  const valid = verifier.verify(publicKeyPem, b64urlDecode(parts[2]));
  if (!valid) return { ok: false, error: 'invalid-signature' };
  const nowSec = Math.floor(nowMs() / 1000);
  if (payload.iss !== config.licenseIssuer || payload.aud !== config.licenseAudience) return { ok: false, error: 'claims-mismatch' };
  if (payload.exp && Number(payload.exp) <= nowSec) return { ok: false, error: 'expired' };
  if (payload.nbf && Number(payload.nbf) > nowSec + 60) return { ok: false, error: 'not-yet-valid' };
  return { ok: true, payload: payload };
}

function normalizeLicenseKey(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function maskKey(key) {
  const n = normalizeLicenseKey(key);
  if (n.length < 8) return n;
  return n.slice(0, 4) + '-XXXX-XXXX-' + n.slice(-4);
}

function generateLicenseKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function part(len) {
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }
  return 'VOS-' + part(4) + '-' + part(4) + '-' + part(4);
}

function toExpiryMs(input) {
  const t = String(input || '').trim();
  if (!t) return 0;
  const d = new Date(t + 'T23:59:59');
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

function escapeHtml(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(value) {
  if (!value) return '-';
  try { return new Date(Number(value)).toLocaleString('en-IN'); } catch (error) { return '-'; }
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.ip || req.socket.remoteAddress || '';
}

function isIpAllowed(ip) {
  if (!config.adminAllowIps.length) return true;
  return config.adminAllowIps.indexOf(String(ip || '').trim()) >= 0;
}

function hashPassword(input, salt, iterations) {
  return crypto.pbkdf2Sync(String(input || ''), Buffer.from(salt, 'base64'), iterations, 32, 'sha256').toString('base64');
}

function verifyAdminPassword(password) {
  console.log('[DEBUG] verifyAdminPassword called with:', password);
  console.log('[DEBUG] Stored hash:', config.adminPasswordHash);
  const parts = config.adminPasswordHash.split('$');
  console.log('[DEBUG] Hash parts:', parts);
  
  // Support both formats
  if (parts[0] === 'simple_sha256' && parts.length === 3) {
    // New simple format
    const salt = parts[1] || '';
    const expected = parts[2] || '';
    const actual = crypto.createHash('sha256').update(salt + password).digest('base64');
    console.log('[DEBUG] Using simple_sha256 format');
    console.log('[DEBUG] Computed hash:', actual);
    console.log('[DEBUG] Expected hash:', expected);
    const result = actual === expected;
    console.log('[DEBUG] Password match:', result);
    return result;
  }
  
  // Old PBKDF2 format
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    console.log('[DEBUG] Invalid hash format');
    return false;
  }
  const iterations = Number(parts[1] || 0) || 210000;
  const salt = parts[2] || '';
  const expected = parts[3] || '';
  const actual = hashPassword(password, salt, iterations);
  console.log('[DEBUG] Using PBKDF2 format');
  console.log('[DEBUG] Computed hash:', actual);
  console.log('[DEBUG] Expected hash:', expected);
  const a = Buffer.from(actual, 'utf8');
  const e = Buffer.from(expected, 'utf8');
  if (a.length !== e.length) {
    console.log('[DEBUG] Length mismatch');
    return false;
  }
  const result = crypto.timingSafeEqual(a, e);
  console.log('[DEBUG] Password match:', result);
  return result;
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((kv) => {
    const i = kv.indexOf('=');
    if (i <= 0) return;
    out[kv.slice(0, i).trim()] = decodeURIComponent(kv.slice(i + 1).trim());
  });
  return out;
}

const sessions = new Map();
function createSession(username, ip) {
  const sid = crypto.createHash('sha256').update(randomId('sid') + config.adminSessionSecret).digest('hex');
  sessions.set(sid, { username: username, ip: ip, exp: nowMs() + 12 * 60 * 60 * 1000 });
  return sid;
}

function readSession(req) {
  const sid = parseCookies(req).vos_admin_session;
  if (!sid) return null;
  const s = sessions.get(sid);
  if (!s) return null;
  if (s.exp <= nowMs()) {
    sessions.delete(sid);
    return null;
  }
  if (s.ip && s.ip !== getClientIp(req)) return null;
  return { sid: sid, user: s.username };
}

function setSessionCookie(res, sid) {
  const secure = String(process.env.ADMIN_COOKIE_SECURE || '').trim() === '1';
  const parts = [
    'vos_admin_session=' + encodeURIComponent(sid),
    'HttpOnly',
    'Path=/',
    'SameSite=Strict',
    'Max-Age=' + String(12 * 60 * 60)
  ];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'vos_admin_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0');
}

function loadStore(filePath) {
  if (!fs.existsSync(filePath)) {
    return { licenses: [], activations: [], events: [], seq: { event: 1 } };
  }
  const parsed = parseJsonSafe(fs.readFileSync(filePath, 'utf8'), null);
  if (!parsed || typeof parsed !== 'object') return { licenses: [], activations: [], events: [], seq: { event: 1 } };
  if (!Array.isArray(parsed.licenses)) parsed.licenses = [];
  if (!Array.isArray(parsed.activations)) parsed.activations = [];
  if (!Array.isArray(parsed.events)) parsed.events = [];
  if (!parsed.seq || typeof parsed.seq !== 'object') parsed.seq = { event: 1 };
  if (!parsed.seq.event) parsed.seq.event = 1;
  return parsed;
}

function saveStore(filePath, store) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = filePath + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.copyFileSync(tmp, filePath);
  try { fs.unlinkSync(tmp); } catch (error) {}
}

const store = loadStore(config.dataFile);
saveStore(config.dataFile, store);

function persist() {
  saveStore(config.dataFile, store);
}

function findLicenseByKey(key) {
  return store.licenses.find((x) => x.license_key === key) || null;
}

function findLicenseById(id) {
  return store.licenses.find((x) => x.id === id) || null;
}

function activeActivationsFor(licenseId) {
  return store.activations.filter((x) => x.license_id === licenseId && !x.released_at);
}

function findActivation(licenseId, hwid) {
  return store.activations.find((x) => x.license_id === licenseId && x.hwid === hwid) || null;
}

function logEvent(type, licenseId, detail) {
  store.events.push({
    id: store.seq.event++,
    type: String(type || 'event'),
    license_id: String(licenseId || ''),
    detail: JSON.stringify(detail || {}),
    created_at: nowMs()
  });
  if (store.events.length > 3000) store.events = store.events.slice(-2500);
  persist();
}

function requireAdmin(req, res, next) {
  if (!isIpAllowed(getClientIp(req))) {
    res.status(403).send('Admin panel blocked for your IP.');
    return;
  }
  const s = readSession(req);
  if (!s) {
    res.redirect('/admin/login');
    return;
  }
  req.adminUser = s.user;
  req.adminSid = s.sid;
  next();
}

function renderPage(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${escapeHtml(title)}</title><style>
  body{margin:0;background:#0c1221;color:#e8f1ff;font-family:Segoe UI,Arial,sans-serif}
  .wrap{max-width:1280px;margin:0 auto;padding:18px}
  .card{background:#121c34;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:14px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .title{font-size:22px;font-weight:700}
  .muted{color:#a9bddf;font-size:12px}
  input,textarea{width:100%;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#0b1428;color:#fff}
  textarea{min-height:80px}
  .btn{padding:9px 12px;border-radius:10px;border:0;cursor:pointer;font-weight:700}
  .btn-primary{background:linear-gradient(135deg,#00e87a,#00b15d);color:#062414}
  .btn-danger{background:#6b1d1d;color:#ffd0d0;border:1px solid #a63a3a}
  .btn-dark{background:#1f2f55;color:#dce8ff;border:1px solid rgba(255,255,255,.14)}
  table{width:100%;border-collapse:collapse;margin-top:10px}
  th,td{border-bottom:1px solid rgba(255,255,255,.08);padding:8px 6px;font-size:12px;vertical-align:top}
  th{color:#a9bddf;text-transform:uppercase;font-size:10px;letter-spacing:.8px;text-align:left}
  .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}
  .pill{display:inline-block;padding:4px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.14);font-size:11px}
  .pill.active{color:#bfffdc;border-color:rgba(0,232,122,.44)}
  .pill.revoked{color:#ffd0d0;border-color:rgba(255,107,107,.5)}
  </style></head><body><div class="wrap">${body}</div></body></html>`;
}

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: '100kb' }));

app.get('/', (req, res) => res.redirect('/admin'));

app.get('/admin/login', (req, res) => {
  if (readSession(req)) {
    res.redirect('/admin');
    return;
  }
  res.send(renderPage('Admin Login', `
    <div class="card" style="max-width:460px;margin:44px auto;">
      <div class="title">Private Admin Panel</div>
      <div class="muted" style="margin-top:6px;">Only owner access is allowed.</div>
      <form method="post" action="/admin/login" style="margin-top:14px;display:grid;gap:10px;">
        <input name="username" placeholder="Username" autocomplete="username" required />
        <input type="password" name="password" placeholder="Password" autocomplete="current-password" required />
        <button class="btn btn-primary" type="submit">Sign In</button>
      </form>
    </div>
  `));
});

app.post('/admin/login', (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  console.log('[DEBUG] Login attempt - Username:', username);
  console.log('[DEBUG] Expected username:', config.adminUsername);
  console.log('[DEBUG] Username match:', username === config.adminUsername);
  if (username !== config.adminUsername || !verifyAdminPassword(password)) {
    console.log('[DEBUG] Login FAILED');
    res.status(401).send(renderPage('Login Failed', `<div class="card" style="max-width:460px;margin:44px auto;"><div class="title">Login Failed</div><div class="muted" style="margin-top:8px;">Invalid username or password.</div><div style="margin-top:14px;"><a href="/admin/login" style="color:#7dd3fc;">Try again</a></div></div>`));
    return;
  }
  console.log('[DEBUG] Login SUCCESS');
  const sid = createSession(username, getClientIp(req));
  setSessionCookie(res, sid);
  res.redirect('/admin');
});

app.post('/admin/logout', requireAdmin, (req, res) => {
  sessions.delete(req.adminSid);
  clearSessionCookie(res);
  res.redirect('/admin/login');
});

app.get('/admin', requireAdmin, (req, res) => {
  const licenses = store.licenses.slice().sort((a, b) => b.created_at - a.created_at).slice(0, 300);
  const events = store.events.slice().sort((a, b) => b.id - a.id).slice(0, 80);

  const licenseRows = licenses.map((row) => {
    const acts = activeActivationsFor(row.id);
    const deviceList = acts.map((a) => escapeHtml(a.device_name || a.hwid.slice(0, 12))).join(', ') || '-';
    return `<tr>
      <td><b>${escapeHtml(row.license_key)}</b></td>
      <td>${escapeHtml(row.customer_name || '-')}<br><span class="muted">${escapeHtml(row.customer_phone || '')}</span></td>
      <td>${escapeHtml(row.plan || '-')}</td>
      <td><span class="pill ${row.status === 'active' ? 'active' : 'revoked'}">${escapeHtml(row.status)}</span></td>
      <td>${acts.length} / ${row.max_devices}</td>
      <td>${deviceList}</td>
      <td>${row.expires_at ? fmtDate(row.expires_at) : 'No expiry'}</td>
      <td>
        <div class="row">
          <form method="post" action="/admin/licenses/${encodeURIComponent(row.id)}/reset-devices"><button class="btn btn-dark" type="submit">Reset Devices</button></form>
          ${row.status === 'active'
            ? `<form method="post" action="/admin/licenses/${encodeURIComponent(row.id)}/revoke"><button class="btn btn-danger" type="submit">Revoke</button></form>`
            : `<form method="post" action="/admin/licenses/${encodeURIComponent(row.id)}/reactivate"><button class="btn btn-dark" type="submit">Reactivate</button></form>`
          }
        </div>
      </td>
    </tr>`;
  }).join('');

  const eventRows = events.map((e) => `<tr><td>${fmtDate(e.created_at)}</td><td>${escapeHtml(e.type)}</td><td>${escapeHtml(e.license_id || '-')}</td><td>${escapeHtml(e.detail)}</td></tr>`).join('');

  res.send(renderPage('Admin Panel', `
    <div class="top">
      <div><div class="title">VyapaarOS License Admin</div><div class="muted">Protected panel for owner only</div></div>
      <form method="post" action="/admin/logout"><button class="btn btn-dark" type="submit">Sign Out</button></form>
    </div>
    <div class="grid">
      <div class="card">
        <div class="title" style="font-size:18px;">Create License</div>
        <form method="post" action="/admin/licenses" style="margin-top:10px;display:grid;gap:8px;">
          <input name="licenseKey" placeholder="License key (leave blank to auto-generate)" />
          <input name="customerName" placeholder="Customer name" required />
          <input name="customerPhone" placeholder="Customer phone" />
          <input name="plan" placeholder="Plan (example: pro)" value="pro" />
          <input name="maxDevices" type="number" min="1" max="10" value="1" />
          <input name="expiresOn" type="date" />
          <textarea name="notes" placeholder="Notes (optional)"></textarea>
          <button class="btn btn-primary" type="submit">Create License</button>
        </form>
      </div>
      <div class="card">
        <div class="title" style="font-size:18px;">Server Details</div>
        <div class="muted" style="margin-top:10px;">Issuer: ${escapeHtml(config.licenseIssuer)}</div>
        <div class="muted">Audience: ${escapeHtml(config.licenseAudience)}</div>
        <div class="muted">Token TTL: ${config.tokenTtlHours} hour(s)</div>
        <div class="muted">Data file: ${escapeHtml(config.dataFile)}</div>
        <div class="muted">Public key: ${escapeHtml(config.publicKeyPath)}</div>
      </div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="title" style="font-size:18px;">Licenses</div>
      <table>
        <thead><tr><th>License Key</th><th>Customer</th><th>Plan</th><th>Status</th><th>Devices</th><th>Active Devices</th><th>Expiry</th><th>Actions</th></tr></thead>
        <tbody>${licenseRows || '<tr><td colspan="8" class="muted">No licenses yet.</td></tr>'}</tbody>
      </table>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="title" style="font-size:18px;">Recent Events</div>
      <table>
        <thead><tr><th>Time</th><th>Type</th><th>License</th><th>Detail</th></tr></thead>
        <tbody>${eventRows || '<tr><td colspan="4" class="muted">No events yet.</td></tr>'}</tbody>
      </table>
    </div>
  `));
});

app.post('/admin/licenses', requireAdmin, (req, res) => {
  const now = nowMs();
  const lic = {
    id: randomId('lic'),
    license_key: normalizeLicenseKey(req.body.licenseKey) || generateLicenseKey(),
    customer_name: String(req.body.customerName || '').trim(),
    customer_phone: String(req.body.customerPhone || '').trim(),
    plan: String(req.body.plan || 'pro').trim() || 'pro',
    status: 'active',
    max_devices: Math.max(1, Math.min(10, Number(req.body.maxDevices || 1))),
    expires_at: toExpiryMs(req.body.expiresOn),
    token_version: 1,
    notes: String(req.body.notes || '').trim(),
    created_at: now,
    updated_at: now
  };
  if (findLicenseByKey(lic.license_key)) {
    logEvent('license_create_failed', '', { reason: 'duplicate_key', key: maskKey(lic.license_key) });
  } else {
    store.licenses.push(lic);
    persist();
    logEvent('license_created', lic.id, { maskedKey: maskKey(lic.license_key) });
  }
  res.redirect('/admin');
});

app.post('/admin/licenses/:id/revoke', requireAdmin, (req, res) => {
  const lic = findLicenseById(String(req.params.id || ''));
  if (lic) {
    lic.status = 'revoked';
    lic.token_version += 1;
    lic.updated_at = nowMs();
    persist();
    logEvent('license_revoked', lic.id, {});
  }
  res.redirect('/admin');
});

app.post('/admin/licenses/:id/reactivate', requireAdmin, (req, res) => {
  const lic = findLicenseById(String(req.params.id || ''));
  if (lic) {
    lic.status = 'active';
    lic.token_version += 1;
    lic.updated_at = nowMs();
    persist();
    logEvent('license_reactivated', lic.id, {});
  }
  res.redirect('/admin');
});

app.post('/admin/licenses/:id/reset-devices', requireAdmin, (req, res) => {
  const id = String(req.params.id || '');
  const lic = findLicenseById(id);
  if (lic) {
    const now = nowMs();
    store.activations.forEach((x) => {
      if (x.license_id === id && !x.released_at) x.released_at = now;
    });
    lic.token_version += 1;
    lic.updated_at = now;
    persist();
    logEvent('license_devices_reset', id, {});
  }
  res.redirect('/admin');
});

const rateMap = new Map();
function consumeRate(key, limit, windowMs) {
  const now = nowMs();
  const bucket = rateMap.get(key) || { count: 0, resetAt: now + windowMs };
  if (bucket.resetAt <= now) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }
  bucket.count += 1;
  rateMap.set(key, bucket);
  return bucket.count <= limit;
}

function buildLicenseTokenFor(lic, hwid) {
  const ttlCap = nowMs() + config.tokenTtlHours * 3600000;
  const exp = lic.expires_at ? Math.min(lic.expires_at, ttlCap) : ttlCap;
  return signJwt({
    sub: lic.id,
    hwid: hwid,
    plan: lic.plan || 'pro',
    status: lic.status,
    maxDevices: lic.max_devices,
    tv: lic.token_version,
    lic: maskKey(lic.license_key)
  }, exp);
}

app.post('/api/client/activate', (req, res) => {
  const ip = getClientIp(req);
  if (!consumeRate('activate:' + ip, 60, 60000)) {
    res.status(429).json({ ok: false, message: 'Too many requests. Retry later.' });
    return;
  }
  const key = normalizeLicenseKey(req.body.licenseKey);
  const hwid = String(req.body.hwid || '').trim().toUpperCase();
  if (!key || !hwid) {
    res.status(400).json({ ok: false, message: 'licenseKey and hwid are required.' });
    return;
  }
  const lic = findLicenseByKey(key);
  if (!lic) {
    logEvent('activate_reject_key', '', { key: maskKey(key), ip: ip });
    res.status(401).json({ ok: false, message: 'Invalid license key.' });
    return;
  }
  if (lic.status !== 'active') {
    logEvent('activate_reject_status', lic.id, { status: lic.status, ip: ip });
    res.status(403).json({ ok: false, message: 'License is not active.' });
    return;
  }
  if (lic.expires_at && nowMs() > lic.expires_at) {
    logEvent('activate_reject_expired', lic.id, { ip: ip });
    res.status(403).json({ ok: false, message: 'License expired.' });
    return;
  }

  const now = nowMs();
  let act = findActivation(lic.id, hwid);
  if (act && !act.released_at) {
    act.last_seen_at = now;
    act.app_version = String(req.body.appVersion || '');
    act.device_name = String(req.body.machineName || '');
    act.os = String(req.body.os || '');
  } else {
    const active = activeActivationsFor(lic.id);
    if (active.length >= lic.max_devices) {
      const activeRows = active.map((a) => ({
        hwid: a.hwid,
        deviceName: a.device_name || '',
        firstSeenAt: a.first_seen_at
      }));
      logEvent('activate_reject_limit', lic.id, { ip: ip, hwid: hwid.slice(0, 12) });
      res.status(409).json({ ok: false, code: 'DEVICE_LIMIT_REACHED', message: 'Device limit reached for this license.', activeDevices: activeRows });
      return;
    }
    act = {
      id: randomId('act'),
      license_id: lic.id,
      hwid: hwid,
      device_name: String(req.body.machineName || ''),
      os: String(req.body.os || ''),
      app_version: String(req.body.appVersion || ''),
      first_seen_at: now,
      last_seen_at: now,
      released_at: 0
    };
    store.activations.push(act);
  }
  persist();
  const token = buildLicenseTokenFor(lic, hwid);
  logEvent('activate_ok', lic.id, { hwid: hwid.slice(0, 12), ip: ip });
  res.json({
    ok: true,
    token: token,
    license: {
      id: lic.id,
      plan: lic.plan,
      status: lic.status,
      maxDevices: lic.max_devices,
      expiresAt: lic.expires_at
    }
  });
});

app.post('/api/client/validate', (req, res) => {
  const ip = getClientIp(req);
  if (!consumeRate('validate:' + ip, 180, 60000)) {
    res.status(429).json({ ok: false, message: 'Too many requests.' });
    return;
  }
  const token = String(req.body.token || '');
  const hwid = String(req.body.hwid || '').trim().toUpperCase();
  if (!token || !hwid) {
    res.status(400).json({ ok: false, message: 'token and hwid are required.' });
    return;
  }
  const verified = verifyJwt(token);
  if (!verified.ok) {
    res.status(401).json({ ok: false, message: 'Invalid token.' });
    return;
  }
  const claims = verified.payload || {};
  const lic = findLicenseById(String(claims.sub || ''));
  if (!lic) {
    res.status(401).json({ ok: false, message: 'License not found.' });
    return;
  }
  if (lic.status !== 'active') {
    res.status(403).json({ ok: false, message: 'License revoked or inactive.' });
    return;
  }
  if (lic.expires_at && nowMs() > lic.expires_at) {
    res.status(403).json({ ok: false, message: 'License expired.' });
    return;
  }
  if (String(claims.hwid || '').toUpperCase() !== hwid) {
    res.status(403).json({ ok: false, message: 'HWID mismatch.' });
    return;
  }
  if (Number(claims.tv || 0) !== Number(lic.token_version || 1)) {
    res.status(403).json({ ok: false, message: 'Token version is no longer valid.' });
    return;
  }
  const act = findActivation(lic.id, hwid);
  if (!act || act.released_at) {
    res.status(403).json({ ok: false, message: 'This device is no longer linked to the license.' });
    return;
  }
  act.last_seen_at = nowMs();
  act.app_version = String(req.body.appVersion || '');
  act.device_name = String(req.body.machineName || '');
  persist();
  const rotated = buildLicenseTokenFor(lic, hwid);
  res.json({
    ok: true,
    token: rotated,
    license: {
      id: lic.id,
      plan: lic.plan,
      status: lic.status,
      maxDevices: lic.max_devices,
      expiresAt: lic.expires_at
    }
  });
});

app.listen(config.port, config.host, () => {
  console.log('Licensing server running on http://' + config.host + ':' + config.port);
  console.log('Admin panel: /admin/login');
});
