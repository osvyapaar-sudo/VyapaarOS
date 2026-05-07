// ── MODAL ──
function renderReminderPage() {
  var cardsList = document.getElementById('rem-cards-list');
  if (!cardsList) {
    setTimeout(renderReminderPage, 100);
    return;
  }
  var sourceRows = getReminderRows();
  var rows = sourceRows.slice();
  var searchEl = document.getElementById('rem-srch');
  var filterEl = document.getElementById('rem-flt');
  var q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
  var flt = filterEl ? (filterEl.value || 'all') : 'all';
  if (q) {
    rows = rows.filter(function(r) {
      return String(r.name || '').toLowerCase().indexOf(q) >= 0 || String(r.phone || '').indexOf(q) >= 0;
    });
  }
  if (flt === 'overdue') rows = rows.filter(function(r) { return r.days > 30; });
  if (flt === 'week') rows = rows.filter(function(r) { return r.days > 7 && r.days <= 30; });
  if (flt === 'fresh') rows = rows.filter(function(r) { return r.days <= 7; });
  if (flt === 'nophone') rows = rows.filter(function(r) { return !r.hasPhone; });

  var totalEl = document.getElementById('rem-total');
  var overdueEl = document.getElementById('rem-overdue');
  var amountEl = document.getElementById('rem-amount');
  var nophoneEl = document.getElementById('rem-nophone');
  var countBadge = document.getElementById('rem-count-badge');
  if (totalEl) totalEl.textContent = sourceRows.length;
  if (overdueEl) overdueEl.textContent = sourceRows.filter(function(r) { return r.days > 30; }).length;
  if (amountEl) amountEl.textContent = 'Rs. ' + sourceRows.reduce(function(sum, r) { return sum + (Number(r.balance) || 0); }, 0).toFixed(0);
  if (nophoneEl) nophoneEl.textContent = sourceRows.filter(function(r) { return !r.hasPhone; }).length;
  if (countBadge) countBadge.textContent = rows.length + ' accounts';

  if (!rows.length) {
    cardsList.innerHTML = '<div class="rem-empty"><div class="rem-empty-ico">Pending</div><div class="rem-empty-title">' + (q || flt !== 'all' ? 'No debtors match this filter' : 'No outstanding debtors right now') + '</div><div class="rem-empty-sub">Use search or filter to narrow the reminder desk, or add khata activity to see debtors here.</div></div>';
  } else {
    cardsList.innerHTML = rows.map(function(r) {
      var urgencyClass = r.days > 30 ? 'tc' : r.days > 7 ? 'tn' : 'tg';
      var urgencyLabel = r.days > 30 ? 'Overdue' : r.days > 7 ? 'Follow-up' : 'Fresh';
      var urgencyColor = r.days > 30 ? 'var(--red)' : r.days > 7 ? 'var(--y)' : 'var(--accent)';
      var initials = String(r.name || 'C').split(' ').map(function(w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase();
      var phoneLabel = r.phone ? escapeHtml(r.phone) : '<span style="color:var(--red)">No phone</span>';
      var actions = '';
      if (r.hasPhone) actions += '<button class="btn btn-wa btn-sm" onclick="sendReminderById(' + r.id + ')">WhatsApp Reminder</button>';
      else actions += '<button class="btn btn-s btn-sm" disabled title="No phone number">No Phone</button>';
      actions += '<button class="btn btn-s btn-sm" onclick="goPage(\'khata\',document.querySelectorAll(\'.ni\')[2]);setTimeout(function(){openLedger(' + r.id + ');},90)">View Ledger</button>';
      actions += '<button class="btn btn-p btn-sm" onclick="goPage(\'khata\',document.querySelectorAll(\'.ni\')[2]);setTimeout(function(){openLedger(' + r.id + ');setTimeout(function(){openEntryMod(\'debit\');},90);},90)">Record Payment</button>';
      return '<div class="rem-card" style="border-left-color:' + urgencyColor + ';">' +
        '<div class="rem-card-top">' +
          '<div class="rem-card-av">' + escapeHtml(initials) + '</div>' +
          '<div class="rem-card-main">' +
            '<div class="rem-card-name">' + escapeHtml(r.name) + '</div>' +
            '<div class="rem-card-meta">' + phoneLabel + ' ? Last entry: ' + escapeHtml(r.lastDate || '?') + '</div>' +
          '</div>' +
          '<div class="rem-card-side">' +
            '<div class="rem-card-balance">Rs. ' + Number(r.balance || 0).toFixed(0) + '</div>' +
            '<div class="rem-card-tags"><span class="tag ' + urgencyClass + '">' + urgencyLabel + '</span><span class="rem-days">' + r.days + 'd</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="rem-card-actions">' + actions + '</div>' +
      '</div>';
    }).join('');
  }

  var priority = document.getElementById('rem-priority');
  if (!priority) return;
  if (!sourceRows.length) {
    priority.innerHTML = '<div class="mini-note">No pending collections</div>';
    return;
  }
  var topRows = sourceRows.slice().sort(function(a, b) { return b.balance - a.balance; }).slice(0, 8);
  var maxBal = topRows[0] ? topRows[0].balance : 1;
  priority.innerHTML = topRows.map(function(r) {
    var pct = Math.max(8, (r.balance / maxBal) * 100);
    var urgencyColor = r.days > 30 ? 'var(--red)' : r.days > 7 ? 'var(--y)' : 'var(--accent)';
    return '<div class="cat-row">' +
      '<div class="cat-name"><span>' + escapeHtml(r.name) + '</span></div>' +
      '<div style="text-align:right;min-width:92px;"><div style="font-family:DM Mono,monospace;font-weight:700;color:var(--red)">Rs. ' + Number(r.balance || 0).toFixed(0) + '</div><div style="font-size:10px;color:var(--muted);">' + r.days + ' days</div></div>' +
      '</div>' +
      '<div class="bar-track" style="margin-top:6px;"><div class="bar-fill" style="width:' + pct + '%;background:' + urgencyColor + ';"></div></div>';
  }).join('');
}

function hasVisibleLockScreen() {
  var ls = document.getElementById('lock-screen');
  return !!(ls && ls.classList.contains('visible') && ls.style.display !== 'none');
}

function syncLockEnabledFlag(enabled) {
  if (enabled) localStorage.setItem('vos-lock-enabled', '1');
  else localStorage.removeItem('vos-lock-enabled');
}

function shouldDeferBootLoadingToLogin() {
  return sessionStorage.getItem('vos-unlocked') !== '1';
}

function setAppShellHidden(hidden) {
  document.body.classList.toggle('app-shell-hidden', !!hidden);
}

function sanitizeInteractionLayers() {
  if (window.innerWidth > 760) document.body.classList.remove('sidebar-open');
  document.querySelectorAll('.idd.open').forEach(function(dropdown) {
    dropdown.classList.remove('open');
  });
  var notifPop = document.getElementById('notif-pop');
  if (notifPop) notifPop.classList.remove('open');
  if (!hasVisibleLockScreen()) {
    var successOverlay = document.getElementById('ls-success');
    if (successOverlay) successOverlay.classList.remove('show');
  }
}

function forceUiRecovery(options) {
  options = options || {};
  document.body.classList.remove('sidebar-open');
  document.querySelectorAll('.mo.open').forEach(function(modal) {
    modal.classList.remove('open');
  });
  document.querySelectorAll('.idd.open').forEach(function(dropdown) {
    dropdown.classList.remove('open');
  });
  var notifPop = document.getElementById('notif-pop');
  if (notifPop) notifPop.classList.remove('open');
  closeShortcuts();
  sanitizeInteractionLayers();
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  if (!options.silent) toast('UI reset complete');
  return true;
}

window.forceUiRecovery = forceUiRecovery;

function openMod(id) {
  sanitizeInteractionLayers();
  if (typeof closeShortcuts === 'function') closeShortcuts();
  document.querySelectorAll('.mo.open').forEach(function(openModal) {
    if (openModal && openModal.id !== id) openModal.classList.remove('open');
  });
  document.querySelectorAll('.idd.open').forEach(function(dropdown) {
    dropdown.classList.remove('open');
  });
  var modal = document.getElementById(id);
  if (modal) modal.classList.add('open');
}
function closeMod(id) {
  var modal = document.getElementById(id);
  if (modal) modal.classList.remove('open');
  sanitizeInteractionLayers();
}

function persistLiveSettingsDraft() {
  var ids = ['s-name','s-phone','s-email','s-addr','s-city','s-pin','s-gstin','s-foot','s-upi'];
  var draft = {};
  var hasData = false;
  ids.forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;
    draft[id] = el.value;
    if (String(el.value || '').trim() !== '') hasData = true;
  });
  if (hasData) localStorage.setItem('vos-settings-draft', JSON.stringify(draft));
}

function persistLiveQuotationDraft() {
  var draft = {
    customer: {
      name: document.getElementById('q-cn') ? document.getElementById('q-cn').value : '',
      phone: document.getElementById('q-cp') ? document.getElementById('q-cp').value : '',
      addr: document.getElementById('q-addr') ? document.getElementById('q-addr').value : '',
      gstin: document.getElementById('q-gstin') ? document.getElementById('q-gstin').value : ''
    },
    note: document.getElementById('q-note') ? document.getElementById('q-note').value : '',
    discount: document.getElementById('q-disc') ? document.getElementById('q-disc').value : '',
    search: document.getElementById('q-srch') ? document.getElementById('q-srch').value : '',
    rate: document.getElementById('q-rate') ? document.getElementById('q-rate').value : '',
    items: Array.isArray(quoteItems) ? quoteItems.slice() : [],
    ts: Date.now()
  };
  if (draft.items.length || draft.customer.name || draft.note || draft.search) {
    localStorage.setItem('vos-quotation-draft', JSON.stringify(draft));
  }
}

function persistLiveAppSnapshot() {
  var activePage = document.querySelector('.page.active');
  var snapshot = {
    ts: Date.now(),
    activePage: activePage ? activePage.id : '',
    bills: DB.bills().length,
    items: DB.items().length,
    customers: DB.custs().length,
    expenses: DB.expenses().length,
    quotations: DB.quotations().length,
    suppliers: DB.suppliers().length,
    staff: DB.staff().length
  };
  localStorage.setItem('vos-live-snapshot', JSON.stringify(snapshot));
}

function autoSaveAndRefresh() {
  try {
    persistLiveSettingsDraft();
    persistLiveQuotationDraft();
    persistLiveAppSnapshot();
    syncSystemContext({ silent: true });
    if (typeof recalc === 'function' && document.getElementById('page-billing')) recalc();
    if (typeof recalcQuote === 'function' && document.getElementById('page-quotation')) recalcQuote();
    renderNotifications(false);
  } catch (e) {}
}

var __vosDataRefreshTimer = null;
var __vosPendingRefresh = {};
var __vosDbSetBase = DB.set;

function runAppRefreshTask(name) {
  try {
    if (name === 'dashboard' && typeof updateDash === 'function' && document.getElementById('d-sales')) updateDash();
    if (name === 'reports' && typeof initReports === 'function' && document.getElementById('gstr-chart') && document.getElementById('pnl-chart')) initReports();
    if (name === 'registers' && typeof renderRegistersHub === 'function' && document.getElementById('reg-month-grid')) renderRegistersHub();
    if (name === 'items' && typeof renderItems === 'function' && document.getElementById('im-body')) renderItems();
    if (name === 'inventory' && typeof renderInventory === 'function' && document.getElementById('inv-body')) renderInventory();
    if (name === 'history' && typeof renderHist === 'function' && document.getElementById('h-body')) renderHist();
    if (name === 'khata-debtors' && typeof renderKCusts === 'function' && document.getElementById('k-grid')) renderKCusts();
    if (name === 'khata-creditors' && typeof renderKCreditors === 'function' && document.getElementById('kcred-grid')) renderKCreditors();
    if (name === 'khata-summary' && typeof renderKSum === 'function' && document.getElementById('ks-body')) renderKSum();
    if (name === 'expenses-stats' && typeof renderExpenseStats === 'function' && document.getElementById('ex-month')) renderExpenseStats();
    if (name === 'expenses-list' && typeof renderExpenses === 'function' && document.getElementById('ex-body')) renderExpenses();
    if (name === 'expenses-daily' && typeof renderDailyExpenses === 'function' && document.getElementById('ex-day-body')) renderDailyExpenses();
    if (name === 'quotation-list' && typeof renderQuotations === 'function' && document.getElementById('qh-body')) renderQuotations();
    if (name === 'quotation-stats' && typeof renderQuotationStats === 'function' && document.getElementById('q-total')) renderQuotationStats();
    if (name === 'suppliers' && typeof renderSuppliers === 'function' && document.getElementById('sup-body')) renderSuppliers();
    if (name === 'purchases' && typeof renderPurchases === 'function' && document.getElementById('pur-body')) renderPurchases();
    if (name === 'staff-list' && typeof renderStaff === 'function' && document.getElementById('st-body-grid')) renderStaff();
    if (name === 'staff-attendance' && typeof renderAttendance === 'function' && document.getElementById('st-att-cards')) renderAttendance();
    if (name === 'staff-stats' && typeof renderStaffStats === 'function' && document.getElementById('st-count')) renderStaffStats();
    if (name === 'reminders' && typeof renderReminderPage === 'function' && document.getElementById('rem-cards-list')) renderReminderPage();
    if (name === 'notifications' && typeof renderNotifications === 'function') renderNotifications(false);
    if (name === 'snapshot') persistLiveAppSnapshot();
  } catch (e) {}
}

function flushQueuedAppRefresh() {
  var names = Object.keys(__vosPendingRefresh);
  __vosPendingRefresh = {};
  __vosDataRefreshTimer = null;
  names.forEach(runAppRefreshTask);
}

function queueAppRefresh(names) {
  (Array.isArray(names) ? names : [names]).forEach(function(name) {
    if (name) __vosPendingRefresh[name] = true;
  });
  if (__vosDataRefreshTimer) return;
  if (window.requestAnimationFrame) {
    __vosDataRefreshTimer = window.requestAnimationFrame(flushQueuedAppRefresh);
  } else {
    __vosDataRefreshTimer = setTimeout(flushQueuedAppRefresh, 40);
  }
}

function getRefreshTargetsForKey(key) {
  var common = ['dashboard', 'reports', 'registers', 'notifications', 'snapshot'];
  if (key === 'bills') return ['history', 'inventory', 'khata-debtors', 'khata-summary'].concat(common);
  if (key === 'items') return ['items', 'inventory'].concat(common);
  if (key === 'custs') return ['khata-debtors', 'khata-creditors', 'khata-summary', 'reminders'].concat(common);
  if (key === 'entries') return ['khata-debtors', 'khata-creditors', 'khata-summary', 'reminders'].concat(common);
  if (key === 'expenses') return ['expenses-stats', 'expenses-list', 'expenses-daily'].concat(common);
  if (key === 'quotations') return ['quotation-list', 'quotation-stats', 'notifications', 'snapshot'];
  if (key === 'suppliers') return ['suppliers', 'purchases', 'khata-creditors', 'khata-summary'].concat(common);
  if (key === 'purchases' || key === 'sup-payments') return ['suppliers', 'purchases', 'khata-creditors', 'khata-summary'].concat(common);
  if (key === 'staff' || key === 'attendance' || key === 'staff-advances') return ['staff-list', 'staff-attendance', 'staff-stats', 'notifications', 'snapshot'];
  if (key === 'settings') return ['dashboard', 'reports', 'registers', 'notifications', 'snapshot'];
  return ['notifications', 'snapshot'];
}

function scheduleWholeSoftwareRefresh(keys) {
  if (!keys) return queueAppRefresh(['dashboard', 'reports', 'registers', 'notifications', 'snapshot']);
  queueAppRefresh(keys);
}

DB.set = function(k, v) {
  __vosDbSetBase.call(DB, k, v);
  try {
    if (document && document.body && document.body.classList && document.body.classList.contains('perf-mode')) {
      // In perf-mode avoid triggering heavy UI refreshes; schedule only lightweight snapshot update
      queueAppRefresh(['snapshot']);
    } else {
      queueAppRefresh(getRefreshTargetsForKey(k));
    }
  } catch (e) {
    queueAppRefresh(getRefreshTargetsForKey(k));
  }
};

// ── TOAST ──
function toast(msg) {
  document.getElementById('toast-msg').textContent = msg;
  var t = document.getElementById('toast');
  t.classList.add('show');
  setTimeout(function() { t.classList.remove('show'); }, 3000);
  if (typeof pushNotification === 'function') {
    pushNotification({
      type: 'Activity',
      text: msg,
      meta: window.__vosSystemContext ? (window.__vosSystemContext.date + ' • ' + window.__vosSystemContext.time) : ''
    });
  }
}

function showSystemNudge(options) {
  options = options || {};
  var title = String(options.title || 'System Message');
  var message = String(options.message || '');
  var icon = String(options.icon || 'i');
  var duration = Math.max(1200, parseInt(options.duration, 10) || 3200);
  var tone = String(options.tone || 'info').toLowerCase();
  var toneClass = (tone === 'success' || tone === 'warn' || tone === 'error') ? tone : 'info';

  var host = document.getElementById('sys-nudge-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'sys-nudge-host';
    host.className = 'sys-nudge-host';
    host.innerHTML = '<div class="sys-nudge"><div class="sys-nudge-icon"></div><div class="sys-nudge-body"><div class="sys-nudge-title"></div><div class="sys-nudge-text"></div></div></div>';
    document.body.appendChild(host);
  }

  var card = host.querySelector('.sys-nudge');
  var iconEl = host.querySelector('.sys-nudge-icon');
  var titleEl = host.querySelector('.sys-nudge-title');
  var textEl = host.querySelector('.sys-nudge-text');
  if (!card || !iconEl || !titleEl || !textEl) return;

  card.classList.remove('info', 'success', 'warn', 'error');
  card.classList.add(toneClass);
  iconEl.textContent = icon;
  titleEl.textContent = title;
  textEl.textContent = message;
  host.classList.add('show');

  if (window.__vosSysNudgeTimer) clearTimeout(window.__vosSysNudgeTimer);
  window.__vosSysNudgeTimer = setTimeout(function() {
    host.classList.remove('show');
  }, duration);
}

var _expLineVals=[], _expLineCumul=[], _expLineDays=0;

function drawExpenseLine(monthExpenses) {
  var chart=setupChartCanvas(document.getElementById('ex-line'));
  if(!chart) return;
  var ctx=chart.ctx, w=chart.w, h=chart.h, theme=chartTheme();
  var now=new Date();
  var days=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
  _expLineDays=days;
  var daily={};
  monthExpenses.forEach(function(e){var d=parseInt((e.date||'').split('-')[2])||0; daily[d]=(daily[d]||0)+(parseFloat(e.amount)||0);});
  _expLineVals=[]; _expLineCumul=[]; var run=0;
  for(var day=1;day<=days;day++){run+=daily[day]||0; _expLineVals.push(daily[day]||0); _expLineCumul.push(run);}
  if(!_expLineVals.some(function(v){return v>0;})){
    drawChartEmpty('ex-line','Expense trend will appear here','Add expenses across the month to reveal movement');return;
  }
  var maxC=Math.max.apply(null,_expLineCumul.concat([1]))*1.15;
  var L=58,R=w-14,T=24,B=h-36,cW=R-L,cH=B-T;
  // grid
  for(var g=0;g<=4;g++){
    var gy=T+g*(cH/4);
    ctx.strokeStyle=theme.border;ctx.lineWidth=1;ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.moveTo(L,gy);ctx.lineTo(R,gy);ctx.stroke();ctx.setLineDash([]);
    var v=maxC-(maxC/4)*g;
    ctx.fillStyle=theme.muted;ctx.font='10px DM Mono,monospace';ctx.textAlign='right';
    ctx.fillText('₹'+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0)),L-4,gy+4);
  }
  var gap=cW/days;
  // daily bars
  _expLineVals.forEach(function(v,i){
    var x=L+i*gap+gap*0.2, bw=gap*0.55, bh=Math.max(2,(v/maxC)*cH*0.40), by=B-bh;
    roundRectPath(ctx,x,by,bw,bh,3);
    ctx.fillStyle='#ff9f43';ctx.globalAlpha=0.60;ctx.fill();ctx.globalAlpha=1;
  });
  // cumulative gradient area
  var grad=ctx.createLinearGradient(0,T,0,B);
  grad.addColorStop(0,'rgba(255,77,77,0.26)');grad.addColorStop(1,'rgba(255,77,77,0.00)');
  ctx.beginPath();
  _expLineCumul.forEach(function(v,i){var x=L+i*gap+gap*0.5,y=B-(v/maxC)*cH; i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
  ctx.lineTo(L+(days-1)*gap+gap*0.5,B);ctx.lineTo(L+gap*0.5,B);ctx.closePath();
  ctx.fillStyle=grad;ctx.fill();
  // cumulative line
  ctx.beginPath();
  _expLineCumul.forEach(function(v,i){var x=L+i*gap+gap*0.5,y=B-(v/maxC)*cH; i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
  ctx.strokeStyle='#ff4d4d';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke();
  // dots on non-zero days
  _expLineCumul.forEach(function(v,i){
    if(_expLineVals[i]===0) return;
    var x=L+i*gap+gap*0.5,y=B-(v/maxC)*cH;
    ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);
    ctx.fillStyle='#ff4d4d';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();
  });
  // x labels
  ctx.fillStyle=theme.muted;ctx.font='10px DM Mono,monospace';ctx.textAlign='center';
  [1,5,10,15,20,25,days].forEach(function(d){
    if(d<=days) ctx.fillText(d,L+(d-1)*gap+gap*0.5,h-8);
  });
  // tooltip
  setupTip('ex-line','ex-line-tip',function(i){
    if(i<0||i>=days) return '';
    return '<b>Day '+(i+1)+'</b><br>Daily: ₹'+(_expLineVals[i]||0).toFixed(0)+'<br>Cumul: ₹'+(_expLineCumul[i]||0).toFixed(0);
  }, days);
}

function drawExpenseDonut(catTotals) {
  var chart = setupChartCanvas(document.getElementById('ex-donut'));
  if (!chart) return;
  var ctx = chart.ctx, w = chart.w, h = chart.h;
  var theme = chartTheme();
  var keys = Object.keys(catTotals).filter(function(k) { return catTotals[k] > 0; }).sort(function(a, b) { return catTotals[b] - catTotals[a]; });
  var total = keys.reduce(function(s, k) { return s + catTotals[k]; }, 0);
  var cx = w / 2, cy = h / 2, radius = Math.min(76, Math.min(w, h) / 2 - 18), inner = radius - 24;
  var start = -Math.PI / 2;
  if (!keys.length) {
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = theme.text;
    ctx.font = '600 14px DM Sans';
    ctx.textAlign = 'center';
    ctx.fillText('No category data', cx, cy - 2);
    ctx.fillStyle = theme.muted;
    ctx.font = '12px DM Sans';
    ctx.fillText('Add expenses to view split', cx, cy + 18);
  } else {
    keys.forEach(function(k, idx) {
      var slice = (catTotals[k] / total) * Math.PI * 2;
      ctx.strokeStyle = expensePalette[idx % expensePalette.length];
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, radius, start, start + slice - 0.02);
      ctx.stroke();
      start += slice;
    });
    ctx.beginPath();
    ctx.fillStyle = document.body.getAttribute('data-theme') === 'light' ? '#ffffff' : '#0f0f0f';
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.text;
    ctx.font = '700 22px Syne';
    ctx.textAlign = 'center';
    ctx.fillText('Rs. ' + total.toFixed(0), cx, cy + 2);
    ctx.fillStyle = theme.muted;
    ctx.font = '11px DM Mono';
    ctx.fillText('THIS MONTH', cx, cy + 22);
  }
  var list = document.getElementById('ex-cat-list');
  if (!list) return;
  if (!keys.length) {
    list.innerHTML = '<div class="mini-note">Add expenses to see breakdown</div>';
    return;
  }
  list.innerHTML = keys.map(function(k, idx) {
    var pct = total ? (catTotals[k] / total) * 100 : 0;
    var color = expensePalette[idx % expensePalette.length];
    return '<div class="cat-row"><div class="cat-name"><span class="dot" style="background:' + color + '"></span><span>' + expCategoryLabel(k) + '</span></div><div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + color + '"></div></div><div style="font-family:DM Mono,monospace;color:var(--t2)">Rs. ' + catTotals[k].toFixed(0) + '</div></div>';
  }).join('');
  // Donut tooltip via mouse angle
  (function(){
    var canvas=document.getElementById('ex-donut'), tip=document.getElementById('ex-donut-tip');
    if(!canvas||!tip||!keys.length) return;
    var _cx=cx, _cy=cy, _r=radius, _inner=inner, _start=-Math.PI/2;
    var slices=keys.map(function(k,i){var sweep=(catTotals[k]/total)*Math.PI*2; var s={k:k,start:_start,end:_start+sweep,color:expensePalette[i%expensePalette.length],val:catTotals[k],pct:Math.round(catTotals[k]/total*100)}; _start+=sweep; return s;});
    canvas.onmousemove=function(e){
      var r=canvas.getBoundingClientRect(), mx=e.clientX-r.left, my=e.clientY-r.top;
      var dx=mx-_cx, dy=my-_cy, dist=Math.sqrt(dx*dx+dy*dy);
      if(dist<_inner||dist>_r){tip.classList.remove('vis');return;}
      var angle=Math.atan2(dy,dx)+Math.PI/2; if(angle<0) angle+=Math.PI*2;
      var found=null;
      slices.forEach(function(s){var a=s.start+Math.PI/2; if(a<0)a+=Math.PI*2; var b=s.end+Math.PI/2; if(b<0)b+=Math.PI*2; if(b<a){if(angle>=a||angle<=b)found=s;}else{if(angle>=a&&angle<=b)found=s;}});
      if(!found){tip.classList.remove('vis');return;}
      tip.innerHTML='<b>'+expCategoryLabel(found.k)+'</b><br>₹'+found.val.toFixed(0)+' ('+found.pct+'%)';
      tip.classList.add('vis');
      tip.style.left=Math.min(mx+12,r.width-tip.offsetWidth-6)+'px';
      tip.style.top=Math.max(4,my-tip.offsetHeight-8)+'px';
    };
    canvas.onmouseleave=function(){tip.classList.remove('vis');};
  })();
}

function drawSimpleBars(canvasId, series, colors) {
  var chart = setupChartCanvas(document.getElementById(canvasId));
  if (!chart) return;
  var ctx = chart.ctx, w = chart.w, h = chart.h;
  var theme = chartTheme();
  if (!series || !series.length || !series.some(function(item) { return item.value > 0; })) {
    drawChartEmpty(canvasId, 'Chart will appear once data is available', 'Try another month or add more records');
    return;
  }
  var max = Math.max.apply(null, series.map(function(item) { return item.value; }).concat([1]));
  var left = 46, right = w - 18, top = 16, bottom = h - 34;
  var chartW = right - left, chartH = bottom - top;
  var gap = chartW / Math.max(1, series.length);
  var barW = Math.min(74, gap * 0.64);
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.font = '11px DM Sans';
  ctx.fillStyle = theme.muted;
  for (var gy = 0; gy <= 4; gy++) {
    var y = top + gy * (chartH / 4);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillText('Rs. ' + Math.round(max - ((max / 4) * gy)), 4, y + 4);
  }
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();
  series.forEach(function(item, idx) {
    var x = left + (idx * gap) + ((gap - barW) / 2);
    var barH = Math.max(4, (item.value / max) * (chartH - 8));
    var y = bottom - barH;
    roundRectPath(ctx, x, y, barW, barH, 10);
    ctx.fillStyle = colors[idx % colors.length];
    ctx.fill();
    ctx.fillStyle = theme.text;
    ctx.font = '600 11px DM Sans';
    ctx.textAlign = 'center';
    ctx.fillText('Rs. ' + item.value.toFixed(0), x + (barW / 2), Math.max(14, y - 10));
    ctx.fillStyle = theme.muted;
    ctx.font = '11px DM Sans';
    ctx.fillText(item.label, x + (barW / 2), h - 10);
  });
}

function drawComparisonBars(canvasId, labels, seriesA, seriesB, colorA, colorB, labelA, labelB) {
  var chart = setupChartCanvas(document.getElementById(canvasId));
  if (!chart) return;
  var ctx = chart.ctx, w = chart.w, h = chart.h;
  var theme = chartTheme();
  if (!labels.length) {
    drawChartEmpty(canvasId, 'No chart data for this period', 'Add more business activity to populate the comparison');
    return;
  }
  var max = Math.max.apply(null, seriesA.concat(seriesB).concat([1]));
  var left = 52, right = w - 18, top = 18, bottom = h - 34;
  var chartW = right - left, chartH = bottom - top;
  var gap = chartW / Math.max(1, labels.length);
  var barW = Math.min(24, gap * 0.24);
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.font = '11px DM Sans';
  ctx.fillStyle = theme.muted;
  for (var gy = 0; gy <= 4; gy++) {
    var y = top + gy * (chartH / 4);
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillText('Rs. ' + Math.round(max - ((max / 4) * gy)), 6, y + 4);
  }
  labels.forEach(function(label, idx) {
    var baseX = left + (idx * gap) + (gap / 2);
    var vals = [seriesA[idx] || 0, seriesB[idx] || 0];
    var cols = [colorA, colorB];
    vals.forEach(function(value, vi) {
      var x = baseX + (vi === 0 ? -barW - 3 : 3);
      var barH = Math.max(4, (value / max) * (chartH - 10));
      var y = bottom - barH;
      roundRectPath(ctx, x, y, barW, barH, 8);
      ctx.fillStyle = cols[vi];
      ctx.fill();
    });
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'center';
    ctx.fillText(label, baseX, h - 10);
  });
  ctx.fillStyle = theme.muted;
  ctx.textAlign = 'left';
  ctx.fillRect(left, 6, 10, 10);
  ctx.fillStyle = colorA;
  ctx.fillRect(left, 6, 10, 10);
  ctx.fillStyle = theme.text;
  ctx.fillText(labelA, left + 16, 15);
  ctx.fillStyle = colorB;
  ctx.fillRect(left + 94, 6, 10, 10);
  ctx.fillStyle = theme.text;
  ctx.fillText(labelB, left + 110, 15);
}

function drawSignedBars(canvasId, series, colors) {
  var chart = setupChartCanvas(document.getElementById(canvasId));
  if (!chart) return;
  var ctx = chart.ctx, w = chart.w, h = chart.h;
  var theme = chartTheme();
  if (!series.length || !series.some(function(item) { return item.value !== 0; })) {
    drawChartEmpty(canvasId, 'No data for selected month', 'Sales and expenses will appear here once recorded');
    return;
  }
  var maxAbs = Math.max.apply(null, series.map(function(item) { return Math.abs(item.value); }).concat([1]));
  var left = 52, right = w - 18, top = 18, bottom = h - 34;
  var zeroY = top + ((bottom - top) * 0.55);
  var chartW = right - left;
  var topSpan = zeroY - top;
  var bottomSpan = bottom - zeroY;
  var gap = chartW / Math.max(1, series.length);
  var barW = Math.min(58, gap * 0.58);
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, zeroY);
  ctx.lineTo(right, zeroY);
  ctx.stroke();
  ctx.font = '11px DM Sans';
  ctx.fillStyle = theme.muted;
  series.forEach(function(item, idx) {
    var x = left + (idx * gap) + ((gap - barW) / 2);
    var positive = item.value >= 0;
    var barH = Math.max(4, (Math.abs(item.value) / maxAbs) * (positive ? topSpan - 10 : bottomSpan - 10));
    var y = positive ? zeroY - barH : zeroY;
    roundRectPath(ctx, x, y, barW, barH, 10);
    ctx.fillStyle = colors[idx % colors.length];
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.text;
    ctx.font = '600 11px DM Sans';
    ctx.fillText((item.value < 0 ? '-Rs. ' : 'Rs. ') + Math.abs(item.value).toFixed(0), x + (barW / 2), positive ? Math.max(14, y - 10) : y + barH + 16);
    ctx.fillStyle = theme.muted;
    ctx.font = '11px DM Sans';
    ctx.fillText(item.label, x + (barW / 2), h - 10);
  });
}

var _dSalesLabels=[], _dSalesA=[], _dSalesB=[], _dPaySeries=[];

function setupTip(canvasId, tipId, getFn, nCols) {
  var canvas=document.getElementById(canvasId), tip=document.getElementById(tipId);
  if(!canvas||!tip) return;
  canvas.onmousemove=function(e){
    var r=canvas.getBoundingClientRect(), mx=e.clientX-r.left;
    var left=58, right=r.width-16, n=nCols||1;
    var idx=Math.floor((mx-left)/((right-left)/Math.max(1,n)));
    if(idx<0||idx>=n){tip.classList.remove('vis');return;}
    var html=getFn(idx);
    if(!html){tip.classList.remove('vis');return;}
    tip.innerHTML=html; tip.classList.add('vis');
    tip.style.left=Math.min(mx+14,r.width-tip.offsetWidth-6)+'px';
    tip.style.top=Math.max(4,(e.clientY-r.top)-tip.offsetHeight-10)+'px';
  };
  canvas.onmouseleave=function(){tip.classList.remove('vis');};
}

function drawPremiumSales(canvasId, labels, sA, sB) {
  var chart=setupChartCanvas(document.getElementById(canvasId));
  if(!chart) return;
  var ctx=chart.ctx, w=chart.w, h=chart.h, theme=chartTheme();
  if(!labels.length){drawChartEmpty(canvasId,'No data yet','Bills will appear here as you add them');return;}
  var max=Math.max.apply(null,sA.concat(sB).concat([1]))*1.15;
  var L=58,R=w-14,T=26,B=h-36,cW=R-L,cH=B-T,n=labels.length,gap=cW/n;
  // grid
  for(var g=0;g<=4;g++){
    var gy=T+g*(cH/4);
    ctx.strokeStyle=theme.border; ctx.lineWidth=1; ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.moveTo(L,gy);ctx.lineTo(R,gy);ctx.stroke();ctx.setLineDash([]);
    var v=max-(max/4)*g;
    ctx.fillStyle=theme.muted;ctx.font='10px DM Mono,monospace';ctx.textAlign='right';
    ctx.fillText('₹'+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0)),L-4,gy+4);
  }
  // expense bars
  sB.forEach(function(v,i){
    var x=L+i*gap+gap*0.32, bw=gap*0.32, bh=Math.max(2,(v/max)*cH), by=B-bh;
    roundRectPath(ctx,x,by,bw,bh,4);
    ctx.fillStyle='#ff9f43'; ctx.globalAlpha=0.55; ctx.fill(); ctx.globalAlpha=1;
  });
  // sales gradient fill
  var grad=ctx.createLinearGradient(0,T,0,B);
  grad.addColorStop(0,'rgba(22,150,210,0.28)'); grad.addColorStop(1,'rgba(22,150,210,0.00)');
  ctx.beginPath();
  sA.forEach(function(v,i){var x=L+i*gap+gap*0.5,y=B-(v/max)*cH; i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
  ctx.lineTo(L+(n-1)*gap+gap*0.5,B); ctx.lineTo(L+gap*0.5,B); ctx.closePath();
  ctx.fillStyle=grad; ctx.fill();
  // sales line
  ctx.beginPath();
  sA.forEach(function(v,i){var x=L+i*gap+gap*0.5,y=B-(v/max)*cH; i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
  ctx.strokeStyle='#1696d2'; ctx.lineWidth=2.5; ctx.lineJoin='round'; ctx.stroke();
  // dots
  sA.forEach(function(v,i){
    var x=L+i*gap+gap*0.5, y=B-(v/max)*cH;
    ctx.beginPath();ctx.arc(x,y,v>0?4:2.5,0,Math.PI*2);
    ctx.fillStyle=v>0?'#1696d2':theme.border; ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();
  });
  // x labels — every 2nd
  ctx.fillStyle=theme.muted;ctx.font='10px DM Mono,monospace';ctx.textAlign='center';
  labels.forEach(function(lbl,i){if(i%2===0)ctx.fillText(lbl,L+i*gap+gap*0.5,h-8);});
}

function drawPremiumMix(canvasId, series) {
  var chart=setupChartCanvas(document.getElementById(canvasId));
  if(!chart) return;
  var ctx=chart.ctx, w=chart.w, h=chart.h, theme=chartTheme();
  if(!series.length||!series.some(function(s){return s.value>0;})){
    drawChartEmpty(canvasId,'Add business data','Bills and expenses will appear here');return;
  }
  var max=Math.max.apply(null,series.map(function(s){return s.value;}).concat([1]))*1.18;
  var L=58,R=w-14,T=20,B=h-36,cW=R-L,cH=B-T,n=series.length,gap=cW/n,bW=Math.min(56,gap*0.55);
  for(var g=0;g<=4;g++){
    var gy=T+g*(cH/4);
    ctx.strokeStyle=theme.border;ctx.lineWidth=1;ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.moveTo(L,gy);ctx.lineTo(R,gy);ctx.stroke();ctx.setLineDash([]);
    var v=max-(max/4)*g;
    ctx.fillStyle=theme.muted;ctx.font='10px DM Mono,monospace';ctx.textAlign='right';
    ctx.fillText('₹'+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0)),L-4,gy+4);
  }
  series.forEach(function(item,idx){
    var x=L+idx*gap+(gap-bW)/2, bh=Math.max(4,(item.value/max)*(cH-8)), by=B-bh;
    var bg=ctx.createLinearGradient(0,by,0,B);
    bg.addColorStop(0,item.color); bg.addColorStop(1,item.color+'88');
    roundRectPath(ctx,x,by,bW,bh,8); ctx.fillStyle=bg; ctx.fill();
    ctx.fillStyle=theme.text;ctx.font='600 11px DM Sans,sans-serif';ctx.textAlign='center';
    ctx.fillText('₹'+(item.value>=1000?(item.value/1000).toFixed(1)+'k':item.value.toFixed(0)),x+bW/2,Math.max(16,by-7));
    ctx.fillStyle=theme.muted;ctx.font='10px DM Mono,monospace';
    ctx.fillText(item.label,x+bW/2,h-8);
  });
}

function drawPaymentMixDonut(canvasId, series) {
  var canvas = document.getElementById(canvasId);
  var chart = setupChartCanvas(canvas);
  if (!chart) return;
  var ctx = chart.ctx, w = chart.w, h = chart.h, theme = chartTheme();
  var filtered = (series || []).filter(function(item) { return (Number(item.value) || 0) > 0; });
  var total = filtered.reduce(function(sum, item) { return sum + (Number(item.value) || 0); }, 0);
  if (!total) {
    drawChartEmpty(canvasId, 'No payment split yet', 'Cash / credit / UPI split will appear here');
    if (canvas) canvas._pieMeta = null;
    return;
  }
  var cx = w * 0.5;
  var cy = h * 0.5;
  var outerR = Math.min(w, h) * 0.36;
  var innerR = outerR * 0.56;
  var ringR = (outerR + innerR) / 2;
  var ringW = outerR - innerR;
  var start = -Math.PI / 2;
  var gap = 0.02;
  var arcs = [];
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = ringW;
  ctx.lineCap = 'round';
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();
  filtered.forEach(function(item) {
    var value = Number(item.value) || 0;
    var slice = (value / total) * Math.PI * 2;
    var end = start + slice;
    var segStart = start + Math.min(gap / 2, slice * 0.2);
    var segEnd = end - Math.min(gap / 2, slice * 0.2);
    if (segEnd <= segStart) { segStart = start; segEnd = end; }
    var normStart = segStart % (Math.PI * 2);
    if (normStart < 0) normStart += Math.PI * 2;
    var normEnd = segEnd % (Math.PI * 2);
    if (normEnd < 0) normEnd += Math.PI * 2;

    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = ringW + 6;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.28;
    ctx.shadowBlur = 18;
    ctx.shadowColor = item.color;
    ctx.arc(cx, cy, ringR, segStart, segEnd);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = ringW;
    ctx.lineCap = 'round';
    ctx.arc(cx, cy, ringR, segStart, segEnd);
    ctx.stroke();
    arcs.push({
      label: item.label,
      value: value,
      share: (value / total) * 100,
      start: normStart,
      end: normEnd
    });
    start = end;
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.muted;
  ctx.font = '10px DM Mono,monospace';
  ctx.fillText('PAYMENT MIX', cx, cy - 4);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '700 16px DM Sans,sans-serif';
  ctx.fillText('Rs.' + total.toFixed(0), cx, cy + 18);
  canvas._pieMeta = {
    cx: cx,
    cy: cy,
    innerR: innerR,
    outerR: outerR,
    arcs: arcs
  };
}

function setupPaymentMixTip(canvasId, tipId) {
  var canvas = document.getElementById(canvasId);
  var tip = document.getElementById(tipId);
  if (!canvas || !tip) return;
  canvas.onmousemove = function(e) {
    var meta = canvas._pieMeta;
    if (!meta || !meta.arcs || !meta.arcs.length) { tip.classList.remove('vis'); return; }
    var r = canvas.getBoundingClientRect();
    var mx = e.clientX - r.left;
    var my = e.clientY - r.top;
    var dx = mx - meta.cx;
    var dy = my - meta.cy;
    var dist = Math.sqrt((dx * dx) + (dy * dy));
    if (dist < meta.innerR || dist > meta.outerR) { tip.classList.remove('vis'); return; }
    var angle = Math.atan2(dy, dx);
    if (angle < 0) angle += Math.PI * 2;
    var hit = meta.arcs.find(function(arc) {
      if (arc.start <= arc.end) return angle >= arc.start && angle < arc.end;
      return angle >= arc.start || angle < arc.end;
    });
    if (!hit) { tip.classList.remove('vis'); return; }
    tip.innerHTML = '<b>' + hit.label + '</b><br>Rs.' + hit.value.toFixed(0) + '<br>' + hit.share.toFixed(1) + '%';
    tip.classList.add('vis');
    tip.style.left = Math.min(mx + 14, r.width - tip.offsetWidth - 6) + 'px';
    tip.style.top = Math.max(4, (my - tip.offsetHeight - 10)) + 'px';
  };
  canvas.onmouseleave = function() { tip.classList.remove('vis'); };
}

function drawDashboardOverview() {
  var bills=DB.bills(), expenses=DB.expenses(), today=new Date();
  _dSalesLabels=[]; _dSalesA=[]; _dSalesB=[];
  for(var i=13;i>=0;i--){
    var d=new Date(today); d.setDate(today.getDate()-i);
    var key=d.toISOString().slice(0,10);
    _dSalesLabels.push(d.toLocaleDateString('en-IN',{weekday:'short',day:'2-digit'}));
    _dSalesA.push(bills.filter(function(b){return b.date===key;}).reduce(function(s,b){return s+(parseFloat(b.total)||0);},0));
    _dSalesB.push(expenses.filter(function(e){return e.date===key;}).reduce(function(s,e){return s+(parseFloat(e.amount)||0);},0));
  }
  drawPremiumSales('dash-sales-chart',_dSalesLabels,_dSalesA,_dSalesB);
  setupTip('dash-sales-chart','dash-sales-tip',function(i){
    if(i<0||i>=_dSalesLabels.length) return '';
    return '<b>'+_dSalesLabels[i]+'</b><br>Sales: ₹'+_dSalesA[i].toFixed(0)+'<br>Expenses: ₹'+_dSalesB[i].toFixed(0);
  }, _dSalesLabels.length);

  var recv=0;
  DB.custs().forEach(function(cu){
    var bal=DB.entries().filter(function(e){return e.custId===cu.id;}).reduce(function(s,e){return e.type==='credit'?s+e.amount:s-e.amount;},0);
    if(bal>0) recv+=bal;
  });
  var wS=_dSalesA.reduce(function(a,b){return a+b;},0);
  var wE=_dSalesB.reduce(function(a,b){return a+b;},0);
  var bills14=bills.filter(function(b){return (today-new Date(b.date))<=14*86400000;}).length;
  var payTotals={cash:0,upi:0,card:0,credit:0,other:0};
  bills.forEach(function(b){
    var amt = parseFloat(b.total) || 0;
    var mode = String((b && b.paymode) || 'cash').toLowerCase();
    if (mode === 'cash' || mode === 'upi' || mode === 'card' || mode === 'credit') payTotals[mode] += amt;
    else payTotals.other += amt;
  });
  _dPaySeries=[
    {label:'Cash',value:payTotals.cash,color:'#00f0a8'},
    {label:'UPI',value:payTotals.upi,color:'#35c8ff'},
    {label:'Card',value:payTotals.card,color:'#4d9fff'},
    {label:'Credit',value:payTotals.credit,color:'#ffb347'},
    {label:'Other',value:payTotals.other,color:'#ff5f8f'}
  ];
  var payTotalAmount = _dPaySeries.reduce(function(sum, item){ return sum + (item.value || 0); }, 0);
  _dPaySeries.forEach(function(item){ item.share = payTotalAmount ? ((item.value / payTotalAmount) * 100) : 0; });
  drawPaymentMixDonut('dash-paytype-chart', _dPaySeries);
  setupPaymentMixTip('dash-paytype-chart', 'dash-paytype-tip');
  var topPayment = _dPaySeries.slice().sort(function(a,b){return b.value-a.value;})[0];

  var summary=document.getElementById('dash-summary');
  var topPayDot = (topPayment && topPayment.value > 0 ? topPayment.color : '#ffb347');
  if(summary) summary.innerHTML=
    '<div class="cat-row"><div class="cat-name"><span class="dot" style="background:#1696d2"></span>14-day sales</div><div class="mini-note">Revenue</div><div>₹'+wS.toFixed(0)+'</div></div>' +
    '<div class="cat-row"><div class="cat-name"><span class="dot" style="background:#ff9f43"></span>14-day expenses</div><div class="mini-note">Spend</div><div>₹'+wE.toFixed(0)+'</div></div>' +
    '<div class="cat-row"><div class="cat-name"><span class="dot" style="background:#00c2a8"></span>Outstanding dues</div><div class="mini-note">Receivable</div><div>₹'+recv.toFixed(0)+'</div></div>' +
    '<div class="cat-row"><div class="cat-name"><span class="dot" style="background:#8b7cff"></span>Bills (14 days)</div><div class="mini-note">Invoices</div><div>'+bills14+'</div></div>' +
    '<div class="cat-row"><div class="cat-name"><span class="dot" style="background:'+topPayDot+'"></span>Top payment mode</div><div class="mini-note">Current split</div><div>'+((topPayment&&topPayment.value>0)?(topPayment.label+' ('+topPayment.share.toFixed(0)+'%)'):'No sales yet')+'</div></div>';
}
function updateDash() {
  var bills = DB.bills();
  var today = new Date().toISOString().split('T')[0];
  var _todayBills = bills.filter(function(b){ return b.date===today; });
  var todaySales = _todayBills.reduce(function(s, b) { return s + (parseFloat(b.total) || 0); }, 0);
  document.getElementById('d-sales').textContent = '₹' + todaySales.toFixed(0);
  document.getElementById('d-bills').textContent = bills.length;

  var month = today.slice(0, 7);
  var monthExp = DB.expenses().filter(function(e) { return String(e.date || '').slice(0, 7) === month; }).reduce(function(s, e) { return s + (parseFloat(e.amount) || 0); }, 0);
  var expEl = document.getElementById('d-exp');
  var expSub = document.getElementById('d-exp-sub');
  if (expEl) expEl.textContent = '₹' + monthExp.toFixed(0);
  if (expSub) expSub.textContent = monthExp > 0 ? 'Spent in current month' : 'No expense this month';

  var _avg = _todayBills.length > 0 ? (todaySales/_todayBills.length) : 0;
  var _avgEl=document.getElementById('d-avgbill'), _avgSub=document.getElementById('d-avgbill-sub');
  if(_avgEl) _avgEl.textContent='₹'+_avg.toFixed(0);
  if(_avgSub) _avgSub.textContent=_todayBills.length>0?_todayBills.length+' bill'+(_todayBills.length!==1?'s':'')+' today':'No bills today';

  drawDashboardOverview();
  checkOnboardingCards();
}
function checkOnboardingCards(){
  var el=document.getElementById('onboarding-cards');
  if(!el) return;
  // Keep onboarding cards permanently visible on the dashboard.
  el.style.display = '';
}
var _rszTimer=null;
window.addEventListener('resize',function(){
  clearTimeout(_rszTimer);
  _rszTimer=setTimeout(function(){
    if (!window.__vosAppReady) return;
    var dp=document.getElementById('page-dashboard');
    if(dp&&dp.classList.contains('active')) drawDashboardOverview();
    var ep=document.getElementById('page-expenses');
    if(ep&&ep.classList.contains('active')) renderExpenseStats();
    var rp=document.getElementById('page-reports');
    if(rp&&rp.classList.contains('active')) initReports();
    var rg=document.getElementById('page-registers');
    if(rg&&rg.classList.contains('active')&&typeof renderRegistersHub==='function') renderRegistersHub();
  },220);
});
// ── INIT ──
function setAppLoadingState(isLoading, message) {
  var overlay = document.getElementById('app-loading');
  var card = document.getElementById('app-loading-card');
  var msg = document.getElementById('app-loading-msg');
  if (msg && message) msg.textContent = message;
  if (overlay) {
    overlay.style.display = isLoading ? 'flex' : 'none';
    if (hasVisibleLockScreen()) {
      overlay.style.background = 'transparent';
      overlay.style.backdropFilter = 'none';
    } else {
      overlay.style.background = 'rgba(8,12,20,0.92)';
      overlay.style.backdropFilter = 'blur(8px)';
    }
  }
  if (card) {
    if (hasVisibleLockScreen()) {
      card.style.background = 'var(--ls-card, rgba(255,255,255,0.06))';
      card.style.border = '1px solid var(--ls-card-bdr, rgba(255,255,255,0.12))';
      card.style.boxShadow = 'var(--ls-card-sh, 0 24px 80px rgba(0,0,0,0.35))';
      card.style.color = 'var(--ls-text, #f0f4ff)';
    } else {
      card.style.background = 'rgba(255,255,255,0.04)';
      card.style.border = '1px solid rgba(255,255,255,0.08)';
      card.style.boxShadow = '0 24px 80px rgba(0,0,0,0.35)';
      card.style.color = '#fff';
    }
  }
  document.body.classList.toggle('app-booting', !!isLoading);
}

window.__vosAppReady = false;

async function bootApplication() {
  var bootFailures = [];
  var bootTimedOut = false;
  var lockDeferredLoading = shouldDeferBootLoadingToLogin();
  setAppShellHidden(true);
  var bootTimeout = setTimeout(function() {
    if (window.__vosAppReady) return;
    bootTimedOut = true;
    bootFailures.push('boot-timeout');
    console.error('App bootstrap timed out');
    window.__vosAppReady = true;
    setAppShellHidden(false);
    setAppLoadingState(false);
    if (typeof toast === 'function') toast('Startup timed out. App opened in recovery mode.');
  }, 9000);
  window.__vosBootTimeout = bootTimeout;
  function bootStep(label, fn) {
    try {
      fn();
    } catch (error) {
      bootFailures.push(label);
      console.error('Boot step failed:', label, error);
    }
  }
  if (lockDeferredLoading) {
    setAppLoadingState(false);
    try {
      var startupStatus = securityBridge().getSecurityStatus ? await securityBridge().getSecurityStatus() : { hasPassword: false, username: '' };
      if (startupStatus && startupStatus.hasPassword) showLockScreen(startupStatus);
      else {
        syncLockEnabledFlag(false);
        setAppShellHidden(false);
        setAppLoadingState(true, 'Loading business data...');
      }
    } catch (error) {
      console.error('Early lock screen prepare failed', error);
      setAppShellHidden(false);
      setAppLoadingState(true, 'Loading business data...');
    }
  } else {
    setAppShellHidden(false);
    setAppLoadingState(true, 'Loading business data...');
  }
  try {
    await DB.ready();
  } catch (error) {
    bootFailures.push('database');
    console.error('DB bootstrap failed', error);
  }
  bootStep('theme', function() { initTheme(); });
  bootStep('mount-business-pages', function() { mountBusinessPages(); });
  // Note: initReports() is called from mountBusinessPages, no need to call again here
  bootStep('reminder-page', function() { mountReminderPage(); });
  bootStep('khata-layout', function() { ensureKhataLayout(); });
  bootStep('topbar-notifications', function() { ensureTopbarNotifications(); });
  bootStep('business-modals', function() { ensureBusinessModals(); });
  bootStep('sidebar-cleanup', function() { cleanupSidebarOrderArtifacts(); });
  bootStep('notifications-render', function() { renderNotifications(false); });
  setInterval(autoSaveAndRefresh, 2000);
  bootStep('settings-migration', function() {
    var s = DB.settings();
    if (s && s.foot === 'Thank you for supporting local business.') {
      s.foot = 'Thanks for visiting.';
      DB.set('settings', s);
    }
  });
  bootStep('load-settings', function() { loadSet(); });
  bootStep('billing', function() { initBilling(); });
  bootStep('inventory', function() { renderInventory(); });
  bootStep('quotation', function() { initQuotation(); });
  bootStep('suppliers', function() { initSuppliers(); });
  bootStep('staff', function() { initStaff(); });
  bootStep('dashboard', function() { updateDash(); });
  bootStep('back-button', function() { updateBackButton(); });
  try {
    await checkLockOnStartup();
  } catch (error) {
    bootFailures.push('lock-check');
    console.error('Boot step failed:', 'lock-check', error);
  }
  bootStep('lock-info', function() { refreshLockPinInfo(); });
  clearTimeout(bootTimeout);
  window.__vosBootTimeout = null;
  window.__vosAppReady = true;
  if (!hasVisibleLockScreen()) setAppShellHidden(false);
  setAppLoadingState(false);
  if (typeof maybePromptLicenseAgreement === 'function') {
    setTimeout(function() {
      maybePromptLicenseAgreement();
    }, 180);
  }
  if (!bootTimedOut && bootFailures.length && typeof toast === 'function') {
    toast('App loaded with warnings. Open Backup > Diagnostics.');
  }
}

bootApplication().catch(function(error) {
  console.error('App bootstrap failed', error);
  if (typeof clearTimeout === 'function' && window.__vosBootTimeout) clearTimeout(window.__vosBootTimeout);
  window.__vosBootTimeout = null;
  window.__vosAppReady = true;
  setAppShellHidden(false);
  setAppLoadingState(false);
  if (typeof toast === 'function') toast('App opened with startup warnings.');
});
window.addEventListener('storage', function(e) {
  if (!window.__vosAppReady) return;
  if (e.key === 'vos-notifications' || e.key === 'vos-theme' || e.key === 'vos-system-context') {
    if (e.key === 'vos-theme') applyTheme(localStorage.getItem('vos-theme') || 'light');
    if (e.key === 'vos-system-context') syncSystemContext({ silent: true });
    renderNotifications(false);
  }
  if (e.key && e.key.indexOf('vos-') === 0 && ['vos-notifications','vos-theme','vos-system-context'].indexOf(e.key) < 0) {
    queueAppRefresh(getRefreshTargetsForKey(e.key.replace(/^vos-/, '')));
  }
});
document.addEventListener('click', function(e) {
  var pop = document.getElementById('notif-pop');
  var bell = document.querySelector('.tb-bell[aria-label="Notifications"]');
  if (!pop || !pop.classList.contains('open')) return;
  if ((bell && bell.contains(e.target)) || pop.contains(e.target)) return;
  closeNotifications();
});
document.querySelectorAll('.mo').forEach(function(modal) {
  modal.addEventListener('mousedown', function(e) {
    if (e.target === modal) modal.classList.remove('open');
  });
});
// Render reminder page stats on load
setTimeout(function() {
  if (window.__vosAppReady) renderReminderPage();
}, 200);

function assignMissingBarcodes() {
  var items = getItems();
  var changed = false;
  var seen = {};
  items = items.map(function(item, idx) {
    item = normItem(item);
    var barcode = normalizeBarcode(item.barcode || '');
    if (!barcode || seen[barcode]) {
      barcode = 'VOS' + String(idx + 1).padStart(4, '0') + String(item.name || '').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 5);
      changed = true;
    }
    item.barcode = barcode;
    seen[barcode] = true;
    return item;
  });
  if (changed) saveItems(items);
}

renderItems = function() {
  var q = (document.getElementById('im-srch') ? document.getElementById('im-srch').value : '').toLowerCase();
  var items = getItems();
  if (q) items = items.filter(function(i) {
    return i.name.toLowerCase().indexOf(q) >= 0 || String(i.barcode || '').toLowerCase().indexOf(q) >= 0;
  });
  var tbody = document.getElementById('im-body');
  if (!items.length) { tbody.innerHTML = '<tr><td colspan="7" class="dempty">NO ITEMS ADD YOUR FIRST ITEM</td></tr>'; return; }
  var html = '';
  items.forEach(function(item, i) {
    html += '<tr>';
    html += '<td style="color:var(--muted)">' + (i + 1) + '</td>';
    html += '<td style="font-weight:500">' + item.name + '</td>';
    html += '<td style="font-family:DM Mono,monospace;font-size:12px">' + escapeHtml(item.barcode || '-') + '</td>';
    html += '<td><span class="tag" style="background:var(--surface);color:var(--t2)">' + item.unit + '</span></td>';
    html += '<td style="font-family:DM Mono,monospace;color:var(--accent)">Rs. ' + Number(item.rate || 0).toFixed(2) + '</td>';
    html += '<td>' + item.gst + '%</td>';
    html += '<td><div style="display:flex;gap:5px;flex-wrap:wrap">';
    html += '<button class="btn btn-s btn-sm" onclick="openItemMod(' + i + ')">Edit</button>';
    html += '<button class="btn btn-s btn-sm" onclick="printItemBarcodeLabel(' + i + ')">Label</button>';
    html += '<button class="delbtn" onclick="delItem(' + i + ')">X</button>';
    html += '</div></td></tr>';
  });
  tbody.innerHTML = html;
};

openItemMod = function(idx) {
  editImIdx = idx !== undefined ? idx : -1;
  var item = editImIdx >= 0 ? getItems()[editImIdx] : null;
  document.getElementById('mod-item-title').textContent = item ? 'Edit Item' : 'Add Item';
  document.getElementById('im-name').value = item ? item.name : '';
  document.getElementById('im-rate').value = item ? item.rate : '';
  document.getElementById('im-cost').value = item ? item.cost : '';
  document.getElementById('im-unit').value = item ? item.unit : 'pcs';
  document.getElementById('im-gst').value = item ? item.gst : '18';
  document.getElementById('im-hsn').value = item ? (item.hsn || '') : '';
  document.getElementById('im-stock').value = item ? item.stock : '';
  document.getElementById('im-min').value = item ? item.minStock : '5';
  document.getElementById('im-sku').value = item ? item.sku : '';
  if (document.getElementById('im-barcode')) document.getElementById('im-barcode').value = item ? (item.barcode || '') : '';
  openMod('mod-item');
};

saveItem = function() {
  var name = document.getElementById('im-name').value.trim();
  if (!name) { toast('Item name required!'); return; }
  var rateRaw = String(document.getElementById('im-rate').value || '').trim();
  var costRaw = String(document.getElementById('im-cost').value || '').trim();
  var rateVal = parseFloat(rateRaw);
  var costVal = parseFloat(costRaw);
  if (!rateRaw || !costRaw) { toast('Default rate and purchase cost are required.'); return; }
  if (isNaN(rateVal) || rateVal <= 0 || isNaN(costVal) || costVal <= 0) { toast('Enter valid default rate and purchase cost.'); return; }
  var barcode = normalizeBarcode(document.getElementById('im-barcode') ? document.getElementById('im-barcode').value : '');
  var items = getItems();
  var duplicateIdx = items.findIndex(function(existing, idx) {
    return idx !== editImIdx && barcode && normalizeBarcode(existing.barcode) === barcode;
  });
  if (duplicateIdx >= 0) { toast('This barcode already belongs to another item!'); return; }
  var item = {
    name: name,
    rate: rateVal,
    cost: costVal,
    unit: document.getElementById('im-unit').value,
    gst: document.getElementById('im-gst').value,
    hsn: document.getElementById('im-hsn').value,
    stock: parseFloat(document.getElementById('im-stock').value) || 0,
    minStock: parseFloat(document.getElementById('im-min').value) || 0,
    sku: document.getElementById('im-sku').value.trim().toUpperCase(),
    barcode: barcode
  };
  if (editImIdx >= 0) items[editImIdx] = item; else items.push(item);
  saveItems(items);
  closeMod('mod-item');
  renderItems();
  renderInventory();
  toast(editImIdx >= 0 ? 'Item updated!' : 'Item added!');
};

// Performance mode: automatically reduce expensive styles/updates when inventory grows large
function updatePerformanceMode() {
  try {
    var threshold = window.__PERF_ITEM_THRESHOLD || 30;
    if (typeof getItems !== 'function') return;
    var count = (getItems() || []).length || 0;
    var root = document.body;
    if (!root) return;
    if (count >= threshold) {
      if (!root.classList.contains('perf-mode')) root.classList.add('perf-mode');
    } else {
      if (root.classList.contains('perf-mode')) root.classList.remove('perf-mode');
    }
  } catch (e) {
    // silent
  }
}

renderInventory = function() {
  // Update perf-mode early to reduce costly styles & transitions when inventory is large
  if (typeof updatePerformanceMode === 'function') updatePerformanceMode();
  var q = (document.getElementById('inv-srch') ? document.getElementById('inv-srch').value : '').toLowerCase();
  var flt = document.getElementById('inv-flt') ? document.getElementById('inv-flt').value : 'all';
  var allItems = getItems().map(function(item, idx) {
    item.__idx = idx;
    return item;
  });
  var items = allItems;
  if (q) {
    items = items.filter(function(item) {
      return String(item.name || '').toLowerCase().indexOf(q) >= 0 ||
        String(item.unit || '').toLowerCase().indexOf(q) >= 0 ||
        String(item.sku || '').toLowerCase().indexOf(q) >= 0 ||
        String(item.barcode || '').toLowerCase().indexOf(q) >= 0;
    });
  }
  if (flt === 'low') items = items.filter(function(item) { return item.stock > 0 && item.stock <= item.minStock; });
  if (flt === 'out') items = items.filter(function(item) { return item.stock <= 0; });
  if (flt === 'healthy') items = items.filter(function(item) { return item.stock > item.minStock; });
  
  // Cache calculations instead of recalculating multiple times
  var totalUnits = 0, totalValue = 0, lowStockCount = 0, outOfStockCount = 0;
  allItems.forEach(function(item) {
    totalUnits += item.stock;
    totalValue += item.stock * item.cost;
    if (item.stock > 0 && item.stock <= item.minStock) lowStockCount++;
    if (item.stock <= 0) outOfStockCount++;
  });
  
  document.getElementById('inv-units').textContent = allItems.length;
  document.getElementById('inv-value').textContent = 'Rs. ' + totalValue.toFixed(0);
  document.getElementById('inv-low').textContent = lowStockCount;
  document.getElementById('inv-out').textContent = outOfStockCount;
  
  var tbody = document.getElementById('inv-body');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="dempty">NO INVENTORY ITEMS FOUND</td></tr>';
    return;
  }
  
  // Use DocumentFragment to minimize DOM reflows
  var fragment = document.createDocumentFragment();
  items.forEach(function(item) {
    var status = itemStatus(item);
    var row = document.createElement('tr');
    row.innerHTML = '<td><div style="font-weight:600">' + escapeHtml(item.name) + '</div><div style="font-size:11px;color:var(--muted)">HSN: ' + escapeHtml(item.hsn || 'NA') + (item.barcode ? ' | Barcode: ' + escapeHtml(item.barcode) : '') + '</div></td>' +
      '<td style="font-family:DM Mono,monospace">' + escapeHtml(item.sku || '-') + '</td>' +
      '<td>' + escapeHtml(item.unit || 'pcs') + '</td>' +
      '<td style="font-weight:700;color:' + (item.stock <= item.minStock ? 'var(--y)' : 'var(--text)') + '">' + item.stock + '</td>' +
      '<td>' + item.minStock + '</td>' +
      '<td>Rs. ' + Number(item.rate || 0).toFixed(2) + '</td>' +
      '<td>Rs. ' + Number(item.cost || 0).toFixed(2) + '</td>' +
      '<td>Rs. ' + Number((item.stock || 0) * (item.cost || 0)).toFixed(2) + '</td>' +
      '<td><span class="' + status.cls + '">' + status.label + '</span></td>' +
      '<td><div style="display:flex;gap:5px;flex-wrap:wrap;">' +
      '<button class="btn btn-p btn-sm" onclick="openStockMod(' + item.__idx + ', &quot;add&quot;)">Add Stock</button>' +
      '<button class="btn btn-s btn-sm" onclick="openItemMod(' + item.__idx + ')">Edit</button>' +
      '</div></td>';
    fragment.appendChild(row);
  });
  tbody.innerHTML = '';
  tbody.appendChild(fragment);
};

ensureBarcodeUI = function() {};
assignMissingBarcodes = function() {};
focusBillingBarcode = function() {};
handleBillingBarcodeKey = function() {};
scanBarcodeToBill = function() {};
addBillingItemByScan = function() { return false; };
playBarcodeBeep = function() {};
generateItemBarcode = function() {};
previewItemBarcodeLabel = function() {};
printItemBarcodeLabel = function() {};

renderBItems = function() {
  var tbody = document.getElementById('bit-body');
  if (!billItems.length) {
    tbody.innerHTML = '<tr><td colspan="' + (curBType === 'gst' ? '9' : '7') + '" class="nb-empty">Start adding items above - type item name to begin</td></tr>';
    return;
  }
  var html = '';
  billItems.forEach(function(item, i) {
    var discDisp = item.disc ? item.disc + '%' : '-';
    html += '<tr>';
    html += '<td style="color:var(--muted)">' + (i + 1) + '</td>';
    html += '<td style="font-weight:500">' + item.name + '</td>';
    html += '<td>' + item.qty + '</td>';
    html += '<td>Rs. ' + Number(item.rate).toFixed(2) + '</td>';
    if (curBType === 'gst') {
      html += '<td>' + item.gst + '%</td>';
      html += '<td style="color:var(--accent);font-family:DM Mono,monospace;font-size:12px;">Rs. ' + Number(item.gstAmt || 0).toFixed(2) + '</td>';
    }
    html += '<td>' + discDisp + '</td>';
    html += '<td style="font-weight:700;color:var(--text)">Rs. ' + Number(item.total).toFixed(2) + '</td>';
    html += '<td><button class="delbtn" onclick="removeItem(' + i + ')">X</button></td>';
    html += '</tr>';
  });
  tbody.innerHTML = html;
};

renderItems = function() {
  var q = (document.getElementById('im-srch') ? document.getElementById('im-srch').value : '').toLowerCase();
  var items = getItems();
  if (q) items = items.filter(function(i) {
    return i.name.toLowerCase().indexOf(q) >= 0;
  });
  var tbody = document.getElementById('im-body');
  if (!items.length) { tbody.innerHTML = '<tr><td colspan="6" class="dempty">NO ITEMS ADD YOUR FIRST ITEM</td></tr>'; return; }
  var html = '';
  items.forEach(function(item, i) {
    html += '<tr>';
    html += '<td style="color:var(--muted)">' + (i + 1) + '</td>';
    html += '<td style="font-weight:500">' + item.name + '</td>';
    html += '<td><span class="tag" style="background:var(--surface);color:var(--t2)">' + item.unit + '</span></td>';
    html += '<td style="font-family:DM Mono,monospace;color:var(--accent)">Rs. ' + Number(item.rate || 0).toFixed(2) + '</td>';
    html += '<td>' + item.gst + '%</td>';
    html += '<td><div style="display:flex;gap:5px;flex-wrap:wrap">';
    html += '<button class="btn btn-s btn-sm" onclick="openItemMod(' + i + ')">Edit</button>';
    html += '<button class="delbtn" onclick="delItem(' + i + ')">X</button>';
    html += '</div></td></tr>';
  });
  tbody.innerHTML = html;
};

openItemMod = function(idx) {
  editImIdx = idx !== undefined ? idx : -1;
  var item = editImIdx >= 0 ? getItems()[editImIdx] : null;
  document.getElementById('mod-item-title').textContent = item ? 'Edit Item' : 'Add Item';
  document.getElementById('im-name').value = item ? item.name : '';
  document.getElementById('im-rate').value = item ? item.rate : '';
  document.getElementById('im-cost').value = item ? item.cost : '';
  document.getElementById('im-unit').value = item ? item.unit : 'pcs';
  document.getElementById('im-gst').value = item ? item.gst : '18';
  document.getElementById('im-hsn').value = item ? (item.hsn || '') : '';
  document.getElementById('im-stock').value = item ? item.stock : '';
  document.getElementById('im-min').value = item ? item.minStock : '5';
  document.getElementById('im-sku').value = item ? item.sku : '';
  if (document.getElementById('im-barcode')) document.getElementById('im-barcode').value = '';
  openMod('mod-item');
};

saveItem = function() {
  var name = document.getElementById('im-name').value.trim();
  if (!name) { toast('Item name required!'); return; }
  var rateRaw = String(document.getElementById('im-rate').value || '').trim();
  var costRaw = String(document.getElementById('im-cost').value || '').trim();
  var rateVal = parseFloat(rateRaw);
  var costVal = parseFloat(costRaw);
  if (!rateRaw || !costRaw) { toast('Default rate and purchase cost are required.'); return; }
  if (isNaN(rateVal) || rateVal <= 0 || isNaN(costVal) || costVal <= 0) { toast('Enter valid default rate and purchase cost.'); return; }
  var items = getItems();
  var item = {
    name: name,
    rate: rateVal,
    cost: costVal,
    unit: document.getElementById('im-unit').value,
    gst: document.getElementById('im-gst').value,
    hsn: document.getElementById('im-hsn').value,
    stock: parseFloat(document.getElementById('im-stock').value) || 0,
    minStock: parseFloat(document.getElementById('im-min').value) || 0,
    sku: document.getElementById('im-sku').value.trim().toUpperCase(),
    barcode: ''
  };
  if (editImIdx >= 0) items[editImIdx] = item; else items.push(item);
  saveItems(items);
  closeMod('mod-item');
  renderItems();
  renderInventory();
  toast(editImIdx >= 0 ? 'Item updated!' : 'Item added!');
};

// Inventory pagination controls removed: always render full filtered list.
function renderInvPager() {
  var pager = document.getElementById('inv-pager');
  if (pager) pager.innerHTML = '';
}

renderInventory = function() {
  // Update perf-mode early to reduce costly styles & transitions when inventory is large
  if (typeof updatePerformanceMode === 'function') updatePerformanceMode();
  var q = (document.getElementById('inv-srch') ? document.getElementById('inv-srch').value : '').toLowerCase();
  var flt = document.getElementById('inv-flt') ? document.getElementById('inv-flt').value : 'all';
  var items = getItems() || [];
  if (q) {
    items = items.filter(function(item) {
      return String(item.name || '').toLowerCase().indexOf(q) >= 0 ||
             String(item.unit || '').toLowerCase().indexOf(q) >= 0 ||
             String(item.sku || '').toLowerCase().indexOf(q) >= 0 ||
             String(item.barcode || '').toLowerCase().indexOf(q) >= 0;
    });
  }
  if (flt === 'low') items = items.filter(function(item) { return item.stock > 0 && item.stock <= item.minStock; });
  if (flt === 'out') items = items.filter(function(item) { return item.stock <= 0; });
  if (flt === 'healthy') items = items.filter(function(item) { return item.stock > item.minStock; });

  var allItems = getItems() || [];
  document.getElementById('inv-units').textContent = allItems.length;
  var totalValue = allItems.reduce(function(s, item) { return s + ((item.stock || 0) * (item.cost || 0)); }, 0);
  document.getElementById('inv-value').textContent = 'Rs. ' + totalValue.toFixed(0);
  document.getElementById('inv-low').textContent = allItems.filter(function(item) { return item.stock > 0 && item.stock <= item.minStock; }).length;
  document.getElementById('inv-out').textContent = allItems.filter(function(item) { return item.stock <= 0; }).length;

  var tbody = document.getElementById('inv-body');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="dempty">NO INVENTORY ITEMS FOUND</td></tr>';
    renderInvPager();
    return;
  }

  var pageItems = items;

  // build index map to avoid repeated findIndex calls inside loop
  var __indexMap = {};
  allItems.forEach(function(it, i) { __indexMap[String(it.name || '') + '||' + String(it.sku || '')] = i; });

  // Progressive (chunked) rendering to avoid long main-thread blocks for large pages
  tbody.innerHTML = '';
  var CHUNK = 60; // rows per chunk
  var idx = 0;
  function createRow(item) {
    var baseIdx = __indexMap[String(item.name || '') + '||' + String(item.sku || '')];
    if (baseIdx === undefined) baseIdx = 0;
    var status = itemStatus(item);
    var row = document.createElement('tr');
    row.innerHTML = '<td><div style="font-weight:600">' + escapeHtml(item.name) + '</div><div style="font-size:11px;color:var(--muted)">HSN: ' + escapeHtml(item.hsn || 'NA') + (item.barcode ? ' | Barcode: ' + escapeHtml(item.barcode) : '') + '</div></td>' +
      '<td style="font-family:DM Mono,monospace">' + escapeHtml(item.sku || '-') + '</td>' +
      '<td>' + escapeHtml(item.unit || 'pcs') + '</td>' +
      '<td style="font-weight:700;color:' + (item.stock <= item.minStock ? 'var(--y)' : 'var(--text)') + '">' + item.stock + '</td>' +
      '<td>' + item.minStock + '</td>' +
      '<td>Rs. ' + Number(item.rate || 0).toFixed(2) + '</td>' +
      '<td>Rs. ' + Number(item.cost || 0).toFixed(2) + '</td>' +
      '<td>Rs. ' + Number((item.stock || 0) * (item.cost || 0)).toFixed(2) + '</td>' +
      '<td><span class="' + status.cls + '">' + status.label + '</span></td>' +
      '<td><div style="display:flex;gap:5px;flex-wrap:wrap;">' +
      '<button class="btn btn-p btn-sm" onclick="openStockMod(' + baseIdx + ', &quot;add&quot;)">Add Stock</button>' +
      '<button class="btn btn-s btn-sm" onclick="openItemMod(' + baseIdx + ')">Edit</button>' +
      '</div></td>';
    return row;
  }

  function appendChunk() {
    var frag = document.createDocumentFragment();
    var count = 0;
    while (count < CHUNK && idx < pageItems.length) {
      frag.appendChild(createRow(pageItems[idx]));
      idx++; count++;
    }
    tbody.appendChild(frag);
    if (idx < pageItems.length) {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(appendChunk, { timeout: 200 });
      else setTimeout(appendChunk, 16);
    }
  }
  appendChunk();

  renderInvPager();
};

function getInventoryReturnEntries() {
  var rows = getAppStateValue('inventoryReturns');
  if (!Array.isArray(rows)) return [];
  return rows.filter(function(row) { return row && row.id && row.date; });
}

function saveInventoryReturnEntries(rows) {
  setAppStateValue('inventoryReturns', Array.isArray(rows) ? rows : []);
}

function buildInventoryReturnItemOptions() {
  var sel = document.getElementById('inv-return-item');
  if (!sel) return [];
  var items = getItems().map(function(item, idx) {
    return { idx: idx, item: item };
  });
  if (!items.length) {
    sel.innerHTML = '<option value="">No inventory items found</option>';
    return [];
  }
  sel.innerHTML = items.map(function(row) {
    var label = String(row.item.name || 'Item') + ' [' + String(row.item.unit || 'pcs') + ']';
    if (row.item.sku) label += ' • ' + row.item.sku;
    return '<option value="' + row.idx + '">' + escapeHtml(label) + '</option>';
  }).join('');
  return items;
}

function onInventoryReturnTypeChange(type) {
  var hidden = document.getElementById('inv-return-type');
  var mode = String(type || 'sales').toLowerCase();
  if (hidden) hidden.value = (mode === 'purchase' ? 'purchase' : 'sales');
  var title = document.getElementById('inv-return-title');
  if (title) title.textContent = mode === 'purchase' ? 'Purchase Return Entry' : 'Sales Return Entry';
}

function onInventoryReturnItemChange() {
  var sel = document.getElementById('inv-return-item');
  var unitEl = document.getElementById('inv-return-unit');
  var rateEl = document.getElementById('inv-return-rate');
  var costEl = document.getElementById('inv-return-cost');
  if (!sel) return;
  var idx = parseInt(sel.value, 10);
  var item = getItems()[idx];
  if (!item) return;
  if (unitEl) unitEl.value = item.unit || 'pcs';
  if (rateEl) rateEl.value = Number(item.rate || 0).toFixed(2);
  if (costEl) costEl.value = Number(item.cost || 0).toFixed(2);
}

function openInventoryReturnMod(type) {
  var items = getItems();
  if (!items.length) { toast('Add inventory items first.'); return; }
  buildInventoryReturnItemOptions();
  var mode = String(type || 'sales').toLowerCase() === 'purchase' ? 'purchase' : 'sales';
  var typeSel = document.getElementById('inv-return-type-select');
  if (typeSel) typeSel.value = mode;
  onInventoryReturnTypeChange(mode);
  var dateEl = document.getElementById('inv-return-date');
  if (dateEl) dateEl.value = todayStr();
  var qtyEl = document.getElementById('inv-return-qty');
  if (qtyEl) qtyEl.value = '';
  var sourceEl = document.getElementById('inv-return-source');
  if (sourceEl) sourceEl.value = '';
  var noteEl = document.getElementById('inv-return-note');
  if (noteEl) noteEl.value = '';
  onInventoryReturnItemChange();
  openMod('mod-inv-return');
  setTimeout(function() {
    var target = document.getElementById('inv-return-qty');
    if (target) target.focus();
  }, 60);
}

function saveInventoryReturnEntry() {
  var type = (document.getElementById('inv-return-type') ? document.getElementById('inv-return-type').value : 'sales');
  type = String(type || 'sales').toLowerCase() === 'purchase' ? 'purchase' : 'sales';
  var date = (document.getElementById('inv-return-date') ? document.getElementById('inv-return-date').value : '') || todayStr();
  var sel = document.getElementById('inv-return-item');
  var idx = sel ? parseInt(sel.value, 10) : -1;
  var items = getItems();
  var item = items[idx];
  if (!item) { toast('Select an inventory item.'); return; }

  var qty = parseFloat(document.getElementById('inv-return-qty').value);
  var rateRaw = String(document.getElementById('inv-return-rate').value || '').trim();
  var costRaw = String(document.getElementById('inv-return-cost').value || '').trim();
  var rate = parseFloat(rateRaw);
  var cost = parseFloat(costRaw);
  if (!qty || qty <= 0) { toast('Enter valid return quantity.'); return; }
  if (!rateRaw || !costRaw) { toast('Default rate and purchase cost are required.'); return; }
  if (isNaN(rate) || rate <= 0 || isNaN(cost) || cost <= 0) { toast('Enter valid default rate and purchase cost.'); return; }
  if (type === 'purchase' && qty > (parseFloat(item.stock) || 0)) { toast('Purchase return qty cannot exceed current stock.'); return; }

  var stockBefore = parseFloat(item.stock) || 0;
  var stockAfter = type === 'purchase' ? Math.max(0, stockBefore - qty) : (stockBefore + qty);
  item.stock = stockAfter;
  item.rate = rate;
  item.cost = cost;
  items[idx] = item;
  saveItems(items);

  var returns = getInventoryReturnEntries();
  var amount = qty * (type === 'purchase' ? cost : rate);
  var gstRate = parseFloat(item.gst) || 0;
  var taxable = gstRate > 0 ? (amount / (1 + (gstRate / 100))) : amount;
  var gstAmt = Math.max(0, amount - taxable);
  returns.push({
    id: Date.now(),
    type: type,
    date: date,
    itemName: item.name || '',
    sku: item.sku || '',
    unit: item.unit || 'pcs',
    hsn: item.hsn || '',
    qty: qty,
    rate: rate,
    cost: cost,
    amount: amount,
    taxable: taxable,
    gst: gstAmt,
    gstRate: gstRate,
    source: (document.getElementById('inv-return-source') ? document.getElementById('inv-return-source').value.trim() : ''),
    note: (document.getElementById('inv-return-note') ? document.getElementById('inv-return-note').value.trim() : '')
  });
  saveInventoryReturnEntries(returns);

  closeMod('mod-inv-return');
  renderItems();
  renderInventory();
  renderReportsIfVisible();
  updateDash();
  toast((type === 'purchase' ? 'Purchase return' : 'Sales return') + ' posted successfully.');
}

startNewBill = function() {
  editingBillId = null;
  lastSavedBill = null;
  if (typeof pendingDebtorConflictSave !== 'undefined') pendingDebtorConflictSave = null;
  if (typeof closeBillingTransientUi === 'function') closeBillingTransientUi();
  billItems = [];
  renderBItems();
  ['b-cn','b-cp','b-ca','b-ct','b-cg','b-note'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  ['b-disc','i-srch','i-rate','i-disc'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  var qty = document.getElementById('i-qty'); if (qty) qty.value = '1';
  document.getElementById('b-no').value = getNextBillNumber();
  document.getElementById('b-dt').value = todayStr();
  document.getElementById('b-pay').value = 'cash';
  var khataChk = document.getElementById('b-khata');
  var kname = document.getElementById('b-kname');
  var kid = document.getElementById('b-kid');
  if (khataChk) khataChk.checked = false;
  if (kname) kname.value = '';
  if (kid) kid.value = '';
  var kdd = document.getElementById('b-kdd');
  if (kdd) kdd.classList.remove('open');
  var cdd = document.getElementById('b-cdd');
  if (cdd) cdd.classList.remove('open');
  closeMod('mod-debtor-conflict');
  closeMod('mod-bill-saved');
  recalc();
  updateBillSaveButton();
  syncBillingDebtorTransfer();
  setBillItemHint('Tip: type item name for faster billing.', 'ok');
};

initBilling = function() {
  var today = new Date().toISOString().split('T')[0];
  var bdt = document.getElementById('b-dt'); if (bdt) bdt.value = today;
  var bno = document.getElementById('b-no'); if (bno && !editingBillId) bno.value = getNextBillNumber();
  var badge = document.getElementById('bill-mode-badge'); if (badge) badge.textContent = curBType === 'gst' ? 'GST' : 'Non-GST';
  var payBadge = document.getElementById('bill-pay-badge'); if (payBadge) payBadge.textContent = 'Cash';
  var itemBadge = document.getElementById('bill-item-count'); if (itemBadge) itemBadge.textContent = String(billItems.length);
  billSearchResults = [];
  billSearchIndex = -1;
  updateBillTableLayout();
  updateBillSaveButton();
  syncBillingDebtorTransfer();
  setBillItemHint('Tip: type item name for faster billing.', 'ok');
};

srchItems = function(q) {
  var dd = document.getElementById('i-dd');
  var items = DB.items();
  var query = String(q || '').trim().toLowerCase();
  var filtered = query === '' ? items.slice(0, 8) : items.filter(function(i) {
    return String(i.name || '').toLowerCase().indexOf(query) >= 0;
  });
  filtered.sort(function(a, b) {
    var an = String(a.name || '').toLowerCase();
    var bn = String(b.name || '').toLowerCase();
    var aStarts = query && an.indexOf(query) === 0 ? 0 : 1;
    var bStarts = query && bn.indexOf(query) === 0 ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;
    return an.localeCompare(bn);
  });
  billSearchResults = filtered.map(function(item) { return items.indexOf(item); }).filter(function(idx) { return idx >= 0; }).slice(0, 8);
  billSearchIndex = billSearchResults.length ? -1 : -1;
  if (!billSearchResults.length) {
    dd.innerHTML = '<div class="iopt" style="color:var(--muted)">No items found. Add it in Inventory first.</div>';
    dd.classList.add('open');
    setBillItemHint('No matching item found. Add it in Inventory.', 'warn');
    return;
  }
  var html = '';
  billSearchResults.forEach(function(idx, resultIndex) {
    var item = items[idx];
    var stock = parseFloat(item.stock);
    var unit = item.unit || 'pcs';
    var stockText = isNaN(stock) ? 'Stock not tracked' : (stock <= 0 ? 'Out of stock' : stock + ' ' + unit + ' in stock');
    var stockTone = isNaN(stock) ? 'var(--muted)' : (stock <= 0 ? 'var(--red)' : ((parseFloat(item.minStock) || 0) >= stock ? 'var(--y)' : 'var(--muted)'));
    html += '<div class="iopt' + (resultIndex === billSearchIndex ? ' active' : '') + '" onclick="pickItem(' + idx + ')">';
    html += '<span class="iopt-main"><span>' + highlightSearchText(item.name, q) + ' <span style="font-size:10px;color:var(--muted)">(' + escapeHtml(item.unit || 'pcs') + ')</span></span><span class="iopt-meta" style="color:' + stockTone + '">' + escapeHtml(stockText) + '</span></span>';
    html += '<span class="iopt-r"><strong>Rs. ' + Number(item.rate || 0).toFixed(2) + '</strong>' + (curBType === 'gst' ? '<span>' + Number(item.gst || 0) + '% GST</span>' : '<span>Ready to add</span>') + '</span></div>';
  });
  dd.innerHTML = html;
  dd.classList.add('open');
  updateBillDropdownActive();
  if (query) setBillItemHint('Use arrow keys and Enter to add items quickly.', 'ok');
};

ensureBarcodeUI();
assignMissingBarcodes();
initBilling();
renderItems();
renderInventory();

// ── KEYBOARD SHORTCUTS ──
var _shortcutSeq = '';
var _shortcutTimer = null;

function openShortcuts() {
  if (hasVisibleLockScreen() || document.querySelector('.mo.open')) return;
  sanitizeInteractionLayers();
  var overlay = document.getElementById('shortcut-overlay');
  if (overlay) overlay.classList.add('open');
}
function closeShortcuts() {
  var overlay = document.getElementById('shortcut-overlay');
  if (overlay) overlay.classList.remove('open');
  sanitizeInteractionLayers();
}

function moveToNextField(currentEl) {
  if (!currentEl) return false;
  var scope = currentEl.closest('.mbody, .scard-body, .kh-pane-body, .flow-body, .bcard, .page, .pc') || document;
  var fields = Array.prototype.slice.call(scope.querySelectorAll('input, select, textarea, button'));
  fields = fields.filter(function(el) {
    if (!el || el.disabled) return false;
    if (el.type === 'hidden') return false;
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
    return true;
  });
  var idx = fields.indexOf(currentEl);
  if (idx === -1) return false;
  for (var i = idx + 1; i < fields.length; i++) {
    var next = fields[i];
    if (!next || next.disabled) continue;
    if (next.tagName === 'BUTTON') { next.focus(); return true; }
    next.focus();
    if (typeof next.select === 'function' && next.tagName === 'INPUT') next.select();
    return true;
  }
  var primaryAction = scope.querySelector('.btn-p, .mfoot .btn, .btn-row .btn');
  if (primaryAction && typeof primaryAction.focus === 'function') { primaryAction.focus(); return true; }
  return false;
}

function findNavItem(page) {
  var items = document.querySelectorAll('.ni');
  for (var i = 0; i < items.length; i++) {
    var oc = items[i].getAttribute('onclick') || '';
    if (oc.indexOf("'" + page + "'") > -1 || oc.indexOf('"' + page + '"') > -1) return items[i];
  }
  return null;
}

function normalizeShortcutKey(e) {
  if (!e) return '';
  if (e.code && /^Key[A-Z]$/.test(e.code)) return e.code.replace('Key', '');
  if (e.code === 'Comma') return ',';
  if (e.key === '?') return '?';
  if (e.key === '/') return '/';
  var key = String(e.key || '').toUpperCase();
  if (/^[A-Z]$/.test(key)) return key;
  if (key === ',') return ',';
  return '';
}

function runShortcutSequence(seq, e) {
  var navMap = { 'GD': 'dashboard', 'GB': 'billing', 'GK': 'khata', 'GI': 'inventory', 'GE': 'expenses', 'GP': 'suppliers', 'GS': 'staff', 'GR': 'reports', 'G,': 'settings' };
  if (navMap[seq]) {
    if (e) e.preventDefault();
    goPage(navMap[seq], findNavItem(navMap[seq]));
    return true;
  }
  if (seq === 'NB') {
    if (e) e.preventDefault();
    var el = findNavItem('billing');
    goPage('billing', el);
    setTimeout(function() {
      var tab = document.querySelector('#page-billing .tab');
      if (tab) goTab('bnew', tab);
    }, 100);
    return true;
  }
  if (seq === 'NE') {
    if (e) e.preventDefault();
    var el2 = findNavItem('expenses');
    goPage('expenses', el2);
    setTimeout(function() { openExpMod(); }, 150);
    return true;
  }
  if (seq === 'NI') {
    if (e) e.preventDefault();
    var el3 = findNavItem('billing');
    goPage('billing', el3);
    setTimeout(function() {
      var tab = document.querySelectorAll('#page-billing .tab')[2];
      if (tab) goTab('bitems', tab);
      setTimeout(function() { openItemMod(); }, 100);
    }, 150);
    return true;
  }
  if (seq === 'ND') {
    if (e) e.preventDefault();
    var el4 = findNavItem('khata');
    goPage('khata', el4);
    setTimeout(function() { openKCustMod('debtor'); }, 150);
    return true;
  }
  if (seq === 'NP') {
    if (e) e.preventDefault();
    var el5 = findNavItem('suppliers');
    goPage('suppliers', el5);
    setTimeout(function() { openPurchaseMod(); }, 200);
    return true;
  }
  if (seq === 'NQ') {
    if (e) e.preventDefault();
    var el6 = findNavItem('quotation');
    goPage('quotation', el6);
    return true;
  }
  return false;
}

document.addEventListener('keydown', function(e) {
  var target = e.target;
  var targetTag = target && target.tagName ? target.tagName.toUpperCase() : '';
  var targetType = target && target.type ? String(target.type).toLowerCase() : '';

  if ((e.ctrlKey || e.metaKey) && e.shiftKey && String(e.key || '').toUpperCase() === 'X') {
    e.preventDefault();
    forceUiRecovery();
    return;
  }

  if (e.key === 'Enter' && !e.shiftKey && target && (targetTag === 'INPUT' || targetTag === 'SELECT')) {
    if (targetType === 'checkbox' || targetType === 'radio' || targetType === 'button' || targetType === 'submit') {
      return;
    }
    if (!target.hasAttribute('onkeydown')) {
      e.preventDefault();
      moveToNextField(target);
      return;
    }
  }

  // ── Escape: close sidebar, shortcut overlay, any open modal
  if (e.key === 'Escape') {
    toggleSidebar(false);
    closeShortcuts();
    return;
  }

  // ── Enter in modal: trigger primary save button
  if (e.key === 'Enter' && !e.shiftKey) {
    var openModal = document.querySelector('.mo.open');
    if (openModal) {
      var _tag = document.activeElement ? document.activeElement.tagName : '';
      var _type = document.activeElement ? (document.activeElement.type || '') : '';
      if (_tag === 'BUTTON' || _tag === 'SELECT' || _tag === 'TEXTAREA') return;
      if (_tag === 'INPUT' && (_type === 'checkbox' || _type === 'radio')) return;
      if (document.activeElement && document.activeElement.hasAttribute('onkeydown')) return;
      var saveBtn = openModal.querySelector('.mfoot .btn-p');
      if (saveBtn && !saveBtn.disabled) { e.preventDefault(); saveBtn.click(); }
      return;
    }
  }

  var tag = document.activeElement ? document.activeElement.tagName : '';
  var inField = (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT');
  var hasModifier = e.ctrlKey || e.metaKey || e.altKey;
  var normalizedKey = normalizeShortcutKey(e);

  // Show shortcuts on ?
  if (!inField && !hasModifier && normalizedKey === '?') {
    e.preventDefault();
    openShortcuts();
    return;
  }

  // / to focus search input on current page
  if (!inField && !hasModifier && normalizedKey === '/') {
    e.preventDefault();
    var activePage = document.querySelector('.page.active');
    if (activePage) {
      var search = activePage.querySelector('input[placeholder*="Search"], input[placeholder*="search"], input[placeholder*="🔍"]');
      if (search) { search.focus(); search.select(); }
    }
    return;
  }

  // Skip shortcuts if in input or shortcut overlay not applicable
  if (inField || hasModifier) return;

  var key = normalizedKey;
  if (!key || key === '?' || key === '/') return;

  // Build sequence
  clearTimeout(_shortcutTimer);
  _shortcutSeq += key;
  _shortcutTimer = setTimeout(function() { _shortcutSeq = ''; }, 1200);

  if (_shortcutSeq.length < 2) return; // wait for 2-key combo
  var seq = _shortcutSeq;
  _shortcutSeq = '';
  clearTimeout(_shortcutTimer);

  runShortcutSequence(seq, e);
});


// ═══ LOGIN SCREEN & PASSWORD SYSTEM ═══

// ── Password setup modal helpers ──
function toggleSetupEye(inputId, btnId) {
  var inp = document.getElementById(inputId);
  var btn = document.getElementById(btnId);
  if (!inp) return;
  inp.type = inp.type === 'password' ? 'text' : 'password';
  if (btn) btn.textContent = inp.type === 'password' ? '👁' : '🙈';
}

function securityBridge() {
  return window.appBridge || {};
}

async function handleLockToggle(checkbox) {
  if (checkbox.checked) {
    openPinSetup(false);
  } else {
    if (!confirm('Remove app lock? Your password will be deleted.')) {
      checkbox.checked = true;
      return;
    }
    if (securityBridge().clearPassword) await securityBridge().clearPassword();
    syncLockEnabledFlag(false);
    sessionStorage.removeItem('vos-unlocked');
    var info = document.getElementById('lock-pin-info');
    if (info) info.style.display = 'none';
    var s = DB.settings();
    s.tLck = false;
    DB.set('settings', s);
    toast('App lock removed');
  }
}

function openPinSetup(isChange) {
  if (typeof closeNotifications === 'function') closeNotifications();
  if (typeof closeShortcuts === 'function') closeShortcuts();
  document.body.classList.remove('sidebar-open');
  var u  = document.getElementById('pin-username-setup');
  var p1 = document.getElementById('pin-input-1');
  var p2 = document.getElementById('pin-input-2');
  var title = document.getElementById('pin-setup-title');
  var desc  = document.getElementById('pin-setup-desc');
  var err   = document.getElementById('pin-setup-error');
  if (p1) p1.value = '';
  if (p2) p2.value = '';
  if (err) err.style.display = 'none';
  if (title) title.textContent = isChange ? 'Change Password' : 'Set App Password';
  if (desc) desc.textContent = isChange
    ? 'Enter a new password for your VyapaarOS app.'
    : 'Set a password to lock your app. You will need it every time you open the app.';
  Promise.resolve(securityBridge().getSecurityStatus ? securityBridge().getSecurityStatus() : { username: '' }).then(function(status) {
    if (u) u.value = isChange ? (status.username || '') : '';
  });
  openMod('mod-pin-setup');
  var modal = document.getElementById('mod-pin-setup');
  if (modal) {
    modal.style.pointerEvents = 'auto';
    modal.style.zIndex = '20000';
  }
  setTimeout(function() { if (u) u.focus(); else if (p1) p1.focus(); }, 200);
}

async function savePinSetup() {
  var username = (document.getElementById('pin-username-setup') ? document.getElementById('pin-username-setup').value.trim() : '');
  var p1 = document.getElementById('pin-input-1').value;
  var p2 = document.getElementById('pin-input-2').value;
  var err = document.getElementById('pin-setup-error');
  err.style.display = 'none';
  if (!username) {
    err.textContent = 'Please enter a shop name or username.';
    err.style.display = 'block';
    document.getElementById('pin-username-setup').focus();
    return;
  }
  if (p1.length < 3) {
    err.textContent = 'Password must be at least 3 characters.';
    err.style.display = 'block';
    return;
  }
  if (p1 !== p2) {
    err.textContent = 'Passwords do not match. Please try again.';
    err.style.display = 'block';
    document.getElementById('pin-input-2').value = '';
    document.getElementById('pin-input-2').focus();
    return;
  }
  if (securityBridge().setPassword) {
    await securityBridge().setPassword({ username: username, password: p1 });
  }
  syncLockEnabledFlag(true);
  sessionStorage.setItem('vos-unlocked', '1');
  // Update settings
  var s = DB.settings();
  s.tLck = true;
  DB.set('settings', s);
  var cb = document.getElementById('t-lck');
  if (cb) cb.checked = true;
  var info = document.getElementById('lock-pin-info');
  if (info) info.style.display = 'flex';
  closeMod('mod-pin-setup');
  toast('🔐 Password set! App will lock on next open.');
}

async function cancelPinSetup() {
  var status = securityBridge().getSecurityStatus ? await securityBridge().getSecurityStatus() : { hasPassword: false };
  if (!status.hasPassword) {
    syncLockEnabledFlag(false);
    var cb = document.getElementById('t-lck');
    if (cb) cb.checked = false;
    var s = DB.settings();
    s.tLck = false;
    DB.set('settings', s);
  }
  closeMod('mod-pin-setup');
}

// ── New Login Screen logic ──
function lsTogglePwd() {
  var inp = document.getElementById('ls-password');
  var btn = document.getElementById('ls-eye-btn');
  if (!inp) return;
  inp.type = inp.type === 'password' ? 'text' : 'password';
  if (btn) btn.textContent = inp.type === 'password' ? '👁' : '🙈';
}

function handleLsLogin() {
  Promise.resolve(_handleLsLoginAsync()).catch(function() {});
}

async function _handleLsLoginAsync() {
  var user = (document.getElementById('ls-username') ? document.getElementById('ls-username').value.trim() : '');
  var pass = (document.getElementById('ls-password') ? document.getElementById('ls-password').value : '');
  var err  = document.getElementById('ls-error-msg');
  var btn  = document.getElementById('ls-btn-submit');
  if (err) err.classList.remove('show');

  var status = securityBridge().getSecurityStatus ? await securityBridge().getSecurityStatus() : { hasPassword: false };
  if (!status.hasPassword) { unlockApp(); return; }

  if (!user || !pass) {
    if (err) { err.textContent = 'Please enter your shop name and password.'; err.classList.add('show'); }
    return;
  }

  if (btn) { btn.disabled = true; }

  setTimeout(function() {
    Promise.resolve(securityBridge().verifyPassword ? securityBridge().verifyPassword({ username: user, password: pass }) : { ok: false }).then(function(result) {
      if (btn) { btn.disabled = false; }
      if (result && result.ok) {
        syncLockEnabledFlag(true);
        sessionStorage.setItem('vos-unlocked', '1');
        setTimeout(function() { unlockApp(); }, 900);
        return;
      }
      if (err) { err.textContent = 'Incorrect username or password. Try again.'; err.classList.add('show'); }
      var pwdInp = document.getElementById('ls-password');
      if (pwdInp) { pwdInp.value = ''; pwdInp.focus(); }
    }).catch(function() {
      if (btn) { btn.disabled = false; }
      if (err) { err.textContent = 'Unable to verify password right now. Please try again.'; err.classList.add('show'); }
    });
  }, 900);
}
// Enter key support on login fields
document.addEventListener('DOMContentLoaded', function() {
  var lsUser = document.getElementById('ls-username');
  var lsPass = document.getElementById('ls-password');
  if (lsUser) lsUser.addEventListener('keydown', function(e){ if(e.key==='Enter'){ var p=document.getElementById('ls-password'); if(p) p.focus(); } });
  if (lsPass) lsPass.addEventListener('keydown', function(e){ if(e.key==='Enter') handleLsLogin(); });
  if (document.body && typeof MutationObserver !== 'undefined') {
    new MutationObserver(function(muts) {
      for (var i = 0; i < muts.length; i++) {
        if (muts[i].attributeName === 'data-theme' && isLockScreenVisible()) {
          lsSpawnParticles();
          break;
        }
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
  }
});

// ── Login screen particles ──
function lsSpawnParticles() {
  var c = document.getElementById('ls-particles');
  if (!c) return;
  c.innerHTML = '';
  var isLight = document.body && document.body.getAttribute('data-theme') === 'light';
  var colors = isLight
    ? ['rgba(200,90,16,0.30)','rgba(124,58,237,0.24)','rgba(255,188,92,0.34)','rgba(255,255,255,0.28)']
    : ['rgba(0,232,122,0.45)','rgba(77,159,255,0.36)','rgba(168,85,247,0.34)','rgba(255,255,255,0.22)'];
  for (var i = 0; i < 24; i++) {
    var p = document.createElement('div');
    p.className = 'ls-particle';
    var sz = Math.random() * 3.8 + 1.6;
    var col = colors[Math.floor(Math.random() * colors.length)];
    p.style.cssText = [
      'width:' + sz + 'px', 'height:' + sz + 'px',
      'left:' + (Math.random()*100) + '%',
      'background:' + col,
      'animation-duration:' + (Math.random()*12+11) + 's',
      'animation-delay:-' + (Math.random()*12) + 's',
      '--dx:' + ((Math.random()-0.5)*110) + 'px',
      'box-shadow:0 0 ' + (sz*3) + 'px ' + col
    ].join(';');
    c.appendChild(p);
  }
}

function unlockApp() {
  sessionStorage.setItem('vos-unlocked', '1');
  setAppShellHidden(false);
  var ls = document.getElementById('lock-screen');
  var successOverlay = document.getElementById('ls-success');
  if (successOverlay) successOverlay.classList.remove('show');
  if (ls) {
    ls.style.transition = 'opacity 0.3s ease';
    ls.style.opacity = '0';
    setTimeout(function() {
      ls.classList.remove('visible');
      ls.style.opacity = '';
      ls.style.transition = '';
      ls.style.display = 'none';
      sanitizeInteractionLayers();
    }, 300);
  }
}

function showLockScreen(status) {
  var ls = document.getElementById('lock-screen');
  if (!ls) return false;
  setAppShellHidden(true);
  var successOverlay = document.getElementById('ls-success');
  if (successOverlay) successOverlay.classList.remove('show');
  if (typeof closeShortcuts === 'function') closeShortcuts();
  document.querySelectorAll('.mo.open').forEach(function(modal) {
    modal.classList.remove('open');
  });
  document.body.classList.remove('sidebar-open');
  ls.style.display = 'flex';
  ls.style.opacity = '1';
  ls.classList.add('visible');
  lsSpawnParticles();
  var storedUser = status && status.username ? status.username : '';
  var lsUser = document.getElementById('ls-username');
  if (lsUser) {
    lsUser.readOnly = true;
    lsUser.value = storedUser || '';
  }
  setTimeout(function() {
    var lsPass = document.getElementById('ls-password');
    if (lsPass) lsPass.focus();
  }, 60);
  return true;
}

async function checkLockOnStartup() {
  var s = DB.settings();
  if (!s || !s.tLck) { syncLockEnabledFlag(false); return false; }
  var status = securityBridge().getSecurityStatus ? await securityBridge().getSecurityStatus() : { hasPassword: false, username: '' };
  if (!status.hasPassword) { syncLockEnabledFlag(false); return false; }
  syncLockEnabledFlag(true);
  var unlocked = sessionStorage.getItem('vos-unlocked');
  if (unlocked) return false;
  return showLockScreen(status);

  var s = DB.settings();
  if (!s || !s.tLck) return;
  var stored = localStorage.getItem('vos-app-pin');
  if (!stored) return;
  var unlocked = sessionStorage.getItem('vos-unlocked');
  if (unlocked) return;
  // Show new login screen
  var ls = document.getElementById('lock-screen');
  if (ls) {
    ls.style.display = 'flex';
    ls.classList.add('visible');
    // Spawn particles
    lsSpawnParticles();
    // Pre-fill username if saved
    var storedUser = localStorage.getItem('vos-app-username') || '';
    var lsUser = document.getElementById('ls-username');
    if (lsUser && storedUser) lsUser.value = storedUser;
    // Focus password
    setTimeout(function() {
      var lsPass = document.getElementById('ls-password');
      if (lsPass) lsPass.focus();
    }, 400);
  }
}

// Update password info bar when settings page loads
function refreshLockPinInfo() {
  Promise.resolve((async function() {
    var info = document.getElementById('lock-pin-info');
    if (!info) return;
    var status = securityBridge().getSecurityStatus ? await securityBridge().getSecurityStatus() : { hasPassword: false };
    info.style.display = status.hasPassword ? 'flex' : 'none';
  })()).catch(function() {});
  return;
  var info = document.getElementById('lock-pin-info');
  if (!info) return;
  var hasPass = !!localStorage.getItem('vos-app-pin');
  info.style.display = hasPass ? 'flex' : 'none';
}

// Stub functions kept for backward compat (no-ops now)
function lockNumpad(){}
function lockNumpadClear(){}
function onLockPinInput(){}
function updateLockDots(){}
function submitLockPin(){}

