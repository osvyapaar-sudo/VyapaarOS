(function(root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.VosIntegrity = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  var ARRAY_STORES = {
    bills: true,
    items: true,
    custs: true,
    entries: true,
    expenses: true,
    quotations: true,
    suppliers: true,
    purchases: true,
    staff: true,
    attendance: true,
    reminders: true,
    'sup-payments': true,
    'staff-advances': true
  };

  var OBJECT_STORES = {
    settings: true
  };

  var MAX_ARRAY_LENGTH = 20000;
  var MAX_OBJECT_KEYS = 250;
  var MAX_DEPTH = 8;
  var MAX_STRING_LENGTH = 2000;

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function limitString(value) {
    var text = String(value == null ? '' : value);
    return text.length > MAX_STRING_LENGTH ? text.slice(0, MAX_STRING_LENGTH) : text;
  }

  function sanitizeScalar(value) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value === 'string') return limitString(value);
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (typeof value === 'boolean') return value;
    return undefined;
  }

  function sanitizeAny(value, depth) {
    if (depth > MAX_DEPTH) return null;
    if (Array.isArray(value)) {
      return value.slice(0, MAX_ARRAY_LENGTH).map(function(item) {
        return sanitizeAny(item, depth + 1);
      }).filter(function(item) {
        return item !== undefined;
      });
    }
    if (isPlainObject(value)) {
      var out = {};
      Object.keys(value).slice(0, MAX_OBJECT_KEYS).forEach(function(key) {
        var safeKey = limitString(key);
        var next = sanitizeAny(value[key], depth + 1);
        if (next !== undefined) out[safeKey] = next;
      });
      return out;
    }
    return sanitizeScalar(value);
  }

  function sanitizeSettingsObject(value) {
    if (!isPlainObject(value)) return {};
    return sanitizeAny(value, 0) || {};
  }

  function sanitizeStoreArray(value) {
    if (!Array.isArray(value)) return [];
    return value.slice(0, MAX_ARRAY_LENGTH).map(function(item) {
      return isPlainObject(item) ? (sanitizeAny(item, 0) || {}) : null;
    }).filter(function(item) {
      return !!item;
    });
  }

  function sanitizeStoreValue(key, value) {
    if (ARRAY_STORES[key]) return sanitizeStoreArray(value);
    if (OBJECT_STORES[key]) return sanitizeSettingsObject(value);
    return sanitizeAny(value, 0);
  }

  function buildEmptyBackupSnapshot() {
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
    if (!isPlainObject(data) || data._app !== 'VyapaarOS') throw new Error('invalid-backup');
    var normalized = buildEmptyBackupSnapshot();
    Object.keys(normalized).forEach(function(key) {
      if (data[key] === undefined || data[key] === null) return;
      normalized[key] = sanitizeStoreValue(key, data[key]);
    });
    normalized._app = 'VyapaarOS';
    normalized._version = parseInt(data._version, 10) || 1;
    normalized._date = typeof data._date === 'string' ? data._date : new Date().toISOString();
    return normalized;
  }

  return {
    ARRAY_STORES: ARRAY_STORES,
    OBJECT_STORES: OBJECT_STORES,
    isPlainObject: isPlainObject,
    buildEmptyBackupSnapshot: buildEmptyBackupSnapshot,
    sanitizeStoreValue: sanitizeStoreValue,
    sanitizeBackupPayload: sanitizeBackupPayload,
    sanitizeSettingsObject: sanitizeSettingsObject
  };
});
