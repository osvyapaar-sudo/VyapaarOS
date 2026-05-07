// ── BILLING ──
var billItems = [];
var quoteItems = [];
var curBType = 'gst';
var editImIdx = -1;
var billSearchResults = [];
var billSearchIndex = -1;
var editingBillId = null;
var lastSavedBill = null;
var pendingDebtorConflictSave = null;

function updateBillTableLayout() {
  var th = document.getElementById('th-gst');
  var itemEntry = document.querySelector('.nb-item-entry');
  if (th) th.style.display = curBType === 'gst' ? '' : 'none';
  var empty = document.querySelector('#bit-body .dempty, #bit-body .nb-empty');
  if (empty) empty.colSpan = curBType === 'gst' ? 9 : 7;
  var thGstAmt = document.getElementById('th-gst-amt');
  if (thGstAmt) thGstAmt.style.display = curBType === 'gst' ? '' : 'none';
  if (itemEntry) {
    itemEntry.style.gridTemplateColumns = curBType === 'gst'
      ? '2fr 80px 100px 90px 80px minmax(140px,auto)'
      : '2fr 80px 100px 80px minmax(140px,auto)';
  }
}

function setBillItemHint(message, tone) {
  var hint = document.getElementById('bill-item-hint');
  if (!hint) return;
  if (!message) {
    hint.textContent = '';
    hint.className = 'bill-hint';
    return;
  }
  hint.textContent = message;
  hint.className = 'bill-hint show ' + (tone || 'ok');
}

function escapeHtml(text) {
  return String(text || '').replace(/[&<>"']/g, function(ch) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
  });
}

function formatInrPrint(value) {
  return Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function numberToWordsPrint(value) {
  var n = Number(value || 0);
  var ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function underHundred(num) {
    if (num < 20) return ones[num];
    return tens[Math.floor(num / 10)] + (num % 10 ? ' ' + ones[num % 10] : '');
  }
  function underThousand(num) {
    if (num < 100) return underHundred(num);
    return ones[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' ' + underHundred(num % 100) : '');
  }
  if (!n) return 'Zero Rupees Only';
  var whole = Math.floor(n);
  var parts = [];
  if (whole >= 10000000) { parts.push(underThousand(Math.floor(whole / 10000000)) + ' Crore'); whole %= 10000000; }
  if (whole >= 100000) { parts.push(underThousand(Math.floor(whole / 100000)) + ' Lakh'); whole %= 100000; }
  if (whole >= 1000) { parts.push(underThousand(Math.floor(whole / 1000)) + ' Thousand'); whole %= 1000; }
  if (whole > 0) parts.push(underThousand(whole));
  var paise = Math.round((n % 1) * 100);
  return parts.join(' ').trim() + ' Rupees' + (paise > 0 ? ' & ' + underHundred(paise) + ' Paise' : '') + ' Only';
}

function buildDensePrintStyles(options) {
  options = options || {};
  var accent = options.accent || '#1f5fbf';
  var printButton = options.showPrintButton !== false;
  var styles = '';
  styles += '<style>';
  styles += '@page{size:A4;margin:10mm 12mm}';
  styles += '*{box-sizing:border-box;margin:0;padding:0}';
  styles += 'html,body{background:#ffffff;color:#111827;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
  styles += 'body{font-family:"DM Sans","Segoe UI",sans-serif;font-size:12px;line-height:1.45;padding:0}';
  styles += '.wrap{padding:0.8rem 0;font-family:"DM Sans","Segoe UI",sans-serif;font-size:12px}';
  styles += '.doc{background:#fff;border:1px solid #d7deea;border-radius:18px;overflow:hidden;width:100%;max-width:none;page-break-inside:auto}';
  styles += '.print-btn{display:' + (printButton ? 'inline-flex' : 'none') + ';align-items:center;gap:6px;padding:5px 12px;font-size:11px;border:1px solid #cfd8e3;border-radius:8px;color:#475569;background:#fff;cursor:pointer;font-family:"DM Sans","Segoe UI",sans-serif;margin-bottom:0.75rem}';
  styles += '.hdr{display:flex;justify-content:space-between;align-items:flex-start;padding:0.8rem 1.2rem;border-bottom:1px solid #d7deea;gap:18px}';
  styles += '.sname{font-size:15px;font-weight:700;color:#111827;line-height:1.1}';
  styles += '.sinfo{font-size:10px;color:#667085;font-family:"DM Mono","Courier New",monospace;margin-top:4px;line-height:1.55}';
  styles += '.iside{text-align:right;flex-shrink:0}';
  styles += '.ilabel{font-size:8.5px;letter-spacing:0.9px;text-transform:uppercase;color:#667085;font-family:"DM Mono","Courier New",monospace}';
  styles += '.inum{font-size:13px;font-weight:700;color:#111827;font-family:"DM Mono","Courier New",monospace;margin-top:1px}';
  styles += '.idate{font-size:10px;color:#475467;font-family:"DM Mono","Courier New",monospace;margin-top:2px}';
  styles += '.ptag{display:inline-block;border:1px solid #d7deea;font-size:8px;letter-spacing:0.8px;text-transform:uppercase;font-family:"DM Mono","Courier New",monospace;padding:2px 7px;border-radius:4px;color:#475467;margin-top:4px;background:#f8fafc}';
  styles += '.meta{display:grid;grid-template-columns:1.4fr 1fr 1fr;border-bottom:1px solid #d7deea}';
  styles += '.mb{padding:0.55rem 1.2rem;border-right:1px solid #eef2f7;min-width:0}';
  styles += '.mb:last-child{border-right:none}';
  styles += '.ml{font-size:8.5px;letter-spacing:0.8px;text-transform:uppercase;color:#667085;font-family:"DM Mono","Courier New",monospace;margin-bottom:2px}';
  styles += '.mv{font-size:11.5px;font-weight:700;color:#111827;line-height:1.45}';
  styles += '.ms{font-size:10px;color:#475467;font-family:"DM Mono","Courier New",monospace;margin-top:2px;line-height:1.55}';
  styles += '.entry-count{font-size:10px;color:#667085;font-family:"DM Mono","Courier New",monospace;padding:0.36rem 1.2rem;border-bottom:1px solid #eef2f7;background:#f8fafc}';
  styles += '.tbl-wrap{overflow:visible;max-height:none}';
  styles += 'table{width:100%;border-collapse:collapse;table-layout:fixed}';
  styles += 'thead{display:table-header-group}';
  styles += 'tfoot{display:table-footer-group}';
  styles += 'thead th{font-size:8.5px;letter-spacing:0.8px;text-transform:uppercase;color:#667085;font-family:"DM Mono","Courier New",monospace;font-weight:500;padding:0.55rem 0;border-bottom:1px solid #d7deea;text-align:right;background:#f8fafc}';
  styles += 'thead th:first-child{text-align:left;padding-left:1.2rem}';
  styles += 'thead th:nth-child(2){text-align:left}';
  styles += 'thead th:last-child{padding-right:1.2rem}';
  styles += 'tbody tr{page-break-inside:avoid;break-inside:avoid}';
  styles += 'tbody td{padding:0.44rem 0;font-size:11.5px;color:#111827;border-bottom:1px solid #eef2f7;text-align:right;vertical-align:top}';
  styles += 'tbody td:first-child{text-align:left;padding-left:1.2rem;color:#667085;font-family:"DM Mono","Courier New",monospace;font-size:10px;width:34px}';
  styles += 'tbody td:nth-child(2){text-align:left;padding-right:8px}';
  styles += 'tbody td:last-child{padding-right:1.2rem;font-weight:700}';
  styles += 'tbody td.mono{font-family:"DM Mono","Courier New",monospace;font-size:10.5px}';
  styles += 'tbody td.disc-cell{text-align:right;padding-right:10px}';
  styles += 'tbody td.disc-cell .disc-empty{display:block;width:100%;text-align:center;color:#98a2b3;font-weight:500}';
  styles += '.iname{font-size:12px;font-weight:700;color:#111827;white-space:normal;line-height:1.35}';
  styles += '.ihsn{font-size:9px;font-family:"DM Mono","Courier New",monospace;color:#667085;margin-top:2px;line-height:1.45}';
  styles += '.col-sno{width:34px}.col-item{width:auto}.col-qty{width:48px}.col-unit{width:54px}.col-rate{width:74px}.col-gst{width:48px}.col-disc{width:58px}.col-amt{width:82px}';
  styles += '.ftr{display:grid;grid-template-columns:1fr 220px;border-top:1px solid #d7deea;page-break-inside:avoid;break-inside:avoid}';
  styles += '.fnotes{padding:0.75rem 1.2rem;border-right:1px solid #eef2f7}';
  styles += '.fnl{font-size:8.5px;letter-spacing:0.8px;text-transform:uppercase;color:#667085;font-family:"DM Mono","Courier New",monospace;margin-bottom:5px}';
  styles += '.brow{display:flex;justify-content:space-between;gap:12px;margin-bottom:2px}';
  styles += '.bk{font-size:10px;color:#667085}.bv{font-size:10px;color:#475467;font-family:"DM Mono","Courier New",monospace;text-align:right}';
  styles += '.ntext{font-size:10px;color:#475467;line-height:1.55}';
  styles += '.tots{padding:0.75rem 1.2rem}';
  styles += '.trow{display:flex;justify-content:space-between;padding:2px 0;gap:12px}';
  styles += '.tk{font-size:11px;color:#475467}.tv{font-size:11px;color:#111827;font-family:"DM Mono","Courier New",monospace;text-align:right}';
  styles += '.tdiv{border-top:1px solid #eef2f7;margin:5px 0}.grand{display:flex;justify-content:space-between;border:1px solid #d7deea;border-radius:10px;padding:0.55rem 0.8rem;margin-top:7px;background:#f8fafc;gap:12px}';
  styles += '.gk{font-size:12px;font-weight:700;color:#111827}.gv{font-family:"DM Mono","Courier New",monospace;font-size:13px;font-weight:700;color:#111827;text-align:right}';
  styles += '.stamp{display:flex;justify-content:space-between;align-items:flex-end;padding:0.6rem 1.2rem;border-top:1px solid #eef2f7;background:#f8fafc;gap:18px;page-break-inside:avoid;break-inside:avoid}';
  styles += '.words{font-size:10px;color:#475467;font-style:italic;max-width:320px;line-height:1.55}.sig{text-align:right}.sigline{width:92px;height:1px;background:#d7deea;margin:0 0 4px auto}.siglabel{font-size:8.5px;color:#667085;letter-spacing:0.7px;text-transform:uppercase;font-family:"DM Mono","Courier New",monospace}';
  styles += '.powered{text-align:center;padding:0.36rem;font-size:8.5px;color:#667085;font-family:"DM Mono","Courier New",monospace;letter-spacing:0.35px;border-top:1px solid #eef2f7}';
  styles += '@media print{body{background:#fff!important;padding:0}.wrap{padding:0}.print-btn{display:none!important}.doc{border:none;border-radius:0;box-shadow:none}.powered{page-break-inside:avoid}.stamp,.ftr{page-break-inside:avoid}}';
  styles += '@media screen{body{background:#f4f7fb;padding:14px}.doc{box-shadow:0 14px 40px rgba(15,23,42,0.08)}}';
  styles += '.accent-chip{color:' + accent + '}';
  styles += '</style>';
  return styles;
}

function escapeRegExp(text) {
  return String(text || '').split('').map(function(ch) {
    return /[A-Za-z0-9]/.test(ch) ? ch : '\\' + ch;
  }).join('');
}

function highlightSearchText(text, query) {
  var safeText = escapeHtml(text);
  var safeQuery = String(query || '').trim();
  if (!safeQuery) return safeText;
  return safeText.replace(new RegExp('(' + escapeRegExp(safeQuery) + ')', 'ig'), '<mark style="background:rgba(0,232,122,0.12);color:var(--accent);padding:0 2px;border-radius:3px;">$1</mark>');
}

function updateBillDropdownActive() {
  var dd = document.getElementById('i-dd');
  if (!dd) return;
  dd.querySelectorAll('.iopt').forEach(function(opt, idx) {
    var isActive = (idx === billSearchIndex);
    opt.classList.toggle('active', isActive);
    if (isActive) {
      // Scroll active item into view within dropdown
      opt.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

function handleBillItemKey(event) {
  var dd = document.getElementById('i-dd');
  var isSearch = event.target && event.target.id === 'i-srch';
  if (isSearch && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault();
    // If dropdown not open yet, open it by triggering search
    if (!dd || !dd.classList.contains('open')) {
      var srchEl = document.getElementById('i-srch');
      if (srchEl) srchItems(srchEl.value || '');
    }
    if (!billSearchResults.length) return;
    if (event.key === 'ArrowDown') {
      billSearchIndex = Math.min(billSearchIndex + 1, billSearchResults.length - 1);
    } else {
      billSearchIndex = Math.max(billSearchIndex - 1, -1);
    }
    updateBillDropdownActive();
    return;
  }
  if (event.key === 'Escape') {
    if (dd) dd.classList.remove('open');
    billSearchIndex = -1;
    updateBillDropdownActive();
    setBillItemHint('', '');
    return;
  }
  if (event.key !== 'Enter') return;
  event.preventDefault();
  if (isSearch) {
    if (billSearchResults.length) {
      if (billSearchIndex < 0) billSearchIndex = 0;
      pickItem(billSearchResults[billSearchIndex]);
    }
    document.getElementById('i-qty').focus();
    document.getElementById('i-qty').select();
    return;
  }
  if (event.target.id === 'i-qty') {
    document.getElementById('i-rate').focus();
    document.getElementById('i-rate').select();
    return;
  }
  if (event.target.id === 'i-rate') {
    var discInput = document.getElementById('i-disc');
    if ((parseFloat(discInput.value) || 0) > 0) {
      discInput.focus();
      discInput.select();
      return;
    }
    addItem();
    return;
  }
  if (event.target.id === 'i-disc') addItem();
}

function getMatchedBillingItem(name) {
  var q = String(name || '').trim().toLowerCase();
  if (!q) return null;
  return getItems().find(function(item) { return String(item.name || '').trim().toLowerCase() === q; }) || null;
}

function describeItemStock(item) {
  if (!item) return '';
  var stock = parseFloat(item.stock);
  if (isNaN(stock)) return '';
  var unit = item.unit || 'pcs';
  if (stock <= 0) return 'Out of stock - 0 ' + unit + ' available';
  if (item.minStock !== undefined && stock <= (parseFloat(item.minStock) || 0)) return 'Low stock - only ' + stock + ' ' + unit + ' left';
  return 'In stock - ' + stock + ' ' + unit + ' available';
}

function getNextBillNumber(type) {
  var targetType = type === 'nongst' ? 'nongst' : 'gst';
  var bills = DB.bills().filter(function(b) {
    return String((b && b.type) || 'gst') === targetType;
  });
  var s = DB.settings();
  var maxNo = 0;
  bills.forEach(function(b) {
    var n = parseInt(b.billNo, 10) || 0;
    if (n > maxNo) maxNo = n;
  });
  var startNo = targetType === 'gst'
    ? parseInt(s.gstBno || s.bno || '1', 10)
    : parseInt(s.nongstBno || s.bno || '1', 10);
  if (!Number.isFinite(startNo) || startNo < 1) startNo = 1;
  var next = maxNo > 0 ? maxNo + 1 : startNo;
  return String(next).padStart(3, '0');
}

function updateBillSaveButton() {
  var btn = document.getElementById('bill-save-btn');
  if (btn) btn.textContent = editingBillId ? 'Update Bill' : 'Save Bill';
}

function setBillingFormFromBill(bill) {
  if (!bill) return;
  editingBillId = bill.id;
  billItems = (bill.items || []).map(function(item) { return Object.assign({}, item); });
  curBType = bill.type || 'gst';
  document.getElementById('b-cn').value = bill.customer.name || '';
  document.getElementById('b-cp').value = bill.customer.phone || '';
  document.getElementById('b-ca').value = bill.customer.addr || '';
  document.getElementById('b-ct').value = bill.customer.town || '';
  if (document.getElementById('b-cg')) document.getElementById('b-cg').value = bill.customer.gstin || '';
  document.getElementById('b-no').value = bill.billNo || getNextBillNumber(bill.type || curBType);
  document.getElementById('b-dt').value = bill.date || todayStr();
  document.getElementById('b-pay').value = bill.paymode || 'cash';
  var khataChk = document.getElementById('b-khata');
  var kname = document.getElementById('b-kname');
  var kid = document.getElementById('b-kid');
  if (khataChk) khataChk.checked = false;
  if (kname) kname.value = '';
  if (kid) kid.value = '';
  document.getElementById('b-note').value = bill.note || '';
  document.getElementById('b-disc').value = bill.bdisc || '';
  // Apply bill type directly without triggering click handlers
  (function() {
    document.querySelectorAll('.btbtn').forEach(function(b) { b.classList.remove('active'); });
    var activeBtn = document.getElementById(curBType === 'gst' ? 'btn-gst' : 'btn-nongst');
    if (activeBtn) activeBtn.classList.add('active');
    var gstEls = ['i-gst-wrap', 'th-gst', 'th-gst-amt', 's-gst-row'];
    gstEls.forEach(function(id) {
      var e = document.getElementById(id);
      if (e) e.style.display = curBType === 'gst' ? '' : 'none';
    });
    var badge = document.getElementById('bill-mode-badge');
    if (badge) badge.textContent = curBType === 'gst' ? 'GST' : 'Non-GST';
    updateCustDetailsForBType();
    updateBillTableLayout();
  })();
  syncBillingDebtorTransfer();
  renderBItems();
  recalc();
  updateBillSaveButton();
  setBillItemHint('Bill loaded for editing. Update and save when ready.', 'ok');
}

function startNewBill() {
  editingBillId = null;
  lastSavedBill = null;
  pendingDebtorConflictSave = null;
  closeBillingTransientUi();
  deleteAppStateValue('billDraft');
  localStorage.removeItem('vos-bill-draft');
  billItems = [];
  renderBItems();
  ['b-cn','b-cp','b-ca','b-ct','b-cg','b-note'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  ['b-disc','i-srch','i-rate','i-disc'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  var qty = document.getElementById('i-qty'); if (qty) qty.value = '1';
  document.getElementById('b-no').value = getNextBillNumber(curBType);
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
  setBillItemHint('Tip: type item name and press Enter for faster billing.', 'ok');
  var search = document.getElementById('i-srch'); if (search) search.focus();
}

function closeBillingTransientUi() {
  ['i-dd', 'b-kdd', 'b-cdd', 'q-dd'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.classList.remove('open');
  });
  document.querySelectorAll('.idd.open').forEach(function(dropdown) {
    dropdown.classList.remove('open');
  });
}

function showSavedBillModal(bill) {
  if (!bill) return;
  lastSavedBill = bill;
  closeBillingTransientUi();
  var settings = DB.settings ? DB.settings() : {};
  var shouldPromptWhatsapp = window._vyWaPrompt !== false && settings.tWa !== false;
  document.getElementById('saved-bill-no').textContent = 'Bill #' + bill.billNo;
  document.getElementById('saved-bill-meta').textContent = (bill.customer.name || 'Walk-in Customer') + ' | Rs.' + bill.total.toFixed(2);
  document.getElementById('saved-bill-customer').textContent = bill.customer.name || 'Walk-in Customer';
  document.getElementById('saved-bill-payment').textContent = String(bill.paymode || 'cash').toUpperCase();
  document.getElementById('saved-bill-items').textContent = (bill.items || []).length;
  document.getElementById('saved-bill-total').textContent = 'Rs.' + bill.total.toFixed(2);
  var shareNote = document.getElementById('saved-bill-share-note');
  if (shareNote) shareNote.style.display = shouldPromptWhatsapp ? '' : 'none';
  openMod('mod-bill-saved');
  if (shouldPromptWhatsapp) {
    setTimeout(function() {
      var waBtn = document.getElementById('saved-bill-whatsapp-btn');
      if (waBtn && typeof waBtn.focus === 'function') waBtn.focus();
      toast('Bill saved. Share on WhatsApp from the popup.');
    }, 60);
  }
}

function normDebtorName(value) {
  return String(value || '').trim().toLowerCase();
}

function getLedgerDebtors() {
  return DB.custs().filter(function(c) {
    var kind = c && c.kind ? c.kind : 'debtor';
    return kind !== 'creditor';
  });
}

function findLedgerDebtorById(custId) {
  if (custId === undefined || custId === null || String(custId).trim() === '') return null;
  return getLedgerDebtors().find(function(c) { return String(c.id) === String(custId); }) || null;
}

function findExactLedgerDebtorByName(name) {
  var target = normDebtorName(name);
  if (!target) return null;
  return getLedgerDebtors().find(function(c) { return normDebtorName(c.name) === target; }) || null;
}

function getCreditDebtorNameConflict() {
  var payEl = document.getElementById('b-pay');
  if (!payEl || payEl.value !== 'credit') return null;
  var customerNameEl = document.getElementById('b-cn');
  var typedName = customerNameEl ? String(customerNameEl.value || '').trim() : '';
  var typedNorm = normDebtorName(typedName);
  if (!typedNorm || typedNorm === 'walk-in customer') return null;
  var selectedDebtorId = (document.getElementById('b-kid') || {}).value || '';
  var selectedDebtor = findLedgerDebtorById(selectedDebtorId);
  if (selectedDebtor && normDebtorName(selectedDebtor.name) === typedNorm) return null;
  return findExactLedgerDebtorByName(typedName);
}

function openDebtorConflictPrompt(conflictDebtor, printAfterSaveFmt) {
  if (!conflictDebtor) return;
  pendingDebtorConflictSave = {
    debtorId: conflictDebtor.id,
    debtorName: String(conflictDebtor.name || '').trim() || 'Unnamed debtor',
    printAfterSaveFmt: printAfterSaveFmt || ''
  };
  var msg = document.getElementById('debtor-conflict-msg');
  if (msg) msg.textContent = 'Debtor named "' + pendingDebtorConflictSave.debtorName + '" already exists. Want to add a debtor?';
  openMod('mod-debtor-conflict');
}

function closeDebtorConflictPrompt() {
  pendingDebtorConflictSave = null;
  closeMod('mod-debtor-conflict');
}

function addToExistingDebtorFromConflict() {
  var pending = pendingDebtorConflictSave;
  if (!pending) { closeDebtorConflictPrompt(); return; }
  var matched = findLedgerDebtorById(pending.debtorId);
  if (matched) selectBillingDebtor(matched.id, true);
  closeMod('mod-debtor-conflict');
  pendingDebtorConflictSave = null;
  saveBill(pending.printAfterSaveFmt || '', 'existing');
}

function createNewDebtorFromConflict() {
  var pending = pendingDebtorConflictSave;
  var debtorIdEl = document.getElementById('b-kid');
  var debtorNameEl = document.getElementById('b-kname');
  if (debtorIdEl) debtorIdEl.value = '';
  if (debtorNameEl) debtorNameEl.value = '';
  syncBillingDebtorTransfer();
  closeMod('mod-debtor-conflict');
  pendingDebtorConflictSave = null;
  saveBill((pending && pending.printAfterSaveFmt) || '', 'new');
}

function syncBillingDebtorTransfer() {
  var payEl = document.getElementById('b-pay');
  var idEl = document.getElementById('b-kid');
  var customerDd = document.getElementById('b-cdd');
  if (!payEl) return;
  // New behaviour: no separate khata checkbox. When payment mode is credit,
  // the customer input should behave as debtor selection. When not credit,
  // clear any selected debtor id and close dropdowns.
  if (payEl.value === 'credit') {
    // nothing to auto-toggle in DOM here; dropdown logic is handled in renderBillingCustomerSuggestions
  } else {
    if (idEl) idEl.value = '';
    if (customerDd) customerDd.classList.remove('open');
  }
}

function renderBillingCustomerSuggestions(query) {
  var dd = document.getElementById('b-cdd');
  if (!dd) return;
  var payEl = document.getElementById('b-pay');
  if (!payEl || payEl.value !== 'credit') { dd.classList.remove('open'); return; }
  var q = String(query || '').trim().toLowerCase();
  var rows = getLedgerDebtors().filter(function(c) {
    if (!q) return true;
    return [c.name, c.ph, c.town, c.addr].some(function(v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
  }).sort(function(a, b) {
    return String(a.name || '').localeCompare(String(b.name || ''));
  }).slice(0, 8);
  if (!rows.length) {
    dd.innerHTML = '<div class="iopt" style="color:var(--muted)">No matching debtor found in ledger.</div>' +
      '<div class="iopt" onclick="openKCustMod(\'debtor\')"><strong>+ Add New Debtor</strong></div>';
    dd.classList.add('open');
    return;
  }
  dd.innerHTML = rows.map(function(c) {
    var meta = [c.ph, c.town].filter(Boolean).join(' · ') || 'Debtor ledger account';
    return '<div class="iopt" onclick="selectBillingDebtor(' + c.id + ', true)"><span class="iopt-main"><span>' + escapeHtml(c.name || 'Unnamed debtor') + '</span><span class="iopt-meta">' + escapeHtml(meta) + '</span></span></div>';
  }).join('') + '<div class="iopt" onclick="openKCustMod(\'debtor\')"><strong>+ Add New Debtor</strong></div>';
  dd.classList.add('open');
}

function useTypedCustomerAsNewDebtor() {
  var dd = document.getElementById('b-cdd');
  var debtorIdEl = document.getElementById('b-kid');
  var customerNameEl = document.getElementById('b-cn');
  if (dd) dd.classList.remove('open');
  if (debtorIdEl) debtorIdEl.value = '';
  // keep typed customer name — caller intends to create a new debtor from the typed customer
  syncBillingDebtorTransfer();
  autoDraftSave();
}

function renderBillingDebtorSuggestions(query) {
  var input = document.getElementById('b-kname');
  var hidden = document.getElementById('b-kid');
  var dd = document.getElementById('b-kdd');
  var khataChk = document.getElementById('b-khata');
  if (!input || !hidden || !dd || !khataChk || !khataChk.checked) return;
  var q = normDebtorName(query);
  if (hidden.value && input.value && normDebtorName(input.value) !== q) hidden.value = '';
  var rows = getLedgerDebtors().filter(function(c) {
    if (!q) return true;
    return [c.name, c.ph, c.town, c.addr].some(function(v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
  }).sort(function(a, b) {
    return String(a.name || '').localeCompare(String(b.name || ''));
  }).slice(0, 8);
  if (!rows.length) {
    dd.innerHTML = '<div class="iopt" style="color:var(--muted)">No matching debtor found in ledger.</div>';
    dd.classList.add('open');
    return;
  }
  dd.innerHTML = rows.map(function(c) {
    var meta = [c.ph, c.town].filter(Boolean).join(' · ') || 'Debtor ledger account';
    return '<div class="iopt" onclick="selectBillingDebtor(' + c.id + ')"><span class="iopt-main"><span>' + escapeHtml(c.name || 'Unnamed debtor') + '</span><span class="iopt-meta">' + escapeHtml(meta) + '</span></span></div>';
  }).join('');
  dd.classList.add('open');
}

function selectBillingDebtor(custId, syncCustomer) {
  var cust = findLedgerDebtorById(custId);
  if (!cust) return;
  var input = document.getElementById('b-kname');
  var hidden = document.getElementById('b-kid');
  var dd = document.getElementById('b-kdd');
  var customerDd = document.getElementById('b-cdd');
  if (input) input.value = cust.name || '';
  if (hidden) hidden.value = cust.id;
  if (dd) dd.classList.remove('open');
  if (customerDd) customerDd.classList.remove('open');
  if (syncCustomer) {
    var customerNameEl = document.getElementById('b-cn');
    if (customerNameEl) customerNameEl.value = cust.name || '';
    [['b-cp', 'ph'], ['b-ca', 'addr'], ['b-ct', 'town'], ['b-cg', 'gstin']].forEach(function(pair) {
      var el = document.getElementById(pair[0]);
      var sourceVal = cust[pair[1]];
      if (el && !String(el.value || '').trim() && sourceVal) el.value = sourceVal;
    });
  }
  syncBillingDebtorTransfer();
  autoDraftSave();
}

function printLastSavedBill(fmt) {
  if (!lastSavedBill) { toast('No recently saved bill!'); return; }
  reprintBill(lastSavedBill.id, fmt || 'a4');
}

function shareLastSavedBill() {
  if (!lastSavedBill) { toast('No recently saved bill!'); return; }
  waBillObj(lastSavedBill);
}

function setBType(type, el) {
  curBType = type;
  document.querySelectorAll('.btbtn').forEach(function(b) { b.classList.remove('active'); });
  if (el) el.classList.add('active');
  var gstEls = ['i-gst-wrap', 'th-gst', 'th-gst-amt', 's-gst-row'];
  gstEls.forEach(function(id) {
    var e = document.getElementById(id);
    if (e) e.style.display = type === 'gst' ? '' : 'none';
  });
  var badge = document.getElementById('bill-mode-badge');
  if (badge) badge.textContent = type === 'gst' ? 'GST' : 'Non-GST';
  var bno = document.getElementById('b-no');
  if (bno && !editingBillId) bno.value = getNextBillNumber(type);
  updateBillTableLayout();
  updateCustDetailsForBType();
  renderBItems();
  recalc();
}

function toggleBillMoreDetails() {
  var extra = document.getElementById('nb-cust-extra');
  var icon = document.getElementById('nb-more-icon');
  if (!extra) return;
  var open = extra.style.display !== 'none';
  extra.style.display = open ? 'none' : '';
  if (icon) icon.textContent = open ? '>' : 'v';
}

function updateCustDetailsForBType() {
  var extra = document.getElementById('nb-cust-extra');
  var icon = document.getElementById('nb-more-icon');
  var toggleBtn = document.getElementById('nb-more-toggle');
  if (curBType === 'gst') {
    // GST mode: always show all details, hide toggle button
    if (extra) extra.style.display = '';
    if (toggleBtn) toggleBtn.style.display = 'none';
  } else {
    // Non-GST mode: show toggle button, collapse by default unless data is filled
    if (toggleBtn) toggleBtn.style.display = '';
    // If any extra fields have data, keep them visible
    var hasData = ['b-cp','b-ca','b-ct'].some(function(id) {
      var el = document.getElementById(id);
      return el && el.value.trim();
    });
    if (extra) extra.style.display = hasData ? '' : 'none';
    if (icon) icon.textContent = (extra && extra.style.display !== 'none') ? 'v' : '>';
  }
}

function initBilling() {
  var today = new Date().toISOString().split('T')[0];
  var bdt = document.getElementById('b-dt'); if (bdt) bdt.value = today;
  var bno = document.getElementById('b-no'); if (bno && !editingBillId) bno.value = getNextBillNumber(curBType);
  var badge = document.getElementById('bill-mode-badge'); if (badge) badge.textContent = curBType === 'gst' ? 'GST' : 'Non-GST';
  var payBadge = document.getElementById('bill-pay-badge'); if (payBadge) payBadge.textContent = 'Cash';
  var itemBadge = document.getElementById('bill-item-count'); if (itemBadge) itemBadge.textContent = String(billItems.length);
  billSearchResults = [];
  billSearchIndex = -1;
  updateBillTableLayout();
  updateBillSaveButton();
  syncBillingDebtorTransfer();
  bindBillingInstantSave();
  if (!editingBillId && !restoreBillDraft()) setBillItemHint('Tip: type item name and press Enter for faster billing.', 'ok');
  else if (!editingBillId) {} 
}

var billingInstantSaveBound = false;

function bindBillingInstantSave() {
  if (billingInstantSaveBound) return;
  billingInstantSaveBound = true;
  ['b-cn','b-cp','b-ca','b-ct','b-cg','b-no','b-dt','b-pay','b-disc','b-note','b-kname','b-kid'].forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', autoDraftSave);
    el.addEventListener('change', autoDraftSave);
  });
  var khataChk = document.getElementById('b-khata');
  if (khataChk) khataChk.addEventListener('change', autoDraftSave);
}

function srchItems(q) {
  var dd = document.getElementById('i-dd');
  var items = DB.items();
  var query = String(q || '').trim().toLowerCase();
  var filtered = query === '' ? items.slice(0, 8) : items.filter(function(i) { return String(i.name || '').toLowerCase().indexOf(query) >= 0; });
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
    setBillItemHint('No matching item found. Add it in Inventory or type the rate manually.', 'warn');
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
  if (query) setBillItemHint('Use arrow keys and Enter to pick the item quickly.', 'ok');
}

function pickItem(idx) {
  var item = getItems()[idx];
  if (!item) return;
  document.getElementById('i-srch').value = item.name;
  document.getElementById('i-rate').value = item.rate;
  document.getElementById('i-gst').value = item.gst;
  document.getElementById('i-dd').classList.remove('open');
  billSearchIndex = -1;
  billSearchResults = [];
  var qtyEl = document.getElementById('i-qty');
  if (qtyEl) { qtyEl.focus(); qtyEl.select(); }
  var stockMessage = describeItemStock(item);
  setBillItemHint(stockMessage || 'Item ready. Enter qty and press Enter to continue.', item && parseFloat(item.stock) <= 0 ? 'err' : ((item && (parseFloat(item.minStock) || 0) >= (parseFloat(item.stock) || 0)) ? 'warn' : 'ok'));
}
document.addEventListener('click', function(e) {
  if (window.innerWidth <= 760 && document.body.classList.contains('sidebar-open') && !e.target.closest('.sidebar') && !e.target.closest('.menu-btn')) {
    toggleSidebar(false);
  }
  if (!e.target.closest('.tb-actions')) {
    closeNotifications();
  }
  if (!e.target.closest('.isw')) {
    var dd = document.getElementById('i-dd');
    if (dd) dd.classList.remove('open');
    var qdd = document.getElementById('q-dd');
    if (qdd) qdd.classList.remove('open');
  }
  if (!e.target.closest('#b-kpick-wrap')) {
    var kdd = document.getElementById('b-kdd');
    if (kdd) kdd.classList.remove('open');
  }
  if (!e.target.closest('#b-cname-wrap')) {
    var cdd = document.getElementById('b-cdd');
    if (cdd) cdd.classList.remove('open');
  }
});

// (keydown handler merged below with shortcuts)

function addItem() {
  var name = document.getElementById('i-srch').value.trim();
  var qty = parseFloat(document.getElementById('i-qty').value);
  var rate = parseFloat(document.getElementById('i-rate').value);
  var gst = parseFloat(document.getElementById('i-gst').value) || 0;
  var disc = parseFloat(document.getElementById('i-disc').value);
  var matched = getMatchedBillingItem(name);
  var itemUnit = matched ? (matched.unit || 'PCS') : 'PCS';
  var itemHsn = matched ? (matched.hsn || 'NA') : 'NA';
  var itemDesc = matched ? (matched.desc || '') : '';
  if (!name) { toast('Enter item name!'); setBillItemHint('Item name is required before adding to bill.', 'err'); return; }
  if (!Number.isFinite(qty) || qty <= 0) { toast('Enter valid quantity!'); setBillItemHint('Quantity must be more than 0.', 'err'); document.getElementById('i-qty').focus(); return; }
  if (!Number.isFinite(rate) || rate <= 0) { toast('Enter item rate!'); setBillItemHint('Rate must be more than 0.', 'err'); document.getElementById('i-rate').focus(); return; }
  if (!Number.isFinite(disc)) disc = 0;
  if (disc < 0 || disc > 100) { toast('Discount should be between 0 and 100!'); setBillItemHint('Enter a valid discount percentage between 0 and 100.', 'err'); document.getElementById('i-disc').focus(); return; }
  if (matched) {
    var stock = parseFloat(matched.stock);
    var existingLine = billItems.find(function(line) { return String(line.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase(); });
    var requestedQty = qty + (existingLine ? (parseFloat(existingLine.qty) || 0) : 0);
    if (!isNaN(stock) && stock <= 0) { toast('This item is out of stock!'); setBillItemHint('Out of stock: ' + matched.name + ' cannot be billed right now.', 'err'); return; }
    if (!isNaN(stock) && requestedQty > stock) { toast('Requested qty is more than available stock!'); setBillItemHint('Only ' + stock + ' ' + (matched.unit || 'pcs') + ' available for ' + matched.name + '.', 'warn'); return; }
  }
  var base = qty * rate;
  var discAmt = base * (disc / 100);
  var taxable = base - discAmt;
  var gstAmt = curBType === 'gst' ? taxable * (gst / 100) : 0;
  var total = taxable + gstAmt;
  var existingIdx = billItems.findIndex(function(line) { return String(line.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase(); });
  if (existingIdx >= 0) {
    var mergedQty = (parseFloat(billItems[existingIdx].qty) || 0) + qty;
    var mergedBase = mergedQty * rate;
    var mergedDiscAmt = mergedBase * (disc / 100);
    var mergedTaxable = mergedBase - mergedDiscAmt;
    var mergedGstAmt = curBType === 'gst' ? mergedTaxable * (gst / 100) : 0;
    billItems[existingIdx] = {
      name: name,
      qty: mergedQty,
      rate: rate,
      gst: gst,
      disc: disc,
      taxable: mergedTaxable,
      gstAmt: mergedGstAmt,
      total: mergedTaxable + mergedGstAmt,
      unit: itemUnit || billItems[existingIdx].unit || 'PCS',
      hsn: itemHsn || billItems[existingIdx].hsn || 'NA',
      desc: itemDesc || billItems[existingIdx].desc || ''
    };
    toast('Merged with existing item line');
  } else {
    billItems.push({
      name: name,
      qty: qty,
      rate: rate,
      gst: gst,
      disc: disc,
      taxable: taxable,
      gstAmt: gstAmt,
      total: total,
      unit: itemUnit || 'PCS',
      hsn: itemHsn || 'NA',
      desc: itemDesc || ''
    });
    toast('Item added to bill');
  }
  document.getElementById('i-srch').value = '';
  document.getElementById('i-qty').value = '1';
  document.getElementById('i-rate').value = '';
  document.getElementById('i-disc').value = '';
  document.getElementById('i-dd').classList.remove('open');
  billSearchResults = [];
  billSearchIndex = -1;
  setBillItemHint(matched ? describeItemStock(matched) : 'Item added. Search next item and press Enter.', matched && parseFloat(matched.stock) <= (parseFloat(matched.minStock) || 0) ? 'warn' : 'ok');
  renderBItems();
  recalc();
  document.getElementById('i-srch').focus();
}

function removeItem(idx) {
  billItems.splice(idx, 1);
  renderBItems();
  recalc();
}

function renderBItems() {
  var tbody = document.getElementById('bit-body');
  if (!billItems.length) {
    tbody.innerHTML = '<tr><td colspan="' + (curBType === 'gst' ? '9' : '7') + '" class="nb-empty">Search item above - type a name or scan a barcode to begin</td></tr>';
    return;
  }
  var html = '';
  billItems.forEach(function(item, i) {
    var discDisp = item.disc ? item.disc + '%' : '-';
    html += '<tr>';
    html += '<td style="color:var(--muted)">' + (i + 1) + '</td>';
    html += '<td style="font-weight:500">' + item.name + '</td>';
    html += '<td>' + item.qty + '</td>';
    html += '<td>Rs.' + Number(item.rate).toFixed(2) + '</td>';
    if (curBType === 'gst') {
      html += '<td>' + item.gst + '%</td>';
      html += '<td style="color:var(--accent);font-family:DM Mono,monospace;font-size:12px;">Rs.' + Number(item.gstAmt || 0).toFixed(2) + '</td>';
    }
    html += '<td>' + discDisp + '</td>';
    html += '<td style="font-weight:700;color:var(--text)">Rs.' + Number(item.total).toFixed(2) + '</td>';
    html += '<td><button class="delbtn" onclick="removeItem(' + i + ')">X</button></td>';
    html += '</tr>';
  });
  tbody.innerHTML = html;
}

function recalc() {
  var sub = billItems.reduce(function(s, i) { return s + i.taxable; }, 0);
  var gst = curBType === 'gst' ? billItems.reduce(function(s, i) { return s + i.gstAmt; }, 0) : 0;
  var bdiscEl = document.getElementById('b-disc');
  var bdisc = bdiscEl ? (parseFloat(bdiscEl.value) || 0) : 0;
  var discAmt = (sub + gst) * (bdisc / 100);
  var total = sub + gst - discAmt;
  var el = document.getElementById('s-sub'); if (el) el.textContent = 'Rs.' + sub.toFixed(2);
  var eg = document.getElementById('s-gst'); if (eg) eg.textContent = 'Rs.' + gst.toFixed(2);
  if (bdisc > 0) {
    var dr = document.getElementById('s-disc-row'); if (dr) dr.style.display = '';
    var dc = document.getElementById('s-disc'); if (dc) dc.textContent = '-Rs.' + discAmt.toFixed(2);
  } else {
    var dr2 = document.getElementById('s-disc-row'); if (dr2) dr2.style.display = 'none';
  }
  var et = document.getElementById('s-total'); if (et) et.textContent = 'Rs.' + total.toFixed(2);
  var countBadge = document.getElementById('bill-item-count'); if (countBadge) countBadge.textContent = String(billItems.length);
  var payBadge = document.getElementById('bill-pay-badge');
  var payEl = document.getElementById('b-pay');
  if (payBadge && payEl) payBadge.textContent = payEl.options[payEl.selectedIndex].text.replace(/^[^\s]+\s/, '').split(' ')[0] || 'Cash';
  syncBillingDebtorTransfer();
  autoDraftSave();
  return { sub: sub, gst: gst, discAmt: discAmt, total: total };
}

function autoDraftSave() {
  // Silently save bill draft every time items or totals change
  var hasHeaderData = ['b-cn','b-cp','b-ca','b-ct','b-cg','b-note'].some(function(id) {
    var el = document.getElementById(id);
    return !!(el && String(el.value || '').trim());
  });
  if (!billItems.length && !hasHeaderData) {
    deleteAppStateValue('billDraft');
    localStorage.removeItem('vos-bill-draft');
    return;
  }
  var calc = (function(){
    var sub = billItems.reduce(function(s,i){return s+i.taxable;},0);
    var gst = curBType==='gst'?billItems.reduce(function(s,i){return s+i.gstAmt;},0):0;
    var bdiscEl=document.getElementById('b-disc');
    var bdisc=bdiscEl?(parseFloat(bdiscEl.value)||0):0;
    var discAmt=(sub+gst)*(bdisc/100);
    return {sub:sub,gst:gst,discAmt:discAmt,total:sub+gst-discAmt};
  })();
  var draft = {
    id: editingBillId,
    billNo: (document.getElementById('b-no')||{}).value || '',
    date: (document.getElementById('b-dt')||{}).value || '',
    type: curBType,
    customer: {
      name: (document.getElementById('b-cn')||{}).value || 'Walk-in Customer',
      phone: (document.getElementById('b-cp')||{}).value || '',
      addr: (document.getElementById('b-ca')||{}).value || '',
      town: (document.getElementById('b-ct')||{}).value || '',
      gstin: (document.getElementById('b-cg')||{}).value || ''
    },
    items: billItems.slice(),
    sub: calc.sub, gst: calc.gst, discAmt: calc.discAmt, total: calc.total,
    paymode: (document.getElementById('b-pay')||{}).value || 'cash',
    transferToDebtor: false,
    transferDebtorId: '',
    transferDebtorName: '',
    bdisc: parseFloat((document.getElementById('b-disc')||{}).value) || 0,
    note: (document.getElementById('b-note')||{}).value || '',
    _draft: true,
    _ts: Date.now()
  };
  try { setAppStateValue('billDraft', draft); } catch(e) {}
  try { localStorage.setItem('vos-bill-draft', JSON.stringify(draft)); } catch(e) {}
}

function restoreBillDraft() {
  try {
    var draft = getAppStateValue('billDraft');
    if (!draft) {
      var raw = localStorage.getItem('vos-bill-draft');
      if (!raw) return false;
      draft = JSON.parse(raw);
      if (draft && draft._draft) setAppStateValue('billDraft', draft);
    }
    if (!draft || !draft._draft || ((!draft.items || !draft.items.length) && !draft.customer)) return false;
    // Only restore if not already editing a saved bill
    if (editingBillId) return false;
    // Ask user if it's recent (within 24h)
    if ((Date.now() - (draft._ts || 0)) > 86400000) { deleteAppStateValue('billDraft'); localStorage.removeItem('vos-bill-draft'); return false; }
    if (!confirm('You have an unsaved draft bill with ' + ((draft.items || []).length) + ' item(s) for Rs.' + Number(draft.total||0).toFixed(2) + '. Restore it?')) {
      deleteAppStateValue('billDraft');
      localStorage.removeItem('vos-bill-draft');
      return false;
    }
    billItems = (draft.items || []).map(function(item) { return Object.assign({}, item); });
    curBType = draft.type || 'gst';
    var cnEl = document.getElementById('b-cn'); if (cnEl) cnEl.value = draft.customer.name || '';
    var cpEl = document.getElementById('b-cp'); if (cpEl) cpEl.value = draft.customer.phone || '';
    var caEl = document.getElementById('b-ca'); if (caEl) caEl.value = draft.customer.addr || '';
    var ctEl = document.getElementById('b-ct'); if (ctEl) ctEl.value = draft.customer.town || '';
    var cgEl = document.getElementById('b-cg'); if (cgEl) cgEl.value = draft.customer.gstin || '';
    var bnoEl = document.getElementById('b-no'); if (bnoEl) bnoEl.value = draft.billNo || getNextBillNumber(draft.type || curBType);
    var bdtEl = document.getElementById('b-dt'); if (bdtEl) bdtEl.value = draft.date || todayStr();
    var bpayEl = document.getElementById('b-pay'); if (bpayEl) bpayEl.value = draft.paymode || 'cash';
    var bdiscEl = document.getElementById('b-disc'); if (bdiscEl) bdiscEl.value = draft.bdisc || '';
    var bnoteEl = document.getElementById('b-note'); if (bnoteEl) bnoteEl.value = draft.note || '';
    var khataEl = document.getElementById('b-khata'); if (khataEl) khataEl.checked = false;
    var kidEl = document.getElementById('b-kid'); if (kidEl) kidEl.value = '';
    var knameEl = document.getElementById('b-kname'); if (knameEl) knameEl.value = '';
    var typeBtn = document.getElementById(curBType === 'gst' ? 'btn-gst' : 'btn-nongst');
    if (typeBtn) typeBtn.click();
    syncBillingDebtorTransfer();
    renderBItems(); recalc(); updateBillSaveButton();
    setBillItemHint('Draft restored - ' + draft.items.length + ' item(s) loaded.', 'ok');
    return true;
  } catch(e) { return false; }
}

function saveBill(printAfterSaveFmt, debtorConflictAction) {
  if (!billItems.length) { toast('Add at least one item!'); return; }
  closeBillingTransientUi();
  var calc = recalc();
  var existingBill = editingBillId ? DB.bills().find(function(b) { return b.id === editingBillId; }) : null;
  var bill = {
    id: editingBillId || Date.now(),
    billNo: document.getElementById('b-no').value,
    date: document.getElementById('b-dt').value,
    type: curBType,
    customer: {
      name: document.getElementById('b-cn').value || 'Walk-in Customer',
      phone: document.getElementById('b-cp').value,
      addr: document.getElementById('b-ca').value,
      town: document.getElementById('b-ct').value,
      gstin: document.getElementById('b-cg') ? document.getElementById('b-cg').value : ''
    },
    items: billItems.slice(),
    sub: calc.sub, gst: calc.gst, discAmt: calc.discAmt, total: calc.total,
    paymode: document.getElementById('b-pay').value,
    transferToDebtor: false,
    transferDebtorId: '',
    transferDebtorName: '',
    forceNewDebtor: false,
    note: document.getElementById('b-note').value,
    bdisc: parseFloat(document.getElementById('b-disc').value) || 0
  };

  // If payment is credit, detect debtor name conflicts and prepare transfer fields
  if (bill.paymode === 'credit') {
    var conflict = getCreditDebtorNameConflict();
    if (conflict && !debtorConflictAction) {
      openDebtorConflictPrompt(conflict, printAfterSaveFmt);
      return;
    }
    if (conflict && debtorConflictAction === 'existing') {
      selectBillingDebtor(conflict.id, true);
    }
    if (conflict && debtorConflictAction === 'new') {
      bill.forceNewDebtor = true;
    }
    var debtorIdVal = (document.getElementById('b-kid') || {}).value || '';
    bill.transferToDebtor = true;
    bill.transferDebtorId = debtorIdVal || '';
    bill.transferDebtorName = debtorIdVal ? '' : ((document.getElementById('b-cn') || {}).value || '');
  } else {
    bill.transferToDebtor = false;
    bill.transferDebtorId = '';
    bill.transferDebtorName = '';
  }
  var bills = DB.bills();
  if (existingBill) {
    applyBillStockDelta(existingBill, 1);
    bills = bills.map(function(src) { return src.id === existingBill.id ? bill : src; });
  } else {
    bills.push(bill);
  }
  DB.set('bills', bills);
  applyBillStockDelta(bill, -1);
  renderInventory();
  renderReportsIfVisible();
  updateDash();
  editingBillId = bill.id;
  updateBillSaveButton();
  showSavedBillModal(bill);
  logAudit(existingBill ? 'bill_updated' : 'bill_saved', {
    billId: bill.id,
    billNo: bill.billNo,
    customerName: bill.customer.name || 'Walk-in Customer',
    total: bill.total,
    type: bill.type
  });
  toast('Bill #' + bill.billNo + (existingBill ? ' updated!' : ' saved!'));
  if (printAfterSaveFmt) setTimeout(function() { reprintBill(bill.id, printAfterSaveFmt); }, 180);
  pendingDebtorConflictSave = null;
  deleteAppStateValue('billDraft');
  localStorage.removeItem('vos-bill-draft');

  // Manage khata entries for credit bills: remove prior entries for this bill and add new
  try {
    if (bill.transferToDebtor) {
      var remaining = DB.entries().filter(function(e) { return e.billId !== bill.id; });
      DB.set('entries', remaining);
      addBillToKhata(bill);
      try { renderKSum(); renderKCusts(); renderKCreditors(); } catch (e) {}
      // If ledger for this customer is open, refresh it
      try { if (typeof activeKCust !== 'undefined' && activeKCust && String(activeKCust.id) === String(bill.transferDebtorId)) renderLedger(activeKCust.id); } catch (e) {}
    } else {
      // If previously this bill had a khata entry but now not credit, remove linked entries
      var remaining2 = DB.entries().filter(function(e) { return e.billId !== bill.id; });
      DB.set('entries', remaining2);
      try { renderKSum(); renderKCusts(); renderKCreditors(); } catch (e) {}
    }
  } catch (err) {}
}

function getDefaultBillPrintFormat() {
  var settings = DB.settings ? DB.settings() : {};
  var fmt = String((settings && settings.fmt) || 'a4').toLowerCase();
  return fmt === 'thermal' ? 'thermal' : 'a4';
}

function saveAndPrint(fmt) {
  saveBill(fmt || getDefaultBillPrintFormat());
}

function clearBill() {
  startNewBill();
}


function waBill() {
  var s = DB.settings();
  var calc = recalc();
  var cphone = document.getElementById('b-cp').value.replace(/\D/g, '');
  var cname = document.getElementById('b-cn').value || 'Customer';
  var ctown = document.getElementById('b-ct').value || '';
  var bno = document.getElementById('b-no').value;
  var bdate = document.getElementById('b-dt').value;
  var paymode = document.getElementById('b-pay').value;
  var itemLines = billItems.map(function(item) {
    return '  • ' + item.name + ' x' + item.qty + '  =  Rs.' + item.total.toFixed(2);
  }).join('\n');
  var msg = '*' + (s.name || 'Our Shop') + '*\n';
  msg += (s.addr ? s.addr + ', ' : '') + (s.city || '') + '\n';
  if (s.phone) msg += 'Ph: ' + s.phone + '\n';
  msg += '\n*Invoice #' + bno + '*  |  ' + bdate + '\n';
  msg += 'Customer: *' + cname + '*\n';
  if (ctown) msg += 'Town: ' + ctown + '\n';
  msg += '─────────────────\n';
  msg += itemLines + '\n';
  msg += '─────────────────\n';
  if (curBType === 'gst' && calc.gst > 0) msg += 'Subtotal: Rs.' + calc.sub.toFixed(2) + '\nGST: Rs.' + calc.gst.toFixed(2) + '\n';
  if (calc.discAmt > 0) msg += 'Discount: -Rs.' + calc.discAmt.toFixed(2) + '\n';
  msg += '*Total: Rs.' + calc.total.toFixed(2) + '*\n';
  msg += 'Payment: ' + paymode.toUpperCase() + '\n';
  if (s.upi) msg += 'UPI: ' + s.upi + '\n';
  msg += '\n' + (s.foot || 'Thank you! Visit Again') + ' 🙏';
  var url = 'https://wa.me/' + (cphone ? '91' + cphone : '') + '?text=' + encodeURIComponent(msg);
  window.open(url, '_blank');
}

function printBill(fmt) {
  if (!billItems.length) { toast('Add items first!'); return; }
  var calc = recalc();
  var s = DB.settings();
  var isGst = curBType === 'gst';
  var isA4 = fmt === 'a4';
  var cname = document.getElementById('b-cn').value || 'Walk-in Customer';
  var cphone = document.getElementById('b-cp').value;
  var caddr = document.getElementById('b-ca').value;
  var ctown = document.getElementById('b-ct').value || '';
  var customerGstin = document.getElementById('b-cg') ? document.getElementById('b-cg').value : '';
  var bno = document.getElementById('b-no').value;
  var bdate = document.getElementById('b-dt').value;
  var paymode = document.getElementById('b-pay').value;
  var footLine = s.foot || 'Thank you! Visit Again';
  var upiLine = s.upi || s.upiId || '';
  var itemRows = '';

  function fmtNum(n) {
    return (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function nl2brSafe(text) {
    return escapeHtml(text || '').replace(/\n/g, '<br>');
  }

  function paymentLabel(mode) {
    if (mode === 'credit') return 'Credit / Khata';
    if (mode === 'upi') return 'UPI / GPay';
    if (mode === 'card') return 'Card';
    return 'Cash';
  }

  function splitPages(items, pageSize) {
    var pages = [];
    for (var i = 0; i < items.length; i += pageSize) pages.push(items.slice(i, i + pageSize));
    return pages.length ? pages : [[]];
  }

  function resolveHsn(itemName, currentHsn) {
    if (currentHsn && String(currentHsn).trim()) return String(currentHsn).trim();
    var matched = getMatchedBillingItem(itemName || '');
    return (matched && matched.hsn) ? String(matched.hsn) : 'NA';
  }

  function baseA4Style() {
    return '<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:"DM Sans",sans-serif;background:#e8e8e8;padding:1.5rem}.print-btn{display:inline-flex;align-items:center;gap:6px;padding:6px 14px;font-size:12px;border:1px solid #444;border-radius:5px;color:#333;background:#fff;cursor:pointer;font-family:"DM Sans",sans-serif;margin-bottom:1rem}.print-btn:hover{background:#f0f0f0}.page{background:#fff;border:1.5px solid #222;border-radius:8px;overflow:hidden;width:100%;max-width:none;margin-bottom:1.5rem}.hdr{display:flex;justify-content:space-between;align-items:flex-start;padding:.75rem 1.4rem;border-bottom:1.5px solid #222}.sname{font-size:17px;font-weight:600;color:#111;line-height:1.1}.sinfo{font-size:11.5px;color:#333;font-family:"DM Mono",monospace;margin-top:4px;line-height:1.6}.iside{text-align:right;flex-shrink:0}.ilabel{font-size:10px;letter-spacing:.8px;text-transform:uppercase;color:#444;font-family:"DM Mono",monospace}.inum{font-size:14px;font-weight:500;color:#111;font-family:"DM Mono",monospace;margin-top:2px}.idate{font-size:11.5px;color:#333;font-family:"DM Mono",monospace;margin-top:3px}.ptag{display:inline-block;border:1px solid #444;font-size:9.5px;letter-spacing:.8px;text-transform:uppercase;font-family:"DM Mono",monospace;padding:2px 7px;border-radius:3px;color:#333;margin-top:4px}.meta{display:grid;border-bottom:1.5px solid #222}.mb{padding:.55rem 1.4rem;border-right:1px solid #444}.mb:last-child{border-right:none}.ml{font-size:9.5px;letter-spacing:.8px;text-transform:uppercase;color:#555;font-family:"DM Mono",monospace;margin-bottom:2px}.mv{font-size:13px;font-weight:600;color:#111}.ms{font-size:11.5px;color:#333;font-family:"DM Mono",monospace;margin-top:1px}.pgbar{display:flex;justify-content:space-between;font-size:10px;color:#555;font-family:"DM Mono",monospace;padding:.25rem 1.4rem;border-bottom:1px solid #999;background:#f0f0f0}table{width:100%;border-collapse:collapse;table-layout:fixed}thead th{font-size:10px;letter-spacing:.7px;text-transform:uppercase;color:#222;font-family:"DM Mono",monospace;font-weight:600;padding:.5rem 6px;border-bottom:1.5px solid #333;text-align:right;background:#ebebeb;white-space:nowrap}thead th.th-sno{text-align:left;padding-left:1.4rem;padding-right:4px}thead th.th-item{text-align:left}thead th.th-amt{padding-right:1.4rem}tbody td{padding:.44rem 6px;font-size:13px;color:#111;border-bottom:1px solid #bbb;text-align:right;vertical-align:middle}tbody td.td-sno{text-align:left;padding-left:1.4rem;padding-right:4px;color:#555;font-family:"DM Mono",monospace;font-size:11.5px;white-space:nowrap}tbody td.td-item{text-align:left;padding-right:6px}tbody td.td-amt{padding-right:1.4rem;font-weight:600}tbody td.mono{font-family:"DM Mono",monospace;font-size:12.5px;color:#111;white-space:nowrap}.iname{font-size:13px;font-weight:600;color:#111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.idesc,.ihsn{font-size:10px;color:#555;margin-top:1px;font-family:"DM Mono",monospace}.carried{background:#f5f5f5}.carried td{font-size:12px;font-family:"DM Mono",monospace;color:#333;font-weight:600;border-top:1.5px solid #666!important;border-bottom:1.5px solid #666!important}.ftr{display:grid;border-top:1.5px solid #222}.fnotes{padding:.75rem 1.4rem;border-right:1px solid #444}.fnl{font-size:9.5px;letter-spacing:.8px;text-transform:uppercase;color:#444;font-family:"DM Mono",monospace;margin-bottom:4px}.brow{display:flex;justify-content:space-between;margin-bottom:2px}.bk{font-size:11.5px;color:#444}.bv{font-size:11.5px;color:#111;font-family:"DM Mono",monospace;font-weight:500}.ntext{font-size:11px;color:#333;line-height:1.6}.tots{padding:.75rem 1.4rem}.trow{display:flex;justify-content:space-between;padding:3px 0}.tk{font-size:12.5px;color:#333}.tv{font-size:12.5px;color:#111;font-family:"DM Mono",monospace;font-weight:500}.tdiv{border-top:1px solid #888;margin:5px 0}.grand{display:flex;justify-content:space-between;border:1.5px solid #222;border-radius:5px;padding:.55rem .85rem;margin-top:7px;background:#f0f0f0}.gk{font-size:13px;font-weight:600;color:#111}.gv{font-family:"DM Mono",monospace;font-size:15px;font-weight:600;color:#111}.stamp{display:flex;justify-content:space-between;align-items:center;padding:.6rem 1.4rem;border-top:1px solid #888;background:#f5f5f5}.words{font-size:11px;color:#333;font-style:italic;max-width:300px;line-height:1.5}.sig{text-align:right}.sigline{width:90px;height:1px;background:#555;margin:0 0 4px auto}.siglbl{font-size:9.5px;color:#444;letter-spacing:.6px;text-transform:uppercase;font-family:"DM Mono",monospace}.powered{text-align:center;padding:.35rem;font-size:9.5px;color:#666;font-family:"DM Mono",monospace;letter-spacing:.3px;border-top:1px solid #bbb}@page{size:A4 portrait;margin:8mm}@media print{body{background:#fff;padding:0}.print-btn{display:none}.page{border:1px solid #555;border-radius:0;margin-bottom:0;page-break-after:always;break-after:page}.page:last-child{page-break-after:auto;break-after:auto}}</style>';
  }

  var viewDate = bdate || new Date().toISOString().split('T')[0];
  var shopName = s.name || 'My Shop';
  var shopAddress = [s.addr, s.city, s.pin].filter(Boolean).join(', ') || 'Address not set';
  var paymentModeText = paymentLabel(paymode);
  var billStatus = paymode === 'credit' ? 'Credit' : 'Paid';
  var gstStatusLabel = paymode === 'credit' ? 'Credit Tax Invoice' : 'GST Tax Invoice';

  if (isA4) {
    var computed = billItems.map(function(item, idx) {
      var qty = Number(item.qty) || 0;
      var rate = Number(item.rate) || 0;
      var lineBase = qty * rate;
      var taxable = Number(item.taxable);
      if (!Number.isFinite(taxable)) taxable = lineBase;
      var discAmt = Math.max(0, lineBase - taxable);
      var total = Number(item.total) || 0;
      return {
        sno: idx + 1,
        name: item.name || '',
        desc: item.desc || '',
        hsn: resolveHsn(item.name, item.hsn),
        qty: qty,
        unit: item.unit || item.uom || 'PCS',
        rate: rate,
        gst: Number(item.gst) || 0,
        disc: discAmt,
        total: total
      };
    });
    var pages = splitPages(computed, 15);
    var totalPages = pages.length;

    if (isGst) {
      var gstHtml = '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Tax Invoice #' + escapeHtml(bno) + '</title><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">';
      gstHtml += baseA4Style();
      gstHtml += '<style>.meta{grid-template-columns:1.4fr 1fr 1fr}.ftr{grid-template-columns:1fr 220px}col.c-sno{width:30px}col.c-item{width:auto}col.c-qty{width:42px}col.c-unit{width:50px}col.c-rate{width:68px}col.c-gst{width:42px}col.c-disc{width:56px}col.c-amt{width:80px}.iname{max-width:100%}</style></head><body>';
      gstHtml += '<button class="print-btn" onclick="window.print()">Print / Save PDF</button>';
      pages.forEach(function(pageItems, pi) {
        var isFirst = pi === 0;
        var isLast = pi === totalPages - 1;
        var pageNum = pi + 1;
        var prevItems = computed.slice(0, pi * 15);
        var carriedAmt = prevItems.reduce(function(a, r) { return a + r.total; }, 0);
        var pageAmt = pageItems.reduce(function(a, r) { return a + r.total; }, 0);
        gstHtml += '<div class="page">';
        if (isFirst) {
          gstHtml += '<div class="hdr"><div><div class="sname">' + escapeHtml(shopName) + '</div><div class="sinfo">' + escapeHtml(shopAddress) + (s.phone ? '<br>Ph: ' + escapeHtml(s.phone) : '') + ((s.tEmail && s.email) ? '<br>' + escapeHtml(s.email) : '') + (s.gstin ? '<br>GSTIN: ' + escapeHtml(s.gstin) : '') + '</div></div><div class="iside"><div class="ilabel">Tax Invoice</div><div class="inum">' + escapeHtml(bno || '--') + '</div><div class="idate">' + escapeHtml(viewDate) + '</div><div class="ptag">' + escapeHtml(gstStatusLabel) + '</div></div></div>';
          gstHtml += '<div class="meta"><div class="mb"><div class="ml">Bill To</div><div class="mv">' + escapeHtml(cname) + '</div><div class="ms">' + escapeHtml([caddr, ctown].filter(Boolean).join(', ') || (cphone || 'Walk-in customer')) + (cphone ? '<br>Ph: ' + escapeHtml(cphone) : '') + (customerGstin ? '<br>GSTIN: ' + escapeHtml(customerGstin) : '') + '</div></div><div class="mb"><div class="ml">Due Date</div><div class="mv">' + escapeHtml(viewDate) + '</div><div style="margin-top:6px;"><div class="ml">Payment</div><div class="mv">' + escapeHtml(paymentModeText) + '</div></div></div><div class="mb"><div class="ml">Place of Supply</div><div class="mv">' + escapeHtml(ctown || s.city || '--') + '</div></div></div>';
        }
        gstHtml += '<div class="pgbar"><span>' + computed.length + ' items total</span><span>Page ' + pageNum + ' of ' + totalPages + '</span></div>';
        gstHtml += '<table><colgroup><col class="c-sno"><col class="c-item"><col class="c-qty"><col class="c-unit"><col class="c-rate"><col class="c-gst"><col class="c-disc"><col class="c-amt"></colgroup><thead><tr><th class="th-sno">#</th><th class="th-item">Item / HSN</th><th>Qty</th><th>Unit</th><th>Rate Rs.</th><th>GST%</th><th>Disc Rs.</th><th class="th-amt">Amount Rs.</th></tr></thead><tbody>';
        if (!isFirst) gstHtml += '<tr class="carried"><td class="td-sno" colspan="2" style="padding-left:1.4rem;">Carried Forward from Page ' + (pageNum - 1) + '</td><td colspan="5"></td><td class="td-amt">' + fmtNum(carriedAmt) + '</td></tr>';
        pageItems.forEach(function(it) { gstHtml += '<tr><td class="td-sno">' + String(it.sno).padStart(2, '0') + '</td><td class="td-item"><div class="iname">' + escapeHtml(it.name) + '</div><div class="ihsn">HSN ' + escapeHtml(it.hsn) + '</div></td><td class="mono">' + escapeHtml(it.qty) + '</td><td class="mono">' + escapeHtml(it.unit) + '</td><td class="mono">' + fmtNum(it.rate) + '</td><td class="mono">' + escapeHtml(it.gst) + '%</td><td class="mono">' + (it.disc > 0 ? ('-' + fmtNum(it.disc)) : '-') + '</td><td class="td-amt">' + fmtNum(it.total) + '</td></tr>'; });
        if (!isLast) gstHtml += '<tr class="carried"><td class="td-sno" colspan="2" style="padding-left:1.4rem;">Carried to Page ' + (pageNum + 1) + '</td><td colspan="5"></td><td class="td-amt">' + fmtNum(carriedAmt + pageAmt) + '</td></tr>';
        gstHtml += '</tbody></table>';
        if (isLast) {
          gstHtml += '<div class="ftr"><div class="fnotes"><div class="fnl">Bank Details</div><div class="brow"><span class="bk">Bank</span><span class="bv">' + escapeHtml(s.bankName || '-') + '</span></div><div class="brow"><span class="bk">A/C Name</span><span class="bv">' + escapeHtml(s.bankHolder || '-') + '</span></div><div class="brow"><span class="bk">A/C</span><span class="bv">' + escapeHtml(s.bankAccount || '-') + '</span></div><div class="brow"><span class="bk">IFSC</span><span class="bv">' + escapeHtml(s.bankIfsc || '-') + '</span></div><div class="brow"><span class="bk">UPI</span><span class="bv">' + escapeHtml(upiLine || '-') + '</span></div><div style="margin-top:8px;"><div class="fnl">Terms</div><div class="ntext">' + nl2brSafe(footLine) + '</div></div></div><div class="tots"><div class="trow"><span class="tk">Subtotal</span><span class="tv">' + fmtNum(calc.sub) + '</span></div><div class="tdiv"></div>' + (s.tGst ? ('<div class="trow"><span class="tk" style="font-size:11.5px;">CGST</span><span class="tv" style="font-size:11.5px;">' + fmtNum(calc.gst / 2) + '</span></div><div class="trow"><span class="tk" style="font-size:11.5px;">SGST</span><span class="tv" style="font-size:11.5px;">' + fmtNum(calc.gst / 2) + '</span></div>') : ('<div class="trow"><span class="tk" style="font-size:11.5px;">Total GST</span><span class="tv" style="font-size:11.5px;">' + fmtNum(calc.gst) + '</span></div>')) + '<div class="trow"><span class="tk" style="font-size:11.5px;">Discount</span><span class="tv" style="font-size:11.5px;">-' + fmtNum(calc.discAmt || 0) + '</span></div><div class="grand"><span class="gk">Grand Total</span><span class="gv">Rs.' + fmtNum(calc.total) + '</span></div></div></div>';
          gstHtml += '<div class="stamp"><div class="words">' + escapeHtml(numberToWordsPrint(calc.total)) + '</div><div class="sig"><div class="sigline"></div><div class="siglbl">Authorised Signatory</div></div></div>';
        }
        gstHtml += '<div class="powered">Generated by VyapaarOS Pro - vyapaaros.in' + (totalPages > 1 ? (' &nbsp;-&nbsp; Page ' + pageNum + ' of ' + totalPages) : '') + '</div></div>';
      });
      gstHtml += '</body></html>';
      printHtmlDocument(gstHtml, 'Invoice #' + bno);
      return;
    }

    var nonGstHtml = '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Invoice #' + escapeHtml(bno) + '</title><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">';
    nonGstHtml += baseA4Style();
    nonGstHtml += '<style>.meta{grid-template-columns:1.6fr 1fr 1fr}.ftr{grid-template-columns:1fr 210px}col.c-sno{width:30px}col.c-item{width:auto}col.c-qty{width:46px}col.c-unit{width:50px}col.c-rate{width:72px}col.c-disc{width:58px}col.c-amt{width:82px}.iname{max-width:100%}</style></head><body>';
    nonGstHtml += '<button class="print-btn" onclick="window.print()">Print / Save PDF</button>';
    pages.forEach(function(pageItems, pi) {
      var isFirst = pi === 0;
      var isLast = pi === totalPages - 1;
      var pageNum = pi + 1;
      var prevItems = computed.slice(0, pi * 15);
      var carriedAmt = prevItems.reduce(function(a, r) { return a + r.total; }, 0);
      var pageAmt = pageItems.reduce(function(a, r) { return a + r.total; }, 0);
      nonGstHtml += '<div class="page">';
      if (isFirst) {
        nonGstHtml += '<div class="hdr"><div><div class="sname">' + escapeHtml(shopName) + '</div><div class="sinfo">' + escapeHtml(shopAddress) + (s.phone ? ' &nbsp;-&nbsp; Ph: ' + escapeHtml(s.phone) : '') + '</div></div><div class="iside"><div class="ilabel">Cash Bill</div><div class="inum">' + escapeHtml(bno || '--') + '</div><div class="idate">' + escapeHtml(viewDate) + '</div><div class="ptag">' + escapeHtml(billStatus) + '</div></div></div>';
        nonGstHtml += '<div class="meta"><div class="mb"><div class="ml">Bill To</div><div class="mv">' + escapeHtml(cname) + '</div><div class="ms">' + escapeHtml([caddr, ctown].filter(Boolean).join(', ') || (cphone || 'Walk-in customer')) + '</div>' + (cphone ? '<div class="ms">Ph: ' + escapeHtml(cphone) + '</div>' : '') + '</div><div class="mb"><div class="ml">Due Date</div><div class="mv">' + escapeHtml(viewDate) + '</div><div style="margin-top:6px;"><div class="ml">Payment</div><div class="mv">' + escapeHtml(paymentModeText) + '</div></div></div><div class="mb"><div class="ml">Bill Type</div><div class="mv">Non-GST</div></div></div>';
      }
      nonGstHtml += '<div class="pgbar"><span>' + computed.length + ' items total</span><span>Page ' + pageNum + ' of ' + totalPages + '</span></div>';
      nonGstHtml += '<table><colgroup><col class="c-sno"><col class="c-item"><col class="c-qty"><col class="c-unit"><col class="c-rate"><col class="c-disc"><col class="c-amt"></colgroup><thead><tr><th class="th-sno">#</th><th class="th-item">Item</th><th>Qty</th><th>Unit</th><th>Rate Rs.</th><th>Disc Rs.</th><th class="th-amt">Amount Rs.</th></tr></thead><tbody>';
      if (!isFirst) nonGstHtml += '<tr class="carried"><td class="td-sno" colspan="2" style="padding-left:1.4rem;">Carried Forward from Page ' + (pageNum - 1) + '</td><td colspan="4"></td><td class="td-amt">' + fmtNum(carriedAmt) + '</td></tr>';
      pageItems.forEach(function(it) { nonGstHtml += '<tr><td class="td-sno">' + String(it.sno).padStart(2, '0') + '</td><td class="td-item"><div class="iname">' + escapeHtml(it.name) + '</div>' + (it.desc ? ('<div class="idesc">' + escapeHtml(it.desc) + '</div>') : '') + '</td><td class="mono">' + escapeHtml(it.qty) + '</td><td class="mono">' + escapeHtml(it.unit) + '</td><td class="mono">' + fmtNum(it.rate) + '</td><td class="mono">' + (it.disc > 0 ? ('-' + fmtNum(it.disc)) : '-') + '</td><td class="td-amt">' + fmtNum(it.total) + '</td></tr>'; });
      if (!isLast) nonGstHtml += '<tr class="carried"><td class="td-sno" colspan="2" style="padding-left:1.4rem;">Carried to Page ' + (pageNum + 1) + '</td><td colspan="4"></td><td class="td-amt">' + fmtNum(carriedAmt + pageAmt) + '</td></tr>';
      nonGstHtml += '</tbody></table>';
      if (isLast) {
        nonGstHtml += '<div class="ftr"><div class="fnotes"><div class="fnl">Bank Details</div><div class="brow"><span class="bk">Bank</span><span class="bv">' + escapeHtml(s.bankName || '-') + '</span></div><div class="brow"><span class="bk">A/C Name</span><span class="bv">' + escapeHtml(s.bankHolder || '-') + '</span></div><div class="brow"><span class="bk">A/C</span><span class="bv">' + escapeHtml(s.bankAccount || '-') + '</span></div><div class="brow"><span class="bk">IFSC</span><span class="bv">' + escapeHtml(s.bankIfsc || '-') + '</span></div><div class="brow"><span class="bk">UPI</span><span class="bv">' + escapeHtml(upiLine || '-') + '</span></div><div style="margin-top:8px;"><div class="fnl">Terms</div><div class="ntext">' + nl2brSafe(footLine) + '</div></div></div><div class="tots"><div class="trow"><span class="tk">Gross Amount</span><span class="tv">' + fmtNum((calc.sub || 0) + (calc.discAmt || 0)) + '</span></div><div class="tdiv"></div><div class="trow"><span class="tk" style="font-size:11.5px;">Total Discount</span><span class="tv" style="font-size:11.5px;">-' + fmtNum(calc.discAmt || 0) + '</span></div><div class="grand"><span class="gk">Net Payable</span><span class="gv">Rs.' + fmtNum(calc.total) + '</span></div></div></div>';
        nonGstHtml += '<div class="stamp"><div class="words">' + escapeHtml(numberToWordsPrint(calc.total)) + '</div><div class="sig"><div class="sigline"></div><div class="siglbl">Authorised Signatory</div></div></div>';
      }
      nonGstHtml += '<div class="powered">Generated by VyapaarOS Pro - vyapaaros.in' + (totalPages > 1 ? (' &nbsp;-&nbsp; Page ' + pageNum + ' of ' + totalPages) : '') + '</div></div>';
    });
    nonGstHtml += '</body></html>';
    printHtmlDocument(nonGstHtml, 'Invoice #' + bno);
    return;
  }

  // Thermal receipt items
  billItems.forEach(function(item) {
    itemRows += '<div class="item-row"><div class="item-name">'+escapeHtml(item.name)+'</div>';
    itemRows += '<div class="item-calc"><span>'+item.qty+' x Rs.'+item.rate.toFixed(2)+(isGst?' ('+item.gst+'% GST)':'')+'</span><span class="item-amt">Rs.'+item.total.toFixed(2)+'</span></div></div>';
  });

  var thermalQr = (s.tQrThermal && getQrImageDataUrl()) ? getQrImageDataUrl() : null;
  var tHtml='<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Bill #'+bno+'</title><style>';
  tHtml += '@page{margin:3mm 2mm}*{box-sizing:border-box;margin:0;padding:0}';
  tHtml += 'body{font-family:"Courier New",Courier,monospace;font-size:12px;width:78mm;margin:0 auto;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
  tHtml += '.shop-hdr{text-align:center;padding:10px 8px 8px;border-bottom:2px solid #000}';
  tHtml += '.shop-type{font-size:8px;letter-spacing:3px;text-transform:uppercase;color:#555;margin-bottom:4px}';
  tHtml += '.shop-name{font-size:18px;font-weight:900;letter-spacing:-0.5px;margin:2px 0}';
  tHtml += '.shop-info{font-size:10px;line-height:1.6;color:#333;margin-top:4px}';
  tHtml += '.inv-bar{background:#000;color:#fff;padding:4px 8px;display:flex;justify-content:space-between;font-size:10px;margin:6px 0}';
  tHtml += '.cust-row{font-size:11px;padding:3px 0;border-bottom:1px dashed #aaa;margin-bottom:4px}';
  tHtml += '.sep-dash{border:none;border-top:1px dashed #aaa;margin:5px 0}';
  tHtml += '.sep-solid{border:none;border-top:2px solid #000;margin:5px 0}';
  tHtml += '.item-row{margin-bottom:5px}';
  tHtml += '.item-name{font-weight:700;font-size:12px}';
  tHtml += '.item-calc{display:flex;justify-content:space-between;font-size:11px;color:#333;margin-top:1px}';
  tHtml += '.item-amt{font-weight:700;color:#000}';
  tHtml += '.sum-row{display:flex;justify-content:space-between;font-size:11px;padding:2px 0}';
  tHtml += '.sum-label{color:#333}';
  tHtml += '.sum-value{font-weight:700}';
  tHtml += '.grand{display:flex;justify-content:space-between;background:#000;color:#fff;padding:6px 8px;margin:6px 0;font-size:12px;font-weight:700}';
  tHtml += '.notes{font-size:10px;line-height:1.5;color:#333;margin:6px 0}';
  tHtml += '.qr-wrap{text-align:center;margin:8px 0}';
  tHtml += '.qr-img{width:84px;height:84px;object-fit:contain;border:1px solid #ddd;padding:3px;background:#fff}';
  tHtml += '.qr-label{font-size:9px;color:#333;margin-top:4px}';
  tHtml += '.foot{text-align:center;font-size:10px;color:#333;line-height:1.5;border-top:1px dashed #aaa;padding-top:6px;margin-top:6px}';
  tHtml += '</style></head><body>';
  tHtml += '<div class="shop-hdr"><div class="shop-type">'+(isGst?'GST Tax Invoice':'Sales Receipt')+'</div>';
  tHtml += '<div class="shop-name">'+escapeHtml(shopName)+'</div>';
  tHtml += '<div class="shop-info">'+escapeHtml(shopAddress)+(s.phone?'<br>Ph: '+escapeHtml(s.phone):'')+(isGst&&s.gstin?'<br>GSTIN: '+escapeHtml(s.gstin):'')+'</div></div>';
  tHtml += '<div class="inv-bar"><span>Invoice #'+escapeHtml(bno)+'</span><span>'+escapeHtml(viewDate)+'</span></div>';
  tHtml += '<div class="cust-row"><strong>'+escapeHtml(cname)+'</strong>'+(cphone?'  '+escapeHtml(cphone):'')+'</div>';
  tHtml += '<hr class="sep-dash">'+itemRows+'<hr class="sep-solid">';
  tHtml += '<div class="sum-row"><span class="sum-label">Subtotal</span><span class="sum-value">Rs.'+fmtNum(calc.sub)+'</span></div>';
  if (isGst && calc.gst > 0) {
    if (s.tGst) { tHtml += '<div class="sum-row"><span class="sum-label">CGST</span><span class="sum-value">Rs.'+fmtNum(calc.gst/2)+'</span></div><div class="sum-row"><span class="sum-label">SGST</span><span class="sum-value">Rs.'+fmtNum(calc.gst/2)+'</span></div>'; }
    else tHtml += '<div class="sum-row"><span class="sum-label">GST</span><span class="sum-value">Rs.'+fmtNum(calc.gst)+'</span></div>';
  }
  if (calc.discAmt > 0) tHtml += '<div class="sum-row"><span class="sum-label">Discount</span><span class="sum-value">-Rs.'+fmtNum(calc.discAmt)+'</span></div>';
  tHtml += '<div class="grand"><span>Total</span><span>Rs.'+fmtNum(calc.total)+'</span></div>';
  if (thermalQr) tHtml += '<div class="qr-wrap"><img class="qr-img" src="'+thermalQr+'" alt="QR"><div class="qr-label">'+escapeHtml(s.qrLabel || 'Scan & Pay')+'</div></div>';
  tHtml += '<div class="notes">'+nl2brSafe(footLine)+'</div>';
  tHtml += '<div class="foot">Generated by VyapaarOS Pro</div></body></html>';
  printHtmlDocument(tHtml, 'Thermal Bill #' + bno);
}


function waBillObj(bill) {
  var s = DB.settings();
  var phone = bill.customer.phone ? bill.customer.phone.replace(/\D/g, '') : '';
  var itemLines = (bill.items || []).map(function(item) {
    return '  • ' + item.name + ' x' + item.qty + '  =  Rs.' + Number(item.total).toFixed(2);
  }).join('\n');
  var msg = '*' + (s.name || 'Our Shop') + '*\n';
  if (s.phone) msg += 'Ph: ' + s.phone + '\n';
  msg += '\n*Invoice #' + bill.billNo + '*  |  ' + bill.date + '\n';
  msg += 'Customer: *' + bill.customer.name + '*\n';
  if (bill.customer.town) msg += 'Town: ' + bill.customer.town + '\n';
  msg += '─────────────────\n';
  msg += itemLines + '\n';
  msg += '─────────────────\n';
  msg += '*Total: Rs.' + Number(bill.total).toFixed(2) + '*\n';
  msg += 'Payment: ' + String(bill.paymode || 'cash').toUpperCase() + '\n';
  if (s.upi) msg += 'UPI: ' + s.upi + '\n';
  msg += '\n' + (s.foot || 'Thank you! Visit Again') + ' 🙏';
  window.open('https://wa.me/' + (phone ? '91' + phone : '') + '?text=' + encodeURIComponent(msg), '_blank');
}

// ── BILL HISTORY ──
function renderHist() {
  var q = (document.getElementById('h-srch').value || '').toLowerCase();
  var flt = document.getElementById('h-flt').value;
  var from = document.getElementById('h-from') ? document.getElementById('h-from').value : '';
  var to = document.getElementById('h-to') ? document.getElementById('h-to').value : '';
  var bills = DB.bills().slice().reverse();
  if (flt !== 'all') bills = bills.filter(function(b) { return b.type === flt; });
  if (from) bills = bills.filter(function(b) { return String(b.date || '') >= from; });
  if (to) bills = bills.filter(function(b) { return String(b.date || '') <= to; });
  if (q) {
    bills = bills.filter(function(b) {
      return String((b.customer && b.customer.name) || '').toLowerCase().indexOf(q) >= 0 ||
        String(b.billNo || '').toLowerCase().indexOf(q) >= 0;
    });
  }
  var tbody = document.getElementById('h-body');
  if (!bills.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="dempty">NO BILLS FOUND</td></tr>';
    return;
  }
  var html = '';
  bills.forEach(function(b) {
    var tClass = b.type === 'gst' ? 'tag tg' : 'tag tn';
    var tLabel = b.type === 'gst' ? 'GST' : 'Non-GST';
    var paymode = String(b.paymode || 'cash');
    var pClass = paymode === 'credit' ? 'tag tc' : paymode === 'card' ? 'tag tp' : 'tag tb2';
    html += '<tr>';
    html += '<td style="font-family:DM Mono,monospace;color:var(--accent)">#' + escapeHtml(b.billNo) + '</td>';
    html += '<td style="font-family:DM Mono,monospace;font-size:11px">' + escapeHtml(b.date) + '</td>';
    html += '<td><div style="font-weight:500">' + escapeHtml((b.customer && b.customer.name) || 'Walk-in Customer') + '</div>';
    if (b.customer && b.customer.phone) html += '<div style="font-size:11px;color:var(--muted)">' + escapeHtml(b.customer.phone) + '</div>';
    html += '</td>';
    html += '<td><span class="' + tClass + '">' + tLabel + '</span></td>';
    html += '<td style="color:var(--muted)">' + ((b.items || []).length) + ' items</td>';
    html += '<td style="font-family:Syne,sans-serif;font-weight:700">Rs. ' + Number(b.total || 0).toFixed(2) + '</td>';
    html += '<td><span class="' + pClass + '">' + escapeHtml(paymode.toUpperCase()) + '</span></td>';
    html += '<td><div style="display:flex;gap:5px">';
    html += '<button class="btn btn-s btn-sm" onclick="editBill(' + b.id + ')">Edit</button>';
    html += '<button class="btn btn-s btn-sm" onclick="reprintBill(' + b.id + ', &quot;a4&quot;)">Print</button>';
    html += '<button class="btn btn-wa btn-sm" onclick="waBillObj(DB.bills().find(function(src){ return src.id === ' + b.id + '; }))">WA</button>';
    html += '<button class="delbtn" onclick="delBill(' + b.id + ')">X</button>';
    html += '</div></td></tr>';
  });
  tbody.innerHTML = html;
}

function delBill(id) {
  if (!confirm('Delete this bill?')) return;
  var existing = DB.bills().find(function(b) { return b.id === id; });
  if (existing) applyBillStockDelta(existing, 1);
  DB.set('bills', DB.bills().filter(function(b) { return b.id !== id; }));
  if (existing) {
    logAudit('bill_deleted', {
      billId: existing.id,
      billNo: existing.billNo,
      customerName: existing.customer && existing.customer.name ? existing.customer.name : 'Walk-in Customer',
      total: existing.total || 0
    });
  }
  renderHist();
  renderInventory();
  renderReportsIfVisible();
  updateDash();
  toast('Bill deleted');
}

function captureBillEditorState() {
  return {
    editingBillId: editingBillId,
    curBType: curBType,
    billItems: billItems.map(function(item) { return Object.assign({}, item); }),
    values: {
      cn: document.getElementById('b-cn').value,
      cp: document.getElementById('b-cp').value,
      ca: document.getElementById('b-ca').value,
      ct: document.getElementById('b-ct').value,
      cg: document.getElementById('b-cg') ? document.getElementById('b-cg').value : '',
      no: document.getElementById('b-no').value,
      dt: document.getElementById('b-dt').value,
      pay: document.getElementById('b-pay').value,
      note: document.getElementById('b-note').value,
      disc: document.getElementById('b-disc').value,
      khata: !!(document.getElementById('b-khata') && document.getElementById('b-khata').checked),
      kid: document.getElementById('b-kid') ? document.getElementById('b-kid').value : '',
      kname: document.getElementById('b-kname') ? document.getElementById('b-kname').value : ''
    }
  };
}

function restoreBillEditorState(state) {
  if (!state) return;
  editingBillId = state.editingBillId;
  curBType = state.curBType || 'gst';
  billItems = (state.billItems || []).map(function(item) { return Object.assign({}, item); });
  document.getElementById('b-cn').value = state.values.cn || '';
  document.getElementById('b-cp').value = state.values.cp || '';
  document.getElementById('b-ca').value = state.values.ca || '';
  document.getElementById('b-ct').value = state.values.ct || '';
  if (document.getElementById('b-cg')) document.getElementById('b-cg').value = state.values.cg || '';
  document.getElementById('b-no').value = state.values.no || getNextBillNumber(curBType);
  document.getElementById('b-dt').value = state.values.dt || todayStr();
  document.getElementById('b-pay').value = state.values.pay || 'cash';
  document.getElementById('b-note').value = state.values.note || '';
  document.getElementById('b-disc').value = state.values.disc || '';
  if (document.getElementById('b-khata')) document.getElementById('b-khata').checked = !!state.values.khata;
  if (document.getElementById('b-kid')) document.getElementById('b-kid').value = state.values.kid || '';
  if (document.getElementById('b-kname')) document.getElementById('b-kname').value = state.values.kname || '';
  // Apply bill type directly without triggering click handlers
  (function() {
    document.querySelectorAll('.btbtn').forEach(function(b) { b.classList.remove('active'); });
    var activeBtn = document.getElementById(curBType === 'gst' ? 'btn-gst' : 'btn-nongst');
    if (activeBtn) activeBtn.classList.add('active');
    var gstEls = ['i-gst-wrap', 'th-gst', 'th-gst-amt', 's-gst-row'];
    gstEls.forEach(function(id) {
      var e = document.getElementById(id);
      if (e) e.style.display = curBType === 'gst' ? '' : 'none';
    });
    var badge = document.getElementById('bill-mode-badge');
    if (badge) badge.textContent = curBType === 'gst' ? 'GST' : 'Non-GST';
    updateCustDetailsForBType();
    updateBillTableLayout();
  })();
  renderBItems();
  recalc();
  updateBillSaveButton();
  syncBillingDebtorTransfer();
}

function editBill(id) {
  var bill = DB.bills().find(function(b) { return b.id === id; });
  if (!bill) return;
  goPage('billing', document.querySelectorAll('.ni')[1]);
  var newBillTab = document.querySelector('#page-billing .tab');
  if (newBillTab) goTab('bnew', newBillTab);
  setBillingFormFromBill(bill);
  closeMod('mod-bill-saved');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('Bill loaded for editing');
}

function reprintBill(id, fmt) {
  var bill = DB.bills().find(function(b) { return b.id === id; });
  if (!bill) return;
  var prevState = captureBillEditorState();
  setBillingFormFromBill(bill);
  printBill(fmt || 'a4');
  setTimeout(function() { restoreBillEditorState(prevState); }, 60);
}


