const { app, BrowserWindow, shell, ipcMain, dialog, safeStorage } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const initSqlJs = require('sql.js/dist/sql-wasm.js');
const { buildCaRegisterWorkbookBuffer } = require('./js/register-workbook');

const APP_INDEX_PATH = path.join(__dirname, 'index.html');
const LICENSE_INDEX_PATH = path.join(__dirname, 'license.html');

// Supabase Configuration
const SUPABASE_URL = 'https://poxkppmkyuplounuurqj.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBveGtwcG1reXVwbG91bnV1cnFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc1Mzk0NTQsImV4cCI6MjA5MzExNTQ1NH0.uRpGKLKVZ3MUwC2JbZEjBcMFXrOSt4XeBxojTV8CErU';
const SUPABASE_SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBveGtwcG1reXVwbG91bnV1cnFqIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NzUzOTQ1NCwiZXhwIjoyMDkzMTE1NDU0fQ.YHAjKotn8wAd1TzVCTrOGL8OilFt52O6s_aioM2VE-8';

const LICENSE_REFRESH_INTERVAL_MS = 1 * 60 * 60 * 1000; // 1 hour
const LICENSE_OFFLINE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

function configureDevUserDataPath() {
  if (app.isPackaged) return;
  const baseAppDataPath = app.getPath('appData');
  const devUserDataPath = path.join(baseAppDataPath, 'vyapaaros-pro-dev');
  app.setPath('userData', devUserDataPath);
}

configureDevUserDataPath();

let mainWindow;
let activationWindow;
let db;
let dbPath;
let securityMetaPath;
let securityMeta = null;
let dbMasterKey = null;
let sqlRuntime = null;
let dbInitialized = false;
let cachedHwid = null;
let cachedLicenseStatus = null;
let lastAutoBackupStamp = '';
let lastAutoBackupRefreshAt = 0;

function getSecurityMetaBackupPath() {
  return securityMetaPath ? securityMetaPath + '.bak' : '';
}

function tryReadJsonFile(filePath) {
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).size <= 0) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    return null;
  }
}

function writeFileAtomic(filePath, content, options) {
  options = options || {};
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = filePath + '.tmp';
  fs.writeFileSync(tempPath, content);
  try {
    if (options.backupPath && fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, options.backupPath);
    }
    fs.copyFileSync(tempPath, filePath);
    if (options.mirrorPath && path.resolve(options.mirrorPath) !== path.resolve(filePath)) {
      fs.mkdirSync(path.dirname(options.mirrorPath), { recursive: true });
      fs.copyFileSync(filePath, options.mirrorPath);
    }
  } finally {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch (cleanupError) {
      // Ignore temp cleanup failures.
    }
  }
}

function loadSecurityMeta() {
  if (securityMeta) return securityMeta;
  const userDataPath = app.getPath('userData');
  securityMetaPath = path.join(userDataPath, 'security-meta.json');
  const backupPath = getSecurityMetaBackupPath();
  const primaryMeta = tryReadJsonFile(securityMetaPath);
  const backupMeta = tryReadJsonFile(backupPath);
  if (primaryMeta) {
    securityMeta = primaryMeta;
  } else if (backupMeta) {
    securityMeta = backupMeta;
    try {
      fs.mkdirSync(path.dirname(securityMetaPath), { recursive: true });
      fs.copyFileSync(backupPath, securityMetaPath);
    } catch (error) {
      // Ignore backup restore issues and continue with in-memory recovery.
    }
  } else {
    securityMeta = { version: 1 };
  }
  return securityMeta;
}

function saveSecurityMeta() {
  const meta = loadSecurityMeta();
  writeFileAtomic(
    securityMetaPath,
    JSON.stringify(meta, null, 2),
    { backupPath: getSecurityMetaBackupPath(), mirrorPath: getSecurityMetaBackupPath() }
  );
}

function getDefaultDbPath() {
  return path.join(app.getPath('userData'), 'vyapaaros.sqlite');
}

function normalizeOptionalPath(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  return path.resolve(raw);
}

function getStorageConfigMeta() {
  const meta = loadSecurityMeta();
  if (!meta.storageConfig || typeof meta.storageConfig !== 'object') {
    meta.storageConfig = {
      customDbPath: '',
      monthlyArchiveDir: '',
      lastMonthlyArchiveStamp: '',
      lastMonthlyArchivePath: '',
      lastMonthlyArchiveAt: 0
    };
  }
  return meta.storageConfig;
}

function getConfiguredDbPath() {
  return normalizeOptionalPath(getStorageConfigMeta().customDbPath);
}

function getConfiguredMonthlyArchiveDir() {
  const activeDbPath = dbPath || resolvePrimaryDbPath();
  return activeDbPath ? path.dirname(activeDbPath) : '';
}

function resolvePrimaryDbPath() {
  return getConfiguredDbPath() || getDefaultDbPath();
}

function getMirrorDbPath() {
  const defaultPath = getDefaultDbPath();
  const configuredPath = getConfiguredDbPath();
  if (configuredPath && path.resolve(configuredPath) !== path.resolve(defaultPath)) return defaultPath;
  return '';
}

function getBackupPathFor(filePath) {
  return filePath ? filePath + '.bak' : '';
}

function getMonthStampLocal(date) {
  const d = date instanceof Date ? date : new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0')
  ].join('-');
}

function getStorageConfigReport() {
  const storage = getStorageConfigMeta();
  return {
    customDbPath: normalizeOptionalPath(storage.customDbPath),
    defaultDbPath: getDefaultDbPath(),
    effectiveDbPath: dbPath || resolvePrimaryDbPath(),
    mirrorDbPath: getMirrorDbPath(),
    monthlyArchiveDir: getConfiguredMonthlyArchiveDir(),
    lastMonthlyArchiveStamp: String(storage.lastMonthlyArchiveStamp || ''),
    lastMonthlyArchivePath: String(storage.lastMonthlyArchivePath || ''),
    lastMonthlyArchiveAt: Number(storage.lastMonthlyArchiveAt || 0),
    adminEmail: 'osvyapaar@gmail.com',
    adminWhatsapp: '9522202995',
    remoteDeliveryAvailable: false
  };
}

function setStorageConfig(payload) {
  const storage = getStorageConfigMeta();
  const previousCustomDbPath = storage.customDbPath || '';
  const previousMonthlyArchiveDir = storage.monthlyArchiveDir || '';
  const previousDbPath = dbPath || resolvePrimaryDbPath();

  if (payload && Object.prototype.hasOwnProperty.call(payload, 'customDbPath')) {
    storage.customDbPath = normalizeOptionalPath(payload.customDbPath);
  }
  if (payload && Object.prototype.hasOwnProperty.call(payload, 'monthlyArchiveDir')) {
    storage.monthlyArchiveDir = normalizeOptionalPath(payload.monthlyArchiveDir);
  }
  saveSecurityMeta();

  if (dbInitialized) {
    try {
      dbPath = resolvePrimaryDbPath();
      persistDb();
    } catch (error) {
      storage.customDbPath = previousCustomDbPath;
      storage.monthlyArchiveDir = previousMonthlyArchiveDir;
      saveSecurityMeta();
      dbPath = previousDbPath;
      throw error;
    }
  }

  return getStorageConfigReport();
}

function canUseSafeStorage() {
  try {
    return !!safeStorage && safeStorage.isEncryptionAvailable();
  } catch (error) {
    return false;
  }
}

function storeProtectedValue(base64Text) {
  if (canUseSafeStorage()) {
    return {
      mode: 'safeStorage',
      data: safeStorage.encryptString(base64Text).toString('base64')
    };
  }
  return {
    mode: 'plain',
    data: base64Text
  };
}

function readProtectedValue(payload) {
  if (!payload || !payload.data) return null;
  if (payload.mode === 'safeStorage' && canUseSafeStorage()) {
    return safeStorage.decryptString(Buffer.from(payload.data, 'base64'));
  }
  return payload.data;
}

function parseJsonSafe(text, fallback) {
  try {
    return JSON.parse(String(text || ''));
  } catch (error) {
    return fallback;
  }
}

// ==================== HARDWARE FINGERPRINT ====================

function runCommandSafe(command, args) {
  try {
    return execFileSync(command, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8'
    });
  } catch (error) {
    return '';
  }
}

function readWindowsMachineGuid() {
  const output = runCommandSafe('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid']);
  if (!output) return '';
  const lines = output.split(/\r?\n/).map(function(line) { return line.trim(); }).filter(Boolean);
  const guidLine = lines.find(function(line) { return /^MachineGuid\s+/i.test(line); });
  if (!guidLine) return '';
  const parts = guidLine.split(/\s+/);
  return String(parts[parts.length - 1] || '').trim();
}

function getStableMacList() {
  const iface = os.networkInterfaces() || {};
  const all = [];
  Object.keys(iface).forEach(function(name) {
    (iface[name] || []).forEach(function(entry) {
      if (!entry || entry.internal || !entry.mac) return;
      const mac = String(entry.mac || '').toLowerCase();
      if (mac && mac !== '00:00:00:00:00:00') all.push(mac);
    });
  });
  return Array.from(new Set(all)).sort();
}

function getHardwareFingerprint() {
  if (cachedHwid) return cachedHwid;
  const machineGuid = process.platform === 'win32' ? readWindowsMachineGuid() : '';
  const cpuModel = ((os.cpus() || [])[0] || {}).model || '';
  const hostname = os.hostname() || '';
  const userInfo = os.userInfo ? (os.userInfo().username || '') : '';
  const macs = getStableMacList();
  const raw = [
    'platform=' + process.platform,
    'arch=' + process.arch,
    'hostname=' + hostname,
    'machineGuid=' + machineGuid,
    'cpu=' + cpuModel,
    'ram=' + String(os.totalmem() || 0),
    'user=' + userInfo,
    'mac=' + macs.join(',')
  ].join('|');
  const hwid = crypto.createHash('sha256').update(raw).digest('hex').toUpperCase();
  cachedHwid = {
    hwid: hwid,
    shortHwid: hwid.slice(0, 12),
    machineGuid: machineGuid
  };
  return cachedHwid;
}

function normalizeLicenseKey(rawKey) {
  return String(rawKey || '').trim().toUpperCase().replace(/\s+/g, '');
}

function maskLicenseKey(key) {
  const normalized = normalizeLicenseKey(key);
  if (!normalized) return '';
  if (normalized.length <= 8) return normalized;
  return normalized.slice(0, 4) + '-XXXX-XXXX-' + normalized.slice(-4);
}

function getStoredLicenseRecord() {
  const meta = loadSecurityMeta();
  const payload = meta.license || null;
  if (!payload) return null;
  return {
    licenseKey: readProtectedValue(payload.licenseKey),
    token: readProtectedValue(payload.token),
    lastValidatedAt: Number(payload.lastValidatedAt || 0),
    lastServerState: String(payload.lastServerState || '')
  };
}

function saveLicenseRecord(record) {
  const meta = loadSecurityMeta();
  meta.license = {
    licenseKey: storeProtectedValue(String(record.licenseKey || '')),
    token: storeProtectedValue(String(record.token || '')),
    lastValidatedAt: Number(record.lastValidatedAt || Date.now()),
    lastServerState: String(record.lastServerState || 'active'),
    updatedAt: Date.now()
  };
  saveSecurityMeta();
}

function clearStoredLicenseRecord() {
  const meta = loadSecurityMeta();
  delete meta.license;
  saveSecurityMeta();
}

function getLicenseAgreementRecord() {
  const meta = loadSecurityMeta();
  if (!meta.licenseAgreement || typeof meta.licenseAgreement !== 'object') {
    meta.licenseAgreement = {
      acceptedLicenseKey: null,
      acceptedAt: 0
    };
  }
  return meta.licenseAgreement;
}

function getLicenseAgreementStatus() {
  const record = getStoredLicenseRecord();
  const agreement = getLicenseAgreementRecord();
  const acceptedKey = readProtectedValue(agreement.acceptedLicenseKey);
  const acceptedAt = Number(agreement.acceptedAt || 0);
  const currentKey = record && record.licenseKey ? String(record.licenseKey) : '';
  return {
    ok: true,
    hasLicense: !!currentKey,
    required: !!currentKey && acceptedKey !== currentKey,
    accepted: !!currentKey && acceptedKey === currentKey,
    acceptedAt: acceptedAt,
    maskedKey: currentKey ? maskLicenseKey(currentKey) : ''
  };
}

function acceptLicenseAgreement() {
  const record = getStoredLicenseRecord();
  if (!record || !record.licenseKey) {
    return { ok: false, error: 'license-missing' };
  }
  const agreement = getLicenseAgreementRecord();
  agreement.acceptedLicenseKey = storeProtectedValue(String(record.licenseKey));
  agreement.acceptedAt = Date.now();
  saveSecurityMeta();
  return Object.assign({ ok: true }, getLicenseAgreementStatus());
}

// ==================== SUPABASE LICENSING ====================

const https = require('https');
const http = require('http');

async function supabaseFetch(endpoint, options = {}) {
  const url = SUPABASE_URL + '/rest/v1/' + endpoint;
  const headers = {
    'Content-Type': 'application/json',
    'apikey': SUPABASE_ANON_KEY,
    'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
  };
  
  if (options.headers) {
    Object.assign(headers, options.headers);
  }
  
  console.log('[SUPABASE] Fetch:', options.method || 'GET', url);
  console.log('[SUPABASE] Headers:', JSON.stringify(headers));
  
  try {
    // Use Node.js https module for more reliable requests in Electron
    const result = await makeHttpsRequest(url, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    
    console.log('[SUPABASE] Response:', result.status, result.data);
    
    return {
      ok: result.status >= 200 && result.status < 300,
      status: result.status,
      data: result.data
    };
  } catch (error) {
    console.error('[SUPABASE] Error:', error);
    throw error;
  }
}

function makeHttpsRequest(url, options) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const lib = isHttps ? https : http;
    
    console.log('[HTTPS] Request to:', urlObj.hostname);
    console.log('[HTTPS] Path:', urlObj.pathname + urlObj.search);
    
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: options.headers || {},
      timeout: 15000
    };
    
    const req = lib.request(requestOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log('[HTTPS] Status:', res.statusCode);
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });
    
    req.on('error', (error) => {
      console.error('[HTTPS] Error:', error.message);
      reject(error);
    });
    
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
    
    if (options.body) {
      req.write(options.body);
    }
    
    req.end();
  });
}

async function activateLicenseWithSupabase(licenseKey, hwid) {
  try {
    // First, check if license exists and is valid
    const response = await supabaseFetch(
      'licenses?license_key=eq.' + encodeURIComponent(licenseKey.toUpperCase()) + '&status=eq.active&select=*',
      { method: 'GET' }
    );
    
    if (!response.ok || !response.data || response.data.length === 0) {
      // Check if license exists but is revoked
      const checkRevoked = await supabaseFetch(
        'licenses?license_key=eq.' + encodeURIComponent(licenseKey.toUpperCase()) + '&status=eq.revoked&select=id',
        { method: 'GET' }
      );
      
      if (checkRevoked.ok && checkRevoked.data && checkRevoked.data.length > 0) {
        return { ok: false, state: 'revoked', message: 'License has been revoked.' };
      }
      
      return { ok: false, state: 'invalid_key', message: 'Invalid license key.' };
    }
    
    const license = response.data[0];
    
    // Check if license has expired
    if (license.expires_at && new Date(license.expires_at).getTime() < Date.now()) {
      return { ok: false, state: 'expired', message: 'License has expired.' };
    }
    
    // Check HWID if already set
    if (license.hwid && license.hwid.toUpperCase() !== hwid.toUpperCase()) {
      return { ok: false, state: 'hwid_mismatch', message: 'This license is bound to another machine.' };
    }
    
    // If no HWID set, bind it to this machine
    if (!license.hwid) {
      const updateResponse = await supabaseFetch(
        'licenses?id=eq.' + license.id,
        {
          method: 'PATCH',
          headers: { 'Prefer': 'return=minimal' },
          body: { hwid: hwid.toUpperCase() }
        }
      );
      
      if (!updateResponse.ok) {
        return { ok: false, state: 'activation_failed', message: 'Failed to bind license to this machine.' };
      }
    }
    
    // Return success with license details
    return {
      ok: true,
      token: 'supabase_' + licenseKey.toUpperCase() + '_' + hwid.toUpperCase(),
      detail: {
        license: {
          id: license.id,
          plan: license.plan || 'pro',
          status: license.status,
          expiresAt: license.expires_at ? new Date(license.expires_at).getTime() : null
        }
      }
    };
  } catch (error) {
    return { ok: false, state: 'network_error', message: 'Could not connect to license server: ' + error.message };
  }
}

async function validateLicenseWithSupabase(token, hwid) {
  try {
    // Extract license key from token
    const parts = token.split('_');
    if (parts.length < 2) {
      return { ok: false, state: 'invalid', message: 'Invalid token format.' };
    }
    
    const licenseKey = parts[1];
    
    // Check license status in Supabase
    const response = await supabaseFetch(
      'licenses?license_key=eq.' + encodeURIComponent(licenseKey) + '&select=*',
      { method: 'GET' }
    );
    
    if (!response.ok || !response.data || response.data.length === 0) {
      return { ok: false, state: 'invalid', message: 'License not found.', status: 401 };
    }
    
    const license = response.data[0];
    
    // Check status
    if (license.status !== 'active') {
      return { ok: false, state: 'revoked', message: 'License is ' + license.status + '.', status: 403 };
    }
    
    // Check expiry
    if (license.expires_at && new Date(license.expires_at).getTime() < Date.now()) {
      return { ok: false, state: 'expired', message: 'License has expired.', status: 403 };
    }
    
    // Check HWID match
    if (license.hwid && license.hwid.toUpperCase() !== hwid.toUpperCase()) {
      return { ok: false, state: 'hwid_mismatch', message: 'This license is bound to another machine.', status: 403 };
    }
    
    // Return valid
    return {
      ok: true,
      token: token,
      detail: {
        license: {
          id: license.id,
          plan: license.plan || 'pro',
          status: license.status,
          expiresAt: license.expires_at ? new Date(license.expires_at).getTime() : null
        }
      }
    };
  } catch (error) {
    console.error('[LICENSE] Validation error:', error);
    return { ok: false, state: 'validate_failed', message: 'Validation failed: ' + error.message, status: 500 };
  }
}

function verifyLocalLicenseToken(token, hwid) {
  // Simple token format: supabase_LICENSEKEY_HWID
  if (!token || !token.startsWith('supabase_')) {
    return { ok: false, state: 'invalid', message: 'Invalid token format.' };
  }
  
  const parts = token.split('_');
  if (parts.length < 3) {
    return { ok: false, state: 'invalid', message: 'Token is incomplete.' };
  }
  
  // Token is valid format, actual validation happens online
  return {
    ok: true,
    payload: {},
    expiresAt: 0,
    plan: ''
  };
}

function buildLicenseStatus(base) {
  const hw = getHardwareFingerprint();
  return Object.assign({
    ok: false,
    state: 'missing',
    message: 'License not activated.',
    hwid: hw.hwid,
    shortHwid: hw.shortHwid,
    server: SUPABASE_URL,
    maskedKey: '',
    plan: '',
    expiresAt: 0,
    lastValidatedAt: 0
  }, base || {});
}

async function getLicenseStatus(options) {
  const opts = options || {};
  const record = getStoredLicenseRecord();
  const hw = getHardwareFingerprint();
  
  if (!record || !record.token) {
    cachedLicenseStatus = buildLicenseStatus({ state: 'missing', message: 'License key is not activated yet.' });
    return cachedLicenseStatus;
  }
  
  const localCheck = verifyLocalLicenseToken(record.token, hw.hwid);
  if (!localCheck.ok) {
    cachedLicenseStatus = buildLicenseStatus({
      state: localCheck.state,
      message: localCheck.message,
      maskedKey: maskLicenseKey(record.licenseKey),
      lastValidatedAt: record.lastValidatedAt || 0
    });
    return cachedLicenseStatus;
  }

  const now = Date.now();
  const shouldRefreshOnline = !!opts.refreshOnline && (!!record.lastValidatedAt ? (now - record.lastValidatedAt >= LICENSE_REFRESH_INTERVAL_MS) : true);
  
  if (shouldRefreshOnline) {
    try {
      const validated = await validateLicenseWithSupabase(record.token, hw.hwid);
      if (validated.ok) {
        saveLicenseRecord({
          licenseKey: record.licenseKey,
          token: validated.token || record.token,
          lastValidatedAt: Date.now(),
          lastServerState: 'active'
        });
        
        cachedLicenseStatus = buildLicenseStatus({
          ok: true,
          state: 'valid',
          message: 'License active.',
          maskedKey: maskLicenseKey(record.licenseKey),
          plan: validated.detail?.license?.plan || '',
          expiresAt: validated.detail?.license?.expiresAt || 0,
          lastValidatedAt: Date.now()
        });
        return cachedLicenseStatus;
      }
      
      if (validated.status === 401 || validated.status === 403) {
        cachedLicenseStatus = buildLicenseStatus({
          state: validated.state,
          message: validated.message || 'License is not valid anymore.',
          maskedKey: maskLicenseKey(record.licenseKey),
          lastValidatedAt: record.lastValidatedAt || 0
        });
        return cachedLicenseStatus;
      }
    } catch (error) {
      const withinGrace = !!record.lastValidatedAt && (now - record.lastValidatedAt <= LICENSE_OFFLINE_GRACE_MS);
      if (!withinGrace) {
        cachedLicenseStatus = buildLicenseStatus({
          state: 'offline_expired',
          message: 'Unable to contact license server. Please connect to internet and retry.',
          maskedKey: maskLicenseKey(record.licenseKey),
          lastValidatedAt: record.lastValidatedAt || 0
        });
        return cachedLicenseStatus;
      }
    }
  }

  cachedLicenseStatus = buildLicenseStatus({
    ok: true,
    state: 'valid',
    message: 'License active.',
    maskedKey: maskLicenseKey(record.licenseKey),
    plan: localCheck.plan || '',
    expiresAt: localCheck.expiresAt || 0,
    lastValidatedAt: record.lastValidatedAt || 0
  });
  return cachedLicenseStatus;
}

async function activateLicense(payload) {
  const hw = getHardwareFingerprint();
  const key = normalizeLicenseKey(payload && payload.licenseKey ? payload.licenseKey : '');
  
  if (!key) {
    return { ok: false, state: 'missing-key', message: 'Please enter a license key.' };
  }
  
  let serverResult;
  try {
    serverResult = await activateLicenseWithSupabase(key, hw.hwid);
  } catch (error) {
    console.error('[LICENSE] Activation error:', error);
    // Check if it's a network/connection error
    const errorMsg = error.message || String(error);
    if (errorMsg.includes('fetch') || errorMsg.includes('network') || errorMsg.includes('ENOTFOUND') || errorMsg.includes('ECONNREFUSED')) {
      return { ok: false, state: 'network_error', message: 'Could not reach license server. Please check your internet connection.' };
    }
    return { ok: false, state: 'network_error', message: 'Could not reach license server: ' + errorMsg };
  }
  
  if (!serverResult.ok) {
    return { ok: false, state: serverResult.state || 'activation_failed', message: serverResult.message || 'Activation failed.' };
  }
  
  const localCheck = verifyLocalLicenseToken(serverResult.token, hw.hwid);
  if (!localCheck.ok) {
    return { ok: false, state: localCheck.state || 'invalid', message: localCheck.message || 'Invalid token received.' };
  }
  
  saveLicenseRecord({
    licenseKey: key,
    token: serverResult.token,
    lastValidatedAt: Date.now(),
    lastServerState: 'active'
  });
  
  cachedLicenseStatus = buildLicenseStatus({
    ok: true,
    state: 'valid',
    message: 'License activated successfully.',
    maskedKey: maskLicenseKey(key),
    plan: serverResult.detail?.license?.plan || '',
    expiresAt: serverResult.detail?.license?.expiresAt || 0,
    lastValidatedAt: Date.now()
  });
  
  return cachedLicenseStatus;
}

function clearLicenseActivation() {
  clearStoredLicenseRecord();
  cachedLicenseStatus = buildLicenseStatus({
    state: 'missing',
    message: 'License cleared. Reactivation required.'
  });
  return cachedLicenseStatus;
}

function getOrCreateDbMasterKey() {
  if (dbMasterKey) return dbMasterKey;
  const meta = loadSecurityMeta();
  if (meta.dbKey) {
    const raw = readProtectedValue(meta.dbKey);
    if (raw) {
      dbMasterKey = Buffer.from(raw, 'base64');
      return dbMasterKey;
    }
  }
  dbMasterKey = crypto.randomBytes(32);
  meta.dbKey = storeProtectedValue(dbMasterKey.toString('base64'));
  saveSecurityMeta();
  return dbMasterKey;
}

function encryptDbBuffer(buffer) {
  const key = getOrCreateDbMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.from(JSON.stringify({
    _format: 'VyapaarOS-Encrypted-SQLite',
    version: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: ciphertext.toString('base64')
  }), 'utf8');
}

function decryptDbBuffer(rawBuffer) {
  const rawText = rawBuffer.toString('utf8');
  if (!rawText || rawText[0] !== '{') return rawBuffer;
  let payload;
  try {
    payload = JSON.parse(rawText);
  } catch (error) {
    return rawBuffer;
  }
  if (!payload || payload._format !== 'VyapaarOS-Encrypted-SQLite') return rawBuffer;
  const key = getOrCreateDbMasterKey();
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const ciphertext = Buffer.from(payload.ciphertext, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function hashPassword(password, salt, iterations) {
  return crypto.pbkdf2Sync(String(password || ''), salt, iterations, 32, 'sha256');
}

function getPasswordInfo() {
  const meta = loadSecurityMeta();
  return meta.password || null;
}

function setAppPassword(username, password) {
  const meta = loadSecurityMeta();
  const salt = crypto.randomBytes(16);
  const iterations = 310000;
  const hash = hashPassword(password, salt, iterations);
  meta.password = {
    username: String(username || '').trim(),
    salt: salt.toString('base64'),
    hash: hash.toString('base64'),
    iterations: iterations,
    failedAttempts: 0,
    lockUntil: 0,
    changedAt: Date.now()
  };
  saveSecurityMeta();
  return { ok: true };
}

function clearAppPassword() {
  const meta = loadSecurityMeta();
  delete meta.password;
  saveSecurityMeta();
  return { ok: true };
}

function getSecurityStatus() {
  const info = getPasswordInfo();
  const now = Date.now();
  return {
    hasPassword: !!info,
    username: info && info.username ? info.username : '',
    failedAttempts: info && info.failedAttempts ? info.failedAttempts : 0,
    lockUntil: info && info.lockUntil ? info.lockUntil : 0,
    isLockedOut: !!(info && info.lockUntil && info.lockUntil > now),
    dbEncrypted: true,
    safeStorage: canUseSafeStorage()
  };
}

function verifyAppPassword(username, password) {
  const meta = loadSecurityMeta();
  const info = meta.password;
  if (!info) return { ok: true, hasPassword: false };
  const now = Date.now();
  if (info.lockUntil && info.lockUntil > now) {
    return {
      ok: false,
      locked: true,
      lockUntil: info.lockUntil
    };
  }
  const salt = Buffer.from(info.salt, 'base64');
  const expected = Buffer.from(info.hash, 'base64');
  const actual = hashPassword(password, salt, info.iterations || 310000);
  const usernameMatch = !info.username || String(username || '').trim().toLowerCase() === String(info.username || '').trim().toLowerCase();
  const passwordMatch = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  if (usernameMatch && passwordMatch) {
    info.failedAttempts = 0;
    info.lockUntil = 0;
    saveSecurityMeta();
    return { ok: true, username: info.username || '' };
  }
  info.failedAttempts = (info.failedAttempts || 0) + 1;
  if (info.failedAttempts >= 5) {
    info.lockUntil = now + (5 * 60 * 1000);
    info.failedAttempts = 0;
  }
  saveSecurityMeta();
  return {
    ok: false,
    locked: !!(info.lockUntil && info.lockUntil > now),
    lockUntil: info.lockUntil || 0
  };
}

function getAuditChainState() {
  const meta = loadSecurityMeta();
  if (!meta.auditChain) meta.auditChain = { lastHash: '' };
  return meta.auditChain;
}

function computeAuditHash(prevHash, action, details, createdAt) {
  const key = getOrCreateDbMasterKey();
  return crypto.createHmac('sha256', key)
    .update(String(prevHash || ''))
    .update('|')
    .update(String(action || ''))
    .update('|')
    .update(JSON.stringify(details || {}))
    .update('|')
    .update(String(createdAt || 0))
    .digest('hex');
}

async function initDatabase() {
  const SQL = await initSqlJs({
    locateFile: function(file) {
      return require.resolve('sql.js/dist/' + file);
    }
  });
  sqlRuntime = SQL;

  const defaultDbPath = getDefaultDbPath();
  dbPath = resolvePrimaryDbPath();
  loadSecurityMeta();
  getOrCreateDbMasterKey();

  const backupPath = getDbBackupPath();
  const defaultBackupPath = getBackupPathFor(defaultDbPath);
  const tempPath = dbPath + '.tmp';
  const defaultTempPath = defaultDbPath + '.tmp';
  const candidates = [dbPath, tempPath, backupPath, defaultDbPath, defaultTempPath, defaultBackupPath].filter(function(filePath, index, list) {
    return !!filePath && list.indexOf(filePath) === index && fs.existsSync(filePath) && fs.statSync(filePath).size > 0;
  });
  let openedFrom = '';
  let lastOpenError = null;
  for (const candidatePath of candidates) {
    try {
      db = openDatabaseFile(candidatePath);
      db.exec('SELECT name FROM sqlite_master LIMIT 1');
      openedFrom = candidatePath;
      break;
    } catch (error) {
      lastOpenError = error;
    }
  }

  if (!db) {
    if (fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0) {
      try {
        fs.copyFileSync(dbPath, dbPath + '.invalid-' + Date.now() + '.bak');
      } catch (archiveError) {
        // Ignore archive failure and continue with a fresh DB.
      }
    } else if (lastOpenError) {
      console.error('Failed to open any database candidate', lastOpenError);
    }
    db = new sqlRuntime.Database();
  } else if (openedFrom !== dbPath) {
    try {
      fs.copyFileSync(openedFrom, dbPath);
    } catch (error) {
      console.error('Failed to restore primary database from', openedFrom, error);
    }
  }

  ensureDatabaseSchema();
  persistDb();
}

async function ensureDatabaseInitialized() {
  if (dbInitialized) return true;
  await initDatabase();
  dbInitialized = true;
  return true;
}

function openDatabaseFile(filePath) {
  if (!sqlRuntime) throw new Error('sql-runtime-unavailable');
  return new sqlRuntime.Database(decryptDbBuffer(fs.readFileSync(filePath)));
}

function ensureDatabaseSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS bills (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL,
      created_at INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS supplier_payments (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_advances (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      prev_hash TEXT DEFAULT '',
      entry_hash TEXT DEFAULT '',
      created_at INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const auditColumns = db.exec("PRAGMA table_info('audit_logs')");
  const auditColumnNames = auditColumns && auditColumns[0] && auditColumns[0].values
    ? auditColumns[0].values.map(function(row) { return row[1]; })
    : [];
  if (auditColumnNames.indexOf('prev_hash') < 0) db.run("ALTER TABLE audit_logs ADD COLUMN prev_hash TEXT DEFAULT ''");
  if (auditColumnNames.indexOf('entry_hash') < 0) db.run("ALTER TABLE audit_logs ADD COLUMN entry_hash TEXT DEFAULT ''");
}

function getDbBackupPath() {
  return getBackupPathFor(dbPath);
}

function getAutoBackupDir() {
  return dbPath ? path.join(path.dirname(dbPath), 'auto-backups') : '';
}

function getLocalDateStamp(date) {
  var d = date instanceof Date ? date : new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
}

function getAutoBackupPaths(stamp) {
  var backupDir = getAutoBackupDir();
  return {
    stamp: stamp,
    dir: backupDir,
    db: backupDir ? path.join(backupDir, 'vyapaaros-auto-' + stamp + '.sqlite') : '',
    meta: backupDir ? path.join(backupDir, 'security-meta-' + stamp + '.json') : ''
  };
}

function listAutoBackupSnapshots() {
  var backupDir = getAutoBackupDir();
  if (!backupDir || !fs.existsSync(backupDir)) return [];
  return fs.readdirSync(backupDir).map(function(name) {
    var match = /^vyapaaros-auto-(\d{4}-\d{2}-\d{2})\.sqlite$/i.exec(name);
    if (!match) return null;
    var stamp = match[1];
    var paths = getAutoBackupPaths(stamp);
    var size = fs.existsSync(paths.db) ? fs.statSync(paths.db).size : 0;
    var modifiedAt = fs.existsSync(paths.db) ? fs.statSync(paths.db).mtimeMs : 0;
    return {
      stamp: stamp,
      dbPath: paths.db,
      metaPath: paths.meta,
      hasMeta: !!(paths.meta && fs.existsSync(paths.meta)),
      size: size,
      modifiedAt: modifiedAt
    };
  }).filter(Boolean).sort(function(a, b) {
    return String(b.stamp).localeCompare(String(a.stamp));
  });
}

function pruneAutoBackupSnapshots(maxSnapshots) {
  var keep = Math.max(1, parseInt(maxSnapshots, 10) || 7);
  var snapshots = listAutoBackupSnapshots();
  snapshots.slice(keep).forEach(function(snapshot) {
    try {
      if (snapshot.dbPath && fs.existsSync(snapshot.dbPath)) fs.unlinkSync(snapshot.dbPath);
    } catch (error) {
      console.error('Failed to prune auto backup DB', snapshot.dbPath, error);
    }
    try {
      if (snapshot.metaPath && fs.existsSync(snapshot.metaPath)) fs.unlinkSync(snapshot.metaPath);
    } catch (error) {
      console.error('Failed to prune auto backup metadata', snapshot.metaPath, error);
    }
  });
}

function refreshAutoBackupSnapshot(force) {
  if (!dbPath || !fs.existsSync(dbPath) || fs.statSync(dbPath).size <= 0) return null;
  var stamp = getLocalDateStamp();
  var paths = getAutoBackupPaths(stamp);
  var shouldRefresh = !!force || !fs.existsSync(paths.db) || lastAutoBackupStamp !== stamp || (Date.now() - lastAutoBackupRefreshAt) > (10 * 60 * 1000);
  if (!shouldRefresh) return paths;
  fs.mkdirSync(paths.dir, { recursive: true });
  fs.copyFileSync(dbPath, paths.db);
  if (securityMetaPath && fs.existsSync(securityMetaPath) && fs.statSync(securityMetaPath).size > 0) {
    fs.copyFileSync(securityMetaPath, paths.meta);
  }
  lastAutoBackupStamp = stamp;
  lastAutoBackupRefreshAt = Date.now();
  pruneAutoBackupSnapshots(7);
  return paths;
}

function refreshMonthlyAdminArchive(force) {
  var archiveDir = getConfiguredMonthlyArchiveDir();
  if (!archiveDir || !dbPath || !fs.existsSync(dbPath) || fs.statSync(dbPath).size <= 0) return null;
  var storage = getStorageConfigMeta();
  var monthStamp = getMonthStampLocal();
  var dbArchivePath = path.join(archiveDir, 'vyapaaros-admin-' + monthStamp + '.sqlite');
  var metaArchivePath = path.join(archiveDir, 'vyapaaros-admin-' + monthStamp + '.json');
  var shouldRefresh = !!force || String(storage.lastMonthlyArchiveStamp || '') !== monthStamp || !fs.existsSync(dbArchivePath);
  if (!shouldRefresh) {
    return {
      ok: true,
      stamp: monthStamp,
      filePath: dbArchivePath,
      metaPath: metaArchivePath
    };
  }
  fs.mkdirSync(archiveDir, { recursive: true });
  fs.copyFileSync(dbPath, dbArchivePath);
  fs.writeFileSync(metaArchivePath, JSON.stringify({
    createdAt: new Date().toISOString(),
    stamp: monthStamp,
    sourceDbPath: dbPath,
    adminEmail: 'osvyapaar@gmail.com',
    adminWhatsapp: '9522202995',
    note: 'Automatic remote WhatsApp or email delivery requires an authenticated external sending service. This monthly archive is created automatically for admin recovery.'
  }, null, 2), 'utf8');
  storage.lastMonthlyArchiveStamp = monthStamp;
  storage.lastMonthlyArchivePath = dbArchivePath;
  storage.lastMonthlyArchiveAt = Date.now();
  saveSecurityMeta();
  return {
    ok: true,
    stamp: monthStamp,
    filePath: dbArchivePath,
    metaPath: metaArchivePath
  };
}

function verifyDatabaseFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return { ok: false, exists: false, path: filePath || '', error: 'missing' };
  }
  try {
    var fileDb = openDatabaseFile(filePath);
    fileDb.exec('SELECT name FROM sqlite_master LIMIT 1');
    if (typeof fileDb.close === 'function') fileDb.close();
    return {
      ok: true,
      exists: true,
      path: filePath,
      size: fs.statSync(filePath).size,
      modifiedAt: fs.statSync(filePath).mtimeMs
    };
  } catch (error) {
    return {
      ok: false,
      exists: true,
      path: filePath,
      size: fs.statSync(filePath).size,
      modifiedAt: fs.statSync(filePath).mtimeMs,
      error: String(error && error.message ? error.message : error || 'invalid-db')
    };
  }
}

function getDbHealthReport() {
  var autoBackups = listAutoBackupSnapshots();
  return {
    dbPath: dbPath || '',
    defaultDbPath: getDefaultDbPath(),
    backupPath: getDbBackupPath(),
    mirrorPath: getMirrorDbPath(),
    autoBackupDir: getAutoBackupDir(),
    primary: verifyDatabaseFile(dbPath),
    backup: verifyDatabaseFile(getDbBackupPath()),
    mirror: verifyDatabaseFile(getMirrorDbPath()),
    autoBackups: {
      count: autoBackups.length,
      latest: autoBackups[0] || null
    },
    storage: getStorageConfigReport(),
    diagnostics: {
      auditEntries: listAuditLogs(50).length
    }
  };
}

function reloadDatabaseFromFile(filePath) {
  db = openDatabaseFile(filePath);
  ensureDatabaseSchema();
  persistDb();
  return true;
}

function repairDatabaseFromBackup() {
  var backupPath = getDbBackupPath();
  if (!backupPath || !fs.existsSync(backupPath) || fs.statSync(backupPath).size <= 0) {
    throw new Error('backup-missing');
  }
  if (dbPath && fs.existsSync(dbPath)) {
    fs.copyFileSync(dbPath, dbPath + '.repair-' + Date.now() + '.bak');
  }
  fs.copyFileSync(backupPath, dbPath);
  reloadDatabaseFromFile(dbPath);
  addAuditLog('db_repaired_from_backup', { dbPath: dbPath });
  return getDbHealthReport();
}

function resetDatabase() {
  if (!sqlRuntime) throw new Error('sql-runtime-unavailable');
  if (dbPath && fs.existsSync(dbPath)) {
    fs.copyFileSync(dbPath, dbPath + '.reset-' + Date.now() + '.bak');
  }
  db = new sqlRuntime.Database();
  ensureDatabaseSchema();
  persistDb();
  addAuditLog('db_reset', { dbPath: dbPath });
  return getDbHealthReport();
}

function persistDb() {
  const backupPath = getDbBackupPath();
  const mirrorPath = getMirrorDbPath();
  const encrypted = encryptDbBuffer(Buffer.from(db.export()));
  try {
    writeFileAtomic(dbPath, encrypted, { backupPath: backupPath, mirrorPath: mirrorPath });
    try {
      refreshAutoBackupSnapshot(false);
    } catch (autoBackupError) {
      console.error('Auto backup refresh failed', autoBackupError);
    }
    try {
      refreshMonthlyAdminArchive(false);
    } catch (monthlyArchiveError) {
      console.error('Monthly admin archive refresh failed', monthlyArchiveError);
    }
  } catch (error) {
    try {
      if (fs.existsSync(backupPath)) fs.copyFileSync(backupPath, dbPath);
    } catch (restoreError) {
      // Ignore recovery failure and surface the original write error.
    }
    throw error;
  }
}

function getAll(table) {
  const stmt = db.prepare(`SELECT data FROM ${table}`);
  const rows = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    rows.push(JSON.parse(row.data));
  }
  stmt.free();
  return rows;
}

function setAll(table, arr) {
  db.run(`DELETE FROM ${table}`);
  const stmt = db.prepare(`INSERT INTO ${table} (data) VALUES (?)`);
  (Array.isArray(arr) ? arr : []).forEach(function(item) {
    stmt.run([JSON.stringify(item)]);
  });
  stmt.free();
  persistDb();
  return true;
}

function getSetting(key) {
  const stmt = db.prepare('SELECT value FROM settings WHERE key = ?');
  stmt.bind([key]);
  let value = null;
  if (stmt.step()) {
    const row = stmt.getAsObject();
    value = JSON.parse(row.value);
  }
  stmt.free();
  return value;
}

function getAllSettings() {
  const stmt = db.prepare('SELECT key, value FROM settings');
  const obj = {};
  while (stmt.step()) {
    const row = stmt.getAsObject();
    obj[row.key] = JSON.parse(row.value);
  }
  stmt.free();
  return obj;
}

function setSetting(key, value) {
  db.run('DELETE FROM settings WHERE key = ?', [key]);
  db.run('INSERT INTO settings (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
  persistDb();
  return true;
}

function setAllSettings(obj) {
  db.run('DELETE FROM settings');
  const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
  Object.entries(obj || {}).forEach(function(entry) {
    stmt.run([entry[0], JSON.stringify(entry[1])]);
  });
  stmt.free();
  persistDb();
  return true;
}

function getAppState(key) {
  const stmt = db.prepare('SELECT value FROM app_state WHERE key = ?');
  stmt.bind([key]);
  let value = null;
  if (stmt.step()) {
    const row = stmt.getAsObject();
    value = JSON.parse(row.value);
  }
  stmt.free();
  return value;
}

function setAppState(key, value) {
  db.run('DELETE FROM app_state WHERE key = ?', [key]);
  db.run('INSERT INTO app_state (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
  persistDb();
  return true;
}

function deleteAppState(key) {
  db.run('DELETE FROM app_state WHERE key = ?', [key]);
  persistDb();
  return true;
}

function listAuditLogs(limit) {
  const maxRows = Math.max(1, Math.min(parseInt(limit, 10) || 25, 200));
  const stmt = db.prepare(`SELECT id, action, details, created_at, prev_hash, entry_hash FROM audit_logs ORDER BY id DESC LIMIT ${maxRows}`);
  const rows = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    const createdAtMs = Number(row.created_at) * 1000;
    const computedHash = computeAuditHash(row.prev_hash || '', row.action, JSON.parse(row.details), createdAtMs);
    rows.push({
      id: row.id,
      action: row.action,
      details: JSON.parse(row.details),
      createdAt: createdAtMs,
      integrityOk: computedHash === (row.entry_hash || ''),
      entryHash: row.entry_hash || ''
    });
  }
  stmt.free();
  return rows;
}

function addAuditLog(action, details) {
  const createdAtSec = Math.floor(Date.now() / 1000);
  const chain = getAuditChainState();
  const prevHash = chain.lastHash || '';
  const normalizedDetails = details || {};
  const entryHash = computeAuditHash(prevHash, action, normalizedDetails, createdAtSec * 1000);
  db.run('INSERT INTO audit_logs (action, details, prev_hash, entry_hash, created_at) VALUES (?, ?, ?, ?, ?)', [
    String(action || 'unknown'),
    JSON.stringify(normalizedDetails),
    prevHash,
    entryHash,
    createdAtSec
  ]);
  chain.lastHash = entryHash;
  saveSecurityMeta();
  persistDb();
  return true;
}

function buildBackupKey(passphrase, salt) {
  return crypto.pbkdf2Sync(String(passphrase || ''), salt, 210000, 32, 'sha256');
}

function encryptBackupPayload(content, passphrase) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = buildBackupKey(passphrase, salt);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(String(content || ''), 'utf8'),
    cipher.final()
  ]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    _format: 'VyapaarOS-Encrypted-Backup',
    version: 1,
    kdf: 'pbkdf2-sha256',
    iterations: 210000,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: ciphertext.toString('base64')
  }, null, 2);
}

function decryptBackupPayload(payloadText, passphrase) {
  const payload = JSON.parse(String(payloadText || '{}'));
  if (!payload || payload._format !== 'VyapaarOS-Encrypted-Backup') {
    throw new Error('Not an encrypted VyapaarOS backup');
  }
  const salt = Buffer.from(payload.salt, 'base64');
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const ciphertext = Buffer.from(payload.ciphertext, 'base64');
  const key = crypto.pbkdf2Sync(String(passphrase || ''), salt, payload.iterations || 210000, 32, 'sha256');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]);
  return plaintext.toString('utf8');
}

function canOpenExternally(targetUrl) {
  try {
    const parsed = new URL(String(targetUrl || ''));
    return ['https:', 'http:', 'mailto:', 'tel:'].indexOf(parsed.protocol) >= 0;
  } catch (error) {
    return false;
  }
}

function openExternalSafely(targetUrl) {
  if (!canOpenExternally(targetUrl)) return false;
  shell.openExternal(String(targetUrl || ''));
  return true;
}

function guardWindowNavigation(win) {
  if (!win || !win.webContents) return;
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url || url.indexOf('file://') === 0) return;
    event.preventDefault();
    openExternalSafely(url);
  });
}

function createWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return mainWindow;
  }
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    title: 'VyapaarOS Pro',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true
    },
    backgroundColor: '#18181b',
    show: false
  });

  mainWindow.loadFile(APP_INDEX_PATH);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  guardWindowNavigation(mainWindow);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  return mainWindow;
}

function createActivationWindow() {
  if (activationWindow && !activationWindow.isDestroyed()) {
    activationWindow.show();
    activationWindow.focus();
    return activationWindow;
  }
  activationWindow = new BrowserWindow({
    width: 620,
    height: 620,
    minWidth: 560,
    minHeight: 580,
    maxWidth: 760,
    maxHeight: 760,
    resizable: true,
    title: 'Activate VyapaarOS Pro',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true
    },
    backgroundColor: '#081022',
    show: false
  });
  activationWindow.loadFile(LICENSE_INDEX_PATH);
  activationWindow.once('ready-to-show', () => {
    if (!activationWindow) return;
    activationWindow.show();
    activationWindow.focus();
  });
  activationWindow.on('closed', () => {
    activationWindow = null;
  });
  guardWindowNavigation(activationWindow);
  return activationWindow;
}

async function bootMainAppWindow() {
  await ensureDatabaseInitialized();
  if (activationWindow && !activationWindow.isDestroyed()) activationWindow.close();
  createWindow();
}

async function bootActivationWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
  createActivationWindow();
}

function cleanupTempPrintFile(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (error) {
    // Ignore cleanup failure; temp files are safe to leave behind.
  }
}

function getExportTempDir() {
  const dir = path.join(os.tmpdir(), 'vyapaaros-exports');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function cleanupOldExportFiles() {
  const dir = getExportTempDir();
  const cutoff = Date.now() - (6 * 60 * 60 * 1000);
  try {
    fs.readdirSync(dir).forEach((name) => {
      const filePath = path.join(dir, name);
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs < cutoff) fs.unlinkSync(filePath);
    });
  } catch (error) {
    // Ignore temp cleanup issues.
  }
}

async function buildPrintWindow(html, title) {
  const tempFilePath = path.join(os.tmpdir(), 'vyapaaros-print-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.html');
  fs.writeFileSync(tempFilePath, html || '', 'utf8');
  const win = new BrowserWindow({
    show: true,
    width: 1000,
    height: 760,
    autoHideMenuBar: true,
    title: title || 'Print Document',
    webPreferences: {
      sandbox: false
    }
  });
  win.on('closed', () => {
    cleanupTempPrintFile(tempFilePath);
  });
  await win.loadFile(tempFilePath);
  if (title) win.setTitle(title);
  guardWindowNavigation(win);
  await win.webContents.executeJavaScript('document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true');
  win.webContents.focus();
  return win;
}

async function renderPdfFromHtml(html, title) {
  const win = await buildPrintWindow(html, title);
  try {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      margins: {
        top: 0,
        bottom: 0,
        left: 0,
        right: 0
      }
    });
  } finally {
    if (!win.isDestroyed()) win.close();
  }
}

function hasValidLicenseSync() {
  const record = getStoredLicenseRecord();
  if (!record || !record.token) return false;
  const hw = getHardwareFingerprint();
  const check = verifyLocalLicenseToken(record.token, hw.hwid);
  return !!(check && check.ok);
}

function handleSqliteInvoke(payload) {
  if (!hasValidLicenseSync()) throw new Error('license-required');
  const method = payload && payload.method;
  const args = payload && payload.args ? payload.args : [];
  switch (method) {
    case 'getBills': return getAll('bills');
    case 'setBills': return setAll('bills', args[0]);
    case 'getCustomers': return getAll('customers');
    case 'setCustomers': return setAll('customers', args[0]);
    case 'getEntries': return getAll('entries');
    case 'setEntries': return setAll('entries', args[0]);
    case 'getItems': return getAll('items');
    case 'setItems': return setAll('items', args[0]);
    case 'getExpenses': return getAll('expenses');
    case 'setExpenses': return setAll('expenses', args[0]);
    case 'getQuotations': return getAll('quotations');
    case 'setQuotations': return setAll('quotations', args[0]);
    case 'getSuppliers': return getAll('suppliers');
    case 'setSuppliers': return setAll('suppliers', args[0]);
    case 'getPurchases': return getAll('purchases');
    case 'setPurchases': return setAll('purchases', args[0]);
    case 'getStaff': return getAll('staff');
    case 'setStaff': return setAll('staff', args[0]);
    case 'getAttendance': return getAll('attendance');
    case 'setAttendance': return setAll('attendance', args[0]);
    case 'getReminders': return getAll('reminders');
    case 'setReminders': return setAll('reminders', args[0]);
    case 'getSupplierPayments': return getAll('supplier_payments');
    case 'setSupplierPayments': return setAll('supplier_payments', args[0]);
    case 'getStaffAdvances': return getAll('staff_advances');
    case 'setStaffAdvances': return setAll('staff_advances', args[0]);
    case 'getSetting': return getSetting(args[0]);
    case 'setSetting': return setSetting(args[0], args[1]);
    case 'getAllSettings': return getAllSettings();
    case 'setAllSettings': return setAllSettings(args[0]);
    case 'getAppState': return getAppState(args[0]);
    case 'setAppState': return setAppState(args[0], args[1]);
    case 'deleteAppState': return deleteAppState(args[0]);
    case 'getAuditLogs': return listAuditLogs(args[0]);
    case 'addAuditLog': return addAuditLog(args[0], args[1]);
    case 'getDbPath': return dbPath;
    default: return null;
  }
}

ipcMain.handle('sqlite:invoke-async', async (event, payload) => {
  try {
    return handleSqliteInvoke(payload);
  } catch (error) {
    console.error('sqlite:invoke-async failed', payload && payload.method, error);
    throw error;
  }
});

ipcMain.handle('app:print-html', async (event, payload) => {
  const html = payload && payload.html ? payload.html : '';
  const title = payload && payload.title ? payload.title : 'Document';
  const pdf = await renderPdfFromHtml(html, title);
  cleanupOldExportFiles();
  const tempPdfPath = path.join(getExportTempDir(), 'vyapaaros-print-' + Date.now() + '.pdf');
  fs.writeFileSync(tempPdfPath, pdf);
  await shell.openPath(tempPdfPath);
  addAuditLog('document_print_opened', { title: title, tempPath: tempPdfPath });
  return { ok: true, filePath: tempPdfPath };
});

ipcMain.handle('app:save-text-file', async (event, payload) => {
  try {
    const result = await dialog.showSaveDialog(mainWindow || undefined, {
      title: payload && payload.dialogTitle ? payload.dialogTitle : 'Save File',
      defaultPath: payload && payload.defaultPath ? payload.defaultPath : 'document.txt',
      filters: payload && payload.filters ? payload.filters : undefined
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(result.filePath, payload && payload.content ? payload.content : '', 'utf8');
    return { ok: true, filePath: result.filePath };
  } catch (error) {
    console.error('app:save-text-file failed', error);
    return { ok: false, canceled: false, error: String(error && error.message ? error.message : error || 'save-failed') };
  }
});

ipcMain.handle('app:save-register-workbook', async (event, payload) => {
  try {
    const result = await dialog.showSaveDialog(mainWindow || undefined, {
      title: payload && payload.dialogTitle ? payload.dialogTitle : 'Save Excel Workbook',
      defaultPath: payload && payload.defaultPath ? payload.defaultPath : 'registers.xlsx',
      filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    const workbookBuffer = await buildCaRegisterWorkbookBuffer(payload || {});
    fs.writeFileSync(result.filePath, Buffer.from(workbookBuffer));
    addAuditLog('register_workbook_saved', {
      filePath: result.filePath,
      month: payload && payload.month ? payload.month : '',
      sheetCount: payload && Array.isArray(payload.sheets) ? payload.sheets.length : 0
    });
    return { ok: true, filePath: result.filePath };
  } catch (error) {
    console.error('app:save-register-workbook failed', error);
    return { ok: false, canceled: false, error: String(error && error.message ? error.message : error || 'save-workbook-failed') };
  }
});

ipcMain.handle('app:open-html-external', async (event, payload) => {
  try {
    const html = payload && payload.html ? payload.html : '';
    const title = payload && payload.title ? payload.title : 'Document';
    const prefixRaw = payload && payload.fileNamePrefix ? String(payload.fileNamePrefix) : 'vyapaaros-report';
    const safePrefix = prefixRaw.replace(/[^\w\-]+/g, '_').slice(0, 80) || 'vyapaaros-report';
    cleanupOldExportFiles();
    const tempHtmlPath = path.join(getExportTempDir(), safePrefix + '-' + Date.now() + '.html');
    fs.writeFileSync(tempHtmlPath, html, 'utf8');
    await shell.openPath(tempHtmlPath);
    addAuditLog('document_html_opened', { title: title, tempPath: tempHtmlPath, prefix: safePrefix });
    return { ok: true, filePath: tempHtmlPath };
  } catch (error) {
    console.error('app:open-html-external failed', error);
    return { ok: false, error: String(error && error.message ? error.message : error || 'open-html-failed') };
  }
});

ipcMain.handle('app:open-external', async (event, targetUrl) => {
  try {
    if (!openExternalSafely(targetUrl)) {
      return { ok: false, error: 'invalid-url' };
    }
    addAuditLog('external_url_opened', { url: String(targetUrl || '') });
    return { ok: true };
  } catch (error) {
    console.error('app:open-external failed', error);
    return { ok: false, error: String(error && error.message ? error.message : error || 'open-external-failed') };
  }
});

ipcMain.handle('app:save-pdf-from-html', async (event, payload) => {
  const html = payload && payload.html ? payload.html : '';
  const title = payload && payload.title ? payload.title : 'Document';
  const result = await dialog.showSaveDialog({
    title: payload && payload.dialogTitle ? payload.dialogTitle : 'Save PDF',
    defaultPath: payload && payload.defaultPath ? payload.defaultPath : 'document.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  const pdf = await renderPdfFromHtml(html, title);
  fs.writeFileSync(result.filePath, pdf);
  addAuditLog('document_pdf_saved', { title: title, filePath: result.filePath });
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle('app:get-storage-config', async () => {
  return getStorageConfigReport();
});

ipcMain.handle('app:set-storage-config', async (event, payload) => {
  return setStorageConfig(payload || {});
});

ipcMain.handle('app:pick-data-file', async () => {
  const result = await dialog.showSaveDialog(mainWindow || undefined, {
    title: 'Choose Data File Location',
    defaultPath: resolvePrimaryDbPath(),
    filters: [{ name: 'VyapaarOS Data File', extensions: ['sqlite'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  return { ok: true, canceled: false, filePath: result.filePath };
});

ipcMain.handle('app:pick-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow || undefined, {
    title: 'Choose Folder',
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || !result.filePaths || !result.filePaths[0]) return { ok: false, canceled: true };
  return { ok: true, canceled: false, folderPath: result.filePaths[0] };
});

ipcMain.handle('app:create-monthly-admin-archive', async (event, payload) => {
  const result = refreshMonthlyAdminArchive(!!(payload && payload.force));
  if (!result) return { ok: false, error: 'archive-path-missing' };
  return result;
});

ipcMain.handle('app:get-license-agreement-status', async () => {
  return getLicenseAgreementStatus();
});

ipcMain.handle('app:accept-license-agreement', async () => {
  return acceptLicenseAgreement();
});

ipcMain.handle('app:encrypt-backup', async (event, payload) => {
  return {
    ok: true,
    encryptedText: encryptBackupPayload(payload && payload.content ? payload.content : '', payload && payload.passphrase ? payload.passphrase : '')
  };
});

ipcMain.handle('app:decrypt-backup', async (event, payload) => {
  return {
    ok: true,
    content: decryptBackupPayload(payload && payload.encryptedText ? payload.encryptedText : '', payload && payload.passphrase ? payload.passphrase : '')
  };
});

ipcMain.handle('app:get-security-status', async () => {
  return getSecurityStatus();
});

ipcMain.handle('app:set-password', async (event, payload) => {
  return setAppPassword(payload && payload.username ? payload.username : '', payload && payload.password ? payload.password : '');
});

ipcMain.handle('app:clear-password', async () => {
  return clearAppPassword();
});

ipcMain.handle('app:verify-password', async (event, payload) => {
  return verifyAppPassword(payload && payload.username ? payload.username : '', payload && payload.password ? payload.password : '');
});

ipcMain.handle('app:get-db-health', async () => {
  return getDbHealthReport();
});

ipcMain.handle('app:repair-db-from-backup', async () => {
  return repairDatabaseFromBackup();
});

ipcMain.handle('app:reset-db', async () => {
  return resetDatabase();
});

ipcMain.handle('app:get-license-status', async () => {
  return getLicenseStatus({ refreshOnline: true });
});

ipcMain.handle('app:activate-license', async (event, payload) => {
  const result = await activateLicense(payload || {});
  if (result && result.ok) {
    await bootMainAppWindow();
  }
  return result;
});

ipcMain.handle('app:clear-license', async () => {
  return clearLicenseActivation();
});

ipcMain.handle('app:test-supabase', async () => {
  // Simple test to verify Supabase connection
  try {
    const response = await supabaseFetch('licenses?limit=1', { method: 'GET' });
    return { ok: true, message: 'Supabase connected!', data: response.data };
  } catch (error) {
    return { ok: false, message: 'Supabase error: ' + error.message };
  }
});

app.whenReady().then(async () => {
  try {
    const status = await getLicenseStatus({ refreshOnline: true });
    if (status && status.ok) await bootMainAppWindow();
    else await bootActivationWindow();
  } catch (error) {
    console.error('License bootstrap failed, falling back to activation window', error);
    await bootActivationWindow();
  }

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length !== 0) return;
    const status = await getLicenseStatus({ refreshOnline: true });
    if (status && status.ok) await bootMainAppWindow();
    else await bootActivationWindow();
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
