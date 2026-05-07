function openBackupSettings() {
  goPage('settings', findNavItem('settings'));
  setTimeout(function() {
    var backupTab = document.querySelector('.stab[onclick*="sbackup"]');
    goStab('sbackup', backupTab);
  }, 60);
}

// SETTINGS
function saveSet() {
  function gv(id) { var el = document.getElementById(id); return el ? el.value : ''; }
  function gc(id) { var el = document.getElementById(id); return el ? el.checked : false; }
  var s = {
    name: gv('s-name'), owner: gv('s-owner'), phone: gv('s-phone'), email: gv('s-email'),
    addr: gv('s-addr'), city: gv('s-city'), state: gv('s-state'), pin: gv('s-pin'), gstin: gv('s-gstin'),
    bankName: gv('s-bank-name'), bankHolder: gv('s-bank-holder'), bankAccount: gv('s-bank-account'), bankIfsc: gv('s-bank-ifsc'),
    fmt: gv('s-fmt'), btype: gv('s-btype'), bno: gv('s-gst-bno'), gstBno: gv('s-gst-bno'), nongstBno: gv('s-nongst-bno'), grate: gv('s-grate'),
    foot: gv('s-foot'), upi: gv('s-upi'),
    tEmail: gc('t-email'), tGst: gc('t-gst'), tWa: gc('t-wa'),
    tRem: gc('t-rem'), tStk: gc('t-stk'), tLck: gc('t-lck')
  };
  DB.set('settings', s);
  logAudit('settings_saved', {
    shopName: s.name || '',
    hasGstin: !!s.gstin,
    hasBankDetails: !!(s.bankName || s.bankAccount),
    hasUpi: !!s.upi
  });
  applySettingsEverywhere();
  toast('Settings saved!');
}

function loadSet() {
  var s = DB.settings();
  if (!s || !s.name) return;
  function sv(id, val) {
    var el = document.getElementById(id);
    if (!el || val === undefined || val === null) return;
    if (el.type === 'checkbox') el.checked = val; else el.value = val;
  }
  sv('s-name', s.name); sv('s-owner', s.owner); sv('s-phone', s.phone); sv('s-email', s.email);
  sv('s-addr', s.addr); sv('s-city', s.city); sv('s-state', s.state); sv('s-pin', s.pin); sv('s-gstin', s.gstin);
  sv('s-bank-name', s.bankName); sv('s-bank-holder', s.bankHolder); sv('s-bank-account', s.bankAccount); sv('s-bank-ifsc', s.bankIfsc);
  sv('s-fmt', s.fmt); sv('s-btype', s.btype); sv('s-gst-bno', s.gstBno || s.bno || '1'); sv('s-nongst-bno', s.nongstBno || s.bno || '1'); sv('s-grate', s.grate);
  sv('s-foot', s.foot); sv('s-upi', s.upi);
  sv('t-email', s.tEmail); sv('t-gst', s.tGst); sv('t-wa', s.tWa);
  sv('t-rem', s.tRem); sv('t-stk', s.tStk); sv('t-lck', s.tLck);
  applySettingsEverywhere();
}

function resetSet() {
  if (!confirm('Reset all settings?')) return;
  DB.set('settings', {});
  location.reload();
}

// QR CODE SETTINGS
function handleQrUpload(input) {
  var file = input.files[0];
  if (!file) return;
  if (file.size > 1.2 * 1024 * 1024) { toast('QR image too large! Max 1MB.'); return; }
  var reader = new FileReader();
  reader.onload = function(e) {
    var dataUrl = e.target.result;
    localStorage.setItem('vos-qr-image', dataUrl);
    updateQrPreview();
    var dz = document.getElementById('qr-dropzone');
    if (dz) { dz.style.borderColor = 'var(--accent)'; dz.style.background = 'var(--ad)'; }
    toast('QR Code uploaded!');
  };
  reader.readAsDataURL(file);
}

function updateQrPreview() {
  var img = document.getElementById('qr-preview-img');
  var wrap = document.getElementById('qr-preview-img-wrap');
  var placeholder = document.getElementById('qr-preview-placeholder');
  var labelEl = document.getElementById('qr-preview-label');
  var upiEl = document.getElementById('qr-preview-upi');
  var stored = localStorage.getItem('vos-qr-image');
  var label = document.getElementById('s-qr-label') ? document.getElementById('s-qr-label').value : '';
  var upiId = document.getElementById('s-upi-id') ? document.getElementById('s-upi-id').value : '';
  if (stored && img) {
    img.src = stored;
    if (wrap) wrap.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
  } else {
    if (wrap) wrap.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
  }
  if (labelEl) { labelEl.textContent = label || 'Scan to pay instantly'; labelEl.style.display = (stored || label) ? 'block' : 'none'; }
  if (upiEl) { upiEl.textContent = upiId || ''; upiEl.style.display = upiId ? 'block' : 'none'; }
}

function saveQrSettings() {
  var s = DB.settings();
  s.qrLabel = document.getElementById('s-qr-label') ? document.getElementById('s-qr-label').value : '';
  s.upiId = document.getElementById('s-upi-id') ? document.getElementById('s-upi-id').value : '';
  s.tQrA4 = document.getElementById('t-qr-a4') ? document.getElementById('t-qr-a4').checked : true;
  s.tQrThermal = document.getElementById('t-qr-thermal') ? document.getElementById('t-qr-thermal').checked : false;
  DB.set('settings', s);
  toast('QR settings saved!');
}

function loadQrSettings() {
  var s = DB.settings();
  function sv(id, val) { var el = document.getElementById(id); if (!el || val === undefined) return; if (el.type === 'checkbox') el.checked = !!val; else el.value = val || ''; }
  sv('s-qr-label', s.qrLabel);
  sv('s-upi-id', s.upiId);
  sv('t-qr-a4', s.tQrA4 !== false);
  sv('t-qr-thermal', s.tQrThermal);
  var stored = localStorage.getItem('vos-qr-image');
  if (stored) {
    var dz = document.getElementById('qr-dropzone');
    if (dz) { dz.style.borderColor = 'var(--accent)'; dz.style.background = 'var(--ad)'; dz.innerHTML = '<div style="font-size:20px;margin-bottom:6px;">OK</div><div style="font-weight:600;font-size:12px;color:var(--accent);">QR Code Uploaded</div><div style="font-size:11px;color:var(--muted);margin-top:2px;">Click to replace</div>'; }
  }
  updateQrPreview();
}

function removeQr() {
  if (!confirm('Remove QR code?')) return;
  localStorage.removeItem('vos-qr-image');
  var dz = document.getElementById('qr-dropzone');
  if (dz) { dz.style.borderColor = ''; dz.style.background = ''; dz.innerHTML = '<div style="font-size:32px;margin-bottom:8px;">QR</div><div style="font-weight:600;font-size:13px;color:var(--text);">Click to upload QR image</div><div style="font-size:11px;color:var(--muted);margin-top:4px;">PNG, JPG or WebP - Max 1MB</div>'; }
  updateQrPreview();
  toast('QR removed');
}

function getQrImageDataUrl() {
  return localStorage.getItem('vos-qr-image') || null;
}

var _adminArchiveShareState = null;
var _licenseRulesModalState = { required: false, accepted: false };

function setModalOpenState(id, isOpen) {
  var el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('open', !!isOpen);
}

function closeAdminFileSendModal() {
  setModalOpenState('mod-admin-file-send', false);
}

function renderAdminFileSendModal() {
  var body = document.getElementById('admin-file-send-body');
  if (!body) return;
  if (!_adminArchiveShareState) {
    body.textContent = 'No archive prepared yet.';
    return;
  }
  body.textContent = [
    'Archive ready for admin recovery.',
    '',
    'Archive Month: ' + String(_adminArchiveShareState.stamp || '-'),
    'Archive File: ' + String(_adminArchiveShareState.filePath || '-'),
    'Metadata File: ' + String(_adminArchiveShareState.metaPath || '-'),
    'Admin Email: ' + String(_adminArchiveShareState.adminEmail || '-'),
    'Admin WhatsApp: ' + String(_adminArchiveShareState.adminWhatsapp || '-'),
    '',
    'After opening WhatsApp or email, please attach the archive file from the path above.'
  ].join('\n');
}

function normalizeWhatsappShareNumber(raw) {
  var digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return '91' + digits;
  return digits;
}

function prepareAdminFileSend() {
  if (!window.appBridge || !window.appBridge.createMonthlyAdminArchive || !window.appBridge.getStorageConfig) {
    toast('Admin file send is unavailable');
    return;
  }
  toast('Preparing admin archive...');
  window.appBridge.getStorageConfig().then(function(config) {
    return window.appBridge.createMonthlyAdminArchive({ force: true }).then(function(result) {
      return { config: config || {}, result: result || {} };
    });
  }).then(function(payload) {
    var config = payload.config || {};
    var result = payload.result || {};
    if (!result.ok) {
      toast('Could not prepare admin archive');
      return;
    }
    _adminArchiveShareState = {
      stamp: result.stamp || '',
      filePath: result.filePath || '',
      metaPath: result.metaPath || '',
      adminEmail: config.adminEmail || 'osvyapaar@gmail.com',
      adminWhatsapp: config.adminWhatsapp || '9522202995'
    };
    renderStorageRoutePanel();
    renderAdminFileSendModal();
    setModalOpenState('mod-admin-file-send', true);
  }).catch(function(error) {
    console.error('prepareAdminFileSend failed', error);
    toast('Could not prepare admin file');
  });
}

function sendAdminArchiveViaWhatsapp() {
  if (!_adminArchiveShareState || !_adminArchiveShareState.filePath) {
    toast('Prepare the admin archive first');
    return;
  }
  var phone = normalizeWhatsappShareNumber(_adminArchiveShareState.adminWhatsapp);
  if (!phone) {
    toast('Admin WhatsApp number is unavailable');
    return;
  }
  var msg = [
    '*VyapaarOS Admin Archive*',
    'Archive month: ' + String(_adminArchiveShareState.stamp || ''),
    'Archive file path: ' + String(_adminArchiveShareState.filePath || ''),
    'Metadata file path: ' + String(_adminArchiveShareState.metaPath || ''),
    'Please attach the archive file from this system.'
  ].join('\n');
  var url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(msg);
  if (!window.appBridge || typeof window.appBridge.openExternal !== 'function') {
    window.open(url, '_blank');
    return;
  }
  window.appBridge.openExternal(url).then(function(result) {
    if (!result || !result.ok) toast('Could not open WhatsApp');
  }).catch(function(error) {
    console.error('sendAdminArchiveViaWhatsapp failed', error);
    toast('Could not open WhatsApp');
  });
}

function sendAdminArchiveViaEmail() {
  if (!_adminArchiveShareState || !_adminArchiveShareState.filePath) {
    toast('Prepare the admin archive first');
    return;
  }
  var email = String(_adminArchiveShareState.adminEmail || '').trim();
  if (!email) {
    toast('Admin email is unavailable');
    return;
  }
  var subject = 'VyapaarOS Admin Archive - ' + String(_adminArchiveShareState.stamp || 'latest');
  var body = [
    'VyapaarOS admin archive is ready.',
    '',
    'Archive month: ' + String(_adminArchiveShareState.stamp || ''),
    'Archive file path: ' + String(_adminArchiveShareState.filePath || ''),
    'Metadata file path: ' + String(_adminArchiveShareState.metaPath || ''),
    '',
    'Please attach the archive file from this system.'
  ].join('\n');
  var url = 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  if (!window.appBridge || typeof window.appBridge.openExternal !== 'function') {
    window.open(url, '_blank');
    return;
  }
  window.appBridge.openExternal(url).then(function(result) {
    if (!result || !result.ok) toast('Could not open email app');
  }).catch(function(error) {
    console.error('sendAdminArchiveViaEmail failed', error);
    toast('Could not open email app');
  });
}

function applyLicenseRulesModalState() {
  var closeIcon = document.getElementById('license-rules-close-icon');
  var closeBtn = document.getElementById('license-rules-close-btn');
  var acceptBtn = document.getElementById('license-rules-accept-btn');
  var intro = document.getElementById('license-rules-intro');
  var title = document.getElementById('license-rules-title');
  var required = !!(_licenseRulesModalState && _licenseRulesModalState.required);
  var accepted = !!(_licenseRulesModalState && _licenseRulesModalState.accepted);
  if (title) title.textContent = required ? 'License Agreement' : 'VyaaparOS Rules';
  if (intro) intro.textContent = required
    ? 'Please read and accept these terms to continue using the app.'
    : 'These are the current software rules and usage terms.';
  if (closeIcon) closeIcon.style.display = required ? 'none' : '';
  if (closeBtn) closeBtn.style.display = required ? 'none' : '';
  if (acceptBtn) {
    acceptBtn.style.display = accepted ? 'none' : '';
    acceptBtn.textContent = 'Accept';
  }
}

function openLicenseRulesModal(options) {
  options = options || {};
  _licenseRulesModalState = {
    required: !!options.required,
    accepted: !!options.accepted
  };
  applyLicenseRulesModalState();
  setModalOpenState('mod-license-rules', true);
}

function closeLicenseRulesModal() {
  if (_licenseRulesModalState && _licenseRulesModalState.required && !_licenseRulesModalState.accepted) return;
  setModalOpenState('mod-license-rules', false);
}

function acceptLicenseRules() {
  if (!window.appBridge || !window.appBridge.acceptLicenseAgreement) {
    _licenseRulesModalState.accepted = true;
    _licenseRulesModalState.required = false;
    applyLicenseRulesModalState();
    closeLicenseRulesModal();
    return;
  }
  window.appBridge.acceptLicenseAgreement().then(function(result) {
    if (!result || !result.ok) {
      toast('Could not save agreement acceptance');
      return;
    }
    _licenseRulesModalState.accepted = true;
    _licenseRulesModalState.required = false;
    applyLicenseRulesModalState();
    closeLicenseRulesModal();
    toast('Agreement accepted');
  }).catch(function(error) {
    console.error('acceptLicenseRules failed', error);
    toast('Could not save agreement acceptance');
  });
}

function readLicenseRules() {
  if (!window.appBridge || !window.appBridge.getLicenseAgreementStatus) {
    openLicenseRulesModal({ required: false, accepted: false });
    return;
  }
  window.appBridge.getLicenseAgreementStatus().then(function(status) {
    openLicenseRulesModal({
      required: false,
      accepted: !!(status && status.accepted)
    });
  }).catch(function() {
    openLicenseRulesModal({ required: false, accepted: false });
  });
}

function maybePromptLicenseAgreement() {
  if (window.__vosLicenseAgreementChecked) return;
  window.__vosLicenseAgreementChecked = true;
  if (!window.appBridge || !window.appBridge.getLicenseAgreementStatus) return;
  window.appBridge.getLicenseAgreementStatus().then(function(status) {
    if (status && status.required) {
      openLicenseRulesModal({ required: true, accepted: false });
    }
  }).catch(function(error) {
    console.error('maybePromptLicenseAgreement failed', error);
  });
}

/* BACKUP & RESTORE */
var _restoreData = null;
var _backupArrayKeys = ['bills','items','custs','entries','expenses','quotations','suppliers','purchases','staff','attendance','reminders','sup-payments','staff-advances'];

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function buildEmptyBackupSnapshot() {
  if (window.VosIntegrity && window.VosIntegrity.buildEmptyBackupSnapshot) {
    return window.VosIntegrity.buildEmptyBackupSnapshot();
  }
  return {
    bills: [],
    items: [],
    custs: [],
    entries: [],
    expenses: [],
    quotations: [],
    suppliers: [],
    purchases: [],
    staff: [],
    attendance: [],
    reminders: [],
    settings: {},
    'sup-payments': [],
    'staff-advances': []
  };
}

function sanitizeBackupPayload(data) {
  if (window.VosIntegrity && window.VosIntegrity.sanitizeBackupPayload) {
    return window.VosIntegrity.sanitizeBackupPayload(data);
  }
  if (!isPlainObject(data) || data._app !== 'VyapaarOS') throw new Error('invalid-backup');
  return buildEmptyBackupSnapshot();
}

function resetRestoreUi(input) {
  _restoreData = null;
  if (input) input.value = '';
  var preview = document.getElementById('restore-preview');
  var content = document.getElementById('restore-preview-content');
  var btn = document.getElementById('restore-confirm-btn');
  if (preview) preview.style.display = 'none';
  if (content) content.innerHTML = '';
  if (btn) {
    btn.style.display = 'none';
    btn.disabled = false;
    btn.textContent = '⚠️ Confirm Restore — Overwrite All Data';
  }
}

function setRestoreBusy(isBusy) {
  var btn = document.getElementById('restore-confirm-btn');
  if (!btn) return;
  btn.disabled = !!isBusy;
  btn.textContent = isBusy ? 'Restoring Backup...' : '⚠️ Confirm Restore — Overwrite All Data';
}

function getBackupDataSnapshot() {
  var snapshot = {
    bills: DB.bills(),
    items: DB.items(),
    custs: DB.custs(),
    entries: DB.entries(),
    expenses: DB.expenses(),
    quotations: DB.quotations(),
    suppliers: DB.suppliers(),
    purchases: DB.purchases(),
    staff: DB.staff(),
    attendance: DB.attendance(),
    reminders: DB.get('reminders') || [],
    settings: DB.settings(),
    'sup-payments': DB.get('sup-payments') || [],
    'staff-advances': DB.get('staff-advances') || []
  };
  if (!window.VosIntegrity || !window.VosIntegrity.sanitizeStoreValue) return snapshot;
  Object.keys(snapshot).forEach(function(key) {
    snapshot[key] = window.VosIntegrity.sanitizeStoreValue(key, snapshot[key]);
  });
  return snapshot;
}

function formatDiagTime(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch (error) {
    return '—';
  }
}

function renderDiagnosticsPanel() {
  var snapshot = (typeof getDbDiagnostics === 'function') ? getDbDiagnostics() : ((DB.diagnostics && DB.diagnostics()) || null);
  if (!snapshot) return;
  var badge = document.getElementById('diag-status-badge');
  var ready = document.getElementById('diag-ready');
  var pending = document.getElementById('diag-pending');
  var lastSave = document.getElementById('diag-last-save');
  var lastError = document.getElementById('diag-last-error');
  var bootstrap = document.getElementById('diag-bootstrap');
  var dbPath = document.getElementById('diag-db-path');
  var counts = document.getElementById('diag-counts');
  var state = snapshot.lastWriteError ? 'err' : (snapshot.pendingWrites > 0 ? 'warn' : 'ok');
  var label = state === 'err' ? 'Attention Needed' : (state === 'warn' ? 'Saving...' : 'Healthy');
  if (badge) {
    badge.textContent = label;
    badge.classList.remove('ok', 'warn', 'err');
    badge.classList.add(state);
  }
  if (ready) ready.textContent = snapshot.ready ? 'Ready' : 'Loading';
  if (pending) pending.textContent = String(snapshot.pendingWrites || 0);
  if (lastSave) lastSave.textContent = formatDiagTime(snapshot.lastSuccessfulWriteAt);
  if (lastError) lastError.textContent = snapshot.lastWriteError || snapshot.emergencyMirrorError || 'None';
  if (bootstrap) bootstrap.textContent = formatDiagTime(snapshot.bootstrapCompletedAt);
  if (dbPath) dbPath.textContent = snapshot.dbPath || 'Unavailable';
  if (counts) {
    var sc = snapshot.storeCounts || {};
    var parts = [
      (sc.bills || 0) + ' bills',
      (sc.items || 0) + ' items',
      (sc.customers || 0) + ' customers',
      (sc.entries || 0) + ' entries',
      (sc.expenses || 0) + ' expenses'
    ];
    if (snapshot.emergencyRecoveredAt) parts.push('Emergency recovery: ' + formatDiagTime(snapshot.emergencyRecoveredAt));
    counts.textContent = parts.join(' • ');
  }
}

function renderDbRepairPanel(snapshot) {
  var status = document.getElementById('repair-status');
  if (!status) return;
  if (!snapshot) {
    status.innerHTML = '<div style="color:var(--muted);font-family:monospace;font-size:11px;">Checking database files...</div>';
    return;
  }
  var primary = snapshot.primary || {};
  var backup = snapshot.backup || {};
  var parts = [];
  parts.push('<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--border);padding:8px 0;"><span>Primary DB</span><strong style="color:' + (primary.ok ? 'var(--accent)' : 'var(--red)') + ';">' + (primary.ok ? 'Healthy' : (primary.exists ? 'Needs repair' : 'Missing')) + '</strong></div>');
  parts.push('<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--border);padding:8px 0;"><span>Backup DB</span><strong style="color:' + (backup.ok ? 'var(--accent)' : 'var(--y)') + ';">' + (backup.ok ? 'Ready' : (backup.exists ? 'Unreadable' : 'Missing')) + '</strong></div>');
  parts.push('<div style="padding-top:8px;font-size:11px;color:var(--muted);font-family:monospace;">' + (snapshot.dbPath || 'DB path unavailable') + '</div>');
  if (primary.error) parts.push('<div style="padding-top:6px;font-size:11px;color:var(--red);">Primary error: ' + primary.error + '</div>');
  if (backup.error) parts.push('<div style="padding-top:6px;font-size:11px;color:var(--y);">Backup error: ' + backup.error + '</div>');
  status.innerHTML = parts.join('');
}

function refreshDbRepairPanel() {
  if (!window.appBridge || !window.appBridge.getDbHealth) return Promise.resolve(null);
  renderDbRepairPanel(null);
  return window.appBridge.getDbHealth().then(function(snapshot) {
    renderDbRepairPanel(snapshot);
    return snapshot;
  }).catch(function(error) {
    renderDbRepairPanel({
      primary: { ok: false, exists: false, error: String(error && error.message ? error.message : error || 'health-check-failed') },
      backup: { ok: false, exists: false },
      dbPath: ''
    });
    return null;
  });
}

function repairDbFromBackup() {
  if (!window.appBridge || !window.appBridge.repairDbFromBackup) { toast('Repair is unavailable'); return; }
  if (!confirm('Restore the live database from the backup file? Current file will be preserved before repair.')) return;
  window.appBridge.repairDbFromBackup().then(function() {
    toast('Database repaired from backup');
    refreshDbRepairPanel();
    renderDiagnosticsPanel();
    setTimeout(function() { location.reload(); }, 250);
  }).catch(function(error) {
    toast('Database repair failed');
    refreshDbRepairPanel();
    console.error('repairDbFromBackup failed', error);
  });
}

function resetDatabaseFromSettings() {
  if (!window.appBridge || !window.appBridge.resetDb) { toast('Reset is unavailable'); return; }
  if (!confirm('Create a fresh empty database? A backup copy of the current DB file will be preserved first.')) return;
  window.appBridge.resetDb().then(function() {
    if (window.clearEmergencyDbMirror) window.clearEmergencyDbMirror();
    toast('Fresh database created');
    refreshDbRepairPanel();
    renderDiagnosticsPanel();
    setTimeout(function() { location.reload(); }, 250);
  }).catch(function(error) {
    toast('Database reset failed');
    refreshDbRepairPanel();
    console.error('resetDb failed', error);
  });
}

function renderStorageRoutePanel() {
  var el = document.getElementById('storage-route-panel');
  if (!el) return Promise.resolve(null);
  if (!window.appBridge || !window.appBridge.getStorageConfig) {
    el.textContent = 'Storage routing controls are unavailable in this build.';
    return Promise.resolve(null);
  }
  el.textContent = 'Loading storage routes...';
  return window.appBridge.getStorageConfig().then(function(config) {
    if (!config) {
      el.textContent = 'Storage routing details are unavailable right now.';
      return null;
    }
    var monthlyLabel = config.lastMonthlyArchivePath
      ? (config.lastMonthlyArchivePath + ' (' + (config.lastMonthlyArchiveStamp || 'latest') + ')')
      : 'No monthly archive created yet';
    el.innerHTML = [
      '<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--border);padding:8px 0;"><span>Live data file</span><strong style="color:var(--text);font-size:11px;font-family:monospace;">' + (config.effectiveDbPath || 'Unavailable') + '</strong></div>',
      '<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--border);padding:8px 0;"><span>Default local fallback</span><strong style="color:var(--muted);font-size:11px;font-family:monospace;">' + (config.defaultDbPath || 'Unavailable') + '</strong></div>',
      '<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--border);padding:8px 0;"><span>Mirror file</span><strong style="color:var(--muted);font-size:11px;font-family:monospace;">' + (config.mirrorDbPath || 'Default file is already the live file') + '</strong></div>',
      '<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--border);padding:8px 0;"><span>Monthly archive folder</span><strong style="color:var(--muted);font-size:11px;font-family:monospace;">' + (config.monthlyArchiveDir || 'Follows the active data file') + '</strong></div>',
      '<div style="padding-top:8px;font-size:11px;color:var(--muted);font-family:monospace;">Last monthly archive: ' + monthlyLabel + '</div>'
    ].join('');
    return config;
  }).catch(function(error) {
    console.error('renderStorageRoutePanel failed', error);
    el.textContent = 'Could not load storage routes.';
    return null;
  });
}

function chooseDataFileRoute() {
  if (!window.appBridge || !window.appBridge.pickDataFile || !window.appBridge.setStorageConfig) {
    toast('Data file routing is unavailable');
    return;
  }
  window.appBridge.pickDataFile().then(function(result) {
    if (!result || !result.ok || !result.filePath) return null;
    return window.appBridge.setStorageConfig({ customDbPath: result.filePath });
  }).then(function(config) {
    if (!config) return;
    toast('Data file updated');
    renderStorageRoutePanel();
    renderDiagnosticsPanel();
    refreshDbRepairPanel();
  }).catch(function(error) {
    console.error('chooseDataFileRoute failed', error);
    toast('Could not update data file');
  });
}

function resetDataFileRoute() {
  if (!window.appBridge || !window.appBridge.setStorageConfig) {
    toast('Data file routing is unavailable');
    return;
  }
  if (!confirm('Switch back to the default local data file and keep the current data mirrored there?')) return;
  window.appBridge.setStorageConfig({ customDbPath: '' }).then(function() {
    toast('Default data file restored');
    renderStorageRoutePanel();
    renderDiagnosticsPanel();
    refreshDbRepairPanel();
  }).catch(function(error) {
    console.error('resetDataFileRoute failed', error);
    toast('Could not reset data file');
  });
}

function chooseMonthlyArchiveFolder() {
  toast('Monthly archive now follows the active data file automatically');
  renderStorageRoutePanel();
}

function createMonthlyAdminArchiveNow() {
  if (!window.appBridge || !window.appBridge.createMonthlyAdminArchive) {
    toast('Monthly archive is unavailable');
    return;
  }
  window.appBridge.createMonthlyAdminArchive({ force: true }).then(function(result) {
    if (!result || !result.ok) {
      toast('Could not create monthly archive');
      return;
    }
    toast('Monthly archive created');
    renderStorageRoutePanel();
  }).catch(function(error) {
    console.error('createMonthlyAdminArchiveNow failed', error);
    toast('Could not create monthly archive');
  });
}

function openBackupTab(){updateBackupInfo();renderBackupHistory();renderAuditLog();renderDiagnosticsPanel();refreshDbRepairPanel();renderStorageRoutePanel();}

function updateBackupInfo(){
  var snapshot = getBackupDataSnapshot();
  var tot = JSON.stringify(snapshot).length;
  var counts = {};
  Object.keys(snapshot).forEach(function(k) {
    var value = snapshot[k];
    if (Array.isArray(value)) counts[k] = value.length;
  });
  var parts = [];
  if (counts.bills) parts.push(counts.bills + ' Bills');
  if (counts.custs) parts.push(counts.custs + ' Customers');
  if (counts.items) parts.push(counts.items + ' Items');
  if (counts.entries) parts.push(counts.entries + ' Khata');
  if (counts.expenses) parts.push(counts.expenses + ' Expenses');
  if (counts.suppliers) parts.push(counts.suppliers + ' Suppliers');
  if (counts.staff) parts.push(counts.staff + ' Staff');
  if (counts.reminders) parts.push(counts.reminders + ' Reminders');
  var el = document.getElementById('backup-info-row');
  if (el) el.innerHTML = 'Backup size: ' + (tot / 1024).toFixed(1) + ' KB | ' + (parts.join(' | ') || 'No data yet');
}

function doBackupDownload(){
  var b = {_version:1,_app:'VyapaarOS',_date:new Date().toISOString()};
  var snapshot = getBackupDataSnapshot();
  Object.keys(snapshot).forEach(function(k){b[k]=snapshot[k];});
  var json = JSON.stringify(b,null,2);
  var now = new Date();
  var ds = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');
  toast('Preparing backup file...');
  return saveTextFileFromApp({
      dialogTitle: 'Download Backup File',
      defaultPath: 'VyapaarOS_Backup_' + ds + '.json',
      filters: [{ name: 'VyapaarOS Backup', extensions: ['json'] }],
      content: json
    }).then(function(result) {
      if (!result || !result.ok) {
        if (!result || !result.canceled) toast('Backup download failed');
        return;
      }
      var hist = getBackupHistory();
      hist.unshift({date:now.toISOString(),size:(json.length/1024).toFixed(1)+' KB',type:'json'});
      if(hist.length>5)hist=hist.slice(0,5);
      localStorage.setItem('vos-backup-history',JSON.stringify(hist));
      logAudit('backup_downloaded', {
        fileType: 'json',
        approxKb: Number((json.length/1024).toFixed(1))
      });
      renderBackupHistory();
      renderAuditLog();
      toast('Backup downloaded!');
    }).catch(function(error) {
      console.error('doBackupDownload failed', error);
      toast('Backup download failed');
    });
}

function getBackupHistory(){try{return JSON.parse(localStorage.getItem('vos-backup-history')||'[]');}catch(e){return[];}}

function renderBackupHistory(){
  var el=document.getElementById('backup-history-list');if(!el)return;
  var hist=getBackupHistory();
  if(!hist.length){el.innerHTML='<div style="color:var(--muted);font-family:monospace;font-size:11px;">No backups yet.</div>';return;}
  el.innerHTML=hist.map(function(h,i){
    var d=new Date(h.date);
    var lbl=d.toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
    return '<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">'+
      '<div><div style="font-size:12px;color:var(--text);">Backup #'+(i+1)+' <span style="color:var(--muted);font-family:monospace;font-size:10px;">'+h.size+'</span>'+(h.type?'<span style="margin-left:8px;color:var(--accent);font-size:10px;">'+h.type.toUpperCase()+'</span>':'')+'</div>'+
      '<div style="font-family:monospace;font-size:10px;color:var(--muted);">'+lbl+'</div></div>'+
      '<span style="font-size:11px;color:var(--accent);">OK</span></div>';
  }).join('');
}

function renderAuditLog(){
  var el=document.getElementById('audit-log-list');if(!el)return;
  var logs=(DB.auditLogs&&DB.auditLogs(12))||[];
  if(!logs.length){el.innerHTML='<div style="color:var(--muted);font-family:monospace;font-size:11px;">No major actions logged yet.</div>';return;}
  var labels={
    settings_saved:'Settings saved',
    backup_downloaded:'Encrypted backup downloaded',
    backup_restore_completed:'Backup restored',
    backup_restore_failed:'Backup restore failed',
    bill_saved:'Bill saved',
    bill_updated:'Bill updated',
    bill_deleted:'Bill deleted'
  };
  el.innerHTML=logs.map(function(log){
    var d=new Date(log.createdAt||Date.now());
    var lbl=d.toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
    var detail='';
    if(log.details&&log.details.billNo) detail='Bill #'+log.details.billNo;
    else if(log.details&&log.details.reason) detail=log.details.reason;
    else if(log.details&&log.details.shopName) detail=log.details.shopName;
    return '<div style="display:flex;align-items:flex-start;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);gap:12px;">'+
      '<div><div style="font-size:12px;color:var(--text);">'+(labels[log.action]||log.action.replace(/_/g,' '))+(detail?'<span style="margin-left:8px;color:var(--muted);font-size:11px;">'+detail+'</span>':'')+'</div>'+
      '<div style="font-family:monospace;font-size:10px;color:var(--muted);">'+lbl+'</div></div>'+
      '<span style="font-size:10px;color:var(--accent);font-family:monospace;">'+String(log.action||'').toUpperCase()+'</span></div>';
  }).join('');
}

function handleRestoreFile(input){
  var file=input.files[0];if(!file)return;
  if (file.size > 20 * 1024 * 1024) { toast('Backup file too large'); resetRestoreUi(input); return; }
  var reader=new FileReader();
  reader.onload=function(e){
    try{
      var rawText=e.target.result;
      var data=JSON.parse(rawText);
      var preview=document.getElementById('restore-preview');
      var content=document.getElementById('restore-preview-content');
      var btn=document.getElementById('restore-confirm-btn');
      if(data._format==='VyapaarOS-Encrypted-Backup'){
        _restoreData={rawText:rawText,data:data};
        if(content)content.innerHTML='Encrypted backup file detected.<br>Enter the backup password on restore.';
      }else{
        var sanitized = sanitizeBackupPayload(data);
        _restoreData={rawText:rawText,data:sanitized};
        var d=new Date(sanitized._date);var parts=[];
        if(Array.isArray(sanitized.bills))parts.push(sanitized.bills.length+' bills');
        if(Array.isArray(sanitized.custs))parts.push(sanitized.custs.length+' customers');
        if(Array.isArray(sanitized.items))parts.push(sanitized.items.length+' items');
        if(Array.isArray(sanitized.entries))parts.push(sanitized.entries.length+' khata entries');
        if(content)content.innerHTML='Backup: <strong>'+d.toLocaleString('en-IN')+'</strong><br>Data: '+parts.join(', ');
      }
      if(preview)preview.style.display='block';
      if(btn)btn.style.display='block';
    }catch(err){toast('Could not read backup file');resetRestoreUi(input);}
  };
  reader.readAsText(file);
}

function doRestore(){
  if(!_restoreData)return;
  if(!confirm('This will DELETE all current data and replace with backup. Cannot be undone. Continue?'))return;
  setRestoreBusy(true);
  var proceedWithData=function(data){
    var sanitized = sanitizeBackupPayload(data);
    var keys=['bills','items','custs','entries','expenses','quotations','suppliers','purchases','staff','attendance','reminders','settings','sup-payments','staff-advances'];
    keys.forEach(function(k){
      if(sanitized[k]===undefined||sanitized[k]===null) return;
      DB.set(k, sanitized[k]);
    });
    logAudit('backup_restore_completed', {
      backupDate: sanitized._date || '',
      restoredBills: Array.isArray(sanitized.bills) ? sanitized.bills.length : 0
    });
    renderAuditLog();
    toast('Restore complete! Reloading...');setTimeout(function(){location.reload();},1200);
  };
  try{
    var data=_restoreData.data;
    if(data&&data._format==='VyapaarOS-Encrypted-Backup'){
      var passphrase=prompt('Enter the backup password to restore this file:');
      if(passphrase===null) { setRestoreBusy(false); return; }
      decryptBackupContent(_restoreData.rawText, passphrase).then(function(plaintext){
        proceedWithData(JSON.parse(plaintext));
      }).catch(function(){
        logAudit('backup_restore_failed', { reason:'Invalid password or modified backup file' });
        renderAuditLog();
        toast('Could not decrypt backup');
      }).finally(function() {
        setRestoreBusy(false);
      });
      return;
    }
    proceedWithData(data);
    setRestoreBusy(false);
  }catch(err){
    logAudit('backup_restore_failed', { reason:'Invalid backup data' });
    renderAuditLog();
    toast('Restore failed. Backup is invalid.');
    setRestoreBusy(false);
  }
}
/* END BACKUP & RESTORE */

function livePrev() {
  function gv(id) { var el = document.getElementById(id); return el ? (el.value || '').trim() : ''; }
  var name = gv('s-name') || 'MY SHOP';
  var owner = gv('s-owner');
  var addr = gv('s-addr');
  var city = gv('s-city');
  var state = gv('s-state');
  var pin = gv('s-pin');
  var phone = gv('s-phone');
  var gstin = gv('s-gstin').toUpperCase();
  var email = gv('s-email');
  var bankName = gv('s-bank-name');
  var bankHolder = gv('s-bank-holder');
  var bankAccount = gv('s-bank-account');
  var bankIfsc = gv('s-bank-ifsc').toUpperCase();
  var showEmail = document.getElementById('t-email') ? document.getElementById('t-email').checked : true;
  var foot = gv('s-foot') || 'Thank you! Visit Again';
  var upi = gv('s-upi');
  var pn = document.getElementById('pv-name'); if (pn) pn.textContent = name.toUpperCase();
  var det = addr;
  var loc = [city, state, pin].filter(Boolean).join(' - ');
  if (loc) det = det + (det ? ', ' : '') + loc;
  if (owner) det = det + (det ? '\n' : '') + 'Owner: ' + owner;
  det = det + (det ? '\n' : '') + 'Phone: ' + (phone || '+91 00000 00000');
  if (gstin) det = det + '\nGSTIN: ' + gstin;
  if (showEmail && email) det = det + '\n' + email;
  var pd = document.getElementById('pv-det'); if (pd) pd.innerText = det || 'Address, City\nPhone: +91 00000 00000';
  var ft = foot + (upi ? '\n' + upi : '');
  var pf = document.getElementById('pv-foot'); if (pf) pf.innerText = ft;
  var bankParts = [];
  if (bankName) bankParts.push('Bank: ' + bankName);
  if (bankHolder) bankParts.push('A/C Name: ' + bankHolder);
  if (bankAccount) bankParts.push('A/C No: ' + bankAccount);
  if (bankIfsc) bankParts.push('IFSC: ' + bankIfsc);
  var pb = document.getElementById('pv-bank');
  if (pb) pb.innerText = bankParts.join('\n');
}

function applySettingsEverywhere() {
  var s = DB.settings();
  if (!s) s = {};
  var n = s.name || 'My Shop';

  var av = document.getElementById('sp-av');
  var sn = document.getElementById('sp-name');
  if (av) av.textContent = n.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase() || 'S';
  if (sn) sn.textContent = n;

  if (typeof livePrev === 'function') livePrev();
  if (typeof updateChk === 'function') updateChk();

  var gstSel = document.getElementById('i-gst');
  if (gstSel && s.grate) gstSel.value = s.grate;

  if (s.btype && s.btype !== 'ask') {
    var isBilling = document.getElementById('page-billing') && document.getElementById('page-billing').classList.contains('active');
    if (isBilling) {
      var btnGst = document.getElementById('btn-gst');
      var btnNon = document.getElementById('btn-nongst');
      if (s.btype === 'gst' && btnGst && !btnGst.classList.contains('active')) btnGst.click();
      if (s.btype === 'nongst' && btnNon && !btnNon.classList.contains('active')) btnNon.click();
    }
  }

  if (typeof updateBillTableLayout === 'function') updateBillTableLayout();
  window._vyWaPrompt = (s.tWa !== false);
  if (typeof renderNotifications === 'function') renderNotifications(false);

  var activePage = document.querySelector('.page.active');
  var activeId = activePage ? activePage.id : '';
  if (activeId === 'page-reports' && typeof initReports === 'function') initReports();
  if (activeId === 'page-reminders' && typeof renderReminderPage === 'function') renderReminderPage();
  if (activeId === 'page-inventory' && typeof renderInventory === 'function') renderInventory();
  if (activeId === 'page-dashboard' && typeof updateDash === 'function') updateDash();

  if (!s.tLck) {
    sessionStorage.removeItem('vos-unlocked');
  }
}

function updateChk() {
  var fields = [
    { label: 'Shop Name', id: 's-name' }, { label: 'Phone', id: 's-phone' },
    { label: 'Address', id: 's-addr' }, { label: 'City', id: 's-city' },
    { label: 'GSTIN', id: 's-gstin' }, { label: 'Email', id: 's-email' },
    { label: 'Bank Name', id: 's-bank-name' }, { label: 'Account Number', id: 's-bank-account' },
    { label: 'Footer', id: 's-foot' }
  ];
  var el = document.getElementById('chklist');
  if (!el) return;
  var html = '';
  fields.forEach(function(f) {
    var ok = document.getElementById(f.id) && document.getElementById(f.id).value.trim();
    var color = ok ? 'var(--text)' : 'var(--muted)';
    var icon = ok ? 'OK' : 'O';
    var ic = ok ? 'var(--accent)' : 'var(--b2)';
    html += '<div style="display:flex;align-items:center;gap:8px;color:' + color + '">';
    html += '<span style="color:' + ic + ';font-size:15px;">' + icon + '</span>';
    html += '<span>' + f.label + '</span></div>';
  });
  el.innerHTML = html;
}

window.addEventListener('vos:db-diagnostics', function() {
  renderDiagnosticsPanel();
});
