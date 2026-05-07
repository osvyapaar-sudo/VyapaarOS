// ── ITEM MASTER ──
function renderItems() {
  var q = (document.getElementById('im-srch') ? document.getElementById('im-srch').value : '').toLowerCase();
  var items = getItems();
  if (q) items = items.filter(function(i) { return i.name.toLowerCase().indexOf(q) >= 0; });
  var tbody = document.getElementById('im-body');
  if (!items.length) { tbody.innerHTML = '<tr><td colspan="6" class="dempty">NO ITEMS — ADD YOUR FIRST ITEM</td></tr>'; return; }
  var html = '';
  items.forEach(function(item, i) {
    html += '<tr>';
    html += '<td style="color:var(--muted)">' + (i + 1) + '</td>';
    html += '<td style="font-weight:500">' + item.name + '</td>';
    html += '<td><span class="tag" style="background:var(--surface);color:var(--t2)">' + item.unit + '</span></td>';
    html += '<td style="font-family:DM Mono,monospace;color:var(--accent)">₹' + item.rate + '</td>';
    html += '<td>' + item.gst + '%</td>';
    html += '<td><div style="display:flex;gap:5px">';
    html += '<button class="btn btn-s btn-sm" onclick="openItemMod(' + i + ')">Edit</button>';
    html += '<button class="delbtn" onclick="delItem(' + i + ')">✕</button>';
    html += '</div></td></tr>';
  });
  tbody.innerHTML = html;
}

function openItemMod(idx) {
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
  openMod('mod-item');
}

function saveItem() {
  var name = document.getElementById('im-name').value.trim();
  if (!name) { toast('Item name required!'); return; }
  var item = {
    name: name,
    rate: parseFloat(document.getElementById('im-rate').value) || 0,
    cost: parseFloat(document.getElementById('im-cost').value) || 0,
    unit: document.getElementById('im-unit').value,
    gst: document.getElementById('im-gst').value,
    hsn: document.getElementById('im-hsn').value,
    stock: parseFloat(document.getElementById('im-stock').value) || 0,
    minStock: parseFloat(document.getElementById('im-min').value) || 0,
    sku: document.getElementById('im-sku').value.trim().toUpperCase()
  };
  var items = getItems();
  if (editImIdx >= 0) items[editImIdx] = item; else items.push(item);
  saveItems(items);
  closeMod('mod-item');
  renderItems();
  renderInventory();
  toast(editImIdx >= 0 ? 'Item updated!' : 'Item added!');
}

function delItem(idx) {
  if (!confirm('Delete this item?')) return;
  var items = getItems();
  items.splice(idx, 1);
  saveItems(items);
  renderItems();
  renderInventory();
  toast('Item deleted');
}

function openStockMod(idx, presetMode) {
  var item = getItems()[idx];
  if (!item) return;
  stockEditIdx = idx;
  document.getElementById('mod-stock-title').textContent = 'Update Stock - ' + item.name;
  document.getElementById('stk-name').value = item.name;
  document.getElementById('stk-current').value = item.stock + ' ' + item.unit;
  document.getElementById('stk-qty').value = '';
  if (document.getElementById('stk-rate')) document.getElementById('stk-rate').value = Number(item.rate || 0).toFixed(2);
  if (document.getElementById('stk-cost')) document.getElementById('stk-cost').value = Number(item.cost || 0).toFixed(2);
  document.getElementById('stk-mode').value = presetMode || 'add';
  document.getElementById('stk-note').value = '';
  setStockModeUI(document.getElementById('stk-mode').value);
  openMod('mod-stock');
}

function saveStockAdjust() {
  if (stockEditIdx < 0) return;
  var items = getItems();
  var item = items[stockEditIdx];
  if (!item) return;
  var mode = document.getElementById('stk-mode').value;
  var qty = parseFloat(document.getElementById('stk-qty').value);
  if (isNaN(qty)) { toast('Enter stock quantity!'); return; }
  var rateRaw = document.getElementById('stk-rate') ? String(document.getElementById('stk-rate').value || '').trim() : '';
  var costRaw = document.getElementById('stk-cost') ? String(document.getElementById('stk-cost').value || '').trim() : '';
  var rate = parseFloat(rateRaw);
  var cost = parseFloat(costRaw);
  if (mode === 'add') {
    if (!rateRaw || !costRaw) { toast('Default rate and purchase cost are required for stock addition.'); return; }
    if (isNaN(rate) || rate <= 0 || isNaN(cost) || cost <= 0) { toast('Enter valid default rate and purchase cost.'); return; }
    item.rate = rate;
    item.cost = cost;
  }
  if (mode === 'set') item.stock = Math.max(0, qty);
  if (mode === 'add') item.stock += Math.max(0, qty);
  if (mode === 'remove') item.stock = Math.max(0, item.stock - Math.max(0, qty));
  items[stockEditIdx] = item;
  saveItems(items);
  closeMod('mod-stock');
  renderItems();
  renderInventory();
  toast('Stock updated');
}

function setStockModeUI(mode) {
  var modeEl = document.getElementById('stk-mode');
  var noteEl = document.getElementById('stk-note');
  var titleEl = document.getElementById('mod-stock-title');
  if (modeEl && modeEl.value !== mode) modeEl.value = mode;
  var qtyFieldLabel = document.querySelector('#mod-stock .fg2 .fg:nth-child(2) .flbl');
  if (qtyFieldLabel) qtyFieldLabel.textContent = mode === 'set' ? 'Set Stock Qty' : (mode === 'remove' ? 'Remove Qty' : 'Add Lot Qty');
  var rateInput = document.getElementById('stk-rate');
  var costInput = document.getElementById('stk-cost');
  if (rateInput) rateInput.disabled = mode !== 'add';
  if (costInput) costInput.disabled = mode !== 'add';
  if (rateInput && mode !== 'add') rateInput.title = 'Required only when adding stock';
  if (costInput && mode !== 'add') costInput.title = 'Required only when adding stock';
  if (noteEl) {
    noteEl.placeholder = mode === 'set'
      ? 'Stock count correction, manual update...'
      : (mode === 'remove' ? 'Damage, return, wastage...' : 'Purchase, new lot, inward stock...');
  }
  if (titleEl) titleEl.textContent = mode === 'set' ? 'Set Stock Quantity' : (mode === 'remove' ? 'Reduce Stock' : 'Add New Stock Lot');
}

function applyBillStockDelta(bill, multiplier) {
  var items = getItems();
  var changed = false;
  (bill.items || []).forEach(function(line) {
    var idx = items.findIndex(function(item) { return item.name.toLowerCase() === String(line.name || '').toLowerCase(); });
    if (idx === -1) return;
    items[idx].stock = Math.max(0, (parseFloat(items[idx].stock) || 0) + ((parseFloat(line.qty) || 0) * multiplier));
    changed = true;
  });
  if (changed) saveItems(items);
}


// ── KHATA ──
var activeKCust = null;
var khataImportSide = 'debtor';

function getKBalance(custId) {
  return DB.entries().filter(function(e) { return e.custId === custId; }).reduce(function(s, e) { return e.type === 'credit' ? s + e.amount : s - e.amount; }, 0);
}

function fmtKhataAmountHtml(amount) {
  var value = Math.abs(parseFloat(amount) || 0).toFixed(2);
  return '<span class="kc-currency">&#8377;</span><span class="kc-digits">' + value + '</span>';
}

function khataEntryType(side) {
  return side === 'creditor' ? 'debit' : 'credit';
}

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function createKhataOpeningEntry(custId, amount, side, date, note) {
  amount = parseFloat(amount) || 0;
  if (amount <= 0 || side === 'none') return;
  var entries = DB.entries();
  entries.push({
    id: Date.now() + Math.floor(Math.random() * 1000),
    custId: custId,
    amount: amount,
    desc: note || 'Opening Balance',
    date: date || todayStr(),
    type: khataEntryType(side)
  });
  DB.set('entries', entries);
}

function parseCsvLine(line) {
  var cells = [];
  var cell = '';
  var inQuotes = false;
  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cell += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += ch;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function normalizeImportKey(key) {
  return String(key || '').toLowerCase().replace(/[^a-z]/g, '');
}

function triggerKhataImport(side) {
  khataImportSide = side || 'debtor';
  var input = document.getElementById('khata-import-input');
  input.value = '';
  input.click();
}

function handleKhataImport(event) {
  var file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { toast('Import file too large'); event.target.value = ''; return; }
  var reader = new FileReader();
  reader.onload = function(loadEvent) {
    var text = String(loadEvent.target.result || '').replace(/^\uFEFF/, '').trim();
    if (!text) { toast('Import file is empty'); return; }
    var rows = text.split(/\r?\n/).filter(function(line) { return line.trim(); });
    if (rows.length < 2) { toast('Add header row and data in CSV'); return; }
    if (rows.length > 5000) { toast('Import file has too many rows'); return; }
    var headers = parseCsvLine(rows[0]).map(normalizeImportKey);
    var custs = DB.custs();
    var entries = DB.entries();
    var added = 0;
    for (var i = 1; i < rows.length; i++) {
      var cols = parseCsvLine(rows[i]);
      if (!cols.join('').trim()) continue;
      var row = {};
      headers.forEach(function(header, idx) { row[header] = (cols[idx] || '').trim(); });
      var name = row.name || row.customername || row.partyname;
      if (!name) continue;
      var side = String(row.side || row.type || khataImportSide || 'debtor').toLowerCase();
      if (side === 'supplier' || side === 'vendor' || side === 'cr') side = 'creditor';
      if (side !== 'creditor') side = 'debtor';
      var cust = {
        id: Date.now() + i + Math.floor(Math.random() * 1000),
        name: name,
        ph: row.phone || row.mobile || row.mobileno || row.contact || '',
        addr: row.address || row.city || row.area || '',
        gstin: row.gstin || '',
        kind: side
      };
      custs.push(cust);
      var amount = parseFloat(row.amount || row.openingbalance || row.balance || 0) || 0;
      if (amount > 0) {
        entries.push({
          id: Date.now() + i + 5000 + Math.floor(Math.random() * 1000),
          custId: cust.id,
          amount: amount,
          desc: row.note || row.description || row.remark || 'Opening Balance',
          date: row.date || todayStr(),
          type: khataEntryType(side)
        });
      }
      added++;
    }
    if (!added) { toast('No valid debtor/creditor rows found'); return; }
    DB.set('custs', custs);
    DB.set('entries', entries);
    renderKCusts();
    renderKCreditors();
    if (activeKCust) renderLedger(activeKCust.id);
    toast(added + ' records imported');
  };
  reader.readAsText(file);
}

function renderKCusts() {
  var q = (document.getElementById('kc-srch') ? document.getElementById('kc-srch').value : '').toLowerCase();
  var custs = DB.custs();
  if (q) custs = custs.filter(function(c) { return (c.name || '').toLowerCase().indexOf(q) >= 0 || (c.ph || '').indexOf(q) >= 0; });
  var entries = DB.entries();
  var grid = document.getElementById('k-grid');
  custs = custs.filter(function(c) { return getKBalance(c.id) > 0; });
  if (!custs.length) {
    grid.innerHTML = '<div style="color:var(--muted);font-family:DM Mono,monospace;font-size:11px;letter-spacing:1px;padding:40px;grid-column:1/-1;text-align:center">NO DEBTORS FOUND</div>';
    return;
  }
  var html = '';
  custs.forEach(function(c) {
    var ce = entries.filter(function(e) { return e.custId === c.id; });
    var bal = ce.reduce(function(s, e) { return e.type === 'credit' ? s + e.amount : s - e.amount; }, 0);
    var last = ce[ce.length - 1];
    var daysSince = last ? Math.floor((Date.now() - new Date(last.date)) / 86400000) : null;
    var isOv = bal > 0 && daysSince !== null && daysSince > 30;
    var cardClass = 'kcard' + (isOv ? ' ov' : bal <= 0 ? ' cl' : '');
    var balClass = 'kc-bal';
    var balLabel = 'RECEIVABLE';
    html += '<div class="' + cardClass + '" onclick="openLedger(' + c.id + ')">';
    html += '<div class="kc-name">' + c.name + '</div>';
    html += '<div class="kc-ph">' + (c.ph || 'No phone') + '</div>';
    html += '<div class="' + balClass + '">' + fmtKhataAmountHtml(bal) + '</div>';
    html += '<div class="kc-blbl" style="color:#00e87a">' + balLabel + '</div>';
    html += '<div class="kc-acts">';
    html += '<button class="btn btn-p btn-sm" onclick="event.stopPropagation();quickEntry(' + c.id + ',\'credit\')">+ Udhar</button>';
    html += '<button class="btn btn-s btn-sm" onclick="event.stopPropagation();quickEntry(' + c.id + ',\'debit\')">+ Payment</button>';
    html += '<button class="btn btn-wa btn-sm" onclick="event.stopPropagation();sendReminderById(' + c.id + ')">💬</button>';
    html += '</div></div>';
  });
  grid.innerHTML = html;
}

function renderKCreditors() {
  var q = (document.getElementById('kcr-srch') ? document.getElementById('kcr-srch').value : '').toLowerCase();
  var custs = DB.custs();
  if (q) custs = custs.filter(function(c) { return (c.name || '').toLowerCase().indexOf(q) >= 0 || (c.ph || '').indexOf(q) >= 0; });
  var grid = document.getElementById('kcred-grid');
  custs = custs.filter(function(c) { return getKBalance(c.id) < 0; });
  if (!custs.length) {
    grid.innerHTML = '<div style="color:var(--muted);font-family:DM Mono,monospace;font-size:11px;letter-spacing:1px;padding:40px;grid-column:1/-1;text-align:center">NO CREDITORS FOUND</div>';
    return;
  }
  var html = '';
  custs.forEach(function(c) {
    var bal = getKBalance(c.id);
    html += '<div class="kcard cl" onclick="openLedger(' + c.id + ')">';
    html += '<div class="kc-name">' + c.name + '</div>';
    html += '<div class="kc-ph">' + (c.ph || 'No phone') + '</div>';
    html += '<div class="kc-bal r">' + fmtKhataAmountHtml(bal) + '</div>';
    html += '<div class="kc-blbl" style="color:#ff4d4d">PAYABLE</div>';
    html += '<div class="kc-acts">';
    html += '<button class="btn btn-s btn-sm" onclick="event.stopPropagation();quickEntry(' + c.id + ',\'debit\')">+ Add Due</button>';
    html += '<button class="btn btn-p btn-sm" onclick="event.stopPropagation();quickEntry(' + c.id + ',\'credit\')">+ Payment</button>';
    html += '</div></div>';
  });
  grid.innerHTML = html;
}

function ensureKhataLayout() {
  var tabs = document.querySelector('#page-khata .tabs');
  if (!tabs) return;
  Array.prototype.slice.call(tabs.querySelectorAll('.tab')).forEach(function(tab) {
    var clickVal = tab.getAttribute('onclick') || '';
    if (clickVal.indexOf("goKTab('kled'") >= 0) tab.remove();
  });
  if (!document.getElementById('ksum')) {
    var page = document.getElementById('page-khata');
    if (!page) return;
    var block = document.createElement('div');
    block.className = 'ksec';
    block.id = 'ksum';
    block.innerHTML = [
      '<div class="stat-row">',
      '<div class="sc g"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Total Receivable</div><div class="sc-ico">💰</div></div><div class="sc-val" id="ks-recv">₹0</div><div class="sc-sub">Outstanding from debtors</div><div class="sc-bar"></div></div>',
      '<div class="sc b"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Active Accounts</div><div class="sc-ico">👥</div></div><div class="sc-val" id="ks-cust">0</div><div class="sc-sub">Debtors and creditors tracked</div><div class="sc-bar"></div></div>',
      '<div class="sc y"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Overdue</div><div class="sc-ico">⏰</div></div><div class="sc-val" id="ks-over">0</div><div class="sc-sub">30+ day pending accounts</div><div class="sc-bar"></div></div>',
      '<div class="sc t"><div class="sc-glow"></div><div class="sc-top"><div class="sc-lbl">Cleared Today</div><div class="sc-ico">✅</div></div><div class="sc-val" id="ks-today">₹0</div><div class="sc-sub">Payments received today</div><div class="sc-bar"></div></div>',
      '</div>',
      '<div class="bcard"><div class="bcard-h">Khata Summary</div><div class="bcard-b" style="padding-top:12px;"><div class="tb-wrap"><table class="dtb"><thead><tr><th>Customer</th><th>Phone</th><th>Total Udhar</th><th>Total Paid</th><th>Balance</th><th>Last Entry</th><th>Actions</th></tr></thead><tbody id="ks-body"></tbody></table></div></div></div>'
    ].join('');
    page.appendChild(block);
  }
}

function openLedger(custId) {
  activeKCust = DB.custs().find(function(c) { return c.id === custId; });
  if (!activeKCust) return;
  var khataPage = document.getElementById('page-khata');
  if (khataPage) {
    khataPage.querySelectorAll('.ksec').forEach(function(s) { s.classList.remove('active'); });
    khataPage.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  }
  var ledgerTab = document.getElementById('kled');
  if (ledgerTab) ledgerTab.classList.add('active');
  renderLedger(custId);
}

function quickEntry(custId, type) {
  activeKCust = DB.custs().find(function(c) { return c.id === custId; });
  openLedger(custId);
  setTimeout(function() { openEntryMod(type); }, 100);
}

function renderLedger(custId) {
  var cust = DB.custs().find(function(c) { return c.id === custId; });
  if (!cust) return;
  activeKCust = cust;
  document.getElementById('led-name').textContent = cust.name;
  document.getElementById('led-ph').textContent = cust.ph || '';
  var entries = DB.entries().filter(function(e) { return e.custId === custId; });
  entries.sort(function(a, b) { return new Date(a.date) - new Date(b.date); });
  var running = 0;
  var tbody = document.getElementById('led-body');
  updateLedgerActionButtons(cust);
  if (!entries.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="dempty">NO ENTRIES YET</td></tr>';
    updateBalChip(0);
    return;
  }
  var html = '';
  entries.forEach(function(e) {
    if (e.type === 'credit') running += e.amount; else running -= e.amount;
    var crDisp = e.type === 'credit' ? '₹' + e.amount.toFixed(2) : '—';
    var drDisp = e.type === 'debit' ? '₹' + e.amount.toFixed(2) : '—';
    var balColor = running > 0 ? '#16a34a' : (running < 0 ? '#ef4444' : 'var(--muted)');
    var balStr = running > 0 ? 'Get ₹' + Math.abs(running).toFixed(2) : running < 0 ? 'Return ₹' + Math.abs(running).toFixed(2) : 'Settled';
    html += '<tr>';
    html += '<td style="font-family:DM Mono,monospace;font-size:11px">' + e.date + '</td>';
    html += '<td>' + (e.desc || '—') + '</td>';
    html += '<td class="cr-val">' + crDisp + '</td>';
    html += '<td class="dr-val">' + drDisp + '</td>';
    html += '<td style="font-weight:600;color:' + balColor + '">' + balStr + '</td>';
    
    html += '</tr>';
  });
  tbody.innerHTML = html;
  updateBalChip(running);
}

function updateBalChip(bal) {
  var chip = document.getElementById('bal-chip');
  document.getElementById('bal-val').innerHTML = fmtKhataAmountHtml(bal);
  document.getElementById('bal-lbl').textContent = bal > 0 ? 'RECEIVABLE' : bal < 0 ? 'PAYABLE' : 'SETTLED';
  chip.className = 'bal-chip' + (bal > 0 ? ' g' : bal < 0 ? ' r' : '');
}

function updateLedgerActionButtons(cust) {
  var primary = document.getElementById('kh-led-primary');
  var secondary = document.getElementById('kh-led-secondary');
  if (!primary || !secondary) return;
  var kind = cust && cust.kind ? cust.kind : ((cust && getKBalance(cust.id) < 0) ? 'creditor' : 'debtor');
  if (kind === 'creditor') {
    primary.textContent = '+ Add Due';
    primary.onclick = function() { openEntryMod('debit'); };
    secondary.textContent = '+ Payment';
    secondary.onclick = function() { openEntryMod('credit'); };
    primary.className = 'btn btn-s btn-sm';
    secondary.className = 'btn btn-p btn-sm';
  } else {
    primary.textContent = '+ Udhar';
    primary.onclick = function() { openEntryMod('credit'); };
    secondary.textContent = '+ Payment';
    secondary.onclick = function() { openEntryMod('debit'); };
    primary.className = 'btn btn-p btn-sm';
    secondary.className = 'btn btn-s btn-sm';
  }
}

renderLedger = function(custId) {
  var cust = DB.custs().find(function(c) { return c.id === custId; });
  if (!cust) return;
  activeKCust = cust;
  document.getElementById('led-name').textContent = cust.name;
  document.getElementById('led-ph').textContent = cust.ph || '';
  var kind = cust && cust.kind ? cust.kind : (getKBalance(cust.id) < 0 ? 'creditor' : 'debtor');
  var colCredit = document.getElementById('led-col-credit');
  var colDebit = document.getElementById('led-col-debit');
  if (colCredit) colCredit.textContent = kind === 'creditor' ? 'Payment Made' : 'Udhar';
  if (colDebit) colDebit.textContent = kind === 'creditor' ? 'Bill Raised' : 'Payment';
  var entries = DB.entries().filter(function(e) { return e.custId === custId; });
  entries.sort(function(a, b) { return new Date(a.date) - new Date(b.date); });
  var running = 0;
  var tbody = document.getElementById('led-body');
  updateLedgerActionButtons(cust);
  if (!entries.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="dempty">NO ENTRIES YET</td></tr>';
    updateBalChip(0);
    return;
  }
  var html = '';
  entries.forEach(function(e) {
    if (e.type === 'credit') running += e.amount; else running -= e.amount;
    var crDisp = e.type === 'credit' ? 'Rs. ' + e.amount.toFixed(2) : '-';
    var drDisp = e.type === 'debit' ? 'Rs. ' + e.amount.toFixed(2) : '-';
    var balColor = running > 0 ? '#16a34a' : (running < 0 ? '#ef4444' : 'var(--muted)');
    var balStr = running !== 0 ? 'Rs. ' + Math.abs(running).toFixed(2) : 'Settled';
    html += '<tr>';
    html += '<td style="font-family:DM Mono,monospace;font-size:11px">' + e.date + '</td>';
    html += '<td>' + (e.desc || '-') + '</td>';
    html += '<td class="cr-val">' + crDisp + '</td>';
    html += '<td class="dr-val">' + drDisp + '</td>';
    html += '<td style="font-weight:600;color:' + balColor + '">' + balStr + '</td>';
    html += '</tr>';
  });
  tbody.innerHTML = html;
  updateBalChip(running);
};

function openKCustMod(side) {
  side = side || 'debtor';
  document.getElementById('kc-side').value = side;
  document.getElementById('mod-kcust-title').textContent = side === 'creditor' ? 'Add Creditor' : 'Add Debtor';
  document.getElementById('kc-save-btn').textContent = side === 'creditor' ? 'Add Creditor' : 'Add Debtor';
  document.getElementById('kc-name').value = '';
  document.getElementById('kc-ph').value = '';
  document.getElementById('kc-addr').value = '';
  document.getElementById('kc-gstin').value = '';
  document.getElementById('kc-open-date').value = todayStr();
  document.getElementById('kc-open-amt').value = '';
  document.getElementById('kc-open-side').value = side;
  document.getElementById('kc-open-note').value = '';
  openMod('mod-kcust');
}

function saveKCust() {
  var name = document.getElementById('kc-name').value.trim();
  if (!name) { toast('Name required!'); return; }
  var side = document.getElementById('kc-side').value || 'debtor';
  var cust = {
    id: Date.now(),
    name: name,
    ph: document.getElementById('kc-ph').value.trim(),
    addr: document.getElementById('kc-addr').value.trim(),
    gstin: document.getElementById('kc-gstin').value.trim(),
    kind: side
  };
  var custs = DB.custs();
  custs.push(cust);
  DB.set('custs', custs);
  createKhataOpeningEntry(
    cust.id,
    document.getElementById('kc-open-amt').value,
    document.getElementById('kc-open-side').value || side,
    document.getElementById('kc-open-date').value || todayStr(),
    document.getElementById('kc-open-note').value.trim()
  );
  closeMod('mod-kcust');
  renderKCusts();
  renderKCreditors();
  toast((side === 'creditor' ? 'Creditor' : 'Debtor') + ' added!');
}

function openEntryMod(type) {
  if (!activeKCust) { toast('Select a customer first!'); return; }
  document.getElementById('mod-entry-title').textContent = type === 'credit' ? 'Add Udhar' : 'Add Payment';
  document.getElementById('en-amt').value = '';
  document.getElementById('en-desc').value = '';
  document.getElementById('en-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('en-type').value = type;
  openMod('mod-entry');
}

function saveEntry() {
  var amt = parseFloat(document.getElementById('en-amt').value);
  if (!amt || amt <= 0) { toast('Enter valid amount!'); return; }
  var entry = {
    id: Date.now(),
    custId: activeKCust.id,
    amount: amt,
    desc: document.getElementById('en-desc').value,
    date: document.getElementById('en-date').value,
    type: document.getElementById('en-type').value
  };
  var entries = DB.entries();
  entries.push(entry);
  DB.set('entries', entries);
  closeMod('mod-entry');
  renderLedger(activeKCust.id);
  renderKCusts();
  renderKCreditors();
  renderKSum();
  toast('Entry saved!');
}

function delEntry(id) {
  if (!confirm('Delete this entry?')) return;
  DB.set('entries', DB.entries().filter(function(e) { return e.id !== id; }));
  if (activeKCust) renderLedger(activeKCust.id);
  renderKCusts();
  renderKCreditors();
  toast('Entry deleted');
}

function addBillToKhata(bill) {
  var custs = DB.custs();
  var forceNewDebtor = !!(bill && bill.forceNewDebtor);
  function isDebtor(c) {
    return !c || !c.kind || c.kind !== 'creditor';
  }
  var targetId = bill.transferDebtorId;
  var targetName = bill.transferDebtorName;
  var useSelectedDebtor = !!(targetId || targetName);
  var cust = (!forceNewDebtor && targetId) ? custs.find(function(c) { return isDebtor(c) && String(c.id) === String(targetId); }) : null;
  if (!forceNewDebtor && !cust && useSelectedDebtor && targetName) {
    cust = custs.find(function(c) { return isDebtor(c) && String(c.name || '').toLowerCase() === String(targetName || '').toLowerCase(); });
  }
  if (!forceNewDebtor && !cust) {
    var billingName = String(bill.customer.name || '').trim();
    cust = custs.find(function(c) { return isDebtor(c) && String(c.name || '').trim().toLowerCase() === billingName.toLowerCase(); });
  }
  if (!cust) {
    cust = {
      id: Date.now(),
      name: useSelectedDebtor ? (targetName || bill.customer.name || 'Debtor') : bill.customer.name,
      ph: bill.customer.phone,
      addr: bill.customer.addr,
      town: bill.customer.town,
      gstin: bill.customer.gstin,
      kind: 'debtor'
    };
    custs.push(cust);
    DB.set('custs', custs);
  } else {
    if (!useSelectedDebtor || !targetId) {
      cust.ph = bill.customer.phone || cust.ph || '';
      cust.addr = bill.customer.addr || cust.addr || '';
      cust.town = bill.customer.town || cust.town || '';
      cust.gstin = bill.customer.gstin || cust.gstin || '';
    }
    DB.set('custs', custs);
  }
  var entry = { id: Date.now() + 1, custId: cust.id, amount: bill.total, desc: 'Bill #' + bill.billNo, date: bill.date, type: 'credit', billId: bill.id };
  var entries = DB.entries();
  entries.push(entry);
  DB.set('entries', entries);
}

function sendReminder() {
  if (!activeKCust) { toast('Select a customer first!'); return; }
  sendReminderById(activeKCust.id);
}

function sendReminderById(custId) {
  var cust = DB.custs().find(function(c) { return c.id === custId; });
  if (!cust || !cust.ph) { toast('No phone for this customer!'); return; }
  var entries = DB.entries().filter(function(e) { return e.custId === custId; });
  var bal = entries.reduce(function(s, e) { return e.type === 'credit' ? s + e.amount : s - e.amount; }, 0);
  if (bal <= 0) { toast('No outstanding balance!'); return; }
  var s = DB.settings();
  var phone = cust.ph.replace(/\D/g, '');
  var lastEntries = entries.slice().sort(function(a,b){ return new Date(b.date)-new Date(a.date); }).slice(0,3);
  var entryLines = lastEntries.map(function(e){ return '  ' + e.date + ' — Rs.' + e.amount.toFixed(2) + (e.desc ? ' (' + e.desc + ')' : ''); }).join('\n');
  var msg = 'Namaste *' + cust.name + '* ji 🙏\n\n';
  msg += 'This is a gentle reminder from *' + (s.name || 'our shop') + '*\n\n';
  msg += '📋 *Your Outstanding Balance*\n';
  msg += '*Rs. ' + bal.toFixed(2) + '*\n\n';
  msg += 'Recent transactions:\n' + entryLines + '\n\n';
  msg += 'Please clear at your earliest convenience.\n';
  if (s.upi) msg += 'UPI: ' + s.upi + '\n';
  if (s.phone) msg += 'Call us: ' + s.phone + '\n';
  msg += '\nThank you! 🙏';
  window.open('https://wa.me/91' + phone + '?text=' + encodeURIComponent(msg), '_blank');
}

function dlStmt() {
  if (!activeKCust) { toast('Select a customer first!'); return; }
  var cust = activeKCust;
  var s = DB.settings();
  var entries = DB.entries().filter(function(e) { return e.custId === cust.id; });
  entries.sort(function(a, b) { return new Date(a.date) - new Date(b.date); });
  var running = 0;
  var rows = '';
  entries.forEach(function(e) {
    if (e.type === 'credit') running += e.amount; else running -= e.amount;
    var crDisp = e.type === 'credit' ? '&#8377;' + e.amount.toFixed(2) : '—';
    var drDisp = e.type === 'debit' ? '&#8377;' + e.amount.toFixed(2) : '—';
    var balStr = (running > 0 ? 'Dr ' : 'Cr ') + '&#8377;' + Math.abs(running).toFixed(2);
    rows += '<tr><td>' + e.date + '</td><td>' + (e.desc || '—') + '</td>';
    rows += '<td style="color:#c00">' + crDisp + '</td><td style="color:#007a3d">' + drDisp + '</td>';
    rows += '<td style="font-weight:600">' + balStr + '</td></tr>';
  });
  var shopN=s.name||'Shop';
  var ksAc='#1a6b3c';
  var totalCr=entries.reduce(function(a,e){return e.type==='credit'?a+e.amount:a;},0);
  var totalDr=entries.reduce(function(a,e){return e.type==='debit'?a+e.amount:a;},0);
  var netBal=totalCr-totalDr;
  var ksHtml='<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Account Statement</title>';
  ksHtml += '<link href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">';
  ksHtml += '<style>@page{margin:13mm 11mm}*{box-sizing:border-box}body{font-family:"DM Sans",sans-serif;color:#1a1208;background:#eef8f2;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
  ksHtml += '.sheet{max-width:760px;margin:0 auto;background:#fff;box-shadow:0 0 0 1px #d0ead8,0 24px 80px rgba(0,0,0,.08)}';
  ksHtml += '.hdr{background:'+ksAc+';position:relative;overflow:hidden}.hi{display:flex;justify-content:space-between;align-items:stretch;min-height:108px}';
  ksHtml += '.hl{padding:24px 28px;flex:1}.hr{background:rgba(0,0,0,.16);padding:24px 28px;display:flex;flex-direction:column;justify-content:center;align-items:flex-end;min-width:178px}';
  ksHtml += '.orb{position:absolute;right:-50px;top:-50px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.08),transparent 65%);pointer-events:none}';
  ksHtml += '.dtype{font-family:"DM Mono",monospace;font-size:9px;letter-spacing:3px;text-transform:uppercase;color:rgba(255,255,255,.52);margin-bottom:8px}';
  ksHtml += '.sname{font-family:"Syne",sans-serif;font-size:25px;font-weight:800;color:#fff;margin-bottom:6px}';
  ksHtml += '.smeta{font-size:11px;color:rgba(255,255,255,.65);line-height:1.7}';
  ksHtml += '.gdate{font-family:"DM Mono",monospace;font-size:9px;letter-spacing:1.5px;color:rgba(255,255,255,.42);text-align:right}';
  ksHtml += '.meta{display:grid;grid-template-columns:1fr 1fr 1fr;border-bottom:1px solid #e0ece4}';
  ksHtml += '.mc{padding:14px 18px;border-right:1px solid #e0ece4}.mc:last-child{border-right:none}';
  ksHtml += '.ml{font-family:"DM Mono",monospace;font-size:8px;letter-spacing:2.5px;text-transform:uppercase;color:#6aaa82;margin-bottom:4px}';
  ksHtml += '.mv{font-size:13px;color:#1a1208;font-weight:600;line-height:1.5}';
  ksHtml += '.bpos{color:#1a6b3c}.bneg{color:#dc2626}';
  ksHtml += 'table{width:100%;border-collapse:collapse}thead tr{background:'+ksAc+'}';
  ksHtml += 'th{padding:10px 13px;text-align:left;font-family:"DM Mono",monospace;font-size:8px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.78);font-weight:500}';
  ksHtml += 'td{padding:10px 13px;border-bottom:1px solid #edf5f0;font-size:12.5px;vertical-align:middle}';
  ksHtml += 'tbody tr:nth-child(even) td{background:#f4fbf6}tbody tr:last-child td{border-bottom:none}';
  ksHtml += '.dr{color:#dc2626;font-weight:700;font-family:"DM Mono",monospace}.cr{color:#1a6b3c;font-weight:700;font-family:"DM Mono",monospace}';
  ksHtml += '.bal{font-weight:700;font-family:"DM Mono",monospace}';
  ksHtml += '.foot{background:'+ksAc+';padding:13px 18px;display:flex;justify-content:space-between;align-items:center}';
  ksHtml += '.fmsg{font-size:11px;color:rgba(255,255,255,.72)}.stamp{font-family:"DM Mono",monospace;font-size:9px;letter-spacing:1.5px;color:rgba(255,255,255,.36)}';
  ksHtml += '</style></head><body><div class="sheet">';
  ksHtml += '<div class="hdr"><div class="orb"></div><div class="hi">';
  ksHtml += '<div class="hl"><div class="dtype">Account Statement</div><div class="sname">'+shopN+'</div>';
  ksHtml += '<div class="smeta">'+(s.addr?s.addr+', ':'')+(s.city||'')+(s.phone?'<br>Ph: '+s.phone:'')+'</div></div>';
  ksHtml += '<div class="hr"><div class="gdate">Generated<br>'+new Date().toLocaleDateString('en-IN')+'</div></div>';
  ksHtml += '</div></div>';
  ksHtml += '<div class="meta">';
  ksHtml += '<div class="mc"><div class="ml">Customer</div><div class="mv">'+cust.name+'</div></div>';
  ksHtml += '<div class="mc"><div class="ml">Phone</div><div class="mv">'+(cust.ph||'N/A')+'</div></div>';
  ksHtml += '<div class="mc"><div class="ml">Balance</div><div class="mv '+(netBal>0?'bpos':'bneg')+'">'+(netBal>0?'Dr ':'Cr ')+'&#8377;'+Math.abs(netBal).toFixed(2)+'</div></div>';
  ksHtml += '</div>';
  ksHtml += '<table><thead><tr><th>Date</th><th>Description</th><th>Charged (Dr)</th><th>Paid (Cr)</th><th>Balance</th></tr></thead><tbody>'+rows+'</tbody></table>';
  ksHtml += '<div class="foot"><div class="fmsg">Thank you for your business.</div><div class="stamp">Powered by VyapaarOS Pro</div></div>';
  ksHtml += '</div></body></html>';
  printHtmlDocument(ksHtml, 'Khata Statement');
}

function waStmt() {
  if (!activeKCust) { toast('Select a customer first!'); return; }
  var cust = activeKCust;
  if (!cust.ph) { toast('No phone number!'); return; }
  var entries = DB.entries().filter(function(e) { return e.custId === cust.id; });
  var bal = entries.reduce(function(s, e) { return e.type === 'credit' ? s + e.amount : s - e.amount; }, 0);
  var cr = entries.filter(function(e) { return e.type === 'credit'; }).reduce(function(s, e) { return s + e.amount; }, 0);
  var dr = entries.filter(function(e) { return e.type === 'debit'; }).reduce(function(s, e) { return s + e.amount; }, 0);
  var s = DB.settings();
  var phone = cust.ph.replace(/\D/g, '');
  var recentLines = entries.slice().sort(function(a,b){ return new Date(b.date)-new Date(a.date); }).slice(0,5).map(function(e){
    return (e.type==='credit'?'Dr':'Cr') + ' Rs.' + e.amount.toFixed(2) + ' | ' + e.date + (e.desc?' | '+e.desc:'');
  }).join('\n');
  var msg = '*Account Statement*\n';
  msg += '*' + (s.name || 'Our Shop') + '*\n';
  if (s.phone) msg += 'Ph: ' + s.phone + '\n';
  msg += '─────────────────\n';
  msg += 'Customer: *' + cust.name + '*\n';
  msg += 'Date: ' + new Date().toLocaleDateString('en-IN') + '\n\n';
  msg += '📊 *Summary*\n';
  msg += 'Total Udhar: Rs.' + cr.toFixed(2) + '\n';
  msg += 'Total Paid: Rs.' + dr.toFixed(2) + '\n';
  msg += '─────────────────\n';
  msg += '*Outstanding: Rs.' + Math.abs(bal).toFixed(2) + (bal > 0 ? ' (You owe us)' : ' (Advance)') + '*\n\n';
  if (recentLines) msg += '📋 *Recent Transactions*\n' + recentLines + '\n\n';
  msg += 'For full statement, contact us.\nThank you! 🙏';
  window.open('https://wa.me/91' + phone + '?text=' + encodeURIComponent(msg), '_blank');
}

function renderKSum() {
  var custs = DB.custs();
  var entries = DB.entries();
  var today = new Date().toISOString().split('T')[0];
  var totalRecv = 0, overdue = 0, clearedToday = 0;
  var tbody = document.getElementById('ks-body');
  if (!custs.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="dempty">NO CUSTOMERS YET</td></tr>';
    document.getElementById('ks-recv').textContent = '₹0';
    document.getElementById('ks-cust').textContent = '0';
    document.getElementById('ks-over').textContent = '0';
    document.getElementById('ks-today').textContent = '₹0';
    return;
  }
  var html = '';
  custs.forEach(function(c) {
    var ce = entries.filter(function(e) { return e.custId === c.id; });
    var cr = ce.filter(function(e) { return e.type === 'credit'; }).reduce(function(s, e) { return s + e.amount; }, 0);
    var dr = ce.filter(function(e) { return e.type === 'debit'; }).reduce(function(s, e) { return s + e.amount; }, 0);
    var bal = cr - dr;
    if (bal > 0) totalRecv += bal;
    var last = ce.slice().sort(function(a, b) { return new Date(b.date) - new Date(a.date); })[0];
    var daysSince = last ? Math.floor((Date.now() - new Date(last.date)) / 86400000) : null;
    if (bal > 0 && daysSince !== null && daysSince > 30) overdue++;
    var todayDr = ce.filter(function(e) { return e.type === 'debit' && e.date === today; }).reduce(function(s, e) { return s + e.amount; }, 0);
    clearedToday += todayDr;
    var balColor = bal > 0 ? 'var(--red)' : 'var(--accent)';
    var balStr = '₹' + Math.abs(bal).toFixed(2) + ' ' + (bal > 0 ? 'Dr' : 'Cr');
    html += '<tr>';
    html += '<td style="font-weight:600">' + c.name + '</td>';
    html += '<td style="font-family:DM Mono,monospace;font-size:11px">' + (c.ph || '—') + '</td>';
    html += '<td class="cr-val">₹' + cr.toFixed(2) + '</td>';
    html += '<td class="dr-val">₹' + dr.toFixed(2) + '</td>';
    html += '<td style="font-weight:700;color:' + balColor + '">' + balStr + '</td>';
    html += '<td style="font-family:DM Mono,monospace;font-size:11px;color:var(--muted)">' + (last ? last.date : '—') + '</td>';
    html += '<td><div style="display:flex;gap:5px">';
    html += '<button class="btn btn-s btn-sm" onclick="openLedger(' + c.id + ')">View</button>';
    html += '<button class="btn btn-wa btn-sm" onclick="sendReminderById(' + c.id + ')">💬</button>';
    html += '</div></td></tr>';
  });
  tbody.innerHTML = html;
  document.getElementById('ks-recv').textContent = '₹' + totalRecv.toFixed(2);
  document.getElementById('ks-cust').textContent = custs.length;
  document.getElementById('ks-over').textContent = overdue;
  document.getElementById('ks-today').textContent = '₹' + clearedToday.toFixed(2);
}

