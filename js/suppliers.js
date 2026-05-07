function goRptTab(name, el) {
  var rp = document.getElementById('page-reports');
  if (!rp) {
    console.warn('page-reports not found');
    return;
  }
  
  // Remove active from all sections and tabs
  rp.querySelectorAll('.ksec').forEach(function(s) { s.classList.remove('active'); });
  rp.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  
  // Add active to clicked tab and section
  var sec = document.getElementById(name);
  if (sec) sec.classList.add('active');
  if (el) el.classList.add('active');
  
  // Render the content for this tab
  try {
    if (name === 'rep-overview' && typeof renderOverviewReport === 'function') renderOverviewReport();
    if (name === 'rep-collections' && typeof renderCollectionsReport === 'function') renderCollectionsReport();
    if (name === 'rep-inventory' && typeof renderInventoryReport === 'function') renderInventoryReport();
    if (name === 'rep-gstr' && typeof renderGstrReport === 'function') renderGstrReport();
    if (name === 'rep-pnl' && typeof renderPnlReport === 'function') renderPnlReport();
  } catch (error) {
    console.error('Error rendering report tab:', name, error);
  }
}

function goPurTab(name, el) {
  document.querySelectorAll('.pur-sec').forEach(function(s) { s.classList.remove('active'); });
  document.querySelectorAll('.pur-tab').forEach(function(t) { t.classList.remove('active'); });
  var sec = document.getElementById(name);
  if (sec) sec.classList.add('active');
  if (el) el.classList.add('active');
  if (name === 'pur-sec-hist') renderPurchases();
  if (name === 'pur-sec-dir') renderSuppliers();
  if (name === 'pur-sec-order') renderSupplierOrderBuilder();
}

function cleanupSidebarOrderArtifacts() {
  var bad = document.querySelector('.sidebar #pur-sec-order');
  if (bad && bad.parentNode) bad.parentNode.removeChild(bad);
}

function setCurrentReportMonth(id) {
  var el = document.getElementById(id);
  if (el) el.value = new Date().toISOString().slice(0, 7);
}

function bindSupplierEnterFlow(fieldIds, submitFnName) {
  fieldIds.forEach(function(id, idx) {
    var el = document.getElementById(id);
    if (!el) return;
    var bindKey = submitFnName + ':' + idx;
    if (el.dataset.enterBindKey === bindKey) return;
    el.dataset.enterBindKey = bindKey;
    el.addEventListener('keydown', function(e) {
      if (e.key !== 'Enter') return;
      if (el.tagName === 'TEXTAREA' && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      for (var i = idx + 1; i < fieldIds.length; i++) {
        var next = document.getElementById(fieldIds[i]);
        if (next && !next.disabled) {
          next.focus();
          if (typeof next.select === 'function' && (next.tagName === 'INPUT' || next.tagName === 'TEXTAREA')) next.select();
          return;
        }
      }
      if (typeof window[submitFnName] !== 'function') return;
      var now = Date.now();
      var last = parseInt(el.dataset.enterSubmitTs || '0', 10);
      if (now - last < 700) return;
      el.dataset.enterSubmitTs = String(now);
      window[submitFnName]();
    });
  });
}

function ensureBusinessModals() {
  if (document.getElementById('mod-supplier')) return;
  document.body.insertAdjacentHTML('beforeend', [
    '<div class="mo" id="mod-supplier"><div class="mbox"><div class="mhdr"><span class="mtitle" id="mod-supplier-title">Add Supplier</span><button class="mclose" onclick="closeMod(\'mod-supplier\')">✕</button></div><div class="mbody"><input type="hidden" id="sup-edit-idx" value="-1"><div class="fg"><label class="flbl">Supplier Name <span class="req">*</span></label><input class="fi" id="sup-name-inp" placeholder="Supplier or company name"></div><div class="fg2" style="margin-top:12px;"><div class="fg"><label class="flbl">Phone</label><input class="fi" id="sup-phone-inp" placeholder="+91 98765 43210"></div><div class="fg"><label class="flbl">City / Area</label><input class="fi" id="sup-city-inp" placeholder="City / Area"></div></div><div class="fg2" style="margin-top:12px;"><div class="fg"><label class="flbl">GSTIN</label><input class="fi up" id="sup-gstin-inp" placeholder="Optional"></div><div class="fg"><label class="flbl">Address</label><input class="fi" id="sup-addr-inp" placeholder="Optional address"></div></div><div class="fg" style="margin-top:12px;"><label class="flbl">Notes</label><input class="fi" id="sup-note-inp" placeholder="Supplier notes"></div></div><div class="mfoot"><button class="btn btn-s" onclick="closeMod(\'mod-supplier\')">Cancel</button><button class="btn btn-p" onclick="saveSupplier()">Save Supplier</button></div></div></div>',
    '<div class="mo" id="mod-purchase"><div class="mbox"><div class="mhdr"><span class="mtitle">Add Purchase</span><button class="mclose" onclick="closeMod(\'mod-purchase\')">✕</button></div><div class="mbody"><div class="fg2"><div class="fg"><label class="flbl">Supplier <span class="req">*</span></label><select class="fsel" id="pur-supplier-inp"></select></div><div class="fg"><label class="flbl">Invoice No.</label><input class="fi" id="pur-invoice-inp" placeholder="Optional invoice number"></div></div><div class="fg2" style="margin-top:12px;"><div class="fg"><label class="flbl">Date</label><input class="fi" type="date" id="pur-date-inp"></div><div class="fg"><label class="flbl">Bill Amount ₹ <span class="req">*</span></label><input class="fi" type="number" min="0" id="pur-bill-amt-inp" placeholder="0.00"></div></div><div class="fg2" style="margin-top:12px;"><div class="fg"><label class="flbl">Paid Amount ₹</label><input class="fi" type="number" min="0" id="pur-paid-inp" value="0"></div><div class="fg"><label class="flbl">Notes</label><input class="fi" id="pur-note-inp" placeholder="Optional bill note"></div></div></div><div class="mfoot"><button class="btn btn-s" onclick="closeMod(\'mod-purchase\')">Cancel</button><button class="btn btn-p" onclick="savePurchase()">Save Purchase</button></div></div></div>',
    // Supplier Payment Modal
    '<div class="mo" id="mod-sup-pay"><div class="mbox"><div class="mhdr"><span class="mtitle" id="sup-pay-title">Record Payment</span><button class="mclose" onclick="closeMod(\'mod-sup-pay\')">✕</button></div><div class="mbody"><input type="hidden" id="sup-pay-id" value=""><input type="hidden" id="sup-pay-purchase-id" value=""><div class="soft-card" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;"><span style="font-size:12px;color:var(--muted);">Outstanding Balance</span><span style="font-family:monospace;font-weight:700;color:var(--red);font-size:16px;" id="sup-pay-balance">₹0</span></div><div class="fg"><label class="flbl">Amount Paid ₹ <span class="req">*</span></label><input class="fi" type="number" min="0" id="sup-pay-amount" placeholder="0.00"></div><div class="fg2" style="margin-top:12px;"><div class="fg"><label class="flbl">Date</label><input class="fi" type="date" id="sup-pay-date"></div><div class="fg"><label class="flbl">Payment Mode</label><select class="fsel" id="sup-pay-mode"><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank Transfer</option><option value="cheque">Cheque</option></select></div></div><div class="fg" style="margin-top:12px;"><label class="flbl">Note</label><input class="fi" id="sup-pay-note" placeholder="Invoice no., reference..."></div></div><div class="mfoot"><button class="btn btn-s" onclick="closeMod(\'mod-sup-pay\')">Cancel</button><button class="btn btn-p" onclick="saveSupPayment()">Save Payment</button></div></div></div>',
    // Supplier Ledger Modal
    '<div class="mo" id="mod-sup-led"><div class="mbox" style="max-width:680px;"><div class="mhdr"><span class="mtitle" id="sup-led-title">Supplier Ledger</span><button class="mclose" onclick="closeMod(\'mod-sup-led\')">✕</button></div><div class="mbody"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;"><div style="font-size:12px;color:var(--muted);">Outstanding Balance</div><div style="font-family:monospace;font-weight:700;font-size:18px;" id="sup-led-balance">₹0</div><div style="display:flex;gap:6px;"><button class="btn btn-p btn-sm" onclick="openSupPayMod(activeSupplier&&activeSupplier.id)">+ Record Payment</button><button class="btn btn-s btn-sm" onclick="printSupStatement()">🖨 Print</button><button class="btn btn-wa btn-sm" onclick="waSupStatement()">💬 Share</button></div></div><div class="tb-wrap"><table class="dtb"><thead><tr><th>Date</th><th>Description</th><th>Purchase Dr</th><th>Payment Cr</th><th>Balance</th><th></th></tr></thead><tbody id="sup-led-body"></tbody></table></div></div><div class="mfoot"><button class="btn btn-s" onclick="closeMod(\'mod-sup-led\')">Close</button></div></div></div>'
  ].join(''));
}

function getSuppliers() {
  return DB.suppliers().slice().sort(function(a, b) { return (a.name || '').localeCompare(b.name || ''); });
}

function getPurchases() {
  return DB.purchases().slice().sort(function(a, b) { return new Date(b.date || '1970-01-01') - new Date(a.date || '1970-01-01'); });
}

function isSupplierPurchaseRecord(purchase) {
  if (!purchase || typeof purchase !== 'object') return false;
  var source = String(purchase.source || '').toLowerCase();
  if (source === 'suppliers') return true;
  return String(purchase.item || '').toLowerCase() === 'supplier bill';
}

function getSupplierPurchases() {
  return getPurchases().filter(isSupplierPurchaseRecord);
}

function getSupplierPayments() {
  return DB.get('sup-payments') || [];
}

function supplierPayable(supplierId) {
  var purchaseDue = getSupplierPurchases()
    .filter(function(p) { return p.supplierId === supplierId; })
    .reduce(function(sum, p) {
      return sum + ((parseFloat(p.total) || 0) - (parseFloat(p.paid) || 0));
    }, 0);
  var extraPaid = getSupplierPayments()
    .filter(function(p) { return p.supplierId === supplierId && !p.purchaseId; })
    .reduce(function(sum, p) { return sum + (parseFloat(p.amount) || 0); }, 0);
  return Math.max(0, purchaseDue - extraPaid);
}

function supplierLedger(supplierId) {
  // Returns all entries for a supplier ledger (purchases + payments)
  var entries = [];
  getSupplierPurchases().filter(function(p) { return p.supplierId === supplierId; }).forEach(function(p) {
    entries.push({ date: p.date, desc: 'Purchase: ' + p.item + (p.invoiceNo ? ' [' + p.invoiceNo + ']' : ''), credit: parseFloat(p.total) || 0, debit: parseFloat(p.paid) || 0, id: p.id, type: 'purchase' });
  });
  getSupplierPayments().filter(function(p) { return p.supplierId === supplierId; }).forEach(function(p) {
    entries.push({ date: p.date, desc: p.note || 'Payment made', credit: 0, debit: parseFloat(p.amount) || 0, id: p.id, type: 'payment' });
  });
  return entries.sort(function(a, b) { return new Date(a.date) - new Date(b.date); });
}

function populateSupplierOptions() {
  var sel = document.getElementById('pur-supplier-inp');
  if (!sel) return;
  var suppliers = getSuppliers();
  if (!suppliers.length) {
    sel.innerHTML = '<option value="">No suppliers yet</option>';
  } else {
    sel.innerHTML = suppliers.map(function(s, idx) { return '<option value="' + idx + '">' + s.name + '</option>'; }).join('');
  }
  renderPurchaseSupplierSuggestions(document.getElementById('pur-supplier-name-inp') ? document.getElementById('pur-supplier-name-inp').value : '');
}

function ensurePurchaseSupplierPicker() {
  var sel = document.getElementById('pur-supplier-inp');
  if (!sel || !sel.parentNode) return;
  if (!document.getElementById('pur-supplier-name-inp')) {
    sel.style.display = 'none';
    var picker = document.createElement('div');
    picker.className = 'pur-supplier-picker';
    picker.innerHTML = '<input class="fi" id="pur-supplier-name-inp" placeholder="Type supplier name" autocomplete="off" oninput="handlePurchaseSupplierInput(this.value)" onfocus="showPurchaseSupplierSuggestions()" onblur="hidePurchaseSupplierSuggestions()"><div class="pur-supplier-dd" id="pur-supplier-dd"></div>';
    sel.parentNode.insertBefore(picker, sel);
  }
  if (!document.getElementById('pur-new-supplier-wrap')) {
    var body = document.querySelector('#mod-purchase .mbody');
    if (!body) return;
    var wrap = document.createElement('div');
    wrap.className = 'soft-card';
    wrap.id = 'pur-new-supplier-wrap';
    wrap.style.display = 'none';
    wrap.style.marginTop = '12px';
    wrap.innerHTML = '' +
      '<div class="mini-note" style="margin-bottom:10px;">New Supplier Details</div>' +
      '<div class="fg2">' +
      '<div class="fg"><label class="flbl">Supplier Name <span class="req">*</span></label><input class="fi" id="pur-new-supplier-name" placeholder="Supplier or company name"></div>' +
      '<div class="fg"><label class="flbl">Phone</label><input class="fi" id="pur-new-supplier-phone" placeholder="+91 98765 43210"></div>' +
      '</div>' +
      '<div class="fg2" style="margin-top:10px;">' +
      '<div class="fg"><label class="flbl">City / Area</label><input class="fi" id="pur-new-supplier-city" placeholder="City / Area"></div>' +
      '<div class="fg"><label class="flbl">GSTIN</label><input class="fi up" id="pur-new-supplier-gstin" placeholder="Optional"></div>' +
      '</div>' +
      '<div class="fg2" style="margin-top:10px;">' +
      '<div class="fg"><label class="flbl">Address</label><input class="fi" id="pur-new-supplier-addr" placeholder="Optional address"></div>' +
      '<div class="fg"><label class="flbl">Notes</label><input class="fi" id="pur-new-supplier-note" placeholder="Supplier notes"></div>' +
      '</div>' +
      '<div style="margin-top:10px;display:flex;justify-content:flex-end;"><button class="btn btn-s btn-sm" type="button" onclick="cancelInlineSupplierCreate()">Cancel New Supplier</button></div>';
    var firstRow = body.querySelector('.fg2');
    if (firstRow && firstRow.nextSibling) body.insertBefore(wrap, firstRow.nextSibling);
    else body.appendChild(wrap);
  }
}

function normalizeSupplierText(value) {
  return String(value || '').trim().toLowerCase();
}

function getPurchaseSupplierMatches(query) {
  var q = normalizeSupplierText(query);
  var suppliers = getSuppliers();
  var rows = [];
  suppliers.forEach(function(supplier, idx) {
    if (!q) {
      rows.push({ supplier: supplier, idx: idx });
      return;
    }
    var haystack = [supplier.name || '', supplier.phone || '', supplier.city || '', supplier.gstin || ''].join(' ').toLowerCase();
    if (haystack.indexOf(q) >= 0) rows.push({ supplier: supplier, idx: idx });
  });
  return rows.slice(0, 8);
}

var _purchaseSupplierHideTimer = null;

function renderPurchaseSupplierSuggestions(query) {
  var dd = document.getElementById('pur-supplier-dd');
  if (!dd) return;
  var matches = getPurchaseSupplierMatches(query);
  var html = '';
  if (matches.length) {
    html += matches.map(function(row) {
      var meta = [row.supplier.city, row.supplier.phone].filter(Boolean).join(' | ');
      return '<button type="button" class="pur-supplier-opt" onmousedown="event.preventDefault()" onclick="selectPurchaseSupplierByIndex(' + row.idx + ')">' +
        '<span class="pur-supplier-opt-main">' + escapeHtml(row.supplier.name || 'Supplier') + '</span>' +
        '<span class="pur-supplier-opt-sub">' + escapeHtml(meta || 'Tap to select') + '</span>' +
        '</button>';
    }).join('');
  } else {
    html += '<div class="pur-supplier-empty">No matching supplier found</div>';
  }
  html += '<button type="button" class="pur-supplier-add" onmousedown="event.preventDefault()" onclick="startInlineSupplierCreate()">ADD NEW SUPPLIER</button>';
  dd.innerHTML = html;
}

function showPurchaseSupplierSuggestions() {
  clearTimeout(_purchaseSupplierHideTimer);
  renderPurchaseSupplierSuggestions(document.getElementById('pur-supplier-name-inp') ? document.getElementById('pur-supplier-name-inp').value : '');
  var dd = document.getElementById('pur-supplier-dd');
  if (dd) dd.classList.add('open');
}

function hidePurchaseSupplierSuggestions() {
  clearTimeout(_purchaseSupplierHideTimer);
  _purchaseSupplierHideTimer = setTimeout(function() {
    var dd = document.getElementById('pur-supplier-dd');
    if (dd) dd.classList.remove('open');
  }, 120);
}

function closePurchaseSupplierSuggestions() {
  clearTimeout(_purchaseSupplierHideTimer);
  var dd = document.getElementById('pur-supplier-dd');
  if (dd) dd.classList.remove('open');
}

function handlePurchaseSupplierInput(value) {
  var sel = document.getElementById('pur-supplier-inp');
  if (sel) sel.value = '';
  var matches = getPurchaseSupplierMatches(value);
  var exact = normalizeSupplierText(value);
  if (sel && exact) {
    var hit = matches.find(function(row) { return normalizeSupplierText(row.supplier.name) === exact; });
    if (hit) sel.value = String(hit.idx);
  }
  var newName = document.getElementById('pur-new-supplier-name');
  var wrap = document.getElementById('pur-new-supplier-wrap');
  if (wrap && wrap.style.display !== 'none' && newName) newName.value = String(value || '').trim();
  renderPurchaseSupplierSuggestions(value);
  showPurchaseSupplierSuggestions();
}

function clearInlineSupplierCreateFields() {
  ['pur-new-supplier-name', 'pur-new-supplier-phone', 'pur-new-supplier-city', 'pur-new-supplier-gstin', 'pur-new-supplier-addr', 'pur-new-supplier-note'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
}

function startInlineSupplierCreate() {
  var wrap = document.getElementById('pur-new-supplier-wrap');
  if (!wrap) return;
  var typed = (document.getElementById('pur-supplier-name-inp') ? document.getElementById('pur-supplier-name-inp').value : '').trim();
  clearInlineSupplierCreateFields();
  wrap.style.display = '';
  var nameEl = document.getElementById('pur-new-supplier-name');
  if (nameEl) nameEl.value = typed;
  var sel = document.getElementById('pur-supplier-inp');
  if (sel) sel.value = '';
  closePurchaseSupplierSuggestions();
  setTimeout(function() {
    if (nameEl) nameEl.focus();
  }, 20);
}

function cancelInlineSupplierCreate() {
  var wrap = document.getElementById('pur-new-supplier-wrap');
  if (wrap) wrap.style.display = 'none';
  clearInlineSupplierCreateFields();
}

function selectPurchaseSupplierByIndex(idx) {
  var suppliers = getSuppliers();
  var supplier = suppliers[idx];
  var sel = document.getElementById('pur-supplier-inp');
  var nameInp = document.getElementById('pur-supplier-name-inp');
  if (!supplier || !sel) return;
  sel.value = String(idx);
  if (nameInp) nameInp.value = supplier.name || '';
  cancelInlineSupplierCreate();
  closePurchaseSupplierSuggestions();
}

function createSupplierFromInlinePurchaseForm() {
  var name = (document.getElementById('pur-new-supplier-name') ? document.getElementById('pur-new-supplier-name').value : '').trim();
  if (!name) {
    toast('New supplier name required!');
    return null;
  }
  var suppliers = DB.suppliers().slice();
  var normalized = normalizeSupplierText(name);
  var existing = suppliers.find(function(s) { return normalizeSupplierText(s.name) === normalized; });
  if (existing) return existing;
  var rec = {
    id: Date.now(),
    name: name,
    phone: (document.getElementById('pur-new-supplier-phone') ? document.getElementById('pur-new-supplier-phone').value : '').trim(),
    city: (document.getElementById('pur-new-supplier-city') ? document.getElementById('pur-new-supplier-city').value : '').trim(),
    gstin: (document.getElementById('pur-new-supplier-gstin') ? document.getElementById('pur-new-supplier-gstin').value : '').trim(),
    addr: (document.getElementById('pur-new-supplier-addr') ? document.getElementById('pur-new-supplier-addr').value : '').trim(),
    note: (document.getElementById('pur-new-supplier-note') ? document.getElementById('pur-new-supplier-note').value : '').trim()
  };
  suppliers.push(rec);
  DB.set('suppliers', suppliers);
  return rec;
}

function openSupplierMod(idx) {
  idx = idx === undefined ? -1 : idx;
  var suppliers = getSuppliers();
  var src = idx > -1 ? suppliers[idx] : {};
  document.getElementById('sup-edit-idx').value = idx;
  document.getElementById('mod-supplier-title').textContent = idx > -1 ? 'Edit Supplier' : 'Add Supplier';
  document.getElementById('sup-name-inp').value = src.name || '';
  document.getElementById('sup-phone-inp').value = src.phone || '';
  document.getElementById('sup-city-inp').value = src.city || '';
  document.getElementById('sup-gstin-inp').value = src.gstin || '';
  document.getElementById('sup-addr-inp').value = src.addr || '';
  document.getElementById('sup-note-inp').value = src.note || '';
  bindSupplierEnterFlow(['sup-name-inp', 'sup-phone-inp', 'sup-city-inp', 'sup-gstin-inp', 'sup-addr-inp', 'sup-note-inp'], 'saveSupplier');
  openMod('mod-supplier');
  setTimeout(function() {
    var first = document.getElementById('sup-name-inp');
    if (first) first.focus();
  }, 40);
}

function saveSupplier() {
  var name = document.getElementById('sup-name-inp').value.trim();
  if (!name) { toast('Supplier name required!'); return; }
  var suppliers = getSuppliers();
  var idx = parseInt(document.getElementById('sup-edit-idx').value, 10);
  var rec = {
    id: idx > -1 && suppliers[idx] ? suppliers[idx].id : Date.now(),
    name: name,
    phone: document.getElementById('sup-phone-inp').value.trim(),
    city: document.getElementById('sup-city-inp').value.trim(),
    gstin: document.getElementById('sup-gstin-inp').value.trim(),
    addr: document.getElementById('sup-addr-inp').value.trim(),
    note: document.getElementById('sup-note-inp').value.trim()
  };
  if (idx > -1) suppliers[idx] = rec; else suppliers.push(rec);
  DB.set('suppliers', suppliers);
  closeMod('mod-supplier');
  initSuppliers();
  toast('Supplier saved!');
}

function openSupplierModById(supplierId) {
  var suppliers = getSuppliers();
  var idx = suppliers.findIndex(function(s) { return s.id === supplierId; });
  openSupplierMod(idx >= 0 ? idx : -1);
}

function openPurchaseMod(supplierIdOrIdx) {
  ensurePurchaseSupplierPicker();
  populateSupplierOptions();
  var title = document.querySelector('#mod-purchase .mtitle');
  if (title) title.textContent = 'Add Purchase';
  var saveBtn = document.querySelector('#mod-purchase .mfoot .btn-p');
  if (saveBtn) saveBtn.textContent = 'Save Purchase';
  var sel = document.getElementById('pur-supplier-inp');
  if (sel) sel.value = '';
  var nameInp = document.getElementById('pur-supplier-name-inp');
  if (nameInp) nameInp.value = '';
  cancelInlineSupplierCreate();
  document.getElementById('pur-date-inp').value = todayStr();
  document.getElementById('pur-invoice-inp').value = '';
  document.getElementById('pur-bill-amt-inp').value = '';
  document.getElementById('pur-paid-inp').value = '0';
  document.getElementById('pur-note-inp').value = '';
  // Pre-select supplier if provided
  if (supplierIdOrIdx !== undefined && supplierIdOrIdx !== null) {
    if (sel) {
      var suppliers = getSuppliers();
      // Try by ID first, then by index
      var matchIdx = suppliers.findIndex(function(s) { return s.id === supplierIdOrIdx; });
      if (matchIdx < 0) matchIdx = parseInt(supplierIdOrIdx, 10);
      if (matchIdx >= 0 && matchIdx < suppliers.length) selectPurchaseSupplierByIndex(matchIdx);
    }
  }
  var firstField = document.getElementById('pur-supplier-name-inp') ? 'pur-supplier-name-inp' : 'pur-supplier-inp';
  bindSupplierEnterFlow([firstField, 'pur-invoice-inp', 'pur-date-inp', 'pur-bill-amt-inp', 'pur-paid-inp', 'pur-note-inp'], 'savePurchase');
  openMod('mod-purchase');
  // Removed auto-focus - user must manually click the field
}

function savePurchase() {
  var sel = document.getElementById('pur-supplier-inp');
  var supplierIdx = parseInt(sel ? sel.value : '', 10);
  var suppliers = getSuppliers();
  var supplier = suppliers[supplierIdx];
  if (!supplier) {
    var typed = (document.getElementById('pur-supplier-name-inp') ? document.getElementById('pur-supplier-name-inp').value : '').trim();
    if (typed) {
      var exactIdx = suppliers.findIndex(function(s) { return normalizeSupplierText(s.name) === normalizeSupplierText(typed); });
      if (exactIdx >= 0) {
        supplierIdx = exactIdx;
        supplier = suppliers[supplierIdx];
        if (sel) sel.value = String(exactIdx);
      }
    }
  }
  if (!supplier) {
    var inlineWrap = document.getElementById('pur-new-supplier-wrap');
    if (inlineWrap && inlineWrap.style.display !== 'none') {
      supplier = createSupplierFromInlinePurchaseForm();
      if (supplier) {
        suppliers = getSuppliers();
        supplierIdx = suppliers.findIndex(function(s) { return String(s.id) === String(supplier.id); });
        if (sel && supplierIdx >= 0) sel.value = String(supplierIdx);
      }
    }
  }
  if (!supplier) { toast('Select a supplier or add a new supplier first!'); return; }
  var billAmount = parseFloat(document.getElementById('pur-bill-amt-inp').value) || 0;
  var paid = parseFloat(document.getElementById('pur-paid-inp').value) || 0;
  if (billAmount <= 0) { toast('Enter valid bill amount!'); return; }
  var total = billAmount;
  if (paid > total) paid = total;
  var purchases = DB.purchases().slice();
  purchases.push({
    id: Date.now(),
    supplierId: supplier.id,
    supplierName: supplier.name,
    invoiceNo: document.getElementById('pur-invoice-inp').value.trim(),
    date: document.getElementById('pur-date-inp').value || todayStr(),
    item: 'Supplier Bill',
    qty: 1,
    cost: billAmount,
    gst: 0,
    taxable: billAmount,
    gstAmt: 0,
    total: total,
    paid: paid,
    note: document.getElementById('pur-note-inp').value.trim(),
    source: 'suppliers'
  });
  DB.set('purchases', purchases);
  closeMod('mod-purchase');
  closePurchaseSupplierSuggestions();
  initSuppliers();
  renderReportsIfVisible();
  toast('Purchase saved!');
  if (typeof showSystemNudge === 'function') {
    setTimeout(function() {
      showSystemNudge({
        title: 'Stock Update Reminder',
        message: 'Purchase saved. Please add purchased items in Inventory stock now.',
        icon: '!',
        tone: 'warn',
        duration: 4600
      });
    }, 180);
  }
}

function renderSuppliers() {
  var q = (document.getElementById('sup-srch') ? document.getElementById('sup-srch').value : '').toLowerCase();
  var suppliers = getSuppliers();
  if (q) suppliers = suppliers.filter(function(s) {
    return (s.name || '').toLowerCase().indexOf(q) >= 0 || (s.phone || '').indexOf(q) >= 0 || (s.city || '').toLowerCase().indexOf(q) >= 0;
  });
  var supCards = document.getElementById('sup-body');
  if (!supCards) return;
  if (!suppliers.length) {
    supCards.innerHTML = '<div class="bcard" style="text-align:center;padding:40px;"><div style="font-size:32px;margin-bottom:10px;">🏭</div><div style="font-weight:700;font-size:14px;color:var(--t2);margin-bottom:4px;">No suppliers yet</div><div style="font-size:12px;color:var(--muted);">Add your first supplier to start tracking purchases</div><div style="margin-top:14px;"><button class="btn btn-p" onclick="openSupplierMod()">+ Add Supplier</button></div></div>';
    return;
  }
  var html = '';
  suppliers.forEach(function(s) {
    var due = supplierPayable(s.id);
    var dueClass = due > 0 ? '' : ' zero';
    var initials = (s.name || 'S').split(' ').map(function(w){return w[0]||'';}).join('').slice(0,2).toUpperCase();
    var supPurchases = getSupplierPurchases().filter(function(p) { return p.supplierId === s.id; });
    var totalValue = supPurchases.reduce(function(sum,p){return sum+(parseFloat(p.total)||0);},0);
    html += '<div class="sup-card2" onclick="openSupLedger(' + s.id + ')">';
    html += '<div class="sup-card2-top">';
    html += '<div class="sup-card2-av">' + initials + '</div>';
    html += '<div class="sup-card2-info">';
    html += '<div class="sup-card2-name">' + escapeHtml(s.name || 'Unknown') + '</div>';
    html += '<div class="sup-card2-meta">' + [s.city, s.phone].filter(Boolean).map(escapeHtml).join(' · ') + '</div>';
    html += '<div class="sup-card2-kpis">';
    html += '<span class="tag tb2">' + supPurchases.length + ' purchases</span>';
    html += '<span class="tag tg">₹' + totalValue.toFixed(0) + ' total</span>';
    if (s.gstin) html += '<span class="tag" style="background:var(--surface);color:var(--muted);font-size:9px;">' + escapeHtml(s.gstin) + '</span>';
    html += '</div></div>';
    html += '<div class="sup-card2-due"><div class="sup-card2-due-val' + dueClass + '">₹' + due.toFixed(0) + '</div><div class="sup-card2-due-lbl">DUE</div></div>';
    html += '</div>';
    html += '<div class="sup-card2-actions">';
    html += '<button class="btn btn-p btn-sm" onclick="event.stopPropagation();openSupPayMod(' + s.id + ')">+ Payment</button>';
    html += '<button class="btn btn-s btn-sm" onclick="event.stopPropagation();openPurchaseMod(' + s.id + ')">+ Purchase</button>';
    html += '<button class="btn btn-s btn-sm" onclick="event.stopPropagation();openSupplierModById(' + s.id + ')">✏️</button>';
    html += '</div></div>';
  });
  supCards.innerHTML = html;
  // Sync filter dropdown
  var flt = document.getElementById('pur-sup-flt');
  if (flt) {
    var curVal = flt.value;
    flt.innerHTML = '<option value="all">All Suppliers</option>';
    getSuppliers().forEach(function(s) {
      flt.innerHTML += '<option value="' + s.id + '">' + escapeHtml(s.name || 'Unknown') + '</option>';
    });
    flt.value = curVal;
  }
}

function populatePurSupFilter() {
  var sel = document.getElementById('pur-sup-flt');
  if (!sel) return;
  var current = sel.value;
  sel.innerHTML = '<option value="all">All Suppliers</option>';
  getSuppliers().forEach(function(s) {
    var opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.name;
    sel.appendChild(opt);
  });
  if (current) sel.value = current;
}

function renderPurchases() {
  populatePurSupFilter();
  var q = (document.getElementById('pur-srch') ? document.getElementById('pur-srch').value : '').toLowerCase();
  var supFlt = document.getElementById('pur-sup-flt') ? document.getElementById('pur-sup-flt').value : 'all';
  var purchases = getSupplierPurchases();
  if (supFlt !== 'all') purchases = purchases.filter(function(p) { return String(p.supplierId) === String(supFlt); });
  if (q) purchases = purchases.filter(function(p) {
    return (p.supplierName || '').toLowerCase().indexOf(q) >= 0 || (p.invoiceNo || '').toLowerCase().indexOf(q) >= 0 || (p.item || '').toLowerCase().indexOf(q) >= 0;
  });
  var tbody = document.getElementById('pur-body');
  if (!tbody) return;
  if (!purchases.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="dempty">NO PURCHASE ENTRIES FOUND</td></tr>';
    return;
  }
  tbody.innerHTML = purchases.map(function(p) {
    var due = (parseFloat(p.total) || 0) - (parseFloat(p.paid) || 0);
    return '<tr>' +
      '<td style="font-family:monospace;font-size:11px">' + p.date + '</td>' +
      '<td style="font-weight:600">' + p.supplierName + '</td>' +
      '<td style="font-family:monospace;font-size:10px">' + (p.invoiceNo || '—') + '</td>' +
      '<td>' + p.item + ' <span style="color:var(--muted)">×' + p.qty + '</span>' + (p.note ? '<div style="font-size:10px;color:var(--muted)">' + p.note + '</div>' : '') + '</td>' +
      '<td>₹' + p.total.toFixed(2) + '</td>' +
      '<td style="color:var(--accent)">₹' + (p.paid || 0).toFixed(2) + '</td>' +
      '<td style="font-weight:700;color:' + (due > 0 ? 'var(--red)' : 'var(--accent)') + '">₹' + due.toFixed(2) + (due > 0 ? ' <button class="btn btn-s btn-sm" style="font-size:10px;padding:2px 6px;margin-left:4px;" onclick="openSupPayModForPurchase(' + p.id + ',' + p.supplierId + ')">Pay</button>' : ' ✓') + '</td>' +
      '</tr>';
  }).join('');
}

var supplierOrderLines = [];

function renderSupplierOrderBuilder() {
  var sel = document.getElementById('so-supplier');
  var dateEl = document.getElementById('so-date');
  if (!sel) return;
  var current = sel.value;
  var suppliers = getSuppliers();
  if (!suppliers.length) {
    sel.innerHTML = '<option value="">Add supplier first</option>';
  } else {
    sel.innerHTML = suppliers.map(function(s) { return '<option value="' + s.id + '">' + escapeHtml(s.name || 'Supplier') + '</option>'; }).join('');
    if (current && suppliers.some(function(s) { return String(s.id) === String(current); })) sel.value = current;
  }
  if (dateEl && !dateEl.value) dateEl.value = todayStr();
  if (!supplierOrderLines.length) {
    supplierOrderLines = [{ item: '', qty: 1, rate: 0 }];
  }
  renderSupplierOrderLines();
}

function addSupplierOrderLine() {
  supplierOrderLines.push({ item: '', qty: 1, rate: 0 });
  renderSupplierOrderLines();
}

function removeSupplierOrderLine(idx) {
  supplierOrderLines.splice(idx, 1);
  if (!supplierOrderLines.length) supplierOrderLines.push({ item: '', qty: 1, rate: 0 });
  renderSupplierOrderLines();
}

function updateSupplierOrderLine(idx, key, value) {
  if (!supplierOrderLines[idx]) return;
  if (key === 'qty' || key === 'rate') {
    supplierOrderLines[idx][key] = Math.max(0, parseFloat(value) || 0);
  } else {
    supplierOrderLines[idx][key] = value;
  }
  refreshSupplierOrderSummary();
}

function renderSupplierOrderLines() {
  var wrap = document.getElementById('so-lines');
  if (!wrap) return;
  var activeLines = supplierOrderLines.filter(function(line) {
    return String(line.item || '').trim() || (parseFloat(line.qty) || 0) > 0 || (parseFloat(line.rate) || 0) > 0;
  });
  if (!supplierOrderLines.length) {
    wrap.innerHTML = '<div class="so-empty">Add order lines to continue.</div>';
    refreshSupplierOrderSummary();
    return;
  }
  var html = supplierOrderLines.map(function(line, i) {
    return '<div class="so-line">' +
      '<input class="fi" placeholder="Item name" value="' + escapeHtml(line.item || '') + '" oninput="updateSupplierOrderLine(' + i + ',\'item\',this.value)">' +
      '<input class="fi" type="number" min="0" step="1" value="' + (line.qty || 0) + '" oninput="updateSupplierOrderLine(' + i + ',\'qty\',this.value)">' +
      '<input class="fi" type="number" min="0" step="0.01" value="' + (line.rate || 0) + '" oninput="updateSupplierOrderLine(' + i + ',\'rate\',this.value)">' +
      '<button class="delbtn" onclick="removeSupplierOrderLine(' + i + ')">✕</button>' +
      '</div>';
  }).join('');
  if (!activeLines.length) html += '<div class="so-empty">Add item details and send order.</div>';
  wrap.innerHTML = html;
  refreshSupplierOrderSummary();
}

function refreshSupplierOrderSummary() {
  var count = supplierOrderLines.filter(function(line) { return String(line.item || '').trim(); }).length;
  var total = supplierOrderLines.reduce(function(sum, line) {
    return sum + ((parseFloat(line.qty) || 0) * (parseFloat(line.rate) || 0));
  }, 0);
  var countEl = document.getElementById('so-count');
  var totalEl = document.getElementById('so-total');
  var statusEl = document.getElementById('so-status');
  if (countEl) countEl.textContent = count;
  if (totalEl) totalEl.textContent = '₹' + total.toFixed(2);
  if (statusEl) statusEl.textContent = count ? 'Ready' : 'Draft';
}

function clearSupplierOrderLines() {
  supplierOrderLines = [{ item: '', qty: 1, rate: 0 }];
  var note = document.getElementById('so-note');
  if (note) note.value = '';
  renderSupplierOrderLines();
}

function sendSupplierOrderWhatsApp() {
  var sel = document.getElementById('so-supplier');
  var dateEl = document.getElementById('so-date');
  if (!sel || !sel.value) { toast('Select supplier first!'); return; }
  var supplier = getSuppliers().find(function(s) { return String(s.id) === String(sel.value); });
  if (!supplier) { toast('Supplier not found!'); return; }
  var phone = String(supplier.phone || '').replace(/\D/g, '');
  if (!phone) { toast('Supplier has no WhatsApp number!'); return; }
  var lines = supplierOrderLines.filter(function(line) { return String(line.item || '').trim(); });
  if (!lines.length) { toast('Add at least one order item!'); return; }
  var note = (document.getElementById('so-note') && document.getElementById('so-note').value.trim()) || '';
  var dateStr = (dateEl && dateEl.value) ? dateEl.value : todayStr();
  var shop = (DB.settings().name || 'Our Shop');
  var total = lines.reduce(function(sum, line) {
    return sum + ((parseFloat(line.qty) || 0) * (parseFloat(line.rate) || 0));
  }, 0);
  var msg = 'Hello ' + (supplier.name || 'Supplier') + ',\n\n';
  msg += 'Please confirm our purchase order.\n';
  msg += 'Order Date: ' + dateStr + '\n';
  msg += 'From: ' + shop + '\n\n';
  msg += 'Items:\n';
  lines.forEach(function(line, idx) {
    var qty = parseFloat(line.qty) || 0;
    var rate = parseFloat(line.rate) || 0;
    var amt = qty * rate;
    msg += (idx + 1) + '. ' + line.item + ' - Qty ' + qty + (rate > 0 ? (' × ₹' + rate.toFixed(2) + ' = ₹' + amt.toFixed(2)) : '') + '\n';
  });
  msg += '\nEstimated Total: ₹' + total.toFixed(2) + '\n';
  if (note) msg += 'Note: ' + note + '\n';
  msg += '\nThanks.';
  window.open('https://wa.me/91' + phone + '?text=' + encodeURIComponent(msg), '_blank');
}

var supplierSyncSignature = '';

function getSupplierSyncSignature() {
  return [DB.suppliers().length, getSupplierPurchases().length, getSupplierPayments().length].join('|');
}

function syncSuppliersWithKhata() {
  var signature = getSupplierSyncSignature();
  if (supplierSyncSignature === signature) return;
  supplierSyncSignature = signature;
}

function renderActiveSupplierSection() {
  var activeSection = document.querySelector('#page-suppliers .pur-sec.active');
  var activeId = activeSection ? activeSection.id : 'pur-sec-dir';
  if (activeId === 'pur-sec-hist') renderPurchases();
  else if (activeId === 'pur-sec-order') renderSupplierOrderBuilder();
  else renderSuppliers();
}

function renderSupplierStats() {
  var suppliers = getSuppliers();
  var purchases = getSupplierPurchases();
  var monthPrefix = todayStr().slice(0, 7);
  var monthPurchases = purchases.filter(function(p) { return String(p.date || '').slice(0, 7) === monthPrefix; });
  var monthValue = monthPurchases.reduce(function(sum, p) { return sum + (parseFloat(p.total) || 0); }, 0);
  var payable = suppliers.reduce(function(sum, s) { return sum + supplierPayable(s.id); }, 0);
  var last = purchases[0];
  var _sc = document.getElementById('sup-count'); if (_sc) _sc.textContent = suppliers.length;
  var _sp = document.getElementById('sup-purchases'); if (_sp) _sp.textContent = '₹' + monthValue.toFixed(0);
  var _sov = document.getElementById('sup-payable'); if (_sov) _sov.textContent = '₹' + payable.toFixed(0);
  var _sl = document.getElementById('sup-last'); if (_sl) _sl.textContent = last ? last.supplierName : '-';
  var _slb = document.getElementById('sup-last-sub'); if (_slb) _slb.textContent = last ? last.date + ' • ₹' + last.total.toFixed(0) : 'No purchase yet';
  var summary = document.getElementById('sup-summary');
  if (!summary) return;
  if (!suppliers.length) {
    summary.innerHTML = '<div class="mini-note">Add suppliers and purchases to see insights</div>';
    return;
  }
  var rows = suppliers.map(function(s) {
    var supplierPurchases = purchases.filter(function(p) { return p.supplierId === s.id; });
    var value = supplierPurchases.reduce(function(sum, p) { return sum + (parseFloat(p.total) || 0); }, 0);
    return { name: s.name, value: value, due: supplierPayable(s.id), count: supplierPurchases.length };
  }).sort(function(a, b) { return b.value - a.value; }).slice(0, 5);
  summary.innerHTML = rows.map(function(row) {
    return '<div class="cat-row"><div class="cat-name"><span>' + row.name + '</span></div><div style="font-family:DM Mono,monospace;color:var(--t2)">' + row.count + ' bills</div><div style="text-align:right"><div style="font-weight:700">₹' + row.value.toFixed(0) + '</div><div style="font-size:11px;color:var(--muted)">Due ₹' + row.due.toFixed(0) + '</div></div></div>';
  }).join('');
}

function initSuppliers() {
  syncSuppliersWithKhata();
  renderSupplierStats();
  populateSupplierOptions();
  renderActiveSupplierSection();
}

// ── Supplier Payment Modal ──
function openSupPayMod(supplierId) {
  var s = getSuppliers().find(function(x) { return x.id === supplierId; });
  if (!s) return;
  document.getElementById('sup-pay-id').value = supplierId;
  document.getElementById('sup-pay-purchase-id').value = '';
  document.getElementById('sup-pay-title').textContent = 'Record Payment — ' + s.name;
  document.getElementById('sup-pay-amount').value = '';
  document.getElementById('sup-pay-date').value = todayStr();
  document.getElementById('sup-pay-mode').value = 'cash';
  document.getElementById('sup-pay-note').value = '';
  // Show payable amount
  var el = document.getElementById('sup-pay-balance');
  if (el) el.textContent = '₹' + supplierPayable(supplierId).toFixed(2);
  openMod('mod-sup-pay');
}

function openSupPayModForPurchase(purchaseId, supplierId) {
  openSupPayMod(supplierId);
  document.getElementById('sup-pay-purchase-id').value = purchaseId;
  var p = getSupplierPurchases().find(function(x) { return x.id === purchaseId; });
  if (p) {
    var due = (parseFloat(p.total) || 0) - (parseFloat(p.paid) || 0);
    document.getElementById('sup-pay-amount').value = due.toFixed(2);
    document.getElementById('sup-pay-note').value = 'Invoice ' + (p.invoiceNo || p.item);
  }
}

function saveSupPayment() {
  var supplierId = parseInt(document.getElementById('sup-pay-id').value) || 0;
  var amount = parseFloat(document.getElementById('sup-pay-amount').value) || 0;
  var purchaseId = parseInt(document.getElementById('sup-pay-purchase-id').value) || 0;
  if (!supplierId) { toast('Supplier not found!'); return; }
  if (amount <= 0) { toast('Enter valid payment amount!'); return; }
  // If linked to a purchase, update paid on that purchase too
  if (purchaseId) {
    var purchases = DB.purchases().slice();
    var pIdx = purchases.findIndex(function(x) { return x.id === purchaseId; });
    if (pIdx >= 0) {
      purchases[pIdx].paid = Math.min(
        (parseFloat(purchases[pIdx].total) || 0),
        (parseFloat(purchases[pIdx].paid) || 0) + amount
      );
      DB.set('purchases', purchases);
    }
  }
  // Always record in supplier payments ledger
  var payments = getSupplierPayments();
  payments.push({
    id: Date.now(),
    supplierId: supplierId,
    purchaseId: purchaseId || null,
    amount: amount,
    date: document.getElementById('sup-pay-date').value || todayStr(),
    mode: document.getElementById('sup-pay-mode').value,
    note: document.getElementById('sup-pay-note').value.trim()
  });
  DB.set('sup-payments', payments);
  closeMod('mod-sup-pay');
  initSuppliers();
  renderReportsIfVisible();
  toast('Payment recorded!');
}

// ── Supplier Ledger Modal ──
var activeSupplier = null;

function openSupLedger(supplierId) {
  var s = getSuppliers().find(function(x) { return x.id === supplierId; });
  if (!s) return;
  activeSupplier = s;
  var entries = supplierLedger(supplierId);
  var payable = supplierPayable(supplierId);
  document.getElementById('sup-led-title').textContent = s.name + ' — Ledger';
  document.getElementById('sup-led-balance').textContent = '₹' + payable.toFixed(2);
  document.getElementById('sup-led-balance').style.color = payable > 0 ? 'var(--red)' : 'var(--accent)';
  var tbody = document.getElementById('sup-led-body');
  if (!entries.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="dempty">NO ENTRIES YET</td></tr>';
    openMod('mod-sup-led');
    return;
  }
  var running = 0;
  var html = '';
  entries.forEach(function(e) {
    running += e.credit - e.debit;
    var balColor = running > 0 ? '#16a34a' : (running < 0 ? '#ef4444' : 'var(--muted)');
    html += '<tr>' +
      '<td style="font-family:monospace;font-size:11px">' + e.date + '</td>' +
      '<td>' + e.desc + '</td>' +
      '<td style="color:var(--red);font-weight:600">' + (e.credit > 0 ? '₹' + e.credit.toFixed(2) : '—') + '</td>' +
      '<td style="color:var(--accent);font-weight:600">' + (e.debit > 0 ? '₹' + e.debit.toFixed(2) : '—') + '</td>' +
      '<td style="font-weight:700;color:' + balColor + '">₹' + Math.abs(running).toFixed(2) + (running > 0 ? ' Due' : ' Clear') + '</td>' +
      '<td>' + (e.type === 'payment' ? '<button class="delbtn" onclick="delSupPayment(' + e.id + ')">✕</button>' : '') + '</td>' +
      '</tr>';
  });
  tbody.innerHTML = html;
  openMod('mod-sup-led');
}

function delSupPayment(id) {
  if (!confirm('Delete this payment entry?')) return;
  DB.set('sup-payments', getSupplierPayments().filter(function(p) { return p.id !== id; }));
  if (activeSupplier) openSupLedger(activeSupplier.id);
  initSuppliers();
  toast('Payment deleted');
}

function printSupStatement() {
  if (!activeSupplier) return;
  var s = activeSupplier;
  var shopS = DB.settings();
  var entries = supplierLedger(s.id);
  var payable = supplierPayable(s.id);
  var running = 0;
  var rows = entries.map(function(e) {
    running += e.credit - e.debit;
    return '<tr><td>' + e.date + '</td><td>' + e.desc + '</td>' +
      '<td style="color:#c00">' + (e.credit > 0 ? '₹' + e.credit.toFixed(2) : '—') + '</td>' +
      '<td style="color:#007a3d">' + (e.debit > 0 ? '₹' + e.debit.toFixed(2) : '—') + '</td>' +
      '<td style="font-weight:700">' + (running > 0 ? 'Due ' : 'Paid ') + '₹' + Math.abs(running).toFixed(2) + '</td></tr>';
  }).join('');
  var ssAc='#1e3a6e';
  var ssHtml='<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Supplier Statement</title>';
  ssHtml += '<link href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">';
  ssHtml += '<style>@page{margin:13mm 11mm}*{box-sizing:border-box}body{font-family:"DM Sans",sans-serif;color:#1a1a2e;background:#eef0f8;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
  ssHtml += '.sheet{max-width:780px;margin:0 auto;background:#fff;box-shadow:0 0 0 1px #d0d5e8,0 24px 80px rgba(0,0,0,.08)}';
  ssHtml += '.hdr{background:'+ssAc+';position:relative;overflow:hidden}.hi{display:flex;justify-content:space-between;align-items:stretch;min-height:110px}';
  ssHtml += '.hl{padding:24px 28px;flex:1}.hr{background:rgba(0,0,0,.20);padding:24px 28px;display:flex;flex-direction:column;justify-content:center;align-items:flex-end;min-width:185px}';
  ssHtml += '.orb{position:absolute;right:-50px;top:-50px;width:205px;height:205px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.08),transparent 65%);pointer-events:none}';
  ssHtml += '.dtype{font-family:"DM Mono",monospace;font-size:9px;letter-spacing:3px;text-transform:uppercase;color:rgba(255,255,255,.50);margin-bottom:8px}';
  ssHtml += '.sname{font-family:"Syne",sans-serif;font-size:25px;font-weight:800;color:#fff;margin-bottom:6px}';
  ssHtml += '.smeta{font-size:11px;color:rgba(255,255,255,.62);line-height:1.7}';
  ssHtml += '.badge{font-family:"DM Mono",monospace;font-size:13px;font-weight:700;color:#fff}';
  ssHtml += '.blbl{font-family:"DM Mono",monospace;font-size:9px;letter-spacing:2px;color:rgba(255,255,255,.42);text-transform:uppercase;margin-bottom:4px;text-align:right}';
  ssHtml += '.gdate{font-family:"DM Mono",monospace;font-size:9px;color:rgba(255,255,255,.38);margin-top:7px;text-align:right}';
  ssHtml += '.meta{display:grid;grid-template-columns:1fr 1fr 1fr;border-bottom:1px solid #e2e6f0}';
  ssHtml += '.mc{padding:14px 18px;border-right:1px solid #e2e6f0}.mc:last-child{border-right:none}';
  ssHtml += '.ml{font-family:"DM Mono",monospace;font-size:8px;letter-spacing:2.5px;text-transform:uppercase;color:#8090b8;margin-bottom:4px}';
  ssHtml += '.mv{font-size:13px;color:#1a1a2e;font-weight:600;line-height:1.5}';
  ssHtml += '.due{color:#dc2626}.clr{color:#1a6b3c}';
  ssHtml += 'table{width:100%;border-collapse:collapse}thead tr{background:'+ssAc+'}';
  ssHtml += 'th{padding:10px 13px;text-align:left;font-family:"DM Mono",monospace;font-size:8px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.75);font-weight:500}';
  ssHtml += 'td{padding:10px 13px;border-bottom:1px solid #edf0f8;font-size:12.5px;vertical-align:middle}';
  ssHtml += 'tbody tr:nth-child(even) td{background:#f5f7fc}tbody tr:last-child td{border-bottom:none}';
  ssHtml += '.dr{color:#dc2626;font-weight:700;font-family:"DM Mono",monospace}.cr{color:#1a6b3c;font-weight:700;font-family:"DM Mono",monospace}';
  ssHtml += '.bal{font-weight:700;font-family:"DM Mono",monospace}';
  ssHtml += '.foot{background:'+ssAc+';padding:13px 18px;display:flex;justify-content:space-between;align-items:center}';
  ssHtml += '.fmsg{font-size:11px;color:rgba(255,255,255,.70)}.stamp{font-family:"DM Mono",monospace;font-size:9px;letter-spacing:1.5px;color:rgba(255,255,255,.35)}';
  ssHtml += '</style></head><body><div class="sheet">';
  ssHtml += '<div class="hdr"><div class="orb"></div><div class="hi">';
  ssHtml += '<div class="hl"><div class="dtype">Supplier Ledger Statement</div><div class="sname">'+(shopS.name||'Shop')+'</div>';
  ssHtml += '<div class="smeta">'+(shopS.addr?shopS.addr+', ':'')+(shopS.city||'')+(shopS.phone?'<br>Ph: '+shopS.phone:'')+'</div></div>';
  ssHtml += '<div class="hr"><div class="blbl">Statement For</div><div class="badge">'+s.name+'</div><div class="gdate">'+new Date().toLocaleDateString('en-IN')+'</div></div>';
  ssHtml += '</div></div>';
  ssHtml += '<div class="meta">';
  ssHtml += '<div class="mc"><div class="ml">Supplier</div><div class="mv">'+s.name+'</div></div>';
  ssHtml += '<div class="mc"><div class="ml">Phone / GSTIN</div><div class="mv">'+(s.phone||'N/A')+(s.gstin?'<br><span style="font-size:11px;font-weight:400">'+s.gstin+'</span>':'')+'</div></div>';
  ssHtml += '<div class="mc"><div class="ml">Outstanding</div><div class="mv '+(payable>0?'due':'clr')+'">&#8377;'+payable.toFixed(2)+(payable>0?' Due':' Clear')+'</div></div>';
  ssHtml += '</div>';
  var running2=0;
  var ssRows=entries.map(function(e){
    running2 += e.credit-e.debit;
    return '<tr><td>'+e.date+'</td><td>'+e.desc+'</td>'+
      '<td class="dr">'+(e.credit>0?'&#8377;'+e.credit.toFixed(2):'—')+'</td>'+
      '<td class="cr">'+(e.debit>0?'&#8377;'+e.debit.toFixed(2):'—')+'</td>'+
      '<td class="bal" style="color:'+(running2>0?'#dc2626':'#1a6b3c')+'">'+(running2>0?'Due ':'Paid ')+'&#8377;'+Math.abs(running2).toFixed(2)+'</td></tr>';
  }).join('');
  ssHtml += '<table><thead><tr><th>Date</th><th>Description</th><th>Purchase (Dr)</th><th>Payment (Cr)</th><th>Balance</th></tr></thead><tbody>'+ssRows+'</tbody></table>';
  ssHtml += '<div class="foot"><div class="fmsg">System-generated from VyapaarOS records.</div><div class="stamp">Powered by VyapaarOS Pro</div></div>';
  ssHtml += '</div></body></html>';
  printHtmlDocument(ssHtml, 'Supplier Statement');
}

function downloadSupplierOrderPdf() {
  var sel = document.getElementById('so-supplier');
  var dateEl = document.getElementById('so-date');
  if (!sel || !sel.value) { toast('Select supplier first!'); return; }
  var supplier = getSuppliers().find(function(s) { return String(s.id) === String(sel.value); });
  if (!supplier) { toast('Supplier not found!'); return; }
  var lines = supplierOrderLines.filter(function(line) { return String(line.item || '').trim(); });
  if (!lines.length) { toast('Add at least one order item!'); return; }
  var note = (document.getElementById('so-note') && document.getElementById('so-note').value.trim()) || '';
  var dateStr = (dateEl && dateEl.value) ? dateEl.value : todayStr();
  var shop = DB.settings();
  var total = lines.reduce(function(sum, line) {
    return sum + ((parseFloat(line.qty) || 0) * (parseFloat(line.rate) || 0));
  }, 0);
  var rows = lines.map(function(line, idx) {
    var qty = parseFloat(line.qty) || 0;
    var rate = parseFloat(line.rate) || 0;
    var amt = qty * rate;
    return '<tr><td>' + (idx + 1) + '</td><td>' + escapeHtml(line.item) + '</td><td>' + qty + '</td><td>Rs. ' + rate.toFixed(2) + '</td><td>Rs. ' + amt.toFixed(2) + '</td></tr>';
  }).join('');
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Supplier Order</title>' +
    '<style>body{font-family:Arial,sans-serif;padding:24px;color:#1f2937}h1{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #d1d5db;padding:10px;text-align:left}th{background:#111827;color:#fff}.meta{margin-top:4px;color:#4b5563}.total{margin-top:18px;font-size:20px;font-weight:700}.note{margin-top:18px;padding:12px;background:#f3f4f6;border-radius:8px}</style></head><body>' +
    '<h1>' + escapeHtml(shop.name || 'VyapaarOS Pro') + '</h1>' +
    '<div class="meta">Supplier: ' + escapeHtml(supplier.name || 'Supplier') + '</div>' +
    '<div class="meta">Order Date: ' + escapeHtml(dateStr) + '</div>' +
    '<table><thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="total">Total: Rs. ' + total.toFixed(2) + '</div>' +
    (note ? '<div class="note">Note: ' + escapeHtml(note) + '</div>' : '') +
    '</body></html>';
  savePdfFromHtmlDocument({
    title: 'Supplier Order',
    dialogTitle: 'Download Supplier Order PDF',
    defaultPath: 'Supplier_Order_' + String(supplier.name || 'Supplier').replace(/[^\w\-]+/g, '_') + '.pdf',
    html: html
  }).then(function(result) {
    if (result && result.ok) toast('PDF downloaded!');
  });
}

function waSupStatement() {
  if (!activeSupplier) return;
  var s = activeSupplier;
  var shopS = DB.settings();
  var payable = supplierPayable(s.id);
  if (!s.phone) { toast('No phone for this supplier!'); return; }
  var phone = s.phone.replace(/\D/g, '');
  var msg = 'Account Statement\n' + (shopS.name || 'Our Shop') + '\n\n' +
    'Supplier: ' + s.name + '\nDate: ' + new Date().toLocaleDateString('en-IN') + '\n\n' +
    'Outstanding Balance: Rs.' + payable.toFixed(2) + (payable > 0 ? ' (Due)' : ' (Clear)') + '\n\nThank you!';
  window.open('https://wa.me/91' + phone + '?text=' + encodeURIComponent(msg), '_blank');
}
