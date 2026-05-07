function expCategoryLabel(cat) {
  var map = {
    daily: 'Daily',
    inventory: 'Inventory',
    rent: 'Rent',
    salary: 'Salary',
    utilities: 'Utilities',
    transport: 'Transport',
    marketing: 'Marketing',
    maintenance: 'Maintenance',
    other: 'Other'
  };
  return map[cat] || 'Other';
}

function getExpenses() {
  return DB.expenses().slice().sort(function(a, b) {
    return new Date((b.date || '') + 'T' + (b.time || '00:00')) - new Date((a.date || '') + 'T' + (a.time || '00:00'));
  });
}

function setTodayExpDate() {
  var today = new Date().toISOString().split('T')[0];
  var exDay = document.getElementById('ex-day');
  if (exDay) exDay.value = today;
  renderDailyExpenses();
}

function fillExpPreset(title, cat) {
  document.getElementById('ex-title-inp').value = title;
  document.getElementById('ex-cat-inp').value = cat;
  document.getElementById('ex-amt-inp').focus();
}

function openExpMod(cat, editId) {
  var now = new Date();
  var editEl = document.getElementById('ex-edit-id');
  var saveBtn = document.getElementById('ex-save-btn');
  editEl.value = editId || '';
  if (editId) {
    var exp = getExpenses().find(function(e) { return e.id === editId; });
    if (!exp) return;
    document.getElementById('mod-exp-title').textContent = 'Edit Expense';
    document.getElementById('ex-title-inp').value = exp.title;
    document.getElementById('ex-amt-inp').value = exp.amount;
    document.getElementById('ex-cat-inp').value = exp.category;
    document.getElementById('ex-date-inp').value = exp.date;
    document.getElementById('ex-time-inp').value = exp.time || '00:00';
    document.getElementById('ex-mode-inp').value = exp.mode || 'cash';
    document.getElementById('ex-vendor-inp').value = exp.vendor || '';
    document.getElementById('ex-ref-inp').value = exp.ref || '';
    document.getElementById('ex-note-inp').value = exp.note || '';
    if (saveBtn) saveBtn.textContent = 'Update Expense';
  } else {
    document.getElementById('mod-exp-title').textContent = cat === 'daily' ? 'Add Daily Expense' : 'Add Expense';
    document.getElementById('ex-title-inp').value = '';
    document.getElementById('ex-amt-inp').value = '';
    document.getElementById('ex-cat-inp').value = cat || 'daily';
    document.getElementById('ex-date-inp').value = now.toISOString().split('T')[0];
    document.getElementById('ex-time-inp').value = now.toTimeString().slice(0,5);
    document.getElementById('ex-mode-inp').value = 'cash';
    document.getElementById('ex-vendor-inp').value = '';
    document.getElementById('ex-ref-inp').value = '';
    document.getElementById('ex-note-inp').value = '';
    if (saveBtn) saveBtn.textContent = 'Save Expense';
  }
  openMod('mod-exp');
}

function saveExpense() {
  var title = document.getElementById('ex-title-inp').value.trim();
  var amount = parseFloat(document.getElementById('ex-amt-inp').value);
  if (!title) { toast('Expense title required!'); return; }
  if (!amount || amount <= 0) { toast('Enter valid expense amount!'); return; }
  var editId = document.getElementById('ex-edit-id').value;
  var expenses = getExpenses();
  var rec = {
    id: editId ? Number(editId) : Date.now(),
    title: title,
    amount: amount,
    category: document.getElementById('ex-cat-inp').value,
    date: document.getElementById('ex-date-inp').value,
    time: document.getElementById('ex-time-inp').value || '00:00',
    mode: document.getElementById('ex-mode-inp').value,
    vendor: document.getElementById('ex-vendor-inp').value.trim(),
    ref: document.getElementById('ex-ref-inp').value.trim(),
    note: document.getElementById('ex-note-inp').value.trim()
  };
  if (editId) {
    var idx = expenses.findIndex(function(e) { return e.id === Number(editId); });
    if (idx >= 0) expenses[idx] = rec; else expenses.push(rec);
  } else {
    expenses.push(rec);
  }
  DB.set('expenses', expenses);
  closeMod('mod-exp');
  setTimeout(function() {
    initExpenses();
    updateDash();
    renderReportsIfVisible();
  }, 50);
  toast(editId ? 'Expense updated!' : 'Expense saved!');
}

function delExpense(id) {
  if (!confirm('Delete this expense?')) return;
  DB.set('expenses', getExpenses().filter(function(e) { return e.id !== id; }));
  initExpenses();
  updateDash();
  renderReportsIfVisible();
  toast('Expense deleted');
}

function initExpenses() {
  var today = new Date().toISOString().split('T')[0];
  var dayInput = document.getElementById('ex-day');
  if (dayInput) dayInput.value = today; // always reset to today on page load
  renderExpenseStats();
  renderExpenses();
  renderDailyExpenses();
}

function renderExpenseStats() {
  var expenses = getExpenses();
  var today = new Date().toISOString().split('T')[0];
  var monthPrefix = today.slice(0,7);
  var monthExpenses = expenses.filter(function(e) { return String(e.date || '').slice(0,7) === monthPrefix; });
  var todayExpenses = expenses.filter(function(e) { return e.date === today; });
  var monthTotal = monthExpenses.reduce(function(s, e) { return s + (parseFloat(e.amount) || 0); }, 0);
  var todayTotal = todayExpenses.reduce(function(s, e) { return s + (parseFloat(e.amount) || 0); }, 0);
  var daysActive = Array.from(new Set(monthExpenses.map(function(e) { return e.date; }))).length || 1;
  var avg = monthTotal / daysActive;
  var catTotals = {};
  monthExpenses.forEach(function(e) {
    catTotals[e.category] = (catTotals[e.category] || 0) + (parseFloat(e.amount) || 0);
  });
  var topCat = Object.keys(catTotals).sort(function(a, b) { return catTotals[b] - catTotals[a]; })[0];
  document.getElementById('ex-month').textContent = '₹' + monthTotal.toFixed(0);
  document.getElementById('ex-month-sub').textContent = monthExpenses.length + ' entries this month';
  document.getElementById('ex-today').textContent = '₹' + todayTotal.toFixed(0);
  document.getElementById('ex-avg').textContent = '₹' + avg.toFixed(0);
  document.getElementById('ex-top-cat').textContent = topCat ? expCategoryLabel(topCat) : '-';
  document.getElementById('ex-top-cat-sub').textContent = topCat ? '₹' + catTotals[topCat].toFixed(0) + ' this month' : 'No expenses yet';
  document.getElementById('ex-daily-box').textContent = '₹' + todayTotal.toFixed(0);
  document.getElementById('ex-daily-box-sub').textContent = todayExpenses.length ? todayExpenses.length + ' logged today' : 'No entries for today';
  drawExpenseLine(monthExpenses);
  drawExpenseDonut(catTotals);
}

function renderExpenses() {
  var q = (document.getElementById('ex-srch').value || '').toLowerCase();
  var flt = document.getElementById('ex-flt').value;
  var expenses = getExpenses();
  if (flt !== 'all') expenses = expenses.filter(function(e) { return e.category === flt; });
  if (q) {
    expenses = expenses.filter(function(e) {
      return (e.title || '').toLowerCase().indexOf(q) >= 0 ||
        (e.category || '').toLowerCase().indexOf(q) >= 0 ||
        (e.vendor || '').toLowerCase().indexOf(q) >= 0 ||
        (e.note || '').toLowerCase().indexOf(q) >= 0 ||
        (e.ref || '').toLowerCase().indexOf(q) >= 0;
    });
  }
  var tbody = document.getElementById('ex-body');
  var tfoot = document.getElementById('ex-foot');
  var filteredTotal = document.getElementById('ex-filtered-total');
  if (!expenses.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="dempty">NO EXPENSES FOUND</td></tr>';
    if (tfoot) tfoot.style.display = 'none';
    return;
  }
  var total = expenses.reduce(function(s, e) { return s + (parseFloat(e.amount) || 0); }, 0);
  if (tfoot) tfoot.style.display = '';
  if (filteredTotal) filteredTotal.textContent = '₹' + total.toFixed(2);
  var html = '';
  expenses.forEach(function(e) {
    html += '<tr>';
    html += '<td style="font-family:monospace;font-size:11px">' + e.date + '<br><span style="color:var(--muted)">' + (e.time || '00:00') + '</span></td>';
    html += '<td><div style="font-weight:600">' + e.title + '</div>';
    if (e.ref) html += '<div style="font-size:10px;color:var(--accent);font-family:monospace">Ref: ' + e.ref + '</div>';
    if (e.note) html += '<div style="font-size:11px;color:var(--muted)">' + e.note + '</div>';
    html += '</td>';
    html += '<td><span class="tag tb2">' + expCategoryLabel(e.category) + '</span></td>';
    html += '<td>' + (e.vendor || '—') + '</td>';
    html += '<td>' + String(e.mode || 'cash').toUpperCase() + '</td>';
    html += '<td style="font-family:sans-serif;font-weight:700;color:var(--red)">₹' + (parseFloat(e.amount) || 0).toFixed(2) + '</td>';
    html += '<td><div style="display:flex;gap:4px;">';
    html += '<button class="btn btn-s btn-sm" style="font-size:11px;padding:3px 7px;" onclick="openExpMod(null,' + e.id + ')">Edit</button>';
    html += '<button class="delbtn" onclick="delExpense(' + e.id + ')">✕</button>';
    html += '</div></td>';
    html += '</tr>';
  });
  tbody.innerHTML = html;
}

function renderDailyExpenses() {
  var date = document.getElementById('ex-day').value || new Date().toISOString().split('T')[0];
  var expenses = getExpenses().filter(function(e) { return e.date === date; });
  var tbody = document.getElementById('ex-day-body');
  if (!expenses.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="dempty">NO DAILY EXPENSES FOR THIS DATE</td></tr>';
    return;
  }
  var html = '';
  expenses.forEach(function(e) {
    html += '<tr>';
    html += '<td style="font-family:DM Mono,monospace;font-size:11px">' + (e.time || '00:00') + '</td>';
    html += '<td>' + e.title + '</td>';
    html += '<td><span class="tag tg">' + expCategoryLabel(e.category) + '</span></td>';
    html += '<td style="font-weight:700;color:var(--red)">₹' + (parseFloat(e.amount) || 0).toFixed(2) + '</td>';
    html += '</tr>';
  });
  tbody.innerHTML = html;
}

function chartTheme() {
  var styles = getComputedStyle(document.body);
  return {
    text: styles.getPropertyValue('--text').trim() || '#182334',
    muted: styles.getPropertyValue('--muted').trim() || '#7f8ea3',
    border: styles.getPropertyValue('--border').trim() || '#dbe4ee',
    accent: styles.getPropertyValue('--accent').trim() || '#1696d2'
  };
}

function setupChartCanvas(canvas) {
  if (!canvas) return null;
  var ratio = window.devicePixelRatio || 1;
  var cssWidth = Math.max(1, Math.round(canvas.clientWidth || canvas.width));
  var cssHeight = Math.max(1, Math.round(canvas.clientHeight || canvas.height));
  if (!cssWidth || !cssHeight) return null;
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  var backingWidth = Math.max(1, Math.round(cssWidth * ratio));
  var backingHeight = Math.max(1, Math.round(cssHeight * ratio));
  if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
    canvas.width = backingWidth;
    canvas.height = backingHeight;
  }
  var ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  return { ctx: ctx, w: cssWidth, h: cssHeight };
}

function roundRectPath(ctx, x, y, w, h, r) {
  var radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawChartEmpty(canvasId, title, subtitle) {
  var chart = setupChartCanvas(document.getElementById(canvasId));
  if (!chart) return;
  var ctx = chart.ctx, w = chart.w, h = chart.h;
  var theme = chartTheme();
  roundRectPath(ctx, 0.5, 0.5, w - 1, h - 1, 14);
  ctx.fillStyle = document.body.getAttribute('data-theme') === 'light' ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.02)';
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.text;
  ctx.font = '600 14px DM Sans';
  ctx.fillText(title, w / 2, (h / 2) - 4);
  ctx.fillStyle = theme.muted;
  ctx.font = '12px DM Sans';
  ctx.fillText(subtitle || 'No data available', w / 2, (h / 2) + 18);
}



function mountBusinessPages() {
  var reportsPage = document.getElementById('page-reports');
  if (reportsPage) {
    reportsPage.innerHTML = [
      '<div class="tabs">',
      '<button class="tab active" onclick="goRptTab(\'rep-overview\',this)">Overview</button>',
      '<button class="tab" onclick="goRptTab(\'rep-collections\',this)">Collections</button>',
      '<button class="tab" onclick="goRptTab(\'rep-inventory\',this)">Inventory</button>',
      '<button class="tab" onclick="goRptTab(\'rep-gstr\',this)">GSTR Report</button>',
      '<button class="tab" onclick="goRptTab(\'rep-pnl\',this)">P&amp;L Account</button>',
      '</div>',

      '<div class="ksec active" id="rep-overview">',
      '<div class="stat-row">',
      '<div class="sc g"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Gross Sales</div><div class="sc-ico">GS</div></div><div class="sc-val" id="ov-sales">Rs. 0</div><div class="sc-sub">Selected month revenue</div><div class="sc-bar"></div></div>',
      '<div class="sc b"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Net Profit</div><div class="sc-ico">NP</div></div><div class="sc-val" id="ov-profit">Rs. 0</div><div class="sc-sub">After expenses</div><div class="sc-bar"></div></div>',
      '<div class="sc y"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Collections</div><div class="sc-ico">CL</div></div><div class="sc-val" id="ov-collections">Rs. 0</div><div class="sc-sub">Recovered in month</div><div class="sc-bar"></div></div>',
      '<div class="sc r"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Receivable</div><div class="sc-ico">AR</div></div><div class="sc-val" id="ov-receivable">Rs. 0</div><div class="sc-sub">Outstanding customer dues</div><div class="sc-bar"></div></div>',
      '</div>',
      '<div class="two-col"><div class="stack">',
      '<div class="bcard"><div class="bcard-h">Business Pulse</div><div class="bcard-b">',
      '<div class="toolbar"><input class="fi" type="month" id="ov-month" onchange="renderOverviewReport()"><button class="btn btn-s btn-sm" onclick="setCurrentReportMonth(\'ov-month\');renderOverviewReport()">Use Current Month</button></div>',
      '<div class="mini-grid" style="margin-top:14px;"><div class="mini-stat"><div class="mini-stat-lbl">Bills</div><div class="mini-stat-val" id="ov-bills">0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Avg Bill</div><div class="mini-stat-val" id="ov-avg">Rs. 0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Active Customers</div><div class="mini-stat-val" id="ov-customers">0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Quotation Pipeline</div><div class="mini-stat-val" id="ov-quote">0 / Rs. 0</div></div></div>',
      '<div class="chart-card" style="margin-top:14px;"><div class="chart-head"><div><div class="chart-title">Sales vs Expenses</div><div class="chart-sub">Last 6 months performance view</div></div></div><div class="chart-body chart-tip-wrap"><canvas id="ov-trend-chart" class="chart-canvas" width="420" height="220"></canvas><div class="chart-tip" id="ov-trend-chart-tip"></div></div></div>',
      '</div></div>',
      '<div class="bcard"><div class="bcard-h">Collections vs Credit Sales</div><div class="bcard-b"><div class="chart-card" style="margin-top:0;"><div class="chart-body chart-tip-wrap"><canvas id="ov-cash-chart" class="chart-canvas" width="420" height="220"></canvas><div class="chart-tip" id="ov-cash-chart-tip"></div></div></div></div></div>',
      '</div><div class="stack">',
      '<div class="bcard"><div class="bcard-h">Top Selling Items</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Item</th><th>Qty</th><th>Revenue</th></tr></thead><tbody id="ov-top-items-body"></tbody></table></div></div></div>',
      '<div class="bcard"><div class="bcard-h">Top Customers</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Customer</th><th>Value</th></tr></thead><tbody id="ov-top-customers-body"></tbody></table></div></div></div>',
      '<div class="bcard"><div class="bcard-h">Key Insights</div><div class="bcard-b"><div class="cat-list" id="ov-insights"></div></div></div>',
      '</div></div>',
      '</div>',

      '<div class="ksec" id="rep-collections">',
      '<div class="stat-row">',
      '<div class="sc g"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Receivable</div><div class="sc-ico">AR</div></div><div class="sc-val" id="col-recv">Rs. 0</div><div class="sc-sub">Total customer dues</div><div class="sc-bar"></div></div>',
      '<div class="sc b"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Payable</div><div class="sc-ico">AP</div></div><div class="sc-val" id="col-payable">Rs. 0</div><div class="sc-sub">Supplier obligations</div><div class="sc-bar"></div></div>',
      '<div class="sc y"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Debtors</div><div class="sc-ico">DB</div></div><div class="sc-val" id="col-debtors">0</div><div class="sc-sub">Accounts with due balance</div><div class="sc-bar"></div></div>',
      '<div class="sc r"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Collected</div><div class="sc-ico">RC</div></div><div class="sc-val" id="col-collected">Rs. 0</div><div class="sc-sub">Recovered this month</div><div class="sc-bar"></div></div>',
      '</div>',
      '<div class="two-col"><div class="stack">',
      '<div class="bcard"><div class="bcard-h">Collections Pulse</div><div class="bcard-b">',
      '<div class="toolbar"><input class="fi" type="month" id="col-month" onchange="renderCollectionsReport()"><button class="btn btn-s btn-sm" onclick="setCurrentReportMonth(\'col-month\');renderCollectionsReport()">Use Current Month</button></div>',
      '<div class="mini-grid" style="margin-top:14px;"><div class="mini-stat"><div class="mini-stat-lbl">Cash Sales</div><div class="mini-stat-val" id="col-cash">Rs. 0</div></div><div class="mini-stat"><div class="mini-stat-lbl">UPI Sales</div><div class="mini-stat-val" id="col-upi">Rs. 0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Credit Sales</div><div class="mini-stat-val" id="col-credit">Rs. 0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Overdue 30+</div><div class="mini-stat-val" id="col-overdue">0</div></div></div>',
      '<div class="chart-card" style="margin-top:14px;"><div class="chart-head"><div><div class="chart-title">Udhar vs Payments</div><div class="chart-sub">Last 6 months khata movement</div></div></div><div class="chart-body chart-tip-wrap"><canvas id="col-trend-chart" class="chart-canvas" width="420" height="220"></canvas><div class="chart-tip" id="col-trend-chart-tip"></div></div></div>',
      '</div></div>',
      '</div><div class="stack">',
      '<div class="bcard"><div class="bcard-h">Top Debtors</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Customer</th><th>Phone</th><th>Balance</th><th>Last Entry</th><th>Age</th></tr></thead><tbody id="col-debtors-body"></tbody></table></div></div></div>',
      '<div class="bcard"><div class="bcard-h">Largest Bills</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Bill</th><th>Date</th><th>Customer</th><th>Mode</th><th>Total</th></tr></thead><tbody id="col-bills-body"></tbody></table></div></div></div>',
      '</div></div>',
      '</div>',

      '<div class="ksec" id="rep-inventory">',
      '<div class="stat-row">',
      '<div class="sc g"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Stock Value</div><div class="sc-ico">SV</div></div><div class="sc-val" id="inv-value">Rs. 0</div><div class="sc-sub">Cost value of current stock</div><div class="sc-bar"></div></div>',
      '<div class="sc b"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Low Stock</div><div class="sc-ico">LS</div></div><div class="sc-val" id="inv-low">0</div><div class="sc-sub">Items below threshold</div><div class="sc-bar"></div></div>',
      '<div class="sc y"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Out Of Stock</div><div class="sc-ico">OS</div></div><div class="sc-val" id="inv-out">0</div><div class="sc-sub">Immediate replenishment risk</div><div class="sc-bar"></div></div>',
      '<div class="sc r"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Sales Potential</div><div class="sc-ico">SP</div></div><div class="sc-val" id="inv-sales-potential">Rs. 0</div><div class="sc-sub">MRP potential of stock</div><div class="sc-bar"></div></div>',
      '</div>',
      '<div class="two-col"><div class="stack">',
      '<div class="bcard"><div class="bcard-h">Inventory Health</div><div class="bcard-b">',
      '<div class="toolbar"><input class="fi" type="month" id="inv-month" onchange="renderInventoryReport()"><button class="btn btn-s btn-sm" onclick="setCurrentReportMonth(\'inv-month\');renderInventoryReport()">Use Current Month</button></div>',
      '<div class="mini-grid" style="margin-top:14px;"><div class="mini-stat"><div class="mini-stat-lbl">SKUs</div><div class="mini-stat-val" id="inv-skus">0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Purchase Spend</div><div class="mini-stat-val" id="inv-purchase">Rs. 0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Movers</div><div class="mini-stat-val" id="inv-movers">0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Dead Stock</div><div class="mini-stat-val" id="inv-dead">0</div></div></div>',
      '<div class="chart-card" style="margin-top:14px;"><div class="chart-head"><div><div class="chart-title">Stock Risk Monitor</div><div class="chart-sub">Current stock vs minimum threshold</div></div></div><div class="chart-body chart-tip-wrap"><canvas id="inv-stock-chart" class="chart-canvas" width="420" height="220"></canvas><div class="chart-tip" id="inv-stock-chart-tip"></div></div></div>',
      '</div></div>',
      '</div><div class="stack">',
      '<div class="bcard"><div class="bcard-h">Low Stock Items</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Item</th><th>Stock</th><th>Min</th><th>Value</th></tr></thead><tbody id="inv-risk-body"></tbody></table></div></div></div>',
      '<div class="bcard"><div class="bcard-h">Top Movers</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Item</th><th>Sold Qty</th><th>Revenue</th><th>In Stock</th></tr></thead><tbody id="inv-movers-body"></tbody></table></div></div></div>',
      '</div></div>',
      '</div>',

      '<div class="ksec" id="rep-gstr">',
      '<div class="stat-row">',
      '<div class="sc g"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">GST Sales</div><div class="sc-ico">T</div></div><div class="sc-val" id="gstr-sales">Rs. 0</div><div class="sc-sub" id="gstr-sales-sub">Selected month</div><div class="sc-bar"></div></div>',
      '<div class="sc b"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Taxable Value</div><div class="sc-ico">Rs</div></div><div class="sc-val" id="gstr-taxable">Rs. 0</div><div class="sc-sub">Before tax</div><div class="sc-bar"></div></div>',
      '<div class="sc y"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Output GST</div><div class="sc-ico">%</div></div><div class="sc-val" id="gstr-tax">Rs. 0</div><div class="sc-sub">CGST + SGST</div><div class="sc-bar"></div></div>',
      '<div class="sc r"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">B2B Bills</div><div class="sc-ico">B</div></div><div class="sc-val" id="gstr-b2b">0</div><div class="sc-sub" id="gstr-b2c">B2C: 0</div><div class="sc-bar"></div></div>',
      '</div>',
      '<div class="two-col"><div class="stack"><div class="bcard"><div class="bcard-h">GSTR Summary</div><div class="bcard-b">',
      '<div class="toolbar"><input class="fi" type="month" id="gstr-month" onchange="renderGstrReport()"><button class="btn btn-s btn-sm" onclick="setCurrentReportMonth(\'gstr-month\');renderGstrReport()">Use Current Month</button></div>',
      '<div class="soft-card report-note-strip" style="margin-top:14px;font-size:12px;">Note:- GST / P&amp;L calculations are estimates based on your entries, always consult an accountant.</div>',
      '<div class="mini-grid" style="margin-top:14px;"><div class="mini-stat"><div class="mini-stat-lbl">CGST</div><div class="mini-stat-val" id="gstr-cgst">Rs. 0</div></div><div class="mini-stat"><div class="mini-stat-lbl">SGST</div><div class="mini-stat-val" id="gstr-sgst">Rs. 0</div></div><div class="mini-stat"><div class="mini-stat-lbl">Avg Bill</div><div class="mini-stat-val" id="gstr-avg">Rs. 0</div></div></div>',
      '<div class="chart-card" style="margin-top:14px;"><div class="chart-head"><div><div class="chart-title">GST By Tax Slab</div><div class="chart-sub">Taxable value and output tax by rate</div></div></div><div class="chart-body chart-tip-wrap"><canvas id="gstr-chart" class="chart-canvas" width="420" height="220"></canvas><div class="chart-tip" id="gstr-chart-tip"></div></div></div>',
      '</div></div></div>',
      '<div class="stack"><div class="bcard"><div class="bcard-h" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span>GST Rate Breakdown</span><div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-s btn-sm" onclick="printGstrReport()">Print GSTR</button><button class="btn btn-s btn-sm" onclick="exportGstrCsv()">Export GST CSV</button><button class="btn btn-s btn-sm" onclick="exportHsnCsv()">Export HSN CSV</button><button class="btn btn-s btn-sm" onclick="saveGstrPdf()">Save PDF</button></div></div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Rate</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>Total GST</th><th>Invoices</th></tr></thead><tbody id="gstr-rate-body"></tbody></table></div></div></div>',
      '<div class="bcard"><div class="bcard-h">GST Invoice Register</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Bill</th><th>Date</th><th>Party</th><th>Type</th><th>Taxable</th><th>GST</th><th>Total</th></tr></thead><tbody id="gstr-bill-body"></tbody></table></div></div></div>',
      '<div class="bcard"><div class="bcard-h">HSN-Wise Summary</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>HSN</th><th>Description</th><th>Rate</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>Total GST</th></tr></thead><tbody id="gstr-hsn-body"></tbody></table></div></div></div></div>',
      '</div></div>',

      '<div class="ksec" id="rep-pnl">',
      '<div class="stat-row">',
      '<div class="sc g"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Net Sales</div><div class="sc-ico">Rs</div></div><div class="sc-val" id="pnl-sales">Rs. 0</div><div class="sc-sub">Excluding GST</div><div class="sc-bar"></div></div>',
      '<div class="sc b"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Gross Profit</div><div class="sc-ico">GP</div></div><div class="sc-val" id="pnl-gross">Rs. 0</div><div class="sc-sub">Sales less COGS</div><div class="sc-bar"></div></div>',
      '<div class="sc y"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Expenses</div><div class="sc-ico">EX</div></div><div class="sc-val" id="pnl-expenses">Rs. 0</div><div class="sc-sub">Operating spent</div><div class="sc-bar"></div></div>',
      '<div class="sc r" id="pnl-net-card"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl" id="pnl-net-lbl">Net Profit / Loss</div><div class="sc-ico">NP</div></div><div class="sc-val" id="pnl-net">Rs. 0</div><div class="sc-sub" id="pnl-margin">Margin 0%</div><div class="sc-bar"></div></div>',
      '</div>',
      '<div class="two-col"><div class="stack"><div class="bcard"><div class="bcard-h" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span>Profit &amp; Loss Account</span><div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-s btn-sm" onclick="printPnlReport()">Print P&amp;L</button><button class="btn btn-s btn-sm" onclick="exportPnlCsv()">Export P&amp;L CSV</button><button class="btn btn-s btn-sm" onclick="savePnlPdf()">Save PDF</button></div></div><div class="bcard-b">',
      '<div class="toolbar"><input class="fi" type="month" id="pnl-month" onchange="renderPnlReport()"><button class="btn btn-s btn-sm" onclick="setCurrentReportMonth(\'pnl-month\');renderPnlReport()">Use Current Month</button></div>',
      '<div class="soft-card report-note-strip" style="margin-top:14px;font-size:12px;">Note:- GST / P&amp;L calculations are estimates based on your entries, always consult an accountant.</div>',
      '<div class="sumrows" style="margin-top:16px;"><div class="srow"><span>Revenue (Taxable Sales)</span><span id="pnl-row-sales">Rs. 0.00</span></div><div class="srow"><span>Cost of Goods Sold</span><span id="pnl-row-cogs">Rs. 0.00</span></div><div class="srow stotal"><span>Gross Profit</span><span id="pnl-row-gross">Rs. 0.00</span></div><div class="srow"><span>Operating Expenses</span><span id="pnl-row-expenses">Rs. 0.00</span></div><div class="srow"><span>Inventory Expenses (excl. from OpEx)</span><span id="pnl-row-purchases">Rs. 0.00</span></div><div class="srow stotal"><span>Net Profit / Loss</span><span id="pnl-row-net">Rs. 0.00</span></div></div>',
      '<div class="chart-card" style="margin-top:14px;"><div class="chart-head"><div><div class="chart-title">Profit Snapshot</div><div class="chart-sub">Sales, cost, expenses and final result</div></div></div><div class="chart-body chart-tip-wrap"><canvas id="pnl-chart" class="chart-canvas" width="420" height="220"></canvas><div class="chart-tip" id="pnl-chart-tip"></div></div></div>',
      '</div></div></div>',
      '<div class="stack"><div class="bcard"><div class="bcard-h">Expense Mix</div><div class="bcard-b"><div id="pnl-expense-list" class="cat-list"></div></div></div><div class="bcard"><div class="bcard-h">P&amp;L Notes</div><div class="bcard-b"><div class="cat-list" id="pnl-notes"></div></div></div></div></div>',
      '</div>'
    ].join('');
    // Ensure a visible section/tab after injection and trigger reports init
    var postInitReports = function() {
      try {
        var rp = document.getElementById('page-reports');
        if (rp) {
          var firstTab = rp.querySelector('.tab');
          var firstSec = rp.querySelector('.ksec');
          if (firstTab && !firstTab.classList.contains('active')) firstTab.classList.add('active');
          if (firstSec && !firstSec.classList.contains('active')) firstSec.classList.add('active');
          // Initialize all report elements with current month
          var cur = new Date().toISOString().slice(0, 7);
          ['ov-month', 'col-month', 'inv-month', 'gstr-month', 'pnl-month'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el && !el.value) el.value = cur;
          });
          // Trigger report initialization
          if (typeof initReports === 'function') {
            try {
              initReports();
            } catch (e) {
              console.error('initReports failed:', e);
            }
          }
        }
      } catch (e) {
        console.error('mountBusinessPages post-init failed', e);
      }
    };
    // Call immediately if DOM is ready, otherwise defer
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', postInitReports, { once: true });
    } else {
      setTimeout(postInitReports, 0);
    }
  }
  var registersPage = document.getElementById('page-registers');
  if (registersPage) {
    registersPage.innerHTML = [
      '<div class="reg-shell">',
      '<div class="bcard reg-shell-card">',
      '<div class="bcard-h reg-hub-head">',
      '<div><div class="reg-page-kicker">Core Register Space</div><span>Registers</span><div class="chart-sub">Open month-wise registers, keep the same columns, and share polished exports without touching any business logic.</div></div>',
      '<div class="reg-hub-actions"><label class="reg-year-wrap"><span>Year</span><select class="fsel" id="reg-year-filter" onchange="onRegisterYearChange(this.value)"></select></label><button class="btn btn-s btn-sm" onclick="openRegisterShareModal()">Share</button><button class="btn btn-s btn-sm" onclick="renderRegistersHub(true)">Refresh</button></div>',
      '</div>',
      '<div class="bcard-b">',
      '<div class="reg-summary-row">',
      '<div class="reg-summary-card"><span>Active Year</span><strong id="reg-active-year">--</strong></div>',
      '<div class="reg-summary-card"><span>Months</span><strong id="reg-month-count">0</strong></div>',
      '<div class="reg-summary-card"><span>Registers</span><strong id="reg-tab-count">0</strong></div>',
      '<div class="reg-summary-card"><span>Selected To Share</span><strong id="reg-selected-count">0</strong></div>',
      '</div>',
      '<div class="reg-month-grid" id="reg-month-grid"></div>',
      '</div>',
      '</div>',
      '</div>'
    ].join('');
  }
  // Suppliers page HTML is now baked directly into static HTML - no injection needed
}

function ensureReportsPageMounted() {
  var rp = document.getElementById('page-reports');
  if (!rp) return false;
  
  // Check if reports structure exists - if not, remount
  var tabs = rp.querySelectorAll('.tab');
  if (!tabs || tabs.length === 0) {
    // Structure is missing, but don't try to remount as it might cause conflicts
    // Instead, just try to trigger initialization of what exists
    console.warn('Reports page structure missing - reinitializing');
    return false;
  }
  
  // Always ensure at least one tab and section is visible and active
  var activeTab = rp.querySelector('.tab.active');
  var activeSec = rp.querySelector('.ksec.active');
  
  if (!activeTab || !activeSec) {
    // Reset to first tab/section
    var firstTab = tabs[0];
    var firstSec = rp.querySelector('.ksec');
    
    if (firstTab) {
      rp.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
      firstTab.classList.add('active');
    }
    
    if (firstSec) {
      rp.querySelectorAll('.ksec').forEach(function(s) { s.classList.remove('active'); });
      firstSec.classList.add('active');
    }
  }
  
  return true;
}
