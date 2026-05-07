const { contextBridge, ipcRenderer } = require('electron');

function callAsync(method) {
  var args = Array.prototype.slice.call(arguments, 1);
  return ipcRenderer.invoke('sqlite:invoke-async', { method: method, args: args });
}

function createSqliteBridge(invokeFn) {
  return {
    getBills: function() { return invokeFn('getBills'); },
    setBills: function(arr) { return invokeFn('setBills', arr); },

    getCustomers: function() { return invokeFn('getCustomers'); },
    setCustomers: function(arr) { return invokeFn('setCustomers', arr); },

    getEntries: function() { return invokeFn('getEntries'); },
    setEntries: function(arr) { return invokeFn('setEntries', arr); },

    getItems: function() { return invokeFn('getItems'); },
    setItems: function(arr) { return invokeFn('setItems', arr); },

    getExpenses: function() { return invokeFn('getExpenses'); },
    setExpenses: function(arr) { return invokeFn('setExpenses', arr); },

    getQuotations: function() { return invokeFn('getQuotations'); },
    setQuotations: function(arr) { return invokeFn('setQuotations', arr); },

    getSuppliers: function() { return invokeFn('getSuppliers'); },
    setSuppliers: function(arr) { return invokeFn('setSuppliers', arr); },

    getPurchases: function() { return invokeFn('getPurchases'); },
    setPurchases: function(arr) { return invokeFn('setPurchases', arr); },

    getStaff: function() { return invokeFn('getStaff'); },
    setStaff: function(arr) { return invokeFn('setStaff', arr); },

    getAttendance: function() { return invokeFn('getAttendance'); },
    setAttendance: function(arr) { return invokeFn('setAttendance', arr); },

    getReminders: function() { return invokeFn('getReminders'); },
    setReminders: function(arr) { return invokeFn('setReminders', arr); },

    getSupplierPayments: function() { return invokeFn('getSupplierPayments'); },
    setSupplierPayments: function(arr) { return invokeFn('setSupplierPayments', arr); },

    getStaffAdvances: function() { return invokeFn('getStaffAdvances'); },
    setStaffAdvances: function(arr) { return invokeFn('setStaffAdvances', arr); },

    getSetting: function(key) { return invokeFn('getSetting', key); },
    setSetting: function(key, value) { return invokeFn('setSetting', key, value); },
    getAllSettings: function() { return invokeFn('getAllSettings'); },
    setAllSettings: function(obj) { return invokeFn('setAllSettings', obj); },
    getAppState: function(key) { return invokeFn('getAppState', key); },
    setAppState: function(key, value) { return invokeFn('setAppState', key, value); },
    deleteAppState: function(key) { return invokeFn('deleteAppState', key); },
    getAuditLogs: function(limit) { return invokeFn('getAuditLogs', limit); },
    addAuditLog: function(action, details) { return invokeFn('addAuditLog', action, details); },
    getDbPath: function() { return invokeFn('getDbPath'); }
  };
}

contextBridge.exposeInMainWorld('sqliteAsyncDB', createSqliteBridge(callAsync));

contextBridge.exposeInMainWorld('appBridge', {
  printHtml: function(html, title) {
    return ipcRenderer.invoke('app:print-html', { html: html, title: title });
  },
  saveTextFile: function(options) {
    return ipcRenderer.invoke('app:save-text-file', options);
  },
  saveRegisterWorkbook: function(options) {
    return ipcRenderer.invoke('app:save-register-workbook', options);
  },
  openHtmlExternal: function(options) {
    return ipcRenderer.invoke('app:open-html-external', options);
  },
  openExternal: function(targetUrl) {
    return ipcRenderer.invoke('app:open-external', targetUrl);
  },
  savePdfFromHtml: function(options) {
    return ipcRenderer.invoke('app:save-pdf-from-html', options);
  },
  getStorageConfig: function() {
    return ipcRenderer.invoke('app:get-storage-config');
  },
  setStorageConfig: function(payload) {
    return ipcRenderer.invoke('app:set-storage-config', payload);
  },
  pickDataFile: function() {
    return ipcRenderer.invoke('app:pick-data-file');
  },
  pickFolder: function() {
    return ipcRenderer.invoke('app:pick-folder');
  },
  createMonthlyAdminArchive: function(payload) {
    return ipcRenderer.invoke('app:create-monthly-admin-archive', payload);
  },
  getLicenseAgreementStatus: function() {
    return ipcRenderer.invoke('app:get-license-agreement-status');
  },
  acceptLicenseAgreement: function() {
    return ipcRenderer.invoke('app:accept-license-agreement');
  },
  encryptBackup: function(payload) {
    return ipcRenderer.invoke('app:encrypt-backup', payload);
  },
  decryptBackup: function(payload) {
    return ipcRenderer.invoke('app:decrypt-backup', payload);
  },
  getSecurityStatus: function() {
    return ipcRenderer.invoke('app:get-security-status');
  },
  setPassword: function(payload) {
    return ipcRenderer.invoke('app:set-password', payload);
  },
  clearPassword: function() {
    return ipcRenderer.invoke('app:clear-password');
  },
  verifyPassword: function(payload) {
    return ipcRenderer.invoke('app:verify-password', payload);
  },
  getDbHealth: function() {
    return ipcRenderer.invoke('app:get-db-health');
  },
  repairDbFromBackup: function() {
    return ipcRenderer.invoke('app:repair-db-from-backup');
  },
  resetDb: function() {
    return ipcRenderer.invoke('app:reset-db');
  },
  getLicenseStatus: function() {
    return ipcRenderer.invoke('app:get-license-status');
  },
  activateLicense: function(payload) {
    return ipcRenderer.invoke('app:activate-license', payload);
  },
  clearLicense: function() {
    return ipcRenderer.invoke('app:clear-license');
  },
  testSupabase: function() {
    return ipcRenderer.invoke('app:test-supabase');
  }
});
