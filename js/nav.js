function ensureSidebarScrim() {
  if (document.getElementById('sidebar-scrim')) return;
  var scrim = document.createElement('button');
  scrim.type = 'button';
  scrim.id = 'sidebar-scrim';
  scrim.className = 'sidebar-scrim';
  scrim.setAttribute('aria-label', 'Close navigation');
  scrim.addEventListener('click', function() {
    toggleSidebar(false);
  });
  document.body.appendChild(scrim);
}

function toggleSidebar(forceOpen) {
  ensureSidebarScrim();
  if (window.innerWidth > 760) {
    document.body.classList.remove('sidebar-open');
    return false;
  }
  var shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !document.body.classList.contains('sidebar-open');
  document.body.classList.toggle('sidebar-open', shouldOpen);
  return shouldOpen;
}

function applyTheme(theme) {
  var root = document.body;
  if (!root) return;
  var nextTheme = theme === 'light' ? 'light' : 'dark';
  // Smooth cross-fade while switching theme tokens.
  try {
    var docEl = document.documentElement;
    docEl.classList.add('theme-transitioning');
    if (window.__vosThemeTransitionTimer) clearTimeout(window.__vosThemeTransitionTimer);
    window.__vosThemeTransitionTimer = setTimeout(function() {
      docEl.classList.remove('theme-transitioning');
    }, 420);
  } catch (e) {}
  root.setAttribute('data-theme', nextTheme);
  var darkBtn = document.getElementById('theme-dark-btn');
  var lightBtn = document.getElementById('theme-light-btn');
  var lockDarkBtn = document.getElementById('ls-theme-dark-btn');
  var lockLightBtn = document.getElementById('ls-theme-light-btn');
  if (darkBtn) darkBtn.classList.toggle('active', nextTheme !== 'light');
  if (lightBtn) lightBtn.classList.toggle('active', nextTheme === 'light');
  if (lockDarkBtn) lockDarkBtn.classList.toggle('active', nextTheme !== 'light');
  if (lockLightBtn) lockLightBtn.classList.toggle('active', nextTheme === 'light');
}

function setTheme(theme) {
  var nextTheme = theme === 'light' ? 'light' : 'dark';
  localStorage.setItem('vos-theme', nextTheme);
  applyTheme(nextTheme);
}

function initTheme() {
  var storedTheme = localStorage.getItem('vos-theme');
  var nextTheme = storedTheme === 'dark' ? 'dark' : 'light';
  if (!storedTheme) localStorage.setItem('vos-theme', nextTheme);
  applyTheme(nextTheme);
}

// ── PAGE NAV ──
var pageMeta = {
  dashboard: { title: 'Dashboard', crumb: 'VYAPAAROS // OVERVIEW' },
  billing:   { title: 'Billing',   crumb: 'VYAPAAROS // GST & NON-GST BILLS' },
  khata:     { title: 'Digital Khata', crumb: 'VYAPAAROS // LEDGER & CREDIT' },
  inventory: { title: 'Inventory', crumb: 'VYAPAAROS // STOCK MANAGEMENT' },
  expenses:  { title: 'Expenses',  crumb: 'VYAPAAROS // EXPENSE TRACKER' },
  quotation: { title: 'Quotation', crumb: 'VYAPAAROS // QUOTES & ESTIMATES' },
  registers: { title: 'Registers', crumb: 'VYAPAAROS // MONTHLY REGISTER ARCHIVE' },
  reports:   { title: 'Reports',   crumb: 'VYAPAAROS // ANALYTICS & REPORTS' },
  suppliers: { title: 'Suppliers', crumb: 'VYAPAAROS // SUPPLIER MANAGEMENT' },
  staff:     { title: 'Staff',     crumb: 'VYAPAAROS // STAFF MANAGEMENT' },
  reminders: { title: 'Reminders', crumb: 'VYAPAAROS // PAYMENT REMINDERS' },
settings:  { title: 'Settings',  crumb: 'VYAPAAROS // CONFIGURATION' }
};

var currentPage = 'dashboard';
var previousPage = '';

function updateBackButton() {
  var btn = document.getElementById('tb-back-btn');
  if (!btn) return;
  btn.disabled = !previousPage;
}

function goBackPage() {
  if (!previousPage) return;
  var target = previousPage;
  previousPage = currentPage !== target ? currentPage : '';
  goPage(target, findNavItem(target), { skipBackLink: true });
  updateBackButton();
}

function goPage(name, el, opts) {
  if (!window.__vosAppReady) return false;
  opts = opts || {};
  if (typeof forceUiRecovery === 'function') forceUiRecovery({ silent: true });
  if (!opts.skipBackLink && currentPage && currentPage !== name) previousPage = currentPage;
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.ni').forEach(function(n) { n.classList.remove('active'); });
  document.getElementById('page-' + name).classList.add('active');
  document.getElementById('tb-title').textContent = pageMeta[name].title;
  document.getElementById('tb-crumb').textContent = pageMeta[name].crumb;
  currentPage = name;
  updateBackButton();
  if (el) el.classList.add('active');
  if (window.innerWidth <= 760) toggleSidebar(false);
  if (name === 'billing') { initBilling(); }
  if (name === 'khata') { ensureKhataLayout(); renderKCusts(); renderKCreditors(); renderKSum(); }
  if (name === 'inventory') { renderInventory(); }
  if (name === 'expenses') { initExpenses(); }
  if (name === 'quotation') { initQuotation(); }
  if (name === 'registers' && typeof renderRegistersHub === 'function') { renderRegistersHub(true); }
  if (name === 'reports') {
    if (typeof ensureReportsPageMounted === 'function') ensureReportsPageMounted();
    setTimeout(function() {
      if (typeof initReports === 'function') initReports();
    }, 0);
  }
  if (name === 'reminders') { initReminders(); }
  if (name === 'suppliers') { setTimeout(function(){ initSuppliers(); }, 0); }
  if (name === 'staff') { setTimeout(function(){ initStaff(); }, 0); }
  if (name === 'settings') { livePrev(); updateChk(); }
  if (name === 'dashboard') { updateDash(); }
  return true;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', ensureSidebarScrim);
} else {
  ensureSidebarScrim();
}

window.addEventListener('resize', function() {
  if (window.innerWidth > 760) toggleSidebar(false);
});

// ── TABS ──
function goTab(name, el) {
  document.querySelectorAll('.bsec').forEach(function(s) { s.classList.remove('active'); });
  document.querySelectorAll('.tabs .tab').forEach(function(t) { t.classList.remove('active'); });
  document.getElementById(name).classList.add('active');
  el.classList.add('active');
  if (name === 'bhist') renderHist();
  if (name === 'bitems') renderItems();
}

function goQTab(name, el) {
  var page = document.getElementById('page-quotation');
  if (!page) return;
  page.querySelectorAll('.qsec').forEach(function(s) { s.classList.remove('active'); });
  page.querySelectorAll('.qtab').forEach(function(t) { t.classList.remove('active'); });
  var sec = document.getElementById(name);
  if (sec) sec.classList.add('active');
  if (el) el.classList.add('active');
  if (name === 'qhist') renderQuotations();
}

function goKTab(name, el) {
  var khataPage = document.getElementById('page-khata');
  if (khataPage) {
    khataPage.querySelectorAll('.ksec').forEach(function(s) { s.classList.remove('active'); });
  }
  var tabs = el.closest('.tabs');
  if (tabs) {
    tabs.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  }
  var target = document.getElementById(name);
  if (target) target.classList.add('active');
  if (el) el.classList.add('active');
  if (name === 'kcust') renderKCusts();
  if (name === 'kcred') renderKCreditors();
  if (name === 'ksum') renderKSum();
}

function goStab(name, el) {
  document.querySelectorAll('.s-panel').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.stab').forEach(function(s) { s.classList.remove('active'); });
  document.getElementById(name).classList.add('active');
  if (el) el.classList.add('active');
  if (name === 'sprev') { livePrev(); updateChk(); }
  if (name === 'spref') { refreshLockPinInfo(); }
  if (name === 'sbackup') { openBackupTab(); }
  if (name === 'sqr') { loadQrSettings(); }
}

// ── DATE ──
var __vosSystemState = null;

function getSystemSnapshot() {
  var now = new Date();
  var timezone = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch (e) {}
  return {
    iso: now.toISOString(),
    date: now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }),
    shortDate: now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    timezone: timezone,
    locale: navigator.language || 'en-IN',
    online: navigator.onLine !== false,
    platform: navigator.platform || ''
  };
}

function syncSystemContext(options) {
  options = options || {};
  var snapshot = getSystemSnapshot();
  var topDate = document.getElementById('tb-date');
  var pvd = document.getElementById('pv-date');
  if (topDate) {
    topDate.textContent = snapshot.date + ' • ' + snapshot.time;
    topDate.title = 'Timezone: ' + (snapshot.timezone || 'System') + ' | ' + (snapshot.online ? 'Online' : 'Offline');
  }
  if (pvd) pvd.textContent = snapshot.shortDate;
  window.__vosSystemContext = snapshot;
  try { localStorage.setItem('vos-system-context', JSON.stringify(snapshot)); } catch (e) {}
  if (__vosSystemState && !options.silent) {
    if (__vosSystemState.online !== snapshot.online) {
      pushNotification({
        id: 'system-network-' + Date.now(),
        type: 'System',
        text: snapshot.online ? 'System connection restored' : 'System is offline. Data stays available locally.',
        meta: snapshot.time + ' • ' + (snapshot.timezone || 'Local time'),
        unread: true
      });
    } else if (__vosSystemState.timezone !== snapshot.timezone && snapshot.timezone) {
      pushNotification({
        id: 'system-timezone-' + Date.now(),
        type: 'System',
        text: 'System timezone updated to ' + snapshot.timezone,
        meta: snapshot.date + ' • ' + snapshot.time,
        unread: true
      });
    }
  }
  __vosSystemState = snapshot;
}

function initDate() {
  syncSystemContext({ silent: true });
  setInterval(function() { syncSystemContext({ silent: true }); }, 1000);
  window.addEventListener('focus', function() { syncSystemContext({ silent: true }); });
  document.addEventListener('visibilitychange', function() {
    if (!document.hidden) syncSystemContext({ silent: true });
  });
  window.addEventListener('online', function() { syncSystemContext(); refreshAlertsAndReminders(); });
  window.addEventListener('offline', function() { syncSystemContext(); refreshAlertsAndReminders(); });
}
initDate();

// ── DASHBOARD ──
