function getStoredNotifications() {
  try {
    var rows = JSON.parse(localStorage.getItem('vos-notifications') || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch (e) {
    return [];
  }
}

function saveStoredNotifications(rows) {
  try { localStorage.setItem('vos-notifications', JSON.stringify((rows || []).slice(0, 40))); } catch (e) {}
}

function pushNotification(notification) {
  if (!notification || !notification.text) return;
  var rows = getStoredNotifications();
  var latest = rows[0];
  if (latest && latest.text === notification.text && latest.type === notification.type && latest.meta === notification.meta) return;
  rows.unshift({
    id: notification.id || ('notif-' + Date.now() + '-' + Math.floor(Math.random() * 1000)),
    type: notification.type || 'Update',
    text: notification.text,
    meta: notification.meta || (window.__vosSystemContext ? window.__vosSystemContext.date + ' • ' + window.__vosSystemContext.time : ''),
    action: notification.action || '',
    unread: notification.unread !== false,
    ts: notification.ts || Date.now()
  });
  saveStoredNotifications(rows);
  renderNotifications(false);
}

function markNotificationsRead() {
  var rows = getStoredNotifications().map(function(row) {
    row.unread = false;
    return row;
  });
  saveStoredNotifications(rows);
  renderNotifications(false);
}

function ensureTopbarNotifications() {
  var topbar = document.querySelector('.topbar');
  var dateEl = document.getElementById('tb-date');
  if (!topbar || !dateEl || document.getElementById('tb-notif-badge')) return;
  var wrap = document.createElement('div');
  wrap.className = 'tb-actions';
  wrap.innerHTML = [
    '<button class="tb-bell" type="button" onclick="toggleNotifications()" aria-label="Notifications">',
    '🔔',
    '<span class="tb-badge" id="tb-notif-badge" style="display:none;">0</span>',
    '</button>',
    '<div class="notif-pop" id="notif-pop">',
    '<div class="notif-head"><div class="notif-title">Alerts</div><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-s btn-sm" onclick="markNotificationsRead()">Mark Read</button><button class="btn btn-s btn-sm" onclick="renderNotifications(true)">Refresh</button><button class="btn btn-s btn-sm" onclick="readLicenseRules()">Read Rules</button></div></div>',
    '<div class="notif-list" id="notif-list"></div>',
    '</div>'
  ].join('');
  topbar.appendChild(wrap);
  wrap.insertBefore(dateEl, wrap.children[1]);
}

function mountReminderPage() {
  // HTML is now baked directly into static page - just trigger render
  renderReminderPage();
}

function getReminderRows() {
  var entries = DB.entries();
  return DB.custs().map(function(c) {
    var ce = entries.filter(function(e) { return e.custId === c.id; }).sort(function(a, b) { return new Date(a.date) - new Date(b.date); });
    var bal = ce.reduce(function(sum, e) { return e.type === 'credit' ? sum + e.amount : sum - e.amount; }, 0);
    var last = ce[ce.length - 1];
    var days = last ? Math.floor((Date.now() - new Date(last.date).getTime()) / 86400000) : 0;
    return { id: c.id, name: c.name, phone: c.ph || '', balance: bal, lastDate: last ? last.date : '—', days: days, hasPhone: !!c.ph };
  }).filter(function(row) { return row.balance > 0; }).sort(function(a, b) { return b.balance - a.balance; });
}


function initReminders() {
  renderReminderPage();
}

function sendBulkReminders() {
  var rows = getReminderRows().filter(function(r) { return r.days > 30 && r.hasPhone; });
  if (!rows.length) { toast('No overdue debtors with phone number!'); return; }
  sendReminderById(rows[0].id);
  toast('Opening first overdue WhatsApp reminder. Send others one by one for better control.');
}

function getNotifications() {
  var alerts = [];
  getItems().forEach(function(item) {
    if (item.stock <= 0) alerts.push({ type: 'Inventory', text: item.name + ' is out of stock', meta: 'Restock immediately', action: "goPage('inventory',document.querySelectorAll('.ni')[3])" });
    else if (item.stock <= item.minStock) alerts.push({ type: 'Inventory', text: item.name + ' is running low at ' + item.stock + ' ' + item.unit, meta: 'Min stock ' + item.minStock, action: "goPage('inventory',document.querySelectorAll('.ni')[3])" });
  });
  getReminderRows().forEach(function(row) {
    if (row.days > 30) alerts.push({ type: 'Collections', text: row.name + ' has overdue payment of ₹' + row.balance.toFixed(0), meta: row.days + ' days since last entry', action: "goPage('reminders',document.querySelectorAll('.ni')[9])" });
  });
  getPurchases().forEach(function(p) {
    var due = (parseFloat(p.total) || 0) - (parseFloat(p.paid) || 0);
    if (due > 0) alerts.push({ type: 'Suppliers', text: p.supplierName + ' has unpaid purchase due of ₹' + due.toFixed(0), meta: 'Invoice ' + (p.invoiceNo || 'without invoice'), action: "goPage('suppliers',document.querySelectorAll('.ni')[4])" });
  });
  return alerts.slice(0, 12);
}

function renderNotifications(forceOpen) {
  var list = document.getElementById('notif-list');
  var badge = document.getElementById('tb-notif-badge');
  var pop = document.getElementById('notif-pop');
  if (!list || !badge || !pop) return;
  var alerts = getNotifications();
  badge.style.display = alerts.length ? 'flex' : 'none';
  badge.textContent = alerts.length > 9 ? '9+' : String(alerts.length);
  if (!alerts.length) {
    list.innerHTML = '<div class="notif-empty">NO NEW BUSINESS ALERTS</div>';
  } else {
    list.innerHTML = alerts.map(function(alert) {
      return '<div class="notif-item"><div class="notif-kicker">' + alert.type + '</div><div class="notif-text">' + alert.text + '</div><div class="notif-meta">' + alert.meta + '</div><div style="margin-top:10px;"><button class="btn btn-s btn-sm" onclick="' + alert.action + ';closeNotifications()">Open</button></div></div>';
    }).join('');
  }
  if (forceOpen) pop.classList.add('open');
}

function toggleNotifications() {
  var pop = document.getElementById('notif-pop');
  if (!pop) return;
  if (pop.classList.contains('open')) pop.classList.remove('open');
  else {
    renderNotifications(true);
  }
}

function closeNotifications() {
  var pop = document.getElementById('notif-pop');
  if (pop) pop.classList.remove('open');
}

getNotifications = function() {
  var alerts = [];
  getItems().forEach(function(item) {
    if (item.stock <= 0) alerts.push({ id: 'inv-out-' + item.name, type: 'Inventory', text: item.name + ' is out of stock', meta: 'Restock immediately', action: "goPage('inventory',document.querySelectorAll('.ni')[3])", persistent: true });
    else if (item.stock <= item.minStock) alerts.push({ id: 'inv-low-' + item.name, type: 'Inventory', text: item.name + ' is running low at ' + item.stock + ' ' + item.unit, meta: 'Min stock ' + item.minStock, action: "goPage('inventory',document.querySelectorAll('.ni')[3])", persistent: true });
  });
  getReminderRows().forEach(function(row) {
    if (row.days > 30) alerts.push({ id: 'collection-' + row.id, type: 'Collections', text: row.name + ' has overdue payment of Rs. ' + row.balance.toFixed(0), meta: row.days + ' days since last entry', action: "goPage('reminders',document.querySelectorAll('.ni')[9])", persistent: true });
  });
  getPurchases().forEach(function(p) {
    var due = (parseFloat(p.total) || 0) - (parseFloat(p.paid) || 0);
    if (due > 0) alerts.push({ id: 'supplier-' + p.id, type: 'Suppliers', text: p.supplierName + ' has unpaid purchase due of Rs. ' + due.toFixed(0), meta: 'Invoice ' + (p.invoiceNo || 'without invoice'), action: "goPage('suppliers',document.querySelectorAll('.ni')[4])", persistent: true });
  });
  return alerts.slice(0, 12).concat(getStoredNotifications()).slice(0, 20);
};

renderNotifications = function(forceOpen) {
  var list = document.getElementById('notif-list');
  var badge = document.getElementById('tb-notif-badge');
  var pop = document.getElementById('notif-pop');
  if (!list || !badge || !pop) return;
  var alerts = getNotifications();
  var unreadCount = alerts.filter(function(alert) { return alert.persistent || alert.unread !== false; }).length;
  badge.style.display = unreadCount ? 'flex' : 'none';
  badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
  if (!alerts.length) {
    list.innerHTML = '<div class="notif-empty">NO NEW BUSINESS ALERTS</div>';
  } else {
    list.innerHTML = alerts.map(function(alert) {
      var unreadChip = alert.persistent || alert.unread !== false ? '<span style="margin-left:8px;padding:2px 6px;border-radius:999px;background:var(--ag);color:var(--accent);font-size:9px;font-family:monospace;">NEW</span>' : '';
      var actionBtn = alert.action ? '<div style="margin-top:10px;"><button class="btn btn-s btn-sm" onclick="' + alert.action + ';closeNotifications()">Open</button></div>' : '';
      return '<div class="notif-item"><div class="notif-kicker">' + alert.type + unreadChip + '</div><div class="notif-text">' + alert.text + '</div><div class="notif-meta">' + alert.meta + '</div>' + actionBtn + '</div>';
    }).join('');
  }
  if (forceOpen) pop.classList.add('open');
};

function refreshAlertsAndReminders() {
  renderNotifications(false);
  if (document.getElementById('page-reminders') && document.getElementById('page-reminders').classList.contains('active')) renderReminderPage();
}

var __updateDashBase = updateDash;
updateDash = function() {
  __updateDashBase();
  try {
    if (document.body && document.body.classList && document.body.classList.contains('perf-mode')) {
      if (window.__refreshAlertsTimer) clearTimeout(window.__refreshAlertsTimer);
      window.__refreshAlertsTimer = setTimeout(function() { refreshAlertsAndReminders(); window.__refreshAlertsTimer = null; }, 1200);
    } else {
      refreshAlertsAndReminders();
    }
  } catch (e) {
    refreshAlertsAndReminders();
  }
};

var __renderInventoryBase = renderInventory;
renderInventory = function() {
  __renderInventoryBase();
  // When in perf-mode, defer alert refresh to avoid blocking UI
  try {
    if (document.body && document.body.classList && document.body.classList.contains('perf-mode')) {
      if (window.__refreshAlertsTimer) clearTimeout(window.__refreshAlertsTimer);
      window.__refreshAlertsTimer = setTimeout(function() { refreshAlertsAndReminders(); window.__refreshAlertsTimer = null; }, 1200);
    } else {
      refreshAlertsAndReminders();
    }
  } catch (e) {
    refreshAlertsAndReminders();
  }
};

var __renderKCustsBase = renderKCusts;
renderKCusts = function() {
  __renderKCustsBase();
  try {
    if (document.body && document.body.classList && document.body.classList.contains('perf-mode')) {
      if (window.__refreshAlertsTimer) clearTimeout(window.__refreshAlertsTimer);
      window.__refreshAlertsTimer = setTimeout(function() { refreshAlertsAndReminders(); window.__refreshAlertsTimer = null; }, 1200);
    } else {
      refreshAlertsAndReminders();
    }
  } catch (e) {
    refreshAlertsAndReminders();
  }
};

var __renderKCreditorsBase = renderKCreditors;
renderKCreditors = function() {
  __renderKCreditorsBase();
  try {
    if (document.body && document.body.classList && document.body.classList.contains('perf-mode')) {
      if (window.__refreshAlertsTimer) clearTimeout(window.__refreshAlertsTimer);
      window.__refreshAlertsTimer = setTimeout(function() { refreshAlertsAndReminders(); window.__refreshAlertsTimer = null; }, 1200);
    } else {
      refreshAlertsAndReminders();
    }
  } catch (e) {
    refreshAlertsAndReminders();
  }
};

var __initSuppliersBase = initSuppliers;
initSuppliers = function() {
  __initSuppliersBase();
  try {
    if (document.body && document.body.classList && document.body.classList.contains('perf-mode')) {
      if (window.__refreshAlertsTimer) clearTimeout(window.__refreshAlertsTimer);
      window.__refreshAlertsTimer = setTimeout(function() { refreshAlertsAndReminders(); window.__refreshAlertsTimer = null; }, 1200);
    } else {
      refreshAlertsAndReminders();
    }
  } catch (e) {
    refreshAlertsAndReminders();
  }
};
