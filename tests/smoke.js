const assert = require('assert');
const cp = require('child_process');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const integrity = require(path.join(projectRoot, 'js', 'data-integrity.js'));

function checkSyntax(filePath) {
  try {
    cp.execFileSync(process.execPath, ['--check', filePath], { stdio: 'pipe' });
  } catch (error) {
    if (error && (error.code === 'EPERM' || error.code === 'EACCES')) {
      console.warn('Skipping syntax spawn check in restricted environment for:', path.basename(filePath));
      return;
    }
    throw error;
  }
}

function run() {
  const dirtyBackup = {
    _app: 'VyapaarOS',
    _version: '2',
    _date: '2026-04-18T00:00:00.000Z',
    bills: [{ id: 1, customer: { name: 'Test' }, items: [{ name: 'Item' }], unsafe: function() {} }, 'bad-row'],
    items: [{ name: 'Item A', rate: 22 }, null],
    settings: { name: 'Shop', nested: { key: 'value' }, nope: undefined }
  };
  const sanitizedBackup = integrity.sanitizeBackupPayload(dirtyBackup);
  assert.strictEqual(sanitizedBackup._app, 'VyapaarOS');
  assert.strictEqual(Array.isArray(sanitizedBackup.bills), true);
  assert.strictEqual(sanitizedBackup.bills.length, 1);
  assert.strictEqual(typeof sanitizedBackup.bills[0].unsafe, 'undefined');
  assert.strictEqual(sanitizedBackup.items.length, 1);
  assert.strictEqual(sanitizedBackup.settings.name, 'Shop');

  const sanitizedSettings = integrity.sanitizeStoreValue('settings', { name: 'Demo', broken: undefined });
  assert.deepStrictEqual(sanitizedSettings, { name: 'Demo' });

  const sanitizedBills = integrity.sanitizeStoreValue('bills', [{ id: 1 }, 'oops']);
  assert.strictEqual(sanitizedBills.length, 1);
  assert.strictEqual(sanitizedBills[0].id, 1);

  [
    path.join(projectRoot, 'main.js'),
    path.join(projectRoot, 'preload.js'),
    path.join(projectRoot, 'js', 'db-utils.js'),
    path.join(projectRoot, 'js', 'settings.js'),
    path.join(projectRoot, 'js', 'core.js'),
    path.join(projectRoot, 'js', 'data-integrity.js')
  ].forEach(checkSyntax);

  console.log('Smoke tests passed.');
}

run();
