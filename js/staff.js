function getStaff() {
  return DB.staff().slice();
}

function getAttendance() {
  return DB.attendance().slice();
}

function getAttendanceStatusMap(date) {
  var map = {};
  getAttendance().forEach(function(row) {
    if (row && row.date === date) map[row.staffId] = !!row.present;
  });
  return map;
}

function goStaffTab(tab, el) {
  document.querySelectorAll('.st-section').forEach(function(s){ s.classList.remove('active'); });
  document.querySelectorAll('#page-staff .tab').forEach(function(t){ t.classList.remove('active'); });
  document.getElementById('st-sec-' + tab).classList.add('active');
  if (el) el.classList.add('active');
  if (tab === 'att') renderAttendance();
  if (tab === 'dir') renderStaff();
}

function renderActiveStaffSection() {
  var activeSection = document.querySelector('#page-staff .st-section.active');
  var activeId = activeSection ? activeSection.id : 'st-sec-dir';
  if (activeId === 'st-sec-att') renderAttendance();
  else renderStaff();
}

function initStaff() {
  setTodayStaffDate();
  renderStaffStats();
  renderActiveStaffSection();
}

function setTodayStaffDate() {
  var el = document.getElementById('st-date');
  if (el) el.value = new Date().toISOString().split('T')[0];
}

function bindStaffEnterFlow(fieldIds, submitFnName) {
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

function openStaffMod(idx) {
  editStaffIdx = idx !== undefined ? idx : -1;
  var item = editStaffIdx >= 0 ? getStaff()[editStaffIdx] : null;
  document.getElementById('mod-staff-title').textContent = item ? 'Edit Staff' : 'Add Staff';
  document.getElementById('st-name-inp').value = item ? item.name : '';
  document.getElementById('st-role-inp').value = item ? item.role : '';
  document.getElementById('st-phone-inp').value = item ? item.phone : '';
  document.getElementById('st-salary-inp').value = item ? item.salary : '';
  document.getElementById('st-join-inp').value = item ? item.joinDate : new Date().toISOString().split('T')[0];
  document.getElementById('st-status-inp').value = item ? item.status : 'active';
  var deleteBtn = document.getElementById('st-delete-btn');
  if (deleteBtn) deleteBtn.style.display = item ? 'inline-flex' : 'none';
  bindStaffEnterFlow(['st-name-inp', 'st-role-inp', 'st-phone-inp', 'st-salary-inp', 'st-join-inp', 'st-status-inp'], 'saveStaff');
  openMod('mod-staff');
  setTimeout(function() {
    var first = document.getElementById('st-name-inp');
    if (first) first.focus();
  }, 40);
}

function deleteActiveStaff() {
  if (editStaffIdx < 0) return;
  delStaff(editStaffIdx);
}

function saveStaff() {
  var name = document.getElementById('st-name-inp').value.trim();
  if (!name) { toast('Staff name required!'); return; }
  var staff = getStaff();
  var person = {
    id: editStaffIdx >= 0 && staff[editStaffIdx] ? staff[editStaffIdx].id : Date.now(),
    name: name,
    role: document.getElementById('st-role-inp').value.trim(),
    phone: document.getElementById('st-phone-inp').value.trim(),
    salary: parseFloat(document.getElementById('st-salary-inp').value) || 0,
    joinDate: document.getElementById('st-join-inp').value,
    status: document.getElementById('st-status-inp').value
  };
  if (editStaffIdx >= 0) staff[editStaffIdx] = person; else staff.push(person);
  DB.set('staff', staff);
  closeMod('mod-staff');
  renderStaff();
  renderAttendance();
  renderStaffStats();
  toast(editStaffIdx >= 0 ? 'Staff updated!' : 'Staff added!');
}

function delStaff(idx) {
  if (!confirm('Delete this staff record?')) return;
  var staff = getStaff();
  var person = staff[idx];
  staff.splice(idx, 1);
  DB.set('staff', staff);
  if (person) DB.set('attendance', getAttendance().filter(function(a) { return a.staffId !== person.id; }));
  renderStaff();
  renderAttendance();
  renderStaffStats();
  toast('Staff deleted');
}

function renderStaff() {
  var q = (document.getElementById('st-srch').value || '').toLowerCase();
  var showInactive = document.getElementById('st-show-inactive') && document.getElementById('st-show-inactive').checked;
  var allStaff = getStaff();
  var staff = allStaff.filter(function(s) {
    if (!showInactive && s.status === 'inactive') return false;
    if (!q) return true;
    return (s.name || '').toLowerCase().indexOf(q) >= 0 || (s.role || '').toLowerCase().indexOf(q) >= 0 || (s.phone || '').indexOf(q) >= 0;
  });
  var grid = document.getElementById('st-body-grid');
  var tbody = document.getElementById('st-body');
  if (!staff.length) {
    if (grid) grid.innerHTML = '<div style="color:var(--muted);font-family:DM Mono,monospace;font-size:11px;letter-spacing:1px;padding:30px;text-align:center;">NO STAFF FOUND</div>';
    if (tbody) tbody.innerHTML = '';
    return;
  }
  var today = new Date().toISOString().split('T')[0];
  var attendanceMap = getAttendanceStatusMap(today);
  var html = '';
  staff.forEach(function(s) {
    var baseIdx = allStaff.findIndex(function(row) { return row.id === s.id; });
    var isActive = s.status !== 'inactive';
    var presentToday = !!attendanceMap[s.id];
    var initials = (s.name || 'S').split(' ').map(function(w){return w[0]||'';}).join('').slice(0,2).toUpperCase();
    var waPhone = s.phone ? s.phone.replace(/\D/g, '') : '';
    var tenureLabel = '';
    if (s.joinDate) {
      var months = Math.floor((new Date() - new Date(s.joinDate)) / (1000 * 60 * 60 * 24 * 30));
      tenureLabel = months < 2 ? 'New Joiner' : months + ' months';
    }
    html += '<div class="staff-card2' + (isActive ? '' : ' inactive') + '">';
    html += '<div class="staff-card2-top">';
    html += '<div class="staff-card2-av' + (isActive ? '' : ' inactive') + '">' + initials + '</div>';
    html += '<div class="staff-card2-info">';
    html += '<div class="staff-card2-name">' + escapeHtml(s.name) + '</div>';
    html += '<div class="staff-card2-meta">' + escapeHtml(s.role || 'Staff') + (s.phone ? ' · ' + escapeHtml(s.phone) : '') + '</div>';
    html += '<div class="staff-card2-kpis">';
    html += '<span class="tag ' + (isActive ? 'tg' : 'tb2') + '">' + (isActive ? 'Active' : 'Inactive') + '</span>';
    html += '<span class="tag ' + (presentToday ? 'st-live-present' : 'st-live-absent') + '">' + (presentToday ? 'Present Today' : 'Absent Today') + '</span>';
    if (tenureLabel) html += '<span class="tag tb2">' + escapeHtml(tenureLabel) + '</span>';
    html += '</div></div>';
    html += '<div class="staff-card2-pay"><div class="staff-card2-pay-val">₹' + Number(s.salary || 0).toLocaleString('en-IN') + '</div><div class="staff-card2-pay-lbl">Monthly Salary</div></div>';
    html += '</div>';
    html += '<div class="staff-card2-actions">';
    html += '<button class="btn btn-s btn-sm" onclick="openStaffMod(' + baseIdx + ')">Edit</button>';
    html += '<button class="btn btn-s btn-sm" onclick="openSalarySlip(' + baseIdx + ')">Salary Slip</button>';
    html += '<button class="btn btn-s btn-sm" onclick="openAdvanceMod(' + baseIdx + ')">Advance</button>';
    if (waPhone) html += '<a href="https://wa.me/91' + waPhone + '" target="_blank" class="btn btn-wa btn-sm" style="text-decoration:none;">WA</a>';
    html += '<button class="delbtn" onclick="delStaff(' + baseIdx + ')" title="Delete">✕</button>';
    html += '</div>';
    html += '</div>';
  });
  if (grid) grid.innerHTML = html;
  if (tbody) tbody.innerHTML = '';
}

function toggleAttendance(staffId, checked) {
  var date = document.getElementById('st-date').value || new Date().toISOString().split('T')[0];
  var attendance = getAttendance();
  var existing = attendance.find(function(a) { return a.staffId === staffId && a.date === date; });
  if (existing) {
    existing.present = checked;
  } else {
    attendance.push({ id: Date.now() + staffId, staffId: staffId, date: date, present: checked });
  }
  DB.set('attendance', attendance);
  renderAttendance();
  renderStaffStats();
}

function renderAttendance() {
  var date = document.getElementById('st-date').value || new Date().toISOString().split('T')[0];
  var attendanceMap = getAttendanceStatusMap(date);
  var staff = getStaff().filter(function(s) { return s.status !== 'inactive'; }); // only active
  var tbody = document.getElementById('st-att-body');
  var attCards = document.getElementById('st-att-cards');
  var tbody = document.getElementById('st-att-body');
  if (!staff.length) {
    if (attCards) attCards.innerHTML = '<div style="color:var(--muted);font-family:DM Mono,monospace;font-size:11px;letter-spacing:1px;padding:30px;text-align:center;">NO ACTIVE STAFF</div>';
    if (tbody) tbody.innerHTML = '';
    return;
  }
  var presentCount = 0;
  var html = '';
  staff.forEach(function(s) {
    var present = !!attendanceMap[s.id];
    if (present) presentCount++;
    var checked = present ? 'checked' : '';
    var initials = (s.name || 'S').split(' ').map(function(w){return w[0]||'';}).join('').slice(0,2).toUpperCase();
    var waPhone = s.phone ? s.phone.replace(/\D/g,'') : '';
    html += '<div class="att-card">';
    html += '<div class="att-card-av">' + initials + '</div>';
    html += '<div class="att-card-info"><div class="att-card-name">' + s.name + '</div><div class="att-card-role">' + (s.role || 'Staff') + ' · ₹' + Number(s.salary||0).toFixed(0) + '/mo</div></div>';
    html += '<div class="att-card-right">';
    html += '<span class="tag ' + (present ? 'tg' : 'tc') + '" style="font-size:9px;">' + (present ? '✓ Present' : '— Absent') + '</span>';
    html += '<label class="tsw"><input type="checkbox" ' + checked + ' onchange="toggleAttendance(' + s.id + ', this.checked)"><div class="ttrack"><div class="tthumb"></div></div></label>';
    if (waPhone) html += '<a href="https://wa.me/91' + waPhone + '" target="_blank" class="btn btn-wa btn-sm" style="font-size:10px;text-decoration:none;">💬</a>';
    html += '</div></div>';
  });
  // Summary badge
  html += '<div style="padding:8px 12px;background:var(--ag);border-radius:8px;display:flex;justify-content:space-between;align-items:center;">';
  html += '<span style="font-family:DM Mono,monospace;font-size:10px;letter-spacing:1px;color:var(--muted);">PRESENT TODAY</span>';
  html += '<span style="font-family:Syne,sans-serif;font-size:16px;font-weight:800;color:var(--accent);">' + presentCount + ' / ' + staff.length + '</span>';
  html += '</div>';
  if (attCards) attCards.innerHTML = html;
  if (tbody) tbody.innerHTML = '';
}

function renderStaffStats() {
  var staff = getStaff();
  var activeStaff = staff.filter(function(s) { return s.status !== 'inactive'; });
  var attendance = getAttendance();
  var today = new Date().toISOString().split('T')[0];
  var monthPrefix = today.slice(0,7);
  var workDaysThisMonth = new Date().getDate(); // days elapsed this month
  var presentToday = attendance.filter(function(a) { return a.date === today && a.present; }).length;
  var payroll = activeStaff.reduce(function(sum, s) { return sum + (parseFloat(s.salary) || 0); }, 0);
  var monthAttendance = attendance.filter(function(a) { return String(a.date || '').slice(0,7) === monthPrefix; });
  // Fix: calculate per-person attendance rate accurately
  var totalPresent = monthAttendance.filter(function(a) { return a.present; }).length;
  var maxPossible = activeStaff.length * workDaysThisMonth;
  var attendanceRate = maxPossible > 0 ? (totalPresent / maxPossible) * 100 : 0;
  document.getElementById('st-count').textContent = activeStaff.length;
  document.getElementById('st-present').textContent = presentToday;
  document.getElementById('st-payroll').textContent = '₹' + payroll.toFixed(0);
  document.getElementById('st-att-rate').textContent = attendanceRate.toFixed(0) + '%';
  // Team Snapshot removed — stats shown in KPI cards only
}

// ── Salary Slip ──
function openSalarySlip(staffIdx) {
  var staff = getStaff();
  var s = staff[staffIdx];
  if (!s) return;
  var today = new Date();
  var monthPrefix = today.toISOString().slice(0, 7);
  var attendance = getAttendance().filter(function(a) { return a.staffId === s.id && String(a.date || '').slice(0, 7) === monthPrefix; });
  var workDays = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate(); // total days in month
  var presentDays = attendance.filter(function(a) { return a.present; }).length;
  var salary = parseFloat(s.salary) || 0;
  var dailyRate = salary / workDays;
  var earned = dailyRate * presentDays;
  // Check advance
  var advances = DB.get('staff-advances') || [];
  var monthAdvance = advances.filter(function(a) { return a.staffId === s.id && String(a.date || '').slice(0, 7) === monthPrefix; }).reduce(function(sum, a) { return sum + (parseFloat(a.amount) || 0); }, 0);
  var netPay = Math.max(0, earned - monthAdvance);
  var shopS = DB.settings();
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Salary Slip</title>' +
    '<style>body{font-family:sans-serif;padding:28px;max-width:560px;margin:0 auto;color:#111}' +
    'h2{margin:0 0 4px}.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:14px;margin-bottom:18px}' +
    '.row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee;font-size:14px}' +
    '.row.total{font-weight:700;font-size:16px;border-bottom:2px solid #111;padding-top:12px}' +
    '.row.deduct{color:#c62828}.row.net{color:#1b5e20;font-size:18px}' +
    '.foot{margin-top:24px;display:flex;justify-content:space-between;font-size:11px;color:#888}' +
    '</style></head><body>' +
    '<div class="header"><div><h2>' + (shopS.name || 'Shop') + '</h2><div style="font-size:12px;color:#666">' + (shopS.addr || '') + (shopS.phone ? ' | ' + shopS.phone : '') + '</div></div>' +
    '<div style="text-align:right"><div style="font-size:20px;font-weight:700">SALARY SLIP</div><div style="font-size:12px;color:#666">Month: ' + monthPrefix + '</div></div></div>' +
    '<div class="row"><span><b>Employee Name</b></span><span>' + s.name + '</span></div>' +
    '<div class="row"><span>Role</span><span>' + (s.role || 'Staff') + '</span></div>' +
    '<div class="row"><span>Monthly Salary</span><span>₹' + salary.toFixed(2) + '</span></div>' +
    '<div class="row"><span>Working Days in Month</span><span>' + workDays + ' days</span></div>' +
    '<div class="row"><span>Days Present</span><span>' + presentDays + ' days</span></div>' +
    '<div class="row"><span>Daily Rate</span><span>₹' + dailyRate.toFixed(2) + '</span></div>' +
    '<div class="row total"><span>Gross Earned</span><span>₹' + earned.toFixed(2) + '</span></div>' +
    (monthAdvance > 0 ? '<div class="row deduct"><span>Advance Deduction</span><span>-₹' + monthAdvance.toFixed(2) + '</span></div>' : '') +
    '<div class="row net"><span>Net Pay</span><span>₹' + netPay.toFixed(2) + '</span></div>' +
    '<div class="foot"><div>Employer Signature: _______________</div><div>Employee Signature: _______________</div></div>' +
    '<div style="margin-top:16px;text-align:center;font-size:10px;color:#aaa">Generated by VyapaarOS Pro</div>' +
    '</body></html>';
  printHtmlDocument(html, 'Salary Slip');
}

// ── Advance Salary ──
function openAdvanceMod(staffIdx) {
  var s = getStaff()[staffIdx];
  if (!s) return;
  document.getElementById('adv-staff-id').value = s.id;
  document.getElementById('adv-staff-name').textContent = s.name;
  document.getElementById('adv-amount').value = '';
  document.getElementById('adv-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('adv-note').value = '';
  bindStaffEnterFlow(['adv-amount', 'adv-date', 'adv-note'], 'saveAdvance');
  openMod('mod-advance');
  setTimeout(function() {
    var first = document.getElementById('adv-amount');
    if (first) first.focus();
  }, 40);
}

function saveAdvance() {
  var staffId = parseInt(document.getElementById('adv-staff-id').value) || 0;
  var amount = parseFloat(document.getElementById('adv-amount').value) || 0;
  if (!staffId) { toast('Staff not selected!'); return; }
  if (amount <= 0) { toast('Enter valid advance amount!'); return; }
  var advances = DB.get('staff-advances') || [];
  advances.push({
    id: Date.now(),
    staffId: staffId,
    amount: amount,
    date: document.getElementById('adv-date').value || new Date().toISOString().split('T')[0],
    note: document.getElementById('adv-note').value.trim()
  });
  DB.set('staff-advances', advances);
  closeMod('mod-advance');
  renderStaff();
  toast('Advance recorded! Will be deducted in salary slip.');
}

function renderInventory() {
  // Update perf-mode early to reduce costly styles & transitions when inventory is large
  if (typeof updatePerformanceMode === 'function') updatePerformanceMode();
  var q = (document.getElementById('inv-srch') ? document.getElementById('inv-srch').value : '').toLowerCase();
  var flt = document.getElementById('inv-flt') ? document.getElementById('inv-flt').value : 'all';
  var items = getItems();
  if (q) {
    items = items.filter(function(item) {
      return item.name.toLowerCase().indexOf(q) >= 0 ||
        item.unit.toLowerCase().indexOf(q) >= 0 ||
        item.sku.toLowerCase().indexOf(q) >= 0 ||
        String(item.barcode || '').toLowerCase().indexOf(q) >= 0;
    });
  }
  if (flt === 'low') items = items.filter(function(item) { return item.stock > 0 && item.stock <= item.minStock; });
  if (flt === 'out') items = items.filter(function(item) { return item.stock <= 0; });
  if (flt === 'healthy') items = items.filter(function(item) { return item.stock > item.minStock; });

  var allItems = getItems();
  var __indexMap = {};
  allItems.forEach(function(it, i) { __indexMap[String(it.name || '') + '||' + String(it.sku || '')] = i; });
  document.getElementById('inv-units').textContent = allItems.length;
  document.getElementById('inv-value').textContent = '₹' + allItems.reduce(function(s, item) { return s + (item.stock * item.cost); }, 0).toFixed(0);
  document.getElementById('inv-low').textContent = allItems.filter(function(item) { return item.stock > 0 && item.stock <= item.minStock; }).length;
  document.getElementById('inv-out').textContent = allItems.filter(function(item) { return item.stock <= 0; }).length;

  var tbody = document.getElementById('inv-body');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="11" class="dempty">NO INVENTORY ITEMS FOUND</td></tr>';
    return;
  }
  
  // Optimize rendering: render in chunks if inventory is large
  var CHUNK_SIZE = window.__INVENTORY_CHUNK_SIZE || 50;
  var isLargeInventory = items.length > CHUNK_SIZE;
  
  if (isLargeInventory) {
    // For large inventories, render only first chunk and defer rest
    renderInventoryChunk(items, __indexMap, tbody, 0, Math.min(CHUNK_SIZE, items.length));
    // Schedule rendering of remaining items in background
    var chunksToRender = Math.ceil((items.length - CHUNK_SIZE) / CHUNK_SIZE);
    for (var i = 1; i <= chunksToRender; i++) {
      (function(chunkIdx) {
        setTimeout(function() {
          var start = chunkIdx * CHUNK_SIZE;
          var end = Math.min(start + CHUNK_SIZE, items.length);
          renderInventoryChunkAppend(items, __indexMap, tbody, start, end);
        }, chunkIdx * 100);
      })(i);
    }
  } else {
    // For small inventories, render everything at once
    renderInventoryChunk(items, __indexMap, tbody, 0, items.length);
  }
}

function renderInventoryChunk(items, indexMap, tbody, start, end) {
  var html = '';
  for (var idx = start; idx < end; idx++) {
    var item = items[idx];
    var baseIdx = indexMap[String(item.name || '') + '||' + String(item.sku || '')];
    if (baseIdx === undefined) baseIdx = 0;
    var status = itemStatus(item);
    html += '<tr>';
    html += '<td><div style="font-weight:600">' + item.name + '</div><div style="font-size:11px;color:var(--muted)">HSN: ' + (item.hsn || 'NA') + '</div></td>';
    html += '<td style="font-family:DM Mono,monospace">' + (item.sku || '—') + '</td>';
    html += '<td>' + item.unit + '</td>';
    html += '<td style="font-weight:700;color:' + (item.stock <= item.minStock ? 'var(--y)' : 'var(--text)') + '">' + item.stock + '</td>';
    html += '<td>' + item.minStock + '</td>';
    html += '<td>₹' + item.rate.toFixed(2) + '</td>';
    html += '<td>₹' + item.cost.toFixed(2) + '</td>';
    html += '<td>₹' + (item.stock * item.cost).toFixed(2) + '</td>';
    html += '<td><span class="' + status.cls + '">' + status.label + '</span></td>';
    html += '<td><div style="display:flex;gap:5px;flex-wrap:wrap;">';
    html += '<button class="btn btn-s btn-sm" onclick="openStockMod(' + baseIdx + ')">Stock</button>';
    html += '<button class="btn btn-s btn-sm" onclick="openItemMod(' + baseIdx + ')">Edit</button>';
    html += '</div></td>';
    html += '</tr>';
  }
  if (start === 0) {
    tbody.innerHTML = html;
  } else {
    tbody.innerHTML += html;
  }
}

function renderInventoryChunkAppend(items, indexMap, tbody, start, end) {
  var html = '';
  for (var idx = start; idx < end; idx++) {
    var item = items[idx];
    var baseIdx = indexMap[String(item.name || '') + '||' + String(item.sku || '')];
    if (baseIdx === undefined) baseIdx = 0;
    var status = itemStatus(item);
    html += '<tr>';
    html += '<td><div style="font-weight:600">' + item.name + '</div><div style="font-size:11px;color:var(--muted)">HSN: ' + (item.hsn || 'NA') + '</div></td>';
    html += '<td style="font-family:DM Mono,monospace">' + (item.sku || '—') + '</td>';
    html += '<td>' + item.unit + '</td>';
    html += '<td style="font-weight:700;color:' + (item.stock <= item.minStock ? 'var(--y)' : 'var(--text)') + '">' + item.stock + '</td>';
    html += '<td>' + item.minStock + '</td>';
    html += '<td>₹' + item.rate.toFixed(2) + '</td>';
    html += '<td>₹' + item.cost.toFixed(2) + '</td>';
    html += '<td>₹' + (item.stock * item.cost).toFixed(2) + '</td>';
    html += '<td><span class="' + status.cls + '">' + status.label + '</span></td>';
    html += '<td><div style="display:flex;gap:5px;flex-wrap:wrap;">';
    html += '<button class="btn btn-s btn-sm" onclick="openStockMod(' + baseIdx + ')">Stock</button>';
    html += '<button class="btn btn-s btn-sm" onclick="openItemMod(' + baseIdx + ')">Edit</button>';
    html += '</div></td>';
    html += '</tr>';
  }
  tbody.innerHTML += html;
}
