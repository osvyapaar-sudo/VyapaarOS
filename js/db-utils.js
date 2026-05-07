// DATA
// GLOBAL CONSTANTS
var expensePalette = ['#00e87a','#4d9fff','#ff8a3d','#ff4d4d','#a78bfa','#34d399','#fbbf24','#f472b6','#60a5fa'];

function printHtmlDocument(html, title) {
  if (window.appBridge && window.appBridge.printHtml) {
    return window.appBridge.printHtml(html, title || 'Document').catch(function() {
      toast('Print failed');
    });
  }
  var w = window.open('', '_blank');
  if (!w) { toast('Allow popups to print'); return Promise.resolve(); }
  w.document.write(html);
  w.document.close();
  setTimeout(function() { w.print(); }, 350);
  return Promise.resolve();
}

function saveTextFileFromApp(options) {
  if (window.appBridge && window.appBridge.saveTextFile) {
    return window.appBridge.saveTextFile(options || {}).catch(function() {
      toast('Save failed');
      return { ok: false };
    });
  }
  return Promise.resolve({ ok: false });
}

function savePdfFromHtmlDocument(options) {
  if (window.appBridge && window.appBridge.savePdfFromHtml) {
    return window.appBridge.savePdfFromHtml(options || {}).catch(function() {
      toast('PDF save failed');
      return { ok: false };
    });
  }
  return Promise.resolve({ ok: false });
}

function encryptBackupContent(content, passphrase) {
  if (window.appBridge && window.appBridge.encryptBackup) {
    return window.appBridge.encryptBackup({ content: content, passphrase: passphrase }).then(function(result) {
      return result && result.encryptedText ? result.encryptedText : '';
    }).catch(function() {
      toast('Backup encryption failed');
      return '';
    });
  }
  return Promise.resolve('');
}

function decryptBackupContent(encryptedText, passphrase) {
  if (window.appBridge && window.appBridge.decryptBackup) {
    return window.appBridge.decryptBackup({ encryptedText: encryptedText, passphrase: passphrase }).then(function(result) {
      return result && result.content ? result.content : '';
    }).catch(function() {
      throw new Error('decrypt-failed');
    });
  }
  return Promise.reject(new Error('decrypt-unavailable'));
}

function cloneDbValue(value) {
  if (value === null || value === undefined) return value;
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch (error) {}
  }
  return JSON.parse(JSON.stringify(value));
}

function sanitizeStoreValue(key, value) {
  if (window.VosIntegrity && window.VosIntegrity.sanitizeStoreValue) {
    return window.VosIntegrity.sanitizeStoreValue(key, value);
  }
  return cloneDbValue(value);
}

var __sqliteFallbackBridge = {
  getBills: function() { return Promise.resolve([]); },
  setBills: function() { return Promise.resolve(true); },
  getCustomers: function() { return Promise.resolve([]); },
  setCustomers: function() { return Promise.resolve(true); },
  getEntries: function() { return Promise.resolve([]); },
  setEntries: function() { return Promise.resolve(true); },
  getItems: function() { return Promise.resolve([]); },
  setItems: function() { return Promise.resolve(true); },
  getExpenses: function() { return Promise.resolve([]); },
  setExpenses: function() { return Promise.resolve(true); },
  getQuotations: function() { return Promise.resolve([]); },
  setQuotations: function() { return Promise.resolve(true); },
  getSuppliers: function() { return Promise.resolve([]); },
  setSuppliers: function() { return Promise.resolve(true); },
  getPurchases: function() { return Promise.resolve([]); },
  setPurchases: function() { return Promise.resolve(true); },
  getStaff: function() { return Promise.resolve([]); },
  setStaff: function() { return Promise.resolve(true); },
  getAttendance: function() { return Promise.resolve([]); },
  setAttendance: function() { return Promise.resolve(true); },
  getReminders: function() { return Promise.resolve([]); },
  setReminders: function() { return Promise.resolve(true); },
  getSupplierPayments: function() { return Promise.resolve([]); },
  setSupplierPayments: function() { return Promise.resolve(true); },
  getStaffAdvances: function() { return Promise.resolve([]); },
  setStaffAdvances: function() { return Promise.resolve(true); },
  getSetting: function() { return Promise.resolve(null); },
  setSetting: function() { return Promise.resolve(true); },
  getAllSettings: function() { return Promise.resolve({}); },
  setAllSettings: function() { return Promise.resolve(true); },
  getAppState: function() { return Promise.resolve(null); },
  setAppState: function() { return Promise.resolve(true); },
  deleteAppState: function() { return Promise.resolve(true); },
  getAuditLogs: function() { return Promise.resolve([]); },
  addAuditLog: function() { return Promise.resolve(true); },
  getDbPath: function() { return Promise.resolve(''); }
};

function getSqliteBridge() {
  return window.sqliteAsyncDB || __sqliteFallbackBridge;
}

var __dbAsyncReaders = {
  bills: function() { return getSqliteBridge().getBills(); },
  items: function() { return getSqliteBridge().getItems(); },
  custs: function() { return getSqliteBridge().getCustomers(); },
  entries: function() { return getSqliteBridge().getEntries(); },
  expenses: function() { return getSqliteBridge().getExpenses(); },
  quotations: function() { return getSqliteBridge().getQuotations(); },
  suppliers: function() { return getSqliteBridge().getSuppliers(); },
  purchases: function() { return getSqliteBridge().getPurchases(); },
  staff: function() { return getSqliteBridge().getStaff(); },
  attendance: function() { return getSqliteBridge().getAttendance(); },
  reminders: function() { return getSqliteBridge().getReminders(); },
  'sup-payments': function() { return getSqliteBridge().getSupplierPayments(); },
  'staff-advances': function() { return getSqliteBridge().getStaffAdvances(); },
  settings: function() { return getSqliteBridge().getAllSettings(); }
};

var __dbWriters = {
  bills: function(v) { return getSqliteBridge().setBills(v); },
  items: function(v) { return getSqliteBridge().setItems(v); },
  custs: function(v) { return getSqliteBridge().setCustomers(v); },
  entries: function(v) { return getSqliteBridge().setEntries(v); },
  expenses: function(v) { return getSqliteBridge().setExpenses(v); },
  quotations: function(v) { return getSqliteBridge().setQuotations(v); },
  suppliers: function(v) { return getSqliteBridge().setSuppliers(v); },
  purchases: function(v) { return getSqliteBridge().setPurchases(v); },
  staff: function(v) { return getSqliteBridge().setStaff(v); },
  attendance: function(v) { return getSqliteBridge().setAttendance(v); },
  reminders: function(v) { return getSqliteBridge().setReminders(v); },
  'sup-payments': function(v) { return getSqliteBridge().setSupplierPayments(v); },
  'staff-advances': function(v) { return getSqliteBridge().setStaffAdvances(v); },
  settings: function(v) { return getSqliteBridge().setAllSettings(v); }
};

var __dbCache = {};
var __dbCacheWarmStarted = false;
var __dbReady = false;
var __dbReadyError = null;
var __dbBootstrapStartedAt = Date.now();
var __dbBootstrapCompletedAt = 0;
var __auditLogCache = [];
var __appStateCache = {};
var __dbWriteChain = Promise.resolve();
var __dbPendingWrites = 0;
var __dbLastWriteError = '';
var __dbLastWriteAt = 0;
var __dbLastSuccessfulWriteAt = 0;
var __dbPathCache = '';
var __dbEmergencyMirrorVersion = 1;
var __dbEmergencyMirrorMetaKey = 'vos-emergency-db-meta';
var __dbEmergencyMirrorPrefix = 'vos-emergency-db-store-';
var __dbEmergencyMirrorError = '';
var __dbEmergencyMirrorLastSyncedAt = 0;
var __dbEmergencyRecoveredAt = 0;
var __dbEmergencyRecoveredStores = [];
var __dbDefaults = {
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
  'sup-payments': [],
  'staff-advances': [],
  settings: {}
};

function getEmergencyMirrorStoreKey(key) {
  return __dbEmergencyMirrorPrefix + key;
}

function safeLocalStorageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function safeLocalStorageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    __dbEmergencyMirrorError = String(error && error.message ? error.message : error || 'local-storage-write-failed');
    return false;
  }
}

function safeLocalStorageRemove(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    __dbEmergencyMirrorError = String(error && error.message ? error.message : error || 'local-storage-remove-failed');
    return false;
  }
}

function getEmergencyMirrorMeta() {
  var raw = safeLocalStorageGet(__dbEmergencyMirrorMetaKey);
  if (!raw) return { version: __dbEmergencyMirrorVersion, stores: {} };
  try {
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') throw new Error('invalid-meta');
    if (!parsed.stores || typeof parsed.stores !== 'object') parsed.stores = {};
    return parsed;
  } catch (error) {
    return { version: __dbEmergencyMirrorVersion, stores: {} };
  }
}

function saveEmergencyMirrorMeta(meta) {
  meta = meta || {};
  meta.version = __dbEmergencyMirrorVersion;
  if (!meta.stores || typeof meta.stores !== 'object') meta.stores = {};
  safeLocalStorageSet(__dbEmergencyMirrorMetaKey, JSON.stringify(meta));
}

function getStoreRecordCount(key, value) {
  if (Array.isArray(value)) return value.length;
  if (key === 'settings' && value && typeof value === 'object') return Object.keys(value).length;
  return value ? 1 : 0;
}

function loadEmergencyMirrorSnapshot() {
  var snapshot = {};
  Object.keys(__dbDefaults).forEach(function(key) {
    var raw = safeLocalStorageGet(getEmergencyMirrorStoreKey(key));
    if (!raw) return;
    try {
      var parsed = JSON.parse(raw);
      snapshot[key] = normalizeDbValue(key, parsed && Object.prototype.hasOwnProperty.call(parsed, 'value') ? parsed.value : getDbDefaultValue(key));
    } catch (error) {}
  });
  return snapshot;
}

function syncEmergencyMirrorStore(key, value, options) {
  if (!Object.prototype.hasOwnProperty.call(__dbDefaults, key)) return false;
  options = options || {};
  var normalized = normalizeDbValue(key, value);
  var payload = {
    key: key,
    updatedAt: options.updatedAt || Date.now(),
    value: normalized
  };
  if (!safeLocalStorageSet(getEmergencyMirrorStoreKey(key), JSON.stringify(payload))) return false;
  var meta = getEmergencyMirrorMeta();
  meta.lastUpdatedAt = payload.updatedAt;
  meta.stores[key] = {
    updatedAt: payload.updatedAt,
    count: getStoreRecordCount(key, normalized)
  };
  if (options.reason) meta.reason = String(options.reason);
  saveEmergencyMirrorMeta(meta);
  __dbEmergencyMirrorLastSyncedAt = payload.updatedAt;
  __dbEmergencyMirrorError = '';
  return true;
}

function syncEmergencyMirrorFromCache(reason) {
  var updatedAt = Date.now();
  Object.keys(__dbDefaults).forEach(function(key) {
    syncEmergencyMirrorStore(key, readDbStore(key), { updatedAt: updatedAt, reason: reason || 'cache-sync' });
  });
}

function clearEmergencyMirror() {
  Object.keys(__dbDefaults).forEach(function(key) {
    safeLocalStorageRemove(getEmergencyMirrorStoreKey(key));
  });
  safeLocalStorageRemove(__dbEmergencyMirrorMetaKey);
  safeLocalStorageRemove('vos-emergency-db-recovered');
  __dbEmergencyMirrorLastSyncedAt = Date.now();
  __dbEmergencyRecoveredAt = 0;
  __dbEmergencyRecoveredStores = [];
  __dbEmergencyMirrorError = '';
  return true;
}

function shouldRecoverFromEmergencyMirror(liveSnapshot, mirrorSnapshot) {
  var liveCount = 0;
  var mirrorCount = 0;
  Object.keys(__dbDefaults).forEach(function(key) {
    liveCount += getStoreRecordCount(key, liveSnapshot[key]);
    mirrorCount += getStoreRecordCount(key, mirrorSnapshot[key]);
  });
  return liveCount === 0 && mirrorCount > 0;
}

function queueEmergencyMirrorRecovery(snapshot) {
  var recoveredKeys = Object.keys(snapshot).filter(function(key) {
    return getStoreRecordCount(key, snapshot[key]) > 0;
  });
  if (!recoveredKeys.length) return false;
  __dbEmergencyRecoveredAt = Date.now();
  __dbEmergencyRecoveredStores = recoveredKeys.slice();
  window.__vosEmergencyRecovery = {
    recoveredAt: __dbEmergencyRecoveredAt,
    stores: recoveredKeys.slice()
  };
  safeLocalStorageSet('vos-emergency-db-recovered', JSON.stringify(window.__vosEmergencyRecovery));
  setTimeout(function() {
    recoveredKeys.forEach(function(key) {
      var writer = __dbWriters[key];
      if (!writer) return;
      queueDbWrite(function() {
        return writer(normalizeDbValue(key, snapshot[key]));
      }, function() {
        if (typeof toast === 'function') toast('Emergency recovery save failed');
      });
    });
    if (typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('vos:db-emergency-recovery', {
        detail: cloneDbValue(window.__vosEmergencyRecovery)
      }));
    }
  }, 0);
  return true;
}

function getDbDefaultValue(key) {
  if (!Object.prototype.hasOwnProperty.call(__dbDefaults, key)) return null;
  return sanitizeStoreValue(key, __dbDefaults[key]);
}

function normalizeDbValue(key, value) {
  if (value === null || value === undefined) return getDbDefaultValue(key);
  return sanitizeStoreValue(key, value);
}

function readDbStore(key, options) {
  if (Object.prototype.hasOwnProperty.call(__dbCache, key)) {
    return normalizeDbValue(key, __dbCache[key]);
  }
  return getDbDefaultValue(key);
}

function emitDbDiagnostics() {
  window.__vosDbDiagnostics = getDbDiagnostics();
  window.dispatchEvent(new CustomEvent('vos:db-diagnostics', {
    detail: cloneDbValue(window.__vosDbDiagnostics)
  }));
}

function getDbDiagnostics() {
  return {
    ready: __dbReady,
    bootstrapStartedAt: __dbBootstrapStartedAt,
    bootstrapCompletedAt: __dbBootstrapCompletedAt,
    bootstrapError: __dbReadyError ? String(__dbReadyError.message || __dbReadyError) : '',
    pendingWrites: __dbPendingWrites,
    lastWriteError: __dbLastWriteError,
    lastWriteAt: __dbLastWriteAt,
    lastSuccessfulWriteAt: __dbLastSuccessfulWriteAt,
    dbPath: __dbPathCache || '',
    emergencyMirrorError: __dbEmergencyMirrorError,
    emergencyMirrorLastSyncedAt: __dbEmergencyMirrorLastSyncedAt,
    emergencyRecoveredAt: __dbEmergencyRecoveredAt,
    emergencyRecoveredStores: (__dbEmergencyRecoveredStores || []).slice(),
    storeCounts: {
      bills: (__dbCache.bills || []).length,
      items: (__dbCache.items || []).length,
      customers: (__dbCache.custs || []).length,
      entries: (__dbCache.entries || []).length,
      expenses: (__dbCache.expenses || []).length,
      quotations: (__dbCache.quotations || []).length,
      suppliers: (__dbCache.suppliers || []).length,
      purchases: (__dbCache.purchases || []).length,
      staff: (__dbCache.staff || []).length,
      reminders: (__dbCache.reminders || []).length
    }
  };
}

function queueDbWrite(task, onError) {
  __dbPendingWrites++;
  emitDbDiagnostics();
  __dbWriteChain = __dbWriteChain.catch(function() {
    return true;
  }).then(function() {
    return __dbReadyPromise;
  }).then(task).catch(function(error) {
    console.warn('DB write failed', error);
    __dbLastWriteError = String(error && error.message ? error.message : error || 'Unknown DB write error');
    if (typeof onError === 'function') onError(error);
    return null;
  }).then(function(result) {
    __dbPendingWrites = Math.max(0, __dbPendingWrites - 1);
    __dbLastWriteAt = Date.now();
    if (result !== null) {
      __dbLastSuccessfulWriteAt = __dbLastWriteAt;
      __dbLastWriteError = '';
    }
    emitDbDiagnostics();
    return result;
  });
  return __dbWriteChain;
}

function writeDbStore(key, value) {
  var writer = __dbWriters[key];
  if (!writer) {
    console.warn('DB.set: unknown key', key);
    return null;
  }
  __dbCache[key] = normalizeDbValue(key, value);
  syncEmergencyMirrorStore(key, __dbCache[key], { reason: 'write' });
  queueDbWrite(function() {
    return writer(normalizeDbValue(key, value));
  }, function() {
    if (typeof toast === 'function') toast('Data save failed');
  });
  return true;
}

function warmDbCache() {
  if (__dbCacheWarmStarted) return;
  __dbCacheWarmStarted = true;
  Object.keys(__dbDefaults).forEach(function(key) {
    __dbCache[key] = getDbDefaultValue(key);
  });
}

function hydrateAuditLogCache() {
  var sqliteBridge = getSqliteBridge();
  if (sqliteBridge && sqliteBridge.getAuditLogs) {
    return sqliteBridge.getAuditLogs(50).then(function(rows) {
      __auditLogCache = Array.isArray(rows) ? rows.slice() : [];
      return __auditLogCache;
    });
  }
  __auditLogCache = [];
  return Promise.resolve(__auditLogCache);
}

function hydrateAppStateCache() {
  var sqliteBridge = getSqliteBridge();
  if (sqliteBridge && sqliteBridge.getAppState) {
    return sqliteBridge.getAppState('billDraft').then(function(value) {
      __appStateCache.billDraft = cloneDbValue(value);
      return __appStateCache;
    }).catch(function() {
      __appStateCache.billDraft = null;
      return __appStateCache;
    });
  }
  __appStateCache.billDraft = null;
  return Promise.resolve(__appStateCache);
}

function hydrateDbMeta() {
  var sqliteBridge = getSqliteBridge();
  if (sqliteBridge && sqliteBridge.getDbPath) {
    return sqliteBridge.getDbPath().then(function(dbPath) {
      __dbPathCache = dbPath || '';
      return __dbPathCache;
    }).catch(function() {
      __dbPathCache = '';
      return __dbPathCache;
    });
  }
  __dbPathCache = '';
  return Promise.resolve(__dbPathCache);
}

function bootstrapDbCache() {
  warmDbCache();
  return Promise.all(Object.keys(__dbAsyncReaders).map(function(key) {
    return __dbAsyncReaders[key]().then(function(value) {
      __dbCache[key] = normalizeDbValue(key, value);
      return true;
    });
  })).then(function() {
    return Promise.all([hydrateAuditLogCache(), hydrateAppStateCache(), hydrateDbMeta()]);
  }).then(function() {
    var mirrorSnapshot = loadEmergencyMirrorSnapshot();
    var liveSnapshot = {};
    Object.keys(__dbDefaults).forEach(function(key) {
      liveSnapshot[key] = readDbStore(key);
    });
    if (shouldRecoverFromEmergencyMirror(liveSnapshot, mirrorSnapshot)) {
      Object.keys(mirrorSnapshot).forEach(function(key) {
        __dbCache[key] = normalizeDbValue(key, mirrorSnapshot[key]);
      });
      queueEmergencyMirrorRecovery(mirrorSnapshot);
    } else {
      syncEmergencyMirrorFromCache('bootstrap');
    }
    __dbReady = true;
    __dbBootstrapCompletedAt = Date.now();
    window.__vosDbReady = true;
    emitDbDiagnostics();
    return true;
  }).catch(function(error) {
    __dbReadyError = error;
    __dbReady = true;
    __dbBootstrapCompletedAt = Date.now();
    window.__vosDbReady = true;
    console.warn('DB bootstrap failed', error);
    emitDbDiagnostics();
    return false;
  });
}

var __dbReadyPromise = bootstrapDbCache();
window.__vosDbReadyPromise = __dbReadyPromise;

var DB = {
  // SQLite-backed via preload bridge, with an async-warmed renderer cache for non-blocking reads.
  bills:      function() { return readDbStore('bills'); },
  items:      function() { return readDbStore('items'); },
  custs:      function() { return readDbStore('custs'); },
  entries:    function() { return readDbStore('entries'); },
  expenses:   function() { return readDbStore('expenses'); },
  quotations: function() { return readDbStore('quotations'); },
  suppliers:  function() { return readDbStore('suppliers'); },
  purchases:  function() { return readDbStore('purchases'); },
  staff:      function() { return readDbStore('staff'); },
  attendance: function() { return readDbStore('attendance'); },
  reminders:  function() { return readDbStore('reminders'); },
  supplierPayments: function() { return readDbStore('sup-payments'); },
  staffAdvances: function() { return readDbStore('staff-advances'); },
  settings:   function() { return readDbStore('settings'); },
  auditLogs:  function(limit) { return (__auditLogCache || []).slice(0, Math.max(1, limit || 25)); },
  appState: function(key) { return Object.prototype.hasOwnProperty.call(__appStateCache, key) ? cloneDbValue(__appStateCache[key]) : null; },

  set: function(k, v) {
    return writeDbStore(k, v);
  },

  invalidate: function(k) {
    if (k) delete __dbCache[k];
  },

  isReady: function() {
    return __dbReady;
  },

  ready: function() {
    return __dbReadyPromise;
  },

  diagnostics: function() {
    return cloneDbValue(getDbDiagnostics());
  },

  clearEmergencyMirror: function() {
    return clearEmergencyMirror();
  },

  // Legacy get() shim maps old keys to SQLite calls
  get: function(k) {
    return readDbStore(k);
  }
};

window.clearEmergencyDbMirror = clearEmergencyMirror;

function logAudit(action, details) {
  var sqliteBridge = getSqliteBridge();
  if (!sqliteBridge || !sqliteBridge.addAuditLog) return;
  var entry = {
    id: Date.now(),
    action: action,
    details: details || {},
    createdAt: Date.now(),
    integrityOk: true,
    entryHash: ''
  };
  __auditLogCache.unshift(entry);
  __auditLogCache = __auditLogCache.slice(0, 50);
  queueDbWrite(function() {
    return sqliteBridge.addAuditLog(action, details || {}).then(function() {
      return hydrateAuditLogCache();
    });
  });
}

function setAppStateValue(key, value) {
  __appStateCache[key] = cloneDbValue(value);
  var sqliteBridge = getSqliteBridge();
  if (!sqliteBridge || !sqliteBridge.setAppState) return null;
  queueDbWrite(function() {
    return sqliteBridge.setAppState(key, cloneDbValue(value));
  }, function() {
    if (typeof toast === 'function') toast('Draft save failed');
  });
  return cloneDbValue(value);
}

function getAppStateValue(key) {
  return Object.prototype.hasOwnProperty.call(__appStateCache, key) ? cloneDbValue(__appStateCache[key]) : null;
}

function deleteAppStateValue(key) {
  delete __appStateCache[key];
  var sqliteBridge = getSqliteBridge();
  if (!sqliteBridge || !sqliteBridge.deleteAppState) return null;
  queueDbWrite(function() {
    return sqliteBridge.deleteAppState(key);
  });
  return true;
}

window.getDbDiagnostics = getDbDiagnostics;

function debounce(fn, wait) {
  var timer = null;
  return function() {
    var ctx = this;
    var args = arguments;
    clearTimeout(timer);
    timer = setTimeout(function() { fn.apply(ctx, args); }, wait || 150);
  };
}

var debouncedRenderBillingDebtorSuggestions = debounce(function(value) { renderBillingDebtorSuggestions(value); }, 150);
var debouncedRenderBillingCustomerSuggestions = debounce(function(value) { renderBillingCustomerSuggestions(value); }, 150);
var debouncedBillSearch = debounce(function(value) { srchItems(value); }, 150);
var debouncedRenderHist = debounce(function() { renderHist(); }, 150);
var debouncedRenderItems = debounce(function() { renderItems(); }, 150);
var debouncedRenderKCusts = debounce(function() { renderKCusts(); }, 150);
var debouncedRenderKCreditors = debounce(function() { renderKCreditors(); }, 150);
var debouncedRenderInventory = (function() {
  var fast = debounce(function() { renderInventory(); }, 150);
  var slow = debounce(function() { renderInventory(); }, 500);
  return function() {
    try {
      if (document && document.body && document.body.classList && document.body.classList.contains('perf-mode')) return slow();
    } catch (e) {}
    return fast();
  };
})();
var debouncedRenderExpenses = debounce(function() { renderExpenses(); }, 150);
var debouncedSearchQItems = debounce(function(value) { searchQItems(value); }, 150);
var debouncedRenderQuotations = debounce(function() { renderQuotations(); }, 150);
var debouncedRenderSuppliers = debounce(function() { renderSuppliers(); }, 150);
var debouncedRenderPurchases = debounce(function() { renderPurchases(); }, 150);
var debouncedRenderStaff = debounce(function() { renderStaff(); }, 150);
var debouncedRenderReminderPage = debounce(function() { renderReminderPage(); }, 150);

function normItem(item) {
  item = item || {};
  return {
    name: item.name || '',
    rate: parseFloat(item.rate) || 0,
    cost: parseFloat(item.cost) || 0,
    unit: item.unit || 'pcs',
    gst: item.gst !== undefined ? item.gst : '18',
    hsn: item.hsn || '',
    sku: item.sku || '',
    barcode: normalizeBarcode(item.barcode || ''),
    stock: parseFloat(item.stock) || 0,
    minStock: parseFloat(item.minStock) || 0
  };
}

function normalizeBarcode(value) {
  return String(value || '').trim().replace(/\s+/g, '').toUpperCase();
}

function barcodeFontValue(value) {
  var clean = normalizeBarcode(value).replace(/[^0-9A-Z\-\.\ \$\/\+\%]/g, '');
  return clean ? '*' + clean + '*' : '';
}

function findItemByBarcode(code) {
  var barcode = normalizeBarcode(code);
  if (!barcode) return null;
  return getItems().find(function(item) { return normalizeBarcode(item.barcode) === barcode; }) || null;
}

function generateInternalBarcode() {
  var now = new Date();
  var stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0')
  ].join('');
  var random = String(Math.floor(Math.random() * 900) + 100);
  return 'VOS' + stamp + random;
}

function getItems() {
  return DB.items().map(normItem);
}

function saveItems(items) {
  DB.set('items', items.map(normItem));
}

function itemStatus(item) {
  if (item.stock <= 0) return { label: 'Out', cls: 'tag tc' };
  if (item.stock <= item.minStock) return { label: 'Low', cls: 'tag tn' };
  return { label: 'Healthy', cls: 'tag tg' };
}

var stockEditIdx = -1;
var barcodeAudioCtx = null;

function ensureBarcodeUI() {
  var itemModalBody = document.querySelector('#mod-item .mbody');
  if (itemModalBody && !document.getElementById('im-barcode')) {
    var stockRow = itemModalBody.querySelector('.fg3');
    if (stockRow) {
      stockRow.insertAdjacentHTML('beforebegin',
        '<div class="fg2" style="margin-top:12px;">' +
          '<div class="fg"><label class="flbl">Barcode</label><input class="fi up barcode-code" id="im-barcode" placeholder="Commercial or internal barcode"></div>' +
          '<div class="fg"><label class="flbl">Barcode Tools</label><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-s btn-sm" type="button" onclick="generateItemBarcode()">Generate</button><button class="btn btn-s btn-sm" type="button" onclick="previewItemBarcodeLabel()">Preview Label</button></div></div>' +
        '</div>'
      );
    }
  }

  var billingStep = document.querySelector('#bnew .bcard[style*="margin-top:12px"] .bcard-b');
  if (billingStep && !document.getElementById('i-barcode')) {
    billingStep.insertAdjacentHTML('afterbegin',
      '<div class="barcode-panel">' +
        '<div class="barcode-row">' +
          '<div class="fg barcode-field">' +
            '<label class="flbl">Scan Barcode</label>' +
            '<input class="fi barcode-code" id="i-barcode" placeholder="Scan product barcode and press Enter" autocomplete="off" onkeydown="handleBillingBarcodeKey(event)">' +
          '</div>' +
          '<button class="btn btn-s" type="button" onclick="focusBillingBarcode()">Focus Scanner</button>' +
        '</div>' +
        '<div class="fhint">Supports USB barcode scanners. Scan once to add item instantly and scan again to increase quantity.</div>' +
      '</div>'
    );
  }

  var itemHeaderRow = document.querySelector('#bitems .dtb thead tr');
  if (itemHeaderRow && itemHeaderRow.children.length === 6) {
    itemHeaderRow.children[1].insertAdjacentHTML('afterend', '<th>Barcode</th>');
  }

  var invHeaderRow = document.querySelector('#page-inventory .dtb thead tr');
  if (invHeaderRow && invHeaderRow.children.length === 10) {
    invHeaderRow.children[1].insertAdjacentHTML('afterend', '<th>Barcode</th>');
  }
}

function playBarcodeBeep(ok) {
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!barcodeAudioCtx) barcodeAudioCtx = new Ctx();
    var ctx = barcodeAudioCtx;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = ok ? 'sine' : 'square';
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (ok ? 0.12 : 0.2));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.14 : 0.22));
  } catch (e) {}
}

function printBarcodeLabel(label) {
  if (!label || !label.barcode) {
    toast('Barcode missing!');
    return;
  }
  var shop = DB.settings();
  var priceText = label.rate > 0 ? 'Rs. ' + Number(label.rate).toFixed(2) : '';
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Barcode Label</title>' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Libre+Barcode+39+Text&display=swap" rel="stylesheet">' +
    '<style>body{margin:0;padding:24px;font-family:"DM Sans",sans-serif;background:#f3f6fb;color:#122033}.sheet{width:340px;margin:0 auto;background:#fff;border-radius:24px;padding:24px;box-shadow:0 18px 50px rgba(17,24,39,.16);border:1px solid #dbe4f0}.brand{font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:#61708b}.name{font-size:22px;font-weight:700;margin:8px 0 4px}.meta{font-size:12px;color:#74829b;margin-bottom:12px}.code{font-family:"Libre Barcode 39 Text",cursive;font-size:68px;line-height:1;text-align:center;margin:10px 0 6px;color:#111827}.digits{text-align:center;font-family:monospace;font-size:15px;letter-spacing:.12em;color:#22314d}.foot{display:flex;justify-content:space-between;align-items:center;margin-top:16px;font-size:13px;color:#4f5f7c}</style></head><body>' +
    '<div class="sheet"><div class="brand">' + escapeHtml(shop.name || 'VyapaarOS') + '</div><div class="name">' + escapeHtml(label.name || 'Item') + '</div><div class="meta">' + escapeHtml(label.sku || 'Barcode label') + '</div><div class="code">' + barcodeFontValue(label.barcode) + '</div><div class="digits">' + escapeHtml(label.barcode) + '</div><div class="foot"><span>' + escapeHtml(label.unit || 'pcs') + '</span><strong>' + escapeHtml(priceText) + '</strong></div></div></body></html>';
  printHtmlDocument(html, 'Barcode Label');
}

function generateItemBarcode() {
  var input = document.getElementById('im-barcode');
  if (!input) return;
  input.value = generateInternalBarcode();
  toast('Barcode generated');
}

function previewItemBarcodeLabel() {
  var name = document.getElementById('im-name') ? document.getElementById('im-name').value.trim() : '';
  var rate = document.getElementById('im-rate') ? parseFloat(document.getElementById('im-rate').value) || 0 : 0;
  var unit = document.getElementById('im-unit') ? document.getElementById('im-unit').value : 'pcs';
  var sku = document.getElementById('im-sku') ? document.getElementById('im-sku').value.trim().toUpperCase() : '';
  var barcode = document.getElementById('im-barcode') ? normalizeBarcode(document.getElementById('im-barcode').value) : '';
  if (!barcode) {
    toast('Add or generate barcode first!');
    return;
  }
  printBarcodeLabel({ name: name || 'Item Label', barcode: barcode, rate: rate, unit: unit, sku: sku });
}

function printItemBarcodeLabel(idx) {
  var item = getItems()[idx];
  if (!item) return;
  if (!item.barcode) {
    toast('No barcode saved for this item');
    return;
  }
  printBarcodeLabel(item);
}

function focusBillingBarcode() {
  var input = document.getElementById('i-barcode');
  if (!input) return;
  input.focus();
  input.select();
}

function addBillingItemByScan(item) {
  var existingIdx = billItems.findIndex(function(line) {
    return String(line.name || '').trim().toLowerCase() === String(item.name || '').trim().toLowerCase();
  });
  var stock = parseFloat(item.stock);
  var existingQty = existingIdx >= 0 ? (parseFloat(billItems[existingIdx].qty) || 0) : 0;
  var nextQty = existingQty + 1;
  if (!isNaN(stock) && stock <= 0) {
    setBillItemHint('Out of stock: ' + item.name + ' cannot be billed right now.', 'err');
    playBarcodeBeep(false);
    toast('Item is out of stock');
    return false;
  }
  if (!isNaN(stock) && nextQty > stock) {
    setBillItemHint('Only ' + stock + ' ' + (item.unit || 'pcs') + ' available for ' + item.name + '.', 'warn');
    playBarcodeBeep(false);
    toast('Scanned qty is more than available stock');
    return false;
  }
  if (existingIdx >= 0) {
    var line = billItems[existingIdx];
    var rate = parseFloat(line.rate) || parseFloat(item.rate) || 0;
    var gst = curBType === 'gst' ? (parseFloat(line.gst) || parseFloat(item.gst) || 0) : 0;
    var disc = parseFloat(line.disc) || 0;
    var base = nextQty * rate;
    var discAmt = base * (disc / 100);
    var taxable = base - discAmt;
    var gstAmt = curBType === 'gst' ? taxable * (gst / 100) : 0;
    billItems[existingIdx] = { name: item.name, qty: nextQty, rate: rate, gst: gst, disc: disc, taxable: taxable, gstAmt: gstAmt, total: taxable + gstAmt };
  } else {
    var itemRate = parseFloat(item.rate) || 0;
    var itemGst = curBType === 'gst' ? (parseFloat(item.gst) || 0) : 0;
    var taxableValue = itemRate;
    var gstValue = curBType === 'gst' ? taxableValue * (itemGst / 100) : 0;
    billItems.push({ name: item.name, qty: 1, rate: itemRate, gst: itemGst, disc: 0, taxable: taxableValue, gstAmt: gstValue, total: taxableValue + gstValue });
  }
  renderBItems();
  recalc();
  document.getElementById('i-srch').value = item.name;
  document.getElementById('i-rate').value = item.rate;
  document.getElementById('i-gst').value = item.gst;
  document.getElementById('i-qty').value = '1';
  document.getElementById('i-disc').value = '';
  setBillItemHint('Scanned ' + item.name + ' via barcode. Scan again to increase quantity.', 'ok');
  playBarcodeBeep(true);
  toast('Barcode added: ' + item.name);
  return true;
}

function scanBarcodeToBill(code) {
  var barcode = normalizeBarcode(code);
  if (!barcode) return;
  var item = findItemByBarcode(barcode);
  var input = document.getElementById('i-barcode');
  if (!item) {
    setBillItemHint('Barcode ' + barcode + ' not found in Item Master.', 'err');
    playBarcodeBeep(false);
    toast('Barcode not found');
    if (input) input.select();
    return;
  }
  addBillingItemByScan(item);
  if (input) {
    input.value = '';
    input.focus();
  }
}

function handleBillingBarcodeKey(event) {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  scanBarcodeToBill(event.target.value);
}
