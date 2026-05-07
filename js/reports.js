function getBillsForMonth(prefix) {
  return DB.bills().filter(function(b) { return String(b.date || '').slice(0, 7) === prefix; });
}

function rs(value) {
  return 'Rs. ' + (parseFloat(value) || 0).toFixed(2);
}

function csvCell(value) {
  var text = String(value == null ? '' : value);
  if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function getInventoryReturns() {
  var rows = typeof getAppStateValue === 'function' ? getAppStateValue('inventoryReturns') : [];
  if (!Array.isArray(rows)) return [];
  return rows.filter(function(row) {
    return row && row.id && row.date && (row.type === 'sales' || row.type === 'purchase');
  }).map(function(row) {
    return {
      id: row.id,
      date: String(row.date || '').slice(0, 10),
      type: row.type === 'purchase' ? 'purchase' : 'sales',
      itemName: String(row.itemName || ''),
      sku: String(row.sku || ''),
      unit: String(row.unit || ''),
      hsn: String(row.hsn || ''),
      qty: parseFloat(row.qty) || 0,
      rate: parseFloat(row.rate) || 0,
      cost: parseFloat(row.cost) || 0,
      amount: parseFloat(row.amount) || 0,
      taxable: parseFloat(row.taxable) || 0,
      gst: parseFloat(row.gst) || 0,
      gstRate: parseFloat(row.gstRate) || 0,
      source: String(row.source || ''),
      note: String(row.note || '')
    };
  });
}

function getInventoryReturnsForMonth(prefix) {
  return getInventoryReturns().filter(function(row) {
    return String(row.date || '').slice(0, 7) === prefix;
  });
}

function summarizeInventoryReturns(rows) {
  var summary = {
    salesGross: 0,
    salesTaxable: 0,
    salesGst: 0,
    salesQty: 0,
    salesCost: 0,
    purchaseValue: 0,
    purchaseQty: 0
  };
  (rows || []).forEach(function(row) {
    if (row.type === 'sales') {
      summary.salesGross += row.amount;
      summary.salesTaxable += row.taxable > 0 ? row.taxable : row.amount;
      summary.salesGst += row.gst;
      summary.salesQty += row.qty;
      summary.salesCost += (row.qty * row.cost);
    } else {
      summary.purchaseValue += row.qty * row.cost;
      summary.purchaseQty += row.qty;
    }
  });
  return summary;
}

function saveReportTextFile(options) {
  if (!window.appBridge || typeof window.appBridge.saveTextFile !== 'function') {
    toast('File save bridge is not available');
    return Promise.resolve({ ok: false, error: 'bridge-unavailable' });
  }
  return window.appBridge.saveTextFile(options).then(function(result) {
    if (result && result.ok) toast('Saved: ' + result.filePath);
    return result;
  }).catch(function(error) {
    toast('Export failed');
    return { ok: false, error: String(error && error.message ? error.message : error || 'export-failed') };
  });
}

function saveRegisterWorkbookFile(options) {
  if (!window.appBridge || typeof window.appBridge.saveRegisterWorkbook !== 'function') {
    toast('Excel export bridge is not available');
    return Promise.resolve({ ok: false, error: 'bridge-unavailable' });
  }
  return window.appBridge.saveRegisterWorkbook(options).then(function(result) {
    if (result && result.ok) toast('Saved: ' + result.filePath);
    return result;
  }).catch(function(error) {
    toast('Excel export failed');
    return { ok: false, error: String(error && error.message ? error.message : error || 'excel-export-failed') };
  });
}

function activeThemeMode() {
  var body = (typeof document !== 'undefined' && document.body) ? document.body : null;
  if (!body) return 'dark';
  return body.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function buildExcelHtml(title, headers, rows, options) {
  options = options || {};
  var generatedOn = (options.generatedOn || new Date()).toLocaleString('en-IN');
  var subtitle = options.subtitle ? String(options.subtitle) : '';
  var metricLabel = options.metricLabel || '';
  var metricValue = options.metricValue || '';
  var colCount = Math.max(1, headers.length);
  var header = '<tr>' + headers.map(function(h) { return '<th>' + ehtml(h) + '</th>'; }).join('') + '</tr>';
  var bodyRows = rows.length
    ? rows.map(function(r) {
        return '<tr>' + r.map(function(c) { return '<td>' + ehtml(c == null ? '' : String(c)) + '</td>'; }).join('') + '</tr>';
      }).join('')
    : '<tr><td colspan="' + colCount + '" class="empty">No data available for selected month</td></tr>';
  var style = '' +
    '<style>' +
    'body{font-family:Arial,Helvetica,sans-serif;background:#ffffff;color:#1f2937;padding:18px;}' +
    'table{border-collapse:collapse;width:100%;table-layout:auto;}' +
    'th,td{border:1px solid #cfd8e3;padding:8px 10px;text-align:left;font-size:11px;vertical-align:top;}' +
    '.doc-title{font-size:18px;font-weight:700;color:#111827;background:#ffffff;border:none;padding:4px 0 10px 0;}' +
    '.doc-sub{font-size:11px;color:#4b5563;background:#ffffff;border:none;padding:2px 0;}' +
    '.doc-meta{font-size:10px;color:#6b7280;background:#ffffff;border:none;padding:2px 0 10px 0;}' +
    '.spacer td{border:none;background:#ffffff;padding:4px 0;height:8px;}' +
    'th{background:#eef2f7;color:#1f2937;font-weight:700;text-transform:uppercase;letter-spacing:.45px;font-size:10px;}' +
    'tbody tr:nth-child(even) td{background:#fbfcfe;}' +
    '.empty{padding:14px;text-align:center;color:#6b7280;}' +
    '</style>';
  var topRows = [
    '<tr><td colspan="' + colCount + '" class="doc-title">' + ehtml(title || 'Register Export') + '</td></tr>'
  ];
  if (subtitle) topRows.push('<tr><td colspan="' + colCount + '" class="doc-sub">' + ehtml(subtitle) + '</td></tr>');
  if (metricLabel) topRows.push('<tr><td colspan="' + colCount + '" class="doc-sub">' + ehtml(metricLabel + ': ' + metricValue) + '</td></tr>');
  topRows.push('<tr><td colspan="' + colCount + '" class="doc-meta">Generated: ' + ehtml(generatedOn) + '</td></tr>');
  topRows.push('<tr class="spacer"><td colspan="' + colCount + '"></td></tr>');
  return '<html><head><meta charset="utf-8">' + style + '</head><body><table>' + topRows.join('') + '<thead>' + header + '</thead><tbody>' + bodyRows + '</tbody></table></body></html>';
}

function saveReportPdf(options) {
  if (!window.appBridge || typeof window.appBridge.savePdfFromHtml !== 'function') {
    toast('PDF save bridge is not available');
    return Promise.resolve({ ok: false, error: 'bridge-unavailable' });
  }
  return window.appBridge.savePdfFromHtml(options).then(function(result) {
    if (result && result.ok) toast('PDF saved: ' + result.filePath);
    return result;
  }).catch(function(error) {
    toast('PDF export failed');
    return { ok: false, error: String(error && error.message ? error.message : error || 'pdf-export-failed') };
  });
}

function collectGstrData(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var allBills = getBillsForMonth(targetMonth);
  var bills = allBills.filter(function(b) { return b.type === 'gst'; });
  var sales = bills.reduce(function(sum, b) { return sum + (parseFloat(b.total) || 0); }, 0);
  var taxable = bills.reduce(function(sum, b) { return sum + (parseFloat(b.sub) || 0); }, 0);
  var gst = bills.reduce(function(sum, b) { return sum + (parseFloat(b.gst) || 0); }, 0);
  var b2b = bills.filter(function(b) { return b.customer && b.customer.gstin && b.customer.gstin.trim().length > 5; }).length;
  var b2c = bills.length - b2b;
  var salesReturns = getInventoryReturnsForMonth(targetMonth).filter(function(row) { return row.type === 'sales'; });
  var returnSummary = summarizeInventoryReturns(salesReturns);
  var rateMap = {};
  var hsnMap = {};
  bills.forEach(function(bill) {
    (bill.items || []).forEach(function(item) {
      var rate = parseFloat(item.gst) || 0;
      var taxableVal = parseFloat(item.taxable) || 0;
      var gstVal = parseFloat(item.gstAmt) || 0;
      var matchedMaster = getItems().find(function(mi) {
        return String(mi.name || '').toLowerCase() === String(item.name || '').toLowerCase();
      });
      var hsn = item.hsn || (matchedMaster && matchedMaster.hsn) || 'N/A';
      rateMap[rate] = rateMap[rate] || { taxable: 0, gst: 0, invoices: {} };
      rateMap[rate].taxable += taxableVal;
      rateMap[rate].gst += gstVal;
      rateMap[rate].invoices[bill.billNo] = true;
      hsnMap[hsn] = hsnMap[hsn] || { desc: item.name || '', rate: rate, taxable: 0, gst: 0, qty: 0 };
      hsnMap[hsn].taxable += taxableVal;
      hsnMap[hsn].gst += gstVal;
      hsnMap[hsn].qty += parseFloat(item.qty) || 0;
    });
  });
  salesReturns.forEach(function(ret) {
    var rate = parseFloat(ret.gstRate) || 0;
    var taxableVal = ret.taxable > 0 ? ret.taxable : (rate > 0 ? (ret.amount / (1 + (rate / 100))) : ret.amount);
    var gstVal = ret.gst > 0 ? ret.gst : Math.max(0, ret.amount - taxableVal);
    var hsn = ret.hsn || 'N/A';
    rateMap[rate] = rateMap[rate] || { taxable: 0, gst: 0, invoices: {} };
    rateMap[rate].taxable -= taxableVal;
    rateMap[rate].gst -= gstVal;
    rateMap[rate].invoices['RET-' + ret.id] = true;
    hsnMap[hsn] = hsnMap[hsn] || { desc: ret.itemName || 'Sales Return', rate: rate, taxable: 0, gst: 0, qty: 0 };
    hsnMap[hsn].taxable -= taxableVal;
    hsnMap[hsn].gst -= gstVal;
    hsnMap[hsn].qty -= parseFloat(ret.qty) || 0;
  });
  sales = sales - returnSummary.salesGross;
  taxable = taxable - returnSummary.salesTaxable;
  gst = gst - returnSummary.salesGst;
  var cgst = gst / 2;
  var sgst = gst / 2;
  var rates = Object.keys(rateMap).sort(function(a, b) { return parseFloat(a) - parseFloat(b); });
  var hsnKeys = Object.keys(hsnMap).sort();
  return {
    month: targetMonth,
    allBills: allBills,
    bills: bills,
    sales: sales,
    taxable: taxable,
    gst: gst,
    cgst: cgst,
    sgst: sgst,
    b2b: b2b,
    b2c: b2c,
    avgBill: bills.length ? sales / bills.length : 0,
    salesReturns: salesReturns,
    returnSummary: returnSummary,
    rateMap: rateMap,
    rates: rates,
    hsnMap: hsnMap,
    hsnKeys: hsnKeys
  };
}

function collectPnlData(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var bills = getBillsForMonth(targetMonth);
  var items = getItems();
  var expenses = getExpenses().filter(function(e) { return String(e.date || '').slice(0, 7) === targetMonth; });
  var returns = getInventoryReturnsForMonth(targetMonth);
  var returnSummary = summarizeInventoryReturns(returns);
  var sales = bills.reduce(function(sum, b) { return sum + (parseFloat(b.sub) || 0); }, 0) - returnSummary.salesTaxable;
  var cogsTracked = 0;
  var cogsItems = 0;
  bills.forEach(function(bill) {
    (bill.items || []).forEach(function(line) {
      var masterItem = items.find(function(src) { return String(src.name || '').toLowerCase() === String(line.name || '').toLowerCase(); });
      var cost = parseFloat(masterItem && masterItem.cost) || 0;
      if (cost > 0) {
        cogsTracked += cost * (parseFloat(line.qty) || 0);
        cogsItems++;
      }
    });
  });
  cogsTracked = cogsTracked - returnSummary.salesCost;
  var opExpenses = expenses.filter(function(e) { return e.category !== 'inventory'; });
  var expenseTotal = opExpenses.reduce(function(sum, e) { return sum + (parseFloat(e.amount) || 0); }, 0);
  var inventoryExp = expenses.filter(function(e) { return e.category === 'inventory'; }).reduce(function(sum, e) { return sum + (parseFloat(e.amount) || 0); }, 0);
  var purchaseReturnValue = returnSummary.purchaseValue;
  var gross = sales - cogsTracked;
  var net = gross - expenseTotal;
  var margin = sales ? (net / sales) * 100 : 0;
  var catTotals = {};
  opExpenses.forEach(function(e) {
    catTotals[e.category] = (catTotals[e.category] || 0) + (parseFloat(e.amount) || 0);
  });
  return {
    month: targetMonth,
    bills: bills,
    expenses: expenses,
    opExpenses: opExpenses,
    sales: sales,
    cogsTracked: cogsTracked,
    cogsItems: cogsItems,
    expenseTotal: expenseTotal,
    inventoryExp: inventoryExp,
    returnSummary: returnSummary,
    purchaseReturnValue: purchaseReturnValue,
    gross: gross,
    net: net,
    margin: margin,
    isLoss: net < 0,
    catTotals: catTotals
  };
}

function ehtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function monthLabel(prefix) {
  var dt = new Date(prefix + '-01T00:00:00');
  return dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

function shiftMonth(prefix, delta) {
  var base = new Date(prefix + '-01T00:00:00');
  base.setMonth(base.getMonth() + delta);
  return base.toISOString().slice(0, 7);
}

function recentMonths(endMonth, count) {
  var target = endMonth || new Date().toISOString().slice(0, 7);
  var total = Math.max(1, count || 6);
  var rows = [];
  for (var i = total - 1; i >= 0; i--) rows.push(shiftMonth(target, -i));
  return rows;
}

function getMonthExpenses(prefix) {
  return getExpenses().filter(function(e) { return String(e.date || '').slice(0, 7) === prefix; });
}

function getMonthPurchases(prefix) {
  return DB.purchases().filter(function(p) { return String(p.date || '').slice(0, 7) === prefix; });
}

function getMonthQuotations(prefix) {
  return DB.quotations().filter(function(q) { return String(q.date || '').slice(0, 7) === prefix; });
}

function customerMapById() {
  var map = {};
  DB.custs().forEach(function(c) { map[c.id] = c; });
  return map;
}

function customerBalanceRows() {
  var custMap = customerMapById();
  var grouped = {};
  DB.entries().forEach(function(entry) {
    var row = grouped[entry.custId] || {
      custId: entry.custId,
      customer: custMap[entry.custId] || null,
      credit: 0,
      debit: 0,
      balance: 0,
      lastDate: '',
      days: 0
    };
    if (entry.type === 'credit') row.credit += parseFloat(entry.amount) || 0;
    else row.debit += parseFloat(entry.amount) || 0;
    row.balance = row.credit - row.debit;
    if (!row.lastDate || String(entry.date || '') > row.lastDate) row.lastDate = String(entry.date || '');
    grouped[entry.custId] = row;
  });
  return Object.keys(grouped).map(function(key) {
    var row = grouped[key];
    row.days = row.lastDate ? Math.max(0, Math.floor((Date.now() - new Date(row.lastDate + 'T00:00:00').getTime()) / 86400000)) : 0;
    row.name = row.customer && row.customer.name ? row.customer.name : 'Account #' + key;
    row.phone = row.customer && row.customer.ph ? row.customer.ph : '';
    row.kind = row.customer && row.customer.kind ? row.customer.kind : (row.balance < 0 ? 'creditor' : 'debtor');
    return row;
  });
}

function aggregateBillItems(bills) {
  var map = {};
  (bills || []).forEach(function(bill) {
    (bill.items || []).forEach(function(item) {
      var key = String(item.name || 'Item').trim() || 'Item';
      map[key] = map[key] || { name: key, qty: 0, revenue: 0, gst: 0 };
      map[key].qty += parseFloat(item.qty) || 0;
      map[key].revenue += parseFloat(item.total) || 0;
      map[key].gst += parseFloat(item.gstAmt) || 0;
    });
  });
  return Object.keys(map).map(function(key) { return map[key]; });
}

function collectOverviewData(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var bills = getBillsForMonth(targetMonth);
  var pnl = collectPnlData(targetMonth);
  var monthReturns = summarizeInventoryReturns(getInventoryReturnsForMonth(targetMonth));
  var entries = DB.entries();
  var quotes = getMonthQuotations(targetMonth);
  var purchases = getMonthPurchases(targetMonth);
  var balances = customerBalanceRows();
  var receivableRows = balances.filter(function(row) { return row.balance > 0; }).sort(function(a, b) { return b.balance - a.balance; });
  var payableRows = balances.filter(function(row) { return row.balance < 0; }).sort(function(a, b) { return a.balance - b.balance; });
  var activeCustomers = {};
  var paymentMix = {};
  bills.forEach(function(bill) {
    var label = bill.customer && bill.customer.name ? bill.customer.name : 'Walk-in Customer';
    if (label && label !== 'Walk-in Customer') activeCustomers[label] = true;
    var mode = String(bill.paymode || 'cash').toLowerCase();
    paymentMix[mode] = (paymentMix[mode] || 0) + (parseFloat(bill.total) || 0);
  });
  entries.filter(function(entry) { return String(entry.date || '').slice(0, 7) === targetMonth; }).forEach(function(entry) {
    var cust = customerMapById()[entry.custId];
    if (cust && cust.name) activeCustomers[cust.name] = true;
  });
  var billItems = aggregateBillItems(bills).sort(function(a, b) { return b.revenue - a.revenue; });
  getInventoryReturnsForMonth(targetMonth).filter(function(ret) { return ret.type === 'sales'; }).forEach(function(ret) {
    var match = billItems.find(function(row) { return String(row.name || '').toLowerCase() === String(ret.itemName || '').toLowerCase(); });
    if (!match) return;
    match.qty -= ret.qty || 0;
    match.revenue -= ret.amount || 0;
    match.gst -= ret.gst || 0;
  });
  var customerSales = {};
  bills.forEach(function(bill) {
    var name = bill.customer && bill.customer.name ? bill.customer.name : 'Walk-in Customer';
    customerSales[name] = (customerSales[name] || 0) + (parseFloat(bill.total) || 0);
  });
  var topCustomers = Object.keys(customerSales).map(function(name) {
    return { name: name, total: customerSales[name] };
  }).sort(function(a, b) { return b.total - a.total; });
  var months = recentMonths(targetMonth, 6);
  var returnsByMonth = {};
  getInventoryReturns().forEach(function(ret) {
    var prefix = String(ret.date || '').slice(0, 7);
    if (!returnsByMonth[prefix]) returnsByMonth[prefix] = [];
    returnsByMonth[prefix].push(ret);
  });
  var trend = months.map(function(prefix) {
    var monthBills = getBillsForMonth(prefix);
    var monthEntries = DB.entries().filter(function(entry) { return String(entry.date || '').slice(0, 7) === prefix; });
    var monthExpenses = getMonthExpenses(prefix);
    var monthReturnSummary = summarizeInventoryReturns(returnsByMonth[prefix] || []);
    return {
      prefix: prefix,
      label: monthLabel(prefix),
      sales: monthBills.reduce(function(sum, bill) { return sum + (parseFloat(bill.total) || 0); }, 0) - monthReturnSummary.salesGross,
      expenses: monthExpenses.reduce(function(sum, exp) { return sum + (parseFloat(exp.amount) || 0); }, 0),
      collections: monthEntries.filter(function(entry) {
        var cust = customerMapById()[entry.custId];
        return (!cust || cust.kind !== 'creditor') && entry.type === 'debit';
      }).reduce(function(sum, entry) { return sum + (parseFloat(entry.amount) || 0); }, 0),
      creditSales: monthBills.filter(function(bill) { return bill.paymode === 'credit' || bill.transferToDebtor; }).reduce(function(sum, bill) { return sum + (parseFloat(bill.total) || 0); }, 0) - monthReturnSummary.salesGross
    };
  });
  var insights = [];
  if (receivableRows[0]) insights.push('Highest receivable: ' + receivableRows[0].name + ' (' + rs(receivableRows[0].balance) + ')');
  if (billItems[0]) insights.push('Top item this month: ' + billItems[0].name + ' (' + rs(billItems[0].revenue) + ')');
  if (pnl.isLoss) insights.push('Net loss this month: ' + rs(Math.abs(pnl.net)) + '. Review expenses and pricing.');
  else insights.push('Net profit this month: ' + rs(Math.abs(pnl.net)) + ' with margin ' + pnl.margin.toFixed(1) + '%.');
  if (quotes.length) insights.push('Quotation pipeline: ' + quotes.length + ' quotations worth ' + rs(quotes.reduce(function(sum, q) { return sum + (parseFloat(q.total) || 0); }, 0)) + '.');
  if (monthReturns.salesGross > 0 || monthReturns.purchaseValue > 0) insights.push('Returns posted: Sales Return ' + rs(monthReturns.salesGross) + ', Purchase Return ' + rs(monthReturns.purchaseValue) + '.');
  if (purchases.length) insights.push('Purchase spend this month: ' + rs(purchases.reduce(function(sum, p) { return sum + (parseFloat(p.total) || 0); }, 0) - monthReturns.purchaseValue) + '.');
  return {
    month: targetMonth,
    bills: bills,
    pnl: pnl,
    balances: balances,
    receivableRows: receivableRows,
    payableRows: payableRows,
    activeCustomers: Object.keys(activeCustomers).length,
    paymentMix: paymentMix,
    topItems: billItems.slice(0, 8),
    topCustomers: topCustomers.slice(0, 8),
    quoteCount: quotes.length,
    quoteValue: quotes.reduce(function(sum, q) { return sum + (parseFloat(q.total) || 0); }, 0),
    purchaseValue: purchases.reduce(function(sum, p) { return sum + (parseFloat(p.total) || 0); }, 0),
    avgBill: bills.length ? (bills.reduce(function(sum, bill) { return sum + (parseFloat(bill.total) || 0); }, 0) - monthReturns.salesGross) / bills.length : 0,
    receivable: receivableRows.reduce(function(sum, row) { return sum + row.balance; }, 0),
    payable: payableRows.reduce(function(sum, row) { return sum + Math.abs(row.balance); }, 0),
    monthReturns: monthReturns,
    trend: trend,
    insights: insights
  };
}

function collectCollectionsData(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var bills = getBillsForMonth(targetMonth);
  var balances = customerBalanceRows();
  var debtorRows = balances.filter(function(row) { return row.balance > 0; }).sort(function(a, b) { return b.balance - a.balance; });
  var overdueRows = debtorRows.filter(function(row) { return row.days > 30; });
  var months = recentMonths(targetMonth, 6);
  var custMap = customerMapById();
  var trend = months.map(function(prefix) {
    var monthEntries = DB.entries().filter(function(entry) { return String(entry.date || '').slice(0, 7) === prefix; });
    return {
      prefix: prefix,
      label: monthLabel(prefix),
      udhar: monthEntries.filter(function(entry) {
        var cust = custMap[entry.custId];
        return (!cust || cust.kind !== 'creditor') && entry.type === 'credit';
      }).reduce(function(sum, entry) { return sum + (parseFloat(entry.amount) || 0); }, 0),
      payments: monthEntries.filter(function(entry) {
        var cust = custMap[entry.custId];
        return (!cust || cust.kind !== 'creditor') && entry.type === 'debit';
      }).reduce(function(sum, entry) { return sum + (parseFloat(entry.amount) || 0); }, 0)
    };
  });
  var paymentMix = { cash: 0, upi: 0, bank: 0, card: 0, credit: 0, other: 0 };
  bills.forEach(function(bill) {
    var mode = String(bill.paymode || 'cash').toLowerCase();
    var bucket = Object.prototype.hasOwnProperty.call(paymentMix, mode) ? mode : 'other';
    paymentMix[bucket] += parseFloat(bill.total) || 0;
  });
  return {
    month: targetMonth,
    bills: bills.slice().sort(function(a, b) { return (parseFloat(b.total) || 0) - (parseFloat(a.total) || 0); }),
    debtorRows: debtorRows,
    overdueRows: overdueRows,
    receivable: debtorRows.reduce(function(sum, row) { return sum + row.balance; }, 0),
    payable: balances.filter(function(row) { return row.balance < 0; }).reduce(function(sum, row) { return sum + Math.abs(row.balance); }, 0),
    collections: trend[trend.length - 1] ? trend[trend.length - 1].payments : 0,
    creditIssued: trend[trend.length - 1] ? trend[trend.length - 1].udhar : 0,
    paymentMix: paymentMix,
    trend: trend
  };
}

function collectInventoryData(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var items = getItems();
  var bills = getBillsForMonth(targetMonth);
  var purchases = getMonthPurchases(targetMonth);
  var returns = getInventoryReturnsForMonth(targetMonth);
  var returnSummary = summarizeInventoryReturns(returns);
  var soldMap = {};
  bills.forEach(function(bill) {
    (bill.items || []).forEach(function(item) {
      var key = String(item.name || '').toLowerCase();
      soldMap[key] = soldMap[key] || { name: item.name || 'Item', qty: 0, revenue: 0 };
      soldMap[key].qty += parseFloat(item.qty) || 0;
      soldMap[key].revenue += parseFloat(item.total) || 0;
    });
  });
  returns.filter(function(ret) { return ret.type === 'sales'; }).forEach(function(ret) {
    var key = String(ret.itemName || '').toLowerCase();
    soldMap[key] = soldMap[key] || { name: ret.itemName || 'Item', qty: 0, revenue: 0 };
    soldMap[key].qty -= parseFloat(ret.qty) || 0;
    soldMap[key].revenue -= parseFloat(ret.amount) || 0;
  });
  var rows = items.map(function(item) {
    var sold = soldMap[String(item.name || '').toLowerCase()] || { qty: 0, revenue: 0 };
    var stock = parseFloat(item.stock) || 0;
    var minStock = parseFloat(item.minStock) || 0;
    var cost = parseFloat(item.cost) || 0;
    var rate = parseFloat(item.rate) || 0;
    return {
      name: item.name || 'Item',
      sku: item.sku || '',
      unit: item.unit || 'pcs',
      stock: stock,
      minStock: minStock,
      stockValue: stock * cost,
      salesValue: stock * rate,
      soldQty: sold.qty || 0,
      soldRevenue: sold.revenue || 0,
      gap: stock - minStock
    };
  });
  var lowStock = rows.filter(function(row) { return row.stock > 0 && row.stock <= row.minStock; }).sort(function(a, b) { return a.gap - b.gap; });
  var outStock = rows.filter(function(row) { return row.stock <= 0; });
  var topMovers = rows.slice().sort(function(a, b) { return b.soldRevenue - a.soldRevenue; });
  var deadStock = rows.filter(function(row) { return row.stock > 0 && row.soldQty <= 0; }).sort(function(a, b) { return b.stockValue - a.stockValue; });
  return {
    month: targetMonth,
    items: rows,
    stockValue: rows.reduce(function(sum, row) { return sum + row.stockValue; }, 0),
    salesPotential: rows.reduce(function(sum, row) { return sum + row.salesValue; }, 0),
    lowStock: lowStock,
    outStock: outStock,
    topMovers: topMovers.slice(0, 8),
    deadStock: deadStock.slice(0, 8),
    purchaseValue: purchases.reduce(function(sum, p) { return sum + (parseFloat(p.total) || 0); }, 0) - returnSummary.purchaseValue,
    returnSummary: returnSummary
  };
}

function buildGstrReportHtml(data) {
  var s = DB.settings();
  var rows = data.bills.map(function(b) {
    return '<tr><td>' + b.billNo + '</td><td>' + b.date + '</td><td>' + (b.customer.name || 'Walk-in') + '</td><td>' + (b.customer.gstin || 'B2C') + '</td><td>' + rs(b.sub) + '</td><td>' + rs(b.gst) + '</td><td>' + rs(b.total) + '</td></tr>';
  }).join('');
  var rateRows = data.rates.map(function(rate) {
    var row = data.rateMap[rate];
    return '<tr><td>' + rate + '%</td><td>' + rs(row.taxable) + '</td><td>' + rs(row.gst / 2) + '</td><td>' + rs(row.gst / 2) + '</td><td>' + rs(row.gst) + '</td><td>' + Object.keys(row.invoices).length + '</td></tr>';
  }).join('');
  var hsnRows = data.hsnKeys.map(function(hsn) {
    var row = data.hsnMap[hsn];
    return '<tr><td>' + hsn + '</td><td>' + row.desc + '</td><td>' + row.rate + '%</td><td>' + row.qty.toFixed(2) + '</td><td>' + rs(row.taxable) + '</td><td>' + rs(row.gst) + '</td></tr>';
  }).join('');
  var noteStrip = '<div style="margin:14px 0 18px;padding:10px 12px;border:1px solid #e5dccf;border-radius:10px;background:#fff8ef;color:#7a4a1c;font-size:12px;">Note:- GST / P&amp;L calculations are estimates based on your entries, always consult an accountant.</div>';
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>GSTR Summary - ' + data.month + '</title>';
  html += '<style>body{font-family:DM Sans,sans-serif;padding:24px;color:#111}h2{margin:0 0 6px}.sub{font-size:13px;color:#666;margin-bottom:18px}.sum{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:18px}.card{border:1px solid #ddd;border-radius:10px;padding:12px}.lbl{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#777}.val{font-size:20px;font-weight:700;margin-top:6px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #e5e7eb;padding:8px 10px;font-size:12px;text-align:left}th{background:#111;color:#fff;font-size:10px;text-transform:uppercase;letter-spacing:1px}.sec{margin-top:24px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#666}.foot{margin-top:22px;font-size:11px;color:#888;text-align:center}@media print{body{padding:12px}.sum{grid-template-columns:repeat(5,1fr)}}</style></head><body>';
  html += '<h2>' + (s.name || 'Shop') + ' - GSTR Summary</h2>';
  html += '<div class="sub">Month: ' + data.month + ' | GSTIN: ' + (s.gstin || 'N/A') + ' | Generated: ' + new Date().toLocaleDateString('en-IN') + '</div>';
  html += noteStrip;
  html += '<div class="sum"><div class="card"><div class="lbl">Taxable</div><div class="val">' + rs(data.taxable) + '</div></div><div class="card"><div class="lbl">CGST</div><div class="val">' + rs(data.cgst) + '</div></div><div class="card"><div class="lbl">SGST</div><div class="val">' + rs(data.sgst) + '</div></div><div class="card"><div class="lbl">Output GST</div><div class="val">' + rs(data.gst) + '</div></div><div class="card"><div class="lbl">Invoice Value</div><div class="val">' + rs(data.sales) + '</div></div></div>';
  html += '<div class="sec">Invoice Register</div><table><thead><tr><th>Bill</th><th>Date</th><th>Party</th><th>GSTIN/Type</th><th>Taxable</th><th>GST</th><th>Total</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7">No GST invoices found</td></tr>') + '</tbody></table>';
  html += '<div class="sec">Rate Breakdown</div><table><thead><tr><th>Rate</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>Total GST</th><th>Invoices</th></tr></thead><tbody>' + (rateRows || '<tr><td colspan="6">No GST data</td></tr>') + '</tbody></table>';
  html += '<div class="sec">HSN Summary</div><table><thead><tr><th>HSN</th><th>Description</th><th>Rate</th><th>Qty</th><th>Taxable</th><th>Total GST</th></tr></thead><tbody>' + (hsnRows || '<tr><td colspan="6">No HSN data</td></tr>') + '</tbody></table>';
  html += '<div class="foot">VyapaarOS Pro | CA-ready GST summary</div></body></html>';
  return html;
}

function buildPnlReportHtml(data) {
  var s = DB.settings();
  var expenseRows = Object.keys(data.catTotals).sort(function(a, b) { return data.catTotals[b] - data.catTotals[a]; }).map(function(cat) {
    return '<tr><td>' + expCategoryLabel(cat) + '</td><td>' + rs(data.catTotals[cat]) + '</td></tr>';
  }).join('');
  var noteStrip = '<div style="margin:14px 0 18px;padding:10px 12px;border:1px solid #e5dccf;border-radius:10px;background:#fff8ef;color:#7a4a1c;font-size:12px;">Note:- GST / P&amp;L calculations are estimates based on your entries, always consult an accountant.</div>';
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>P&L - ' + data.month + '</title>';
  html += '<style>body{font-family:DM Sans,sans-serif;padding:24px;color:#111;max-width:820px;margin:0 auto}h2{margin:0 0 6px}.sub{font-size:13px;color:#666;margin-bottom:16px}.row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #ececec;font-size:14px}.row.total{font-weight:700;font-size:16px;border-bottom:2px solid #111}.loss{color:#c62828}.profit{color:#8b5a2b}.sec{margin-top:22px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#666}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}.card{border:1px solid #ddd;border-radius:10px;padding:12px}.lbl{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#777}.val{font-size:20px;font-weight:700;margin-top:6px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #e5e7eb;padding:8px 10px;font-size:12px;text-align:left}th{background:#111;color:#fff;font-size:10px;text-transform:uppercase;letter-spacing:1px}.foot{margin-top:22px;font-size:11px;color:#888;text-align:center}</style></head><body>';
  html += '<h2>' + (s.name || 'Shop') + ' - Profit & Loss Statement</h2>';
  html += '<div class="sub">Month: ' + data.month + ' | Generated: ' + new Date().toLocaleDateString('en-IN') + '</div>';
  html += noteStrip;
  html += '<div class="grid"><div class="card"><div class="lbl">Net Sales</div><div class="val">' + rs(data.sales) + '</div></div><div class="card"><div class="lbl">Gross Profit</div><div class="val">' + rs(data.gross) + '</div></div><div class="card"><div class="lbl">OpEx</div><div class="val">' + rs(data.expenseTotal) + '</div></div><div class="card"><div class="lbl">' + (data.isLoss ? 'Net Loss' : 'Net Profit') + '</div><div class="val ' + (data.isLoss ? 'loss' : 'profit') + '">' + rs(Math.abs(data.net)) + '</div></div></div>';
  html += '<div class="sec">Statement</div>';
  html += '<div class="row"><span>Revenue (Taxable Sales)</span><span>' + rs(data.sales) + '</span></div>';
  html += '<div class="row"><span>Cost of Goods Sold</span><span class="' + (data.cogsTracked > 0 ? 'loss' : '') + '">' + rs(data.cogsTracked) + '</span></div>';
  html += '<div class="row total ' + (data.gross < 0 ? 'loss' : 'profit') + '"><span>Gross Profit</span><span>' + rs(Math.abs(data.gross)) + '</span></div>';
  html += '<div class="row"><span>Operating Expenses</span><span class="' + (data.expenseTotal > 0 ? 'loss' : '') + '">' + rs(data.expenseTotal) + '</span></div>';
  html += '<div class="row"><span>Inventory Expenses (excluded from OpEx)</span><span>' + rs(data.inventoryExp) + '</span></div>';
  html += '<div class="row total ' + (data.isLoss ? 'loss' : 'profit') + '"><span>' + (data.isLoss ? 'Net Loss' : 'Net Profit') + '</span><span>' + rs(Math.abs(data.net)) + '</span></div>';
  html += '<div class="sec">Expense Mix</div><table><thead><tr><th>Category</th><th>Amount</th></tr></thead><tbody>' + (expenseRows || '<tr><td colspan="2">No operating expenses</td></tr>') + '</tbody></table>';
  html += '<div class="foot">VyapaarOS Pro | CA-ready P&L statement | Margin: ' + data.margin.toFixed(1) + '%</div></body></html>';
  return html;
}

function renderOverviewReport() {
  var monthEl = document.getElementById('ov-month');
  if (!monthEl) {
    console.warn('renderOverviewReport: ov-month element not found');
    return;
  }
  var month = monthEl.value || new Date().toISOString().slice(0, 7);
  var data = collectOverviewData(month);
  var positiveTotalColor = activeThemeMode() === 'light' ? '#8b5a2b' : 'var(--accent)';
  monthEl.value = data.month;
  
  var setElText = function(id, text, color) {
    var el = document.getElementById(id);
    if (el) {
      el.textContent = text;
      el.style.color = color || '';
    }
  };
  
  var setElHtml = function(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
  };
  
  setElText('ov-sales', rs(data.bills.reduce(function(sum, bill) { return sum + (parseFloat(bill.total) || 0); }, 0)));
  setElText('ov-profit', rs(Math.abs(data.pnl.net)), data.pnl.isLoss ? 'var(--red)' : positiveTotalColor);
  setElText('ov-collections', rs((data.trend[data.trend.length - 1] || {}).collections || 0));
  setElText('ov-receivable', rs(data.receivable));
  setElText('ov-bills', String(data.bills.length));
  setElText('ov-avg', rs(data.avgBill));
  setElText('ov-customers', String(data.activeCustomers));
  setElText('ov-quote', data.quoteCount + ' / ' + rs(data.quoteValue));
  
  setElHtml('ov-top-items-body', data.topItems.length ? data.topItems.map(function(row) {
    return '<tr><td>' + ehtml(row.name) + '</td><td>' + row.qty.toFixed(2) + '</td><td>' + rs(row.revenue) + '</td></tr>';
  }).join('') : '<tr><td colspan="3" class="dempty">NO SALES DATA FOR THIS MONTH</td></tr>');
  
  setElHtml('ov-top-customers-body', data.topCustomers.length ? data.topCustomers.map(function(row) {
    return '<tr><td>' + ehtml(row.name) + '</td><td>' + rs(row.total) + '</td></tr>';
  }).join('') : '<tr><td colspan="2" class="dempty">NO CUSTOMER DATA YET</td></tr>');
  
  setElHtml('ov-insights', data.insights.length ? data.insights.map(function(note) {
    return '<div class="soft-card">' + ehtml(note) + '</div>';
  }).join('') : '<div class="mini-note">No insights for this month yet</div>');
  
  if (data.trend.some(function(row) { return row.sales > 0 || row.expenses > 0; })) {
    drawComparisonBars('ov-trend-chart', data.trend.map(function(row) { return row.label; }), data.trend.map(function(row) { return row.sales; }), data.trend.map(function(row) { return row.expenses; }), '#1696d2', '#ff8a3d', 'Sales', 'Expenses');
    setupTip('ov-trend-chart', 'ov-trend-chart-tip', function(i) {
      var row = data.trend[i];
      if (!row) return '';
      return '<b>' + row.label + '</b><br>Sales: ' + rs(row.sales) + '<br>Expenses: ' + rs(row.expenses);
    }, data.trend.length);
  } else {
    drawChartEmpty('ov-trend-chart', 'No trend data yet', 'Sales and expense trend will appear here');
  }
  
  if (data.trend.some(function(row) { return row.collections > 0 || row.creditSales > 0; })) {
    drawComparisonBars('ov-cash-chart', data.trend.map(function(row) { return row.label; }), data.trend.map(function(row) { return row.collections; }), data.trend.map(function(row) { return row.creditSales; }), '#00c2a8', '#f59e0b', 'Collections', 'Credit Sales');
    setupTip('ov-cash-chart', 'ov-cash-chart-tip', function(i) {
      var row = data.trend[i];
      if (!row) return '';
      return '<b>' + row.label + '</b><br>Collections: ' + rs(row.collections) + '<br>Credit Sales: ' + rs(row.creditSales);
    }, data.trend.length);
  } else {
    drawChartEmpty('ov-cash-chart', 'No collections trend yet', 'Credit and recovery movement will appear here');
  }
}

function renderCollectionsReport() {
  var month = document.getElementById('col-month').value || new Date().toISOString().slice(0, 7);
  var data = collectCollectionsData(month);
  document.getElementById('col-month').value = data.month;
  document.getElementById('col-recv').textContent = rs(data.receivable);
  document.getElementById('col-payable').textContent = rs(data.payable);
  document.getElementById('col-debtors').textContent = String(data.debtorRows.length);
  document.getElementById('col-collected').textContent = rs(data.collections);
  document.getElementById('col-cash').textContent = rs(data.paymentMix.cash || 0);
  document.getElementById('col-upi').textContent = rs(data.paymentMix.upi || 0);
  document.getElementById('col-credit').textContent = rs(data.paymentMix.credit || 0);
  document.getElementById('col-overdue').textContent = String(data.overdueRows.length);
  document.getElementById('col-debtors-body').innerHTML = data.debtorRows.length ? data.debtorRows.slice(0, 8).map(function(row) {
    return '<tr><td>' + ehtml(row.name) + '</td><td>' + ehtml(row.phone || '-') + '</td><td>' + rs(row.balance) + '</td><td>' + (row.lastDate || '-') + '</td><td>' + row.days + 'd</td></tr>';
  }).join('') : '<tr><td colspan="5" class="dempty">NO RECEIVABLE ACCOUNTS</td></tr>';
  document.getElementById('col-bills-body').innerHTML = data.bills.length ? data.bills.slice(0, 8).map(function(bill) {
    return '<tr><td>' + ehtml(bill.billNo) + '</td><td>' + (bill.date || '-') + '</td><td>' + ehtml((bill.customer && bill.customer.name) || 'Walk-in Customer') + '</td><td>' + ehtml(String(bill.paymode || 'cash').toUpperCase()) + '</td><td>' + rs(bill.total) + '</td></tr>';
  }).join('') : '<tr><td colspan="5" class="dempty">NO BILLS FOR THIS MONTH</td></tr>';
  if (data.trend.some(function(row) { return row.udhar > 0 || row.payments > 0; })) {
    drawComparisonBars('col-trend-chart', data.trend.map(function(row) { return row.label; }), data.trend.map(function(row) { return row.udhar; }), data.trend.map(function(row) { return row.payments; }), '#f97316', '#00c2a8', 'Udhar Added', 'Payments');
    setupTip('col-trend-chart', 'col-trend-chart-tip', function(i) {
      var row = data.trend[i];
      if (!row) return '';
      return '<b>' + row.label + '</b><br>Udhar Added: ' + rs(row.udhar) + '<br>Payments: ' + rs(row.payments);
    }, data.trend.length);
  } else {
    drawChartEmpty('col-trend-chart', 'No collections trend yet', 'Khata movement will appear here');
  }
}

function renderInventoryReport() {
  var month = document.getElementById('inv-month').value || new Date().toISOString().slice(0, 7);
  var data = collectInventoryData(month);
  document.getElementById('inv-month').value = data.month;
  document.getElementById('inv-value').textContent = rs(data.stockValue);
  document.getElementById('inv-low').textContent = String(data.lowStock.length);
  document.getElementById('inv-out').textContent = String(data.outStock.length);
  document.getElementById('inv-sales-potential').textContent = rs(data.salesPotential);
  document.getElementById('inv-skus').textContent = String(data.items.length);
  document.getElementById('inv-purchase').textContent = rs(data.purchaseValue);
  document.getElementById('inv-movers').textContent = String(data.topMovers.filter(function(row) { return row.soldQty > 0; }).length);
  document.getElementById('inv-dead').textContent = String(data.deadStock.length);
  document.getElementById('inv-risk-body').innerHTML = data.lowStock.length ? data.lowStock.slice(0, 8).map(function(row) {
    return '<tr><td>' + ehtml(row.name) + '</td><td>' + row.stock.toFixed(2) + ' ' + ehtml(row.unit) + '</td><td>' + row.minStock.toFixed(2) + '</td><td>' + rs(row.stockValue) + '</td></tr>';
  }).join('') : '<tr><td colspan="4" class="dempty">NO LOW STOCK ITEMS</td></tr>';
  document.getElementById('inv-movers-body').innerHTML = data.topMovers.length ? data.topMovers.slice(0, 8).map(function(row) {
    return '<tr><td>' + ehtml(row.name) + '</td><td>' + row.soldQty.toFixed(2) + '</td><td>' + rs(row.soldRevenue) + '</td><td>' + row.stock.toFixed(2) + '</td></tr>';
  }).join('') : '<tr><td colspan="4" class="dempty">NO ITEM MOVEMENT FOR THIS MONTH</td></tr>';
  var chartRows = (data.lowStock.length ? data.lowStock : data.topMovers).slice(0, 6);
  if (chartRows.length) {
    drawComparisonBars('inv-stock-chart', chartRows.map(function(row) { return row.name.length > 10 ? row.name.slice(0, 10) + '...' : row.name; }), chartRows.map(function(row) { return row.stock; }), chartRows.map(function(row) { return row.minStock; }), '#4d9fff', '#f59e0b', 'Stock', 'Min');
    setupTip('inv-stock-chart', 'inv-stock-chart-tip', function(i) {
      var row = chartRows[i];
      if (!row) return '';
      return '<b>' + ehtml(row.name) + '</b><br>Stock: ' + row.stock.toFixed(2) + ' ' + ehtml(row.unit) + '<br>Min: ' + row.minStock.toFixed(2) + '<br>Value: ' + rs(row.stockValue);
    }, chartRows.length);
  } else {
    drawChartEmpty('inv-stock-chart', 'No inventory pressure yet', 'Stock alerts will appear here');
  }
}


function renderGstrReport() {
  var monthEl = document.getElementById('gstr-month');
  if (!monthEl) {
    console.warn('renderGstrReport: gstr-month element not found');
    return;
  }
  var month = monthEl.value || new Date().toISOString().slice(0, 7);
  var data = collectGstrData(month);
  monthEl.value = data.month;
  
  var setElText = function(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  
  setElText('gstr-sales', rs(data.sales));
  setElText('gstr-sales-sub', data.bills.length + ' GST invoices | Sales Return: ' + rs(data.returnSummary.salesGross));
  setElText('gstr-taxable', rs(data.taxable));
  setElText('gstr-tax', rs(data.gst));
  setElText('gstr-b2b', String(data.b2b));
  setElText('gstr-b2c', 'B2C: ' + data.b2c);
  setElText('gstr-cgst', rs(data.cgst));
  setElText('gstr-sgst', rs(data.sgst));
  setElText('gstr-avg', rs(data.avgBill));
  document.getElementById('gstr-rate-body').innerHTML = data.rates.length ? data.rates.map(function(rate) {
    var row = data.rateMap[rate];
    return '<tr><td><span class="tag tg">' + rate + '%</span></td><td>' + rs(row.taxable) + '</td><td>' + rs(row.gst / 2) + '</td><td>' + rs(row.gst / 2) + '</td><td style="font-weight:700">' + rs(row.gst) + '</td><td>' + Object.keys(row.invoices).length + '</td></tr>';
  }).join('') : '<tr><td colspan="6" class="dempty">NO GST SALES FOR THIS MONTH</td></tr>';
  var hsnBody = document.getElementById('gstr-hsn-body');
  if (hsnBody) {
    hsnBody.innerHTML = data.hsnKeys.length ? data.hsnKeys.map(function(hsn) {
      var row = data.hsnMap[hsn];
      return '<tr><td style="font-family:monospace">' + hsn + '</td><td>' + row.desc + '</td><td><span class="tag tg">' + row.rate + '%</span></td><td>' + rs(row.taxable) + '</td><td>' + rs(row.gst / 2) + '</td><td>' + rs(row.gst / 2) + '</td><td style="font-weight:700">' + rs(row.gst) + '</td></tr>';
    }).join('') : '<tr><td colspan="7" class="dempty">NO HSN DATA - ADD HSN CODES IN ITEM MASTER</td></tr>';
  }
  document.getElementById('gstr-bill-body').innerHTML = data.bills.length ? data.bills.map(function(b) {
    var isB2B = b.customer && b.customer.gstin && b.customer.gstin.trim().length > 5;
    var typeTag = isB2B ? '<span class="tag tg">B2B</span>' : '<span class="tag tn">B2C</span>';
    return '<tr><td style="font-family:monospace;color:var(--accent)">' + b.billNo + '</td><td style="font-family:monospace;font-size:11px">' + b.date + '</td><td>' + (b.customer.name || 'Walk-in') + (isB2B ? '<div style="font-size:10px;color:var(--muted)">' + b.customer.gstin + '</div>' : '') + '</td><td>' + typeTag + '</td><td>' + rs(parseFloat(b.sub) || 0) + '</td><td>' + rs(parseFloat(b.gst) || 0) + '</td><td style="font-weight:700">' + rs(parseFloat(b.total) || 0) + '</td></tr>';
  }).join('') : '<tr><td colspan="7" class="dempty">NO GST INVOICES FOUND</td></tr>';
  if (data.rates.length) {
    drawComparisonBars('gstr-chart', data.rates.map(function(rate) { return rate + '%'; }), data.rates.map(function(rate) { return data.rateMap[rate].taxable; }), data.rates.map(function(rate) { return data.rateMap[rate].gst; }), '#1696d2', '#00c2a8', 'Taxable', 'GST');
  } else {
    drawChartEmpty('gstr-chart', 'No GST data for selected month', 'Create GST bills to populate this chart');
  }
  setupTip('gstr-chart', 'gstr-chart-tip', function(i) {
    if (i < 0 || i >= data.rates.length) return '';
    var row = data.rateMap[data.rates[i]];
    if (!row) return '';
    return '<b>' + data.rates[i] + '% GST</b><br>Taxable: ' + rs(row.taxable) + '<br>GST: ' + rs(row.gst) + '<br>Invoices: ' + Object.keys(row.invoices).length;
  }, data.rates.length);
}

function printGstrReport() {
  var month = document.getElementById('gstr-month').value || new Date().toISOString().slice(0, 7);
  printHtmlDocument(buildGstrReportHtml(collectGstrData(month)), 'GSTR Summary - ' + month);
}

function renderPnlReport() {
  var monthEl = document.getElementById('pnl-month');
  if (!monthEl) {
    console.warn('renderPnlReport: pnl-month element not found');
    return;
  }
  var month = monthEl.value || new Date().toISOString().slice(0, 7);
  var data = collectPnlData(month);
  monthEl.value = data.month;
  var positiveTotalColor = activeThemeMode() === 'light' ? '#8b5a2b' : 'var(--accent)';
  
  var setElText = function(id, text, color) {
    var el = document.getElementById(id);
    if (el) {
      el.textContent = text;
      el.style.color = color || '';
    }
  };
  
  var setRow = function(id, val, isNegative) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = (isNegative && val > 0 ? '- ' : '') + rs(val);
    el.style.color = isNegative && val > 0 ? 'var(--red)' : '';
  };
  
  setElText('pnl-sales', rs(data.sales));
  setElText('pnl-gross', rs(data.gross));
  setElText('pnl-expenses', rs(data.expenseTotal));
  setElText('pnl-net', (data.isLoss ? '- ' : '') + rs(Math.abs(data.net)), data.isLoss ? 'var(--red)' : positiveTotalColor);
  setElText('pnl-margin', data.isLoss ? 'Net Loss' : 'Margin ' + data.margin.toFixed(1) + '%', data.isLoss ? 'var(--red)' : '');
  
  setRow('pnl-row-sales', data.sales);
  setRow('pnl-row-cogs', data.cogsTracked, true);
  setElText('pnl-row-gross', rs(Math.abs(data.gross)), data.gross < 0 ? 'var(--red)' : positiveTotalColor);
  setRow('pnl-row-expenses', data.expenseTotal, true);
  setRow('pnl-row-purchases', data.inventoryExp, true);
  setElText('pnl-row-net', (data.isLoss ? 'LOSS ' : '') + rs(Math.abs(data.net)), data.isLoss ? 'var(--red)' : positiveTotalColor);
  
  var expenseList = document.getElementById('pnl-expense-list');
  if (expenseList) {
    var keys = Object.keys(data.catTotals).sort(function(a, b) { return data.catTotals[b] - data.catTotals[a]; });
    expenseList.innerHTML = keys.length ? keys.map(function(k, idx) {
      return '<div class="cat-row"><div class="cat-name"><span class="dot" style="background:' + expensePalette[idx % expensePalette.length] + '"></span><span>' + expCategoryLabel(k) + '</span></div><div class="bar-track"><div class="bar-fill" style="width:' + ((data.catTotals[k] / Math.max(1, data.expenseTotal)) * 100) + '%;background:' + expensePalette[idx % expensePalette.length] + '"></div></div><div style="font-family:monospace;color:var(--t2)">' + rs(data.catTotals[k]) + '</div></div>';
    }).join('') : '<div class="mini-note">No operating expenses this month</div>';
  }
  
  var notesList = document.getElementById('pnl-notes');
  if (notesList) {
    notesList.innerHTML = [
      data.bills.length + ' bills processed this month',
      data.cogsItems > 0 ? 'COGS tracked for ' + data.cogsItems + ' line items' : 'Add purchase cost in Item Master for accurate COGS',
      'Sales returns adjusted: ' + rs(data.returnSummary.salesTaxable) + ' | Purchase returns adjusted: ' + rs(data.purchaseReturnValue),
      'Inventory expenses (' + rs(data.inventoryExp) + ') excluded from opex to avoid double count',
      data.isLoss ? 'Net loss of ' + rs(Math.abs(data.net)) + ' - review expenses' : 'Net profit margin: ' + data.margin.toFixed(1) + '%'
    ].map(function(note) {
      var warn = note.indexOf('accurate COGS') >= 0 || note.indexOf('Net loss') >= 0;
      return '<div class="soft-card" style="' + (warn ? 'border-color:var(--red);color:var(--red);' : '') + '">' + note + '</div>';
    }).join('');
  }
  
  var chartData = [
    { label: 'Revenue', value: data.sales },
    { label: 'COGS', value: -data.cogsTracked },
    { label: 'OpEx', value: -data.expenseTotal },
    { label: data.isLoss ? 'Net Loss' : 'Net Profit', value: data.net }
  ];
  var chartColors = ['#00e87a', '#4d9fff', '#ff8a3d', data.isLoss ? '#ff4d4d' : '#00e87a'];
  if (data.sales === 0 && data.expenseTotal === 0) {
    drawChartEmpty('pnl-chart', 'No data for selected month', 'Sales and expenses will appear here once recorded');
  } else {
    drawSignedBars('pnl-chart', chartData, chartColors);
  }
  setupTip('pnl-chart', 'pnl-chart-tip', function(i) {
    if (i < 0 || i >= chartData.length) return '';
    var point = chartData[i];
    if (!point) return '';
    return '<b>' + point.label + '</b><br>Value: ' + (point.value < 0 ? '-Rs. ' : 'Rs. ') + Math.abs(point.value).toFixed(2);
  }, chartData.length);
}

function printPnlReport() {
  var month = document.getElementById('pnl-month').value || new Date().toISOString().slice(0, 7);
  printHtmlDocument(buildPnlReportHtml(collectPnlData(month)), 'P&L - ' + month);
}

function exportGstrCsv() {
  var data = collectGstrData(document.getElementById('gstr-month').value || new Date().toISOString().slice(0, 7));
  var lines = [
    ['Bill No', 'Date', 'Customer', 'GSTIN / Type', 'Taxable', 'GST', 'Total'].join(',')
  ];
  data.bills.forEach(function(b) {
    lines.push([
      csvCell(b.billNo),
      csvCell(b.date),
      csvCell((b.customer && b.customer.name) || 'Walk-in'),
      csvCell((b.customer && b.customer.gstin) || 'B2C'),
      (parseFloat(b.sub) || 0).toFixed(2),
      (parseFloat(b.gst) || 0).toFixed(2),
      (parseFloat(b.total) || 0).toFixed(2)
    ].join(','));
  });
  return saveReportTextFile({
    defaultPath: 'gstr-register-' + data.month + '.csv',
    content: lines.join('\r\n')
  });
}

function exportHsnCsv() {
  var data = collectGstrData(document.getElementById('gstr-month').value || new Date().toISOString().slice(0, 7));
  var lines = [
    ['HSN', 'Description', 'Rate', 'Quantity', 'Taxable', 'CGST', 'SGST', 'Total GST'].join(',')
  ];
  data.hsnKeys.forEach(function(hsn) {
    var row = data.hsnMap[hsn];
    lines.push([
      csvCell(hsn),
      csvCell(row.desc),
      csvCell(row.rate + '%'),
      (parseFloat(row.qty) || 0).toFixed(2),
      row.taxable.toFixed(2),
      (row.gst / 2).toFixed(2),
      (row.gst / 2).toFixed(2),
      row.gst.toFixed(2)
    ].join(','));
  });
  return saveReportTextFile({
    defaultPath: 'gstr-hsn-summary-' + data.month + '.csv',
    content: lines.join('\r\n')
  });
}

function saveGstrPdf() {
  var data = collectGstrData(document.getElementById('gstr-month').value || new Date().toISOString().slice(0, 7));
  return saveReportPdf({
    defaultPath: 'gstr-summary-' + data.month + '.pdf',
    html: buildGstrReportHtml(data)
  });
}

function exportPnlCsv() {
  var data = collectPnlData(document.getElementById('pnl-month').value || new Date().toISOString().slice(0, 7));
  var lines = [
    ['Metric', 'Amount'].join(','),
    ['Revenue (Taxable Sales)', data.sales.toFixed(2)].join(','),
    ['Cost of Goods Sold', data.cogsTracked.toFixed(2)].join(','),
    ['Gross Profit', data.gross.toFixed(2)].join(','),
    ['Operating Expenses', data.expenseTotal.toFixed(2)].join(','),
    ['Inventory Expenses', data.inventoryExp.toFixed(2)].join(','),
    [data.isLoss ? 'Net Loss' : 'Net Profit', data.net.toFixed(2)].join(','),
    ['Margin %', data.margin.toFixed(2)].join(',')
  ];
  lines.push('');
  lines.push(['Expense Category', 'Amount'].join(','));
  Object.keys(data.catTotals).sort(function(a, b) { return data.catTotals[b] - data.catTotals[a]; }).forEach(function(cat) {
    lines.push([csvCell(expCategoryLabel(cat)), data.catTotals[cat].toFixed(2)].join(','));
  });
  return saveReportTextFile({
    defaultPath: 'profit-loss-' + data.month + '.csv',
    content: lines.join('\r\n')
  });
}

function savePnlPdf() {
  var data = collectPnlData(document.getElementById('pnl-month').value || new Date().toISOString().slice(0, 7));
  return saveReportPdf({
    defaultPath: 'profit-loss-' + data.month + '.pdf',
    html: buildPnlReportHtml(data)
  });
}

function paymentModeLabel(mode) {
  var value = String(mode || '').trim().toLowerCase();
  if (value === 'cash') return 'Cash';
  if (value === 'upi') return 'UPI';
  if (value === 'card') return 'Card';
  if (value === 'credit') return 'Credit';
  if (value === 'bank' || value === 'neft' || value === 'rtgs' || value === 'imps' || value === 'cheque' || value === 'check') return 'Bank';
  return value ? value.toUpperCase() : 'Cash';
}

function gstStateCode(gstin) {
  var cleaned = String(gstin || '').toUpperCase().replace(/\s+/g, '');
  var match = cleaned.match(/^(\d{2})[A-Z0-9]{13}$/);
  return match ? match[1] : '';
}

function isInterStateSaleBill(bill, shopStateCode) {
  if (!shopStateCode) return false;
  var customerGstin = bill && bill.customer ? bill.customer.gstin : '';
  var customerStateCode = gstStateCode(customerGstin);
  if (!customerStateCode) return false;
  return customerStateCode !== shopStateCode;
}

function collectSalesRegisterRows(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var settings = DB.settings ? DB.settings() : {};
  var shopStateCode = gstStateCode(settings.gstin);
  return DB.bills().filter(function(bill) {
    return String(bill.date || '').slice(0, 7) === targetMonth;
  }).map(function(bill) {
    var total = parseFloat(bill.total) || 0;
    var gst = parseFloat(bill.gst) || 0;
    var taxable = parseFloat(bill.sub);
    if (!Number.isFinite(taxable)) taxable = Math.max(0, total - gst);
    var interState = isInterStateSaleBill(bill, shopStateCode);
    var partyName = String((bill.customer && bill.customer.name) || '').trim();
    if (!partyName || partyName.toLowerCase() === 'walk-in customer') partyName = 'Cash Sale';
    return {
      date: String(bill.date || '').slice(0, 10),
      invoiceNo: String(bill.billNo || bill.id || ''),
      partyName: partyName,
      gstin: String((bill.customer && bill.customer.gstin) || '').trim(),
      taxableValue: taxable,
      cgst: interState ? 0 : (gst / 2),
      sgst: interState ? 0 : (gst / 2),
      igst: interState ? gst : 0,
      totalBill: total,
      paymentMode: paymentModeLabel(bill.paymode)
    };
  }).sort(function(a, b) {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return String(a.invoiceNo).localeCompare(String(b.invoiceNo));
  });
}

function isSupplierPurchaseForRegister(purchase) {
  if (!purchase || typeof purchase !== 'object') return false;
  var source = String(purchase.source || '').toLowerCase();
  if (source === 'suppliers') return true;
  return String(purchase.item || '').toLowerCase() === 'supplier bill';
}

function collectPurchaseRegisterRows(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var supplierMap = {};
  DB.suppliers().forEach(function(supplier) {
    supplierMap[String(supplier.id)] = supplier;
  });
  return DB.purchases().filter(function(purchase) {
    return isSupplierPurchaseForRegister(purchase) && String(purchase.date || '').slice(0, 7) === targetMonth;
  }).map(function(purchase) {
    var total = parseFloat(purchase.total) || 0;
    var taxable = parseFloat(purchase.taxable);
    var inputGst = parseFloat(purchase.gstAmt);
    if (!Number.isFinite(taxable)) taxable = total;
    if (!Number.isFinite(inputGst)) inputGst = parseFloat(purchase.gst) || Math.max(0, total - taxable);
    if (taxable <= 0 && total > 0 && inputGst > 0) taxable = Math.max(0, total - inputGst);
    var supplier = supplierMap[String(purchase.supplierId)] || null;
    return {
      date: String(purchase.date || '').slice(0, 10),
      billNo: String(purchase.invoiceNo || ('PUR-' + purchase.id)),
      supplierName: String(purchase.supplierName || (supplier && supplier.name) || 'Supplier'),
      supplierGstin: String((supplier && supplier.gstin) || '').trim(),
      purchaseValue: taxable,
      inputGst: inputGst,
      totalPaid: parseFloat(purchase.paid) || 0
    };
  }).sort(function(a, b) {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return String(a.billNo).localeCompare(String(b.billNo));
  });
}

function collectExpenseRegisterRows(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  return DB.expenses().filter(function(expense) {
    return String(expense.date || '').slice(0, 7) === targetMonth;
  }).map(function(expense) {
    return {
      date: String(expense.date || '').slice(0, 10),
      expenseHead: expCategoryLabel(expense.category),
      description: String(expense.note || expense.title || ''),
      amount: parseFloat(expense.amount) || 0,
      paidVia: paymentModeLabel(expense.mode)
    };
  }).sort(function(a, b) {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return String(a.expenseHead).localeCompare(String(b.expenseHead));
  });
}

function collectPaymentReceiptSummaryRows(month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  var rows = [];
  var supplierMap = {};
  var staffMap = {};
  var custMap = customerMapById();
  DB.suppliers().forEach(function(supplier) { supplierMap[String(supplier.id)] = supplier; });
  DB.staff().forEach(function(staff) { staffMap[String(staff.id)] = staff; });

  DB.bills().forEach(function(bill) {
    if (String(bill.date || '').slice(0, 7) !== targetMonth) return;
    var total = parseFloat(bill.total) || 0;
    if (total <= 0) return;
    var mode = String(bill.paymode || '').toLowerCase();
    if (mode === 'credit' || bill.transferToDebtor) return;
    var customerName = String((bill.customer && bill.customer.name) || '').trim() || 'Walk-in Customer';
    rows.push({
      date: String(bill.date || '').slice(0, 10),
      particulars: 'Sales Invoice #' + (bill.billNo || bill.id || '-') + ' - ' + customerName,
      type: 'Receipt',
      mode: paymentModeLabel(bill.paymode),
      amount: total
    });
  });

  DB.entries().forEach(function(entry) {
    if (String(entry.date || '').slice(0, 7) !== targetMonth) return;
    if (String(entry.type || '').toLowerCase() !== 'debit') return;
    var amount = parseFloat(entry.amount) || 0;
    if (amount <= 0) return;
    var customer = custMap[entry.custId] || null;
    if (customer && customer.kind === 'creditor') return;
    var customerName = customer && customer.name ? customer.name : ('Customer #' + entry.custId);
    rows.push({
      date: String(entry.date || '').slice(0, 10),
      particulars: 'Khata payment from ' + customerName + (entry.desc ? (' - ' + entry.desc) : ''),
      type: 'Receipt',
      mode: 'Khata',
      amount: amount
    });
  });

  DB.expenses().forEach(function(expense) {
    if (String(expense.date || '').slice(0, 7) !== targetMonth) return;
    var amount = parseFloat(expense.amount) || 0;
    if (amount <= 0) return;
    rows.push({
      date: String(expense.date || '').slice(0, 10),
      particulars: 'Expense - ' + expCategoryLabel(expense.category) + (expense.title ? (' (' + expense.title + ')') : ''),
      type: 'Payment',
      mode: paymentModeLabel(expense.mode),
      amount: amount
    });
  });

  DB.purchases().forEach(function(purchase) {
    if (!isSupplierPurchaseForRegister(purchase)) return;
    if (String(purchase.date || '').slice(0, 7) !== targetMonth) return;
    var paid = parseFloat(purchase.paid) || 0;
    if (paid <= 0) return;
    rows.push({
      date: String(purchase.date || '').slice(0, 10),
      particulars: 'Purchase Bill ' + (purchase.invoiceNo || ('PUR-' + purchase.id)) + ' - ' + (purchase.supplierName || 'Supplier'),
      type: 'Payment',
      mode: 'Cash/Bank',
      amount: paid
    });
  });

  (DB.get('sup-payments') || []).forEach(function(payment) {
    if (String(payment.date || '').slice(0, 7) !== targetMonth) return;
    var amount = parseFloat(payment.amount) || 0;
    if (amount <= 0) return;
    var supplier = supplierMap[String(payment.supplierId)] || null;
    rows.push({
      date: String(payment.date || '').slice(0, 10),
      particulars: 'Supplier Payment - ' + (supplier && supplier.name ? supplier.name : ('Supplier #' + payment.supplierId)) + (payment.note ? (' - ' + payment.note) : ''),
      type: 'Payment',
      mode: paymentModeLabel(payment.mode),
      amount: amount
    });
  });

  (DB.get('staff-advances') || []).forEach(function(advance) {
    if (String(advance.date || '').slice(0, 7) !== targetMonth) return;
    var amount = parseFloat(advance.amount) || 0;
    if (amount <= 0) return;
    var staff = staffMap[String(advance.staffId)] || null;
    rows.push({
      date: String(advance.date || '').slice(0, 10),
      particulars: 'Staff Advance - ' + (staff && staff.name ? staff.name : ('Staff #' + advance.staffId)) + (advance.note ? (' - ' + advance.note) : ''),
      type: 'Payment',
      mode: 'Cash',
      amount: amount
    });
  });

  rows.sort(function(a, b) {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    return String(a.particulars).localeCompare(String(b.particulars));
  });
  return rows;
}

var __registerHubState = { month: '', type: '', year: '' };
var __registerShareSelection = {};

function registerTypeList() {
  return ['sales', 'purchase', 'expense', 'payrec'];
}

function getRegisterHubState() {
  if (!__registerHubState.month) __registerHubState.month = new Date().toISOString().slice(0, 7);
  if (!__registerHubState.year) __registerHubState.year = String(__registerHubState.month).slice(0, 4);
  return __registerHubState;
}

function collectRegisterMonths() {
  var months = []
    .concat(collectAllBillMonths())
    .concat(collectAllPurchaseMonths())
    .concat(collectAllExpenseMonths())
    .concat(DB.entries().map(function(entry) { return String(entry.date || '').slice(0, 7); }))
    .concat((DB.get('sup-payments') || []).map(function(payment) { return String(payment.date || '').slice(0, 7); }))
    .concat((DB.get('staff-advances') || []).map(function(advance) { return String(advance.date || '').slice(0, 7); }))
    .filter(Boolean);
  months.push(new Date().toISOString().slice(0, 7));
  return Array.from(new Set(months)).sort().reverse();
}

function collectRegisterYears(months) {
  var list = (months || []).map(function(monthKey) { return String(monthKey || '').slice(0, 4); }).filter(Boolean);
  list.push(String(new Date().getFullYear()));
  return Array.from(new Set(list)).sort().reverse();
}

function getRegisterMonthsForYear(year) {
  var targetYear = String(year || '');
  return collectRegisterMonths().filter(function(monthKey) {
    return String(monthKey).slice(0, 4) === targetYear;
  });
}

function registerTypeLabel(type) {
  if (type === 'sales') return 'Sales Register';
  if (type === 'purchase') return 'Purchase Register';
  if (type === 'expense') return 'Expense Register';
  if (type === 'payrec') return 'Payment / Receipt Summary';
  return 'Register';
}

function registerTypeIcon(type) {
  if (type === 'sales') return 'SR';
  if (type === 'purchase') return 'PR';
  if (type === 'expense') return 'ER';
  if (type === 'payrec') return 'PS';
  return 'RG';
}

function registerSortOrder(type) {
  var types = registerTypeList();
  var idx = types.indexOf(type);
  return idx < 0 ? 999 : idx;
}

function registerShareKey(month, type) {
  return String(month || '') + '|' + String(type || '');
}

function isRegisterSelected(month, type) {
  return !!__registerShareSelection[registerShareKey(month, type)];
}

function setRegisterSelected(month, type, selected) {
  var key = registerShareKey(month, type);
  if (selected) __registerShareSelection[key] = true;
  else delete __registerShareSelection[key];
}

function registerMonthSelectionState(month) {
  var types = registerTypeList();
  var selectedCount = types.filter(function(type) { return isRegisterSelected(month, type); }).length;
  return {
    total: types.length,
    selected: selectedCount,
    all: selectedCount === types.length,
    partial: selectedCount > 0 && selectedCount < types.length
  };
}

function syncRegisterMonthCheckboxes(rootEl) {
  var root = rootEl || document;
  var checks = root.querySelectorAll('.reg-month-check[data-month]');
  checks.forEach(function(el) {
    var state = registerMonthSelectionState(el.getAttribute('data-month'));
    el.checked = state.all;
    el.indeterminate = state.partial;
  });
}

function toggleRegisterShare(month, type, checked) {
  setRegisterSelected(month, type, !!checked);
  renderRegistersHub(false);
  if (document.getElementById('reg-share-overlay')) renderRegisterShareModalBody();
}

function toggleRegisterMonthSelection(month, checked) {
  registerTypeList().forEach(function(type) {
    setRegisterSelected(month, type, !!checked);
  });
  renderRegistersHub(false);
  if (document.getElementById('reg-share-overlay')) renderRegisterShareModalBody();
}

function onRegisterYearChange(year) {
  var state = getRegisterHubState();
  state.year = String(year || '');
  state.month = '';
  state.type = '';
  renderRegistersHub(false);
  if (document.getElementById('reg-share-overlay')) renderRegisterShareModalBody();
}

function collectRegisterMeta(type, month) {
  var targetMonth = month || new Date().toISOString().slice(0, 7);
  if (type === 'sales') {
    var salesRows = collectSalesRegisterRows(targetMonth);
    var totalsSales = salesRows.reduce(function(acc, row) {
      acc.taxable += row.taxableValue || 0;
      acc.cgst += row.cgst || 0;
      acc.sgst += row.sgst || 0;
      acc.igst += row.igst || 0;
      acc.total += row.totalBill || 0;
      return acc;
    }, { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 });
    return {
      type: type,
      month: targetMonth,
      title: registerTypeLabel(type),
      headers: ['Date', 'Invoice No', 'Customer Name', 'GSTIN', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Bill', 'Payment Mode'],
      rows: salesRows.map(function(row) { return [row.date, row.invoiceNo, row.partyName, row.gstin, (row.taxableValue || 0).toFixed(2), (row.cgst || 0).toFixed(2), (row.sgst || 0).toFixed(2), (row.igst || 0).toFixed(2), (row.totalBill || 0).toFixed(2), row.paymentMode]; }),
      footerRows: [['Totals', '', '', '', totalsSales.taxable.toFixed(2), totalsSales.cgst.toFixed(2), totalsSales.sgst.toFixed(2), totalsSales.igst.toFixed(2), totalsSales.total.toFixed(2), '']],
      emptyText: 'NO SALES ENTRIES FOR THIS MONTH',
      metric: { label: 'Invoices', value: String(salesRows.length) }
    };
  }
  if (type === 'purchase') {
    var purchaseRows = collectPurchaseRegisterRows(targetMonth);
    var totalsPurchase = purchaseRows.reduce(function(acc, row) {
      acc.purchase += row.purchaseValue || 0;
      acc.gst += row.inputGst || 0;
      acc.paid += row.totalPaid || 0;
      return acc;
    }, { purchase: 0, gst: 0, paid: 0 });
    return {
      type: type,
      month: targetMonth,
      title: registerTypeLabel(type),
      headers: ['Date', 'Bill No', 'Supplier Name', 'Supplier GSTIN', 'Purchase Value', 'Input GST', 'Total Paid'],
      rows: purchaseRows.map(function(row) { return [row.date, row.billNo, row.supplierName, row.supplierGstin, (row.purchaseValue || 0).toFixed(2), (row.inputGst || 0).toFixed(2), (row.totalPaid || 0).toFixed(2)]; }),
      footerRows: [['Totals', '', '', '', totalsPurchase.purchase.toFixed(2), totalsPurchase.gst.toFixed(2), totalsPurchase.paid.toFixed(2)]],
      emptyText: 'NO PURCHASE ENTRIES FOR THIS MONTH',
      metric: { label: 'Bills', value: String(purchaseRows.length) }
    };
  }
  if (type === 'expense') {
    var expenseRows = collectExpenseRegisterRows(targetMonth);
    var totalExpense = expenseRows.reduce(function(sum, row) { return sum + (row.amount || 0); }, 0);
    return {
      type: type,
      month: targetMonth,
      title: registerTypeLabel(type),
      headers: ['Date', 'Expense Head', 'Description', 'Amount', 'Paid Via'],
      rows: expenseRows.map(function(row) { return [row.date, row.expenseHead, row.description, (row.amount || 0).toFixed(2), row.paidVia]; }),
      footerRows: [['Totals', '', '', totalExpense.toFixed(2), '']],
      emptyText: 'NO EXPENSE ENTRIES FOR THIS MONTH',
      metric: { label: 'Entries', value: String(expenseRows.length) }
    };
  }
  var summaryRows = collectPaymentReceiptSummaryRows(targetMonth);
  var receipts = summaryRows.filter(function(row) { return row.type === 'Receipt'; }).reduce(function(sum, row) { return sum + (row.amount || 0); }, 0);
  var payments = summaryRows.filter(function(row) { return row.type === 'Payment'; }).reduce(function(sum, row) { return sum + (row.amount || 0); }, 0);
  return {
    type: 'payrec',
    month: targetMonth,
    title: registerTypeLabel('payrec'),
    headers: ['Date', 'Particulars', 'Type', 'Mode', 'Amount'],
    rows: summaryRows.map(function(row) { return [row.date, row.particulars, row.type, row.mode, (row.amount || 0).toFixed(2)]; }),
    footerRows: [['Receipts', '', '', '', receipts.toFixed(2)], ['Payments', '', '', '', payments.toFixed(2)], ['Net', '', '', '', (receipts - payments).toFixed(2)]],
    emptyText: 'NO PAYMENT OR RECEIPT ENTRIES FOR THIS MONTH',
    metric: { label: 'Records', value: String(summaryRows.length) }
  };
}

function setRegisterHubSummary(year, monthCount, registerCount, selectedCount) {
  var yearEl = document.getElementById('reg-active-year');
  var monthEl = document.getElementById('reg-month-count');
  var tabEl = document.getElementById('reg-tab-count');
  var selectedEl = document.getElementById('reg-selected-count');
  if (yearEl) yearEl.textContent = year || '--';
  if (monthEl) monthEl.textContent = String(monthCount || 0);
  if (tabEl) tabEl.textContent = String(registerCount || 0);
  if (selectedEl) selectedEl.textContent = String(selectedCount || 0);
}

function registerMonthTitle(prefix) {
  try {
    return new Date(prefix + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long' }).toUpperCase();
  } catch (e) {
    return String(prefix || '');
  }
}

function handleRegisterTileKey(ev, month, type) {
  if (!ev) return;
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  ev.preventDefault();
  openRegisterFromHub(month, type);
}

function renderRegistersHub(forceRefresh) {
  var gridEl = document.getElementById('reg-month-grid');
  if (!gridEl) return;
  var yearEl = document.getElementById('reg-year-filter');
  var state = getRegisterHubState();
  var allMonths = collectRegisterMonths();
  var years = collectRegisterYears(allMonths);
  if (forceRefresh) state.type = '';
  if (!state.year || years.indexOf(String(state.year)) < 0) {
    state.year = years[0] || String(new Date().getFullYear());
  }
  if (yearEl) {
    yearEl.innerHTML = years.map(function(yearValue) {
      var sel = String(yearValue) === String(state.year) ? ' selected' : '';
      return '<option value="' + ehtml(yearValue) + '"' + sel + '>' + ehtml(yearValue) + '</option>';
    }).join('');
  }

  var months = allMonths.filter(function(monthKey) { return String(monthKey).slice(0, 4) === String(state.year); });
  var types = registerTypeList();
  var selectedCount = getSelectedRegisterTargets(state.year).length;
  setRegisterHubSummary(state.year, months.length, months.length * types.length, selectedCount);
  if (!months.length) {
    state.month = '';
    state.type = '';
    gridEl.innerHTML = '<div class="dempty reg-empty">NO REGISTER DATA AVAILABLE FOR THE SELECTED YEAR</div>';
    return;
  }
  if (months.indexOf(state.month) < 0) state.month = months[0];

  gridEl.innerHTML = months.map(function(monthKey) {
    var monthState = registerMonthSelectionState(monthKey);
    var tabs = types.map(function(type) {
      var meta = collectRegisterMeta(type, monthKey);
      var selected = isRegisterSelected(monthKey, type);
      var metricLabel = meta.metric && meta.metric.label ? meta.metric.label : 'Rows';
      var metricValue = meta.metric && meta.metric.value != null ? String(meta.metric.value) : String(meta.rows.length);
      return '<div class="reg-tile' + (selected ? ' is-selected' : '') + '" role="button" tabindex="0" onclick="openRegisterFromHub(\'' + monthKey + '\',\'' + type + '\')" onkeydown="handleRegisterTileKey(event,\'' + monthKey + '\',\'' + type + '\')">' +
        '<div class="reg-tile-top"><span class="reg-tile-code">' + ehtml(registerTypeIcon(type)) + '</span><button type="button" class="reg-tile-check' + (selected ? ' is-selected' : '') + '" onclick="event.stopPropagation();toggleRegisterShare(\'' + monthKey + '\',\'' + type + '\',' + (!selected) + ')">' + (selected ? 'Selected' : 'Select') + '</button></div>' +
        '<div class="reg-tile-title">' + ehtml(registerTypeLabel(type)) + '</div>' +
        '<div class="reg-tile-metric">' + ehtml(metricLabel) + '</div>' +
        '<div class="reg-tile-value">' + ehtml(metricValue) + '</div>' +
        '<div class="reg-tile-foot"><span>' + ehtml(monthFullLabel(monthKey)) + '</span><span>Open</span></div>' +
      '</div>';
    }).join('');
    return '<section class="reg-month-card">' +
      '<div class="reg-month-head">' +
        '<div class="reg-month-side"><button class="btn btn-s btn-sm reg-month-select' + (monthState.all ? ' is-active' : '') + '" onclick="toggleRegisterMonthSelection(\'' + monthKey + '\',' + (!monthState.all) + ')">' + (monthState.all ? 'Clear Selection' : 'Select All') + '</button></div>' +
        '<div class="reg-month-center"><div class="reg-month-kicker">Monthly Registers</div><div class="reg-month-title">' + ehtml(registerMonthTitle(monthKey)) + '</div><div class="reg-month-caption">' + ehtml(String(state.year)) + '</div></div>' +
        '<div class="reg-month-side reg-month-side-end"><div class="reg-month-code">' + ehtml(monthKey) + '</div></div>' +
      '</div>' +
      '<div class="reg-tab-grid">' + tabs + '</div>' +
    '</section>';
  }).join('');
}

function getSelectedRegisterTargets(year) {
  var yearMonths = {};
  getRegisterMonthsForYear(year).forEach(function(monthKey) { yearMonths[monthKey] = true; });
  return Object.keys(__registerShareSelection).map(function(key) {
    var split = key.split('|');
    return { month: split[0], type: split[1] };
  }).filter(function(target) {
    return !!yearMonths[target.month] && registerTypeList().indexOf(target.type) >= 0;
  }).sort(function(a, b) {
    if (a.month !== b.month) return a.month < b.month ? 1 : -1;
    return registerSortOrder(a.type) - registerSortOrder(b.type);
  });
}

function renderRegisterShareModalBody() {
  var bodyEl = document.getElementById('reg-share-body');
  if (!bodyEl) return;
  var state = getRegisterHubState();
  var months = getRegisterMonthsForYear(state.year);
  if (!months.length) {
    bodyEl.innerHTML = '<div class="dempty reg-empty">NO REGISTER DATA AVAILABLE FOR THE SELECTED YEAR</div>';
    var countEmpty = document.getElementById('reg-share-selected-count');
    if (countEmpty) countEmpty.textContent = '0 selected';
    return;
  }
  bodyEl.innerHTML = months.map(function(monthKey) {
    var monthState = registerMonthSelectionState(monthKey);
    var types = registerTypeList().map(function(type) {
      var checked = isRegisterSelected(monthKey, type) ? ' checked' : '';
      return '<label class="reg-check reg-share-item">' +
        '<input type="checkbox" onchange="toggleRegisterShare(\'' + monthKey + '\',\'' + type + '\',this.checked)"' + checked + '>' +
        '<span>' + ehtml(registerTypeLabel(type)) + '</span>' +
      '</label>';
    }).join('');
    return '<div class="reg-share-month">' +
      '<div class="reg-share-month-head">' +
      '<label class="reg-check"><input type="checkbox" class="reg-month-check" data-month="' + ehtml(monthKey) + '" onchange="toggleRegisterMonthSelection(\'' + monthKey + '\',this.checked)"' + (monthState.all ? ' checked' : '') + '><span>' + ehtml(monthFullLabel(monthKey)) + '</span></label>' +
      '<div class="reg-month-code">' + ehtml(monthKey) + '</div>' +
      '</div>' +
      '<div class="reg-share-items">' + types + '</div>' +
      '</div>';
  }).join('');
  syncRegisterMonthCheckboxes(document.getElementById('reg-share-overlay'));
  var selectedCount = getSelectedRegisterTargets(state.year).length;
  var countEl = document.getElementById('reg-share-selected-count');
  if (countEl) countEl.textContent = String(selectedCount) + ' selected';
}

function openRegisterShareModal() {
  closeRegisterShareModal();
  var overlay = document.createElement('div');
  overlay.id = 'reg-share-overlay';
  overlay.className = 'reg-modal-overlay';
  overlay.innerHTML = '<div class="reg-share-card">' +
    '<div class="reg-pop-head">' +
      '<div><div class="reg-pop-title">Share Registers</div><div class="chart-sub">Select registers to export as a polished annual .xlsx workbook for year ' + ehtml(getRegisterHubState().year) + '.</div></div>' +
      '<button class="reg-pop-close" onclick="closeRegisterShareModal()" aria-label="Close">X</button>' +
    '</div>' +
    '<div id="reg-share-body" class="reg-share-body"></div>' +
    '<div class="reg-share-foot"><div class="reg-share-count" id="reg-share-selected-count">0 selected</div><div style="display:flex;gap:8px;align-items:center;"><button class="btn btn-s" onclick="closeRegisterShareModal()">Cancel</button><button class="btn btn-p" onclick="shareSelectedRegisters()">Export</button><button class="btn btn-wa" onclick="shareSelectedRegistersWhatsApp()" title="Open WhatsApp" aria-label="Open WhatsApp">💬</button></div></div>' +
  '</div>';
  overlay.addEventListener('click', function(ev) {
    if (ev.target === overlay) closeRegisterShareModal();
  });
  document.body.appendChild(overlay);
  renderRegisterShareModalBody();
}

function closeRegisterShareModal() {
  var overlay = document.getElementById('reg-share-overlay');
  if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
}

function shareSelectedRegisters() {
  var state = getRegisterHubState();
  var targets = getSelectedRegisterTargets(state.year);
  if (!targets.length) {
    toast('Select at least one register to share');
    return Promise.resolve({ ok: false, error: 'register-selection-missing' });
  }
  return saveRegisterWorkbookFile(buildAnnualRegisterWorkbookPayload(targets, state.year)).then(function(result) {
    if (result && result.ok) closeRegisterShareModal();
    return result;
  });
}

function shareSelectedRegistersWhatsApp() {
  var state = getRegisterHubState();
  var targets = getSelectedRegisterTargets(state.year);
  if (!targets.length) {
    toast('Select at least one register to share');
    return Promise.resolve({ ok: false, error: 'register-selection-missing' });
  }
  return shareSelectedRegisters().then(function(result) {
    if (!result || !result.ok) return result;
    var monthCount = Array.from(new Set(targets.map(function(target) { return target.month; }))).length;
    var msg = [
      '*VyapaarOS Register Share*',
      'Annual register workbook for year ' + String(state.year || '') + ' has been exported.',
      'Selected registers: ' + String(targets.length),
      'Months covered: ' + String(monthCount),
      'Saved file: ' + String(result.filePath || 'Workbook exported successfully'),
      'Please attach the saved .xlsx file in this chat.'
    ].join('\n');
    var url = 'https://wa.me/?text=' + encodeURIComponent(msg);
    if (window.appBridge && typeof window.appBridge.openExternal === 'function') {
      return window.appBridge.openExternal(url).then(function(openResult) {
        if (!openResult || !openResult.ok) {
          toast('Could not open WhatsApp');
          return result;
        }
        return result;
      }).catch(function() {
        toast('Could not open WhatsApp');
        return result;
      });
    }
    window.open(url, '_blank');
    return result;
  });
}

function selectRegisterHub(month, type) {
  openRegisterFromHub(month, type);
}

function openRegisterFromHub(month, type) {
  var state = getRegisterHubState();
  state.month = month || state.month;
  state.type = type || state.type;
  openRegisterModal(state.type, state.month);
}

function exportActiveRegisterHub() {
  var state = getRegisterHubState();
  if (!state.month || !state.type) {
    toast('Open a register before exporting');
    return Promise.resolve({ ok: false, error: 'register-selection-missing' });
  }
  return exportRegisterCsv(state.type, state.month);
}

function monthFullLabel(prefix) {
  try {
    var dt = new Date(prefix + '-01T00:00:00');
    var name = dt.toLocaleDateString('en-IN', { month: 'long' }).toUpperCase();
    return name + ' ' + dt.getFullYear();
  } catch (e) { return prefix; }
}

function monthTitleLabel(prefix) {
  try {
    return new Date(prefix + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  } catch (e) { return prefix; }
}

function registerMonthSheetLabel(prefix) {
  try {
    var parts = new Date(prefix + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).split(' ');
    return (parts[0] || String(prefix || '')).replace(/[^\w]+/g, '_') + '_' + (parts[1] || '');
  } catch (e) {
    return String(prefix || 'Sheet').replace(/[^\w]+/g, '_');
  }
}

function buildRegisterWorkbookSection(type, month) {
  var selectedMonth = month || new Date().toISOString().slice(0, 7);
  if (type === 'sales') {
    var salesRows = collectSalesRegisterRows(selectedMonth);
    var salesTotals = salesRows.reduce(function(acc, row) {
      acc.taxableValue += row.taxableValue || 0;
      acc.cgst += row.cgst || 0;
      acc.sgst += row.sgst || 0;
      acc.igst += row.igst || 0;
      acc.totalBill += row.totalBill || 0;
      return acc;
    }, { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, totalBill: 0 });
    return {
      type: 'sales',
      title: 'Sales Register',
      metricLabel: 'Invoices',
      metricValue: salesRows.length,
      columns: [
        { header: 'Date', key: 'date', kind: 'text' },
        { header: 'Invoice No', key: 'invoiceNo', kind: 'text' },
        { header: 'Customer Name', key: 'partyName', kind: 'text' },
        { header: 'Customer GSTIN', key: 'gstin', kind: 'text' },
        { header: 'Taxable Value', key: 'taxableValue', kind: 'number' },
        { header: 'CGST', key: 'cgst', kind: 'number' },
        { header: 'SGST', key: 'sgst', kind: 'number' },
        { header: 'IGST', key: 'igst', kind: 'number' },
        { header: 'Total Bill', key: 'totalBill', kind: 'number' },
        { header: 'Payment Mode', key: 'paymentMode', kind: 'text' }
      ],
      rows: salesRows,
      footer: {
        date: 'Totals',
        taxableValue: salesTotals.taxableValue,
        cgst: salesTotals.cgst,
        sgst: salesTotals.sgst,
        igst: salesTotals.igst,
        totalBill: salesTotals.totalBill
      },
      emptyText: 'No sales entries for selected month'
    };
  }
  if (type === 'purchase') {
    var purchaseRows = collectPurchaseRegisterRows(selectedMonth);
    var purchaseTotals = purchaseRows.reduce(function(acc, row) {
      acc.purchaseValue += row.purchaseValue || 0;
      acc.inputGst += row.inputGst || 0;
      acc.totalPaid += row.totalPaid || 0;
      return acc;
    }, { purchaseValue: 0, inputGst: 0, totalPaid: 0 });
    return {
      type: 'purchase',
      title: 'Purchase Register',
      metricLabel: 'Bills',
      metricValue: purchaseRows.length,
      columns: [
        { header: 'Date', key: 'date', kind: 'text' },
        { header: 'Bill No', key: 'billNo', kind: 'text' },
        { header: 'Supplier Name', key: 'supplierName', kind: 'text' },
        { header: 'Supplier GSTIN', key: 'supplierGstin', kind: 'text' },
        { header: 'Purchase Value', key: 'purchaseValue', kind: 'number' },
        { header: 'Input GST', key: 'inputGst', kind: 'number' },
        { header: 'Total Paid', key: 'totalPaid', kind: 'number' }
      ],
      rows: purchaseRows,
      footer: {
        date: 'Totals',
        purchaseValue: purchaseTotals.purchaseValue,
        inputGst: purchaseTotals.inputGst,
        totalPaid: purchaseTotals.totalPaid
      },
      emptyText: 'No purchase entries for selected month'
    };
  }
  if (type === 'expense') {
    var expenseRows = collectExpenseRegisterRows(selectedMonth);
    var expenseTotal = expenseRows.reduce(function(sum, row) {
      return sum + (row.amount || 0);
    }, 0);
    return {
      type: 'expense',
      title: 'Expenses',
      metricLabel: 'Entries',
      metricValue: expenseRows.length,
      columns: [
        { header: 'Date', key: 'date', kind: 'text' },
        { header: 'Expense Head', key: 'expenseHead', kind: 'text' },
        { header: 'Description', key: 'description', kind: 'text' },
        { header: 'Amount', key: 'amount', kind: 'number' },
        { header: 'Paid Via', key: 'paidVia', kind: 'text' }
      ],
      rows: expenseRows,
      footer: {
        date: 'Totals',
        amount: expenseTotal
      },
      emptyText: 'No expense entries for selected month'
    };
  }
  var payrecRows = collectPaymentReceiptSummaryRows(selectedMonth);
  var receipts = payrecRows.filter(function(row) { return row.type === 'Receipt'; }).reduce(function(sum, row) { return sum + (row.amount || 0); }, 0);
  var payments = payrecRows.filter(function(row) { return row.type === 'Payment'; }).reduce(function(sum, row) { return sum + (row.amount || 0); }, 0);
  return {
    type: 'payrec',
    title: 'Payment / Receipt Summary',
    metricLabel: 'Records',
    metricValue: payrecRows.length,
    columns: [
      { header: 'Date', key: 'date', kind: 'text' },
      { header: 'Particulars', key: 'particulars', kind: 'text' },
      { header: 'Type', key: 'type', kind: 'text' },
      { header: 'Mode', key: 'mode', kind: 'text' },
      { header: 'Amount', key: 'amount', kind: 'number' }
    ],
    rows: payrecRows,
    footerRows: [
      { date: 'Receipts', amount: receipts },
      { date: 'Payments', amount: payments },
      { date: 'Net', amount: receipts - payments }
    ],
    emptyText: 'No payment or receipt entries for selected month'
  };
}

function buildMonthlyCaWorkbookPayload(month) {
  var selectedMonth = month || new Date().toISOString().slice(0, 7);
  var monthLabel = monthTitleLabel(selectedMonth);
  var generatedOn = new Date().toLocaleString('en-IN');
  var salesSection = buildRegisterWorkbookSection('sales', selectedMonth);
  var purchaseSection = buildRegisterWorkbookSection('purchase', selectedMonth);
  var expenseSection = buildRegisterWorkbookSection('expense', selectedMonth);

  return {
    dialogTitle: 'Save CA Workbook',
    defaultPath: 'ca-registers-' + selectedMonth + '.xlsx',
    month: selectedMonth,
    sheets: [
      {
        name: 'Sales_Register',
        title: 'Sales Register - ' + monthLabel,
        subtitle: 'Period: ' + monthLabel + ' | ' + salesSection.metricLabel + ': ' + salesSection.metricValue + ' | Generated: ' + generatedOn,
        columns: salesSection.columns,
        rows: salesSection.rows,
        footer: salesSection.footer,
        emptyText: salesSection.emptyText
      },
      {
        name: 'Purchase_Register',
        title: 'Purchase Register - ' + monthLabel,
        subtitle: 'Period: ' + monthLabel + ' | ' + purchaseSection.metricLabel + ': ' + purchaseSection.metricValue + ' | Generated: ' + generatedOn,
        columns: purchaseSection.columns,
        rows: purchaseSection.rows,
        footer: purchaseSection.footer,
        emptyText: purchaseSection.emptyText
      },
      {
        name: 'Expenses',
        title: 'Expenses - ' + monthLabel,
        subtitle: 'Period: ' + monthLabel + ' | ' + expenseSection.metricLabel + ': ' + expenseSection.metricValue + ' | Generated: ' + generatedOn,
        columns: expenseSection.columns,
        rows: expenseSection.rows,
        footer: expenseSection.footer,
        emptyText: expenseSection.emptyText
      }
    ]
  };
}

function buildAnnualRegisterWorkbookPayload(targets, year) {
  var targetYear = String(year || new Date().getFullYear());
  var generatedOn = new Date().toLocaleString('en-IN');
  var monthGroups = {};
  (targets || []).forEach(function(target) {
    if (!target || !target.month || !target.type) return;
    if (!monthGroups[target.month]) monthGroups[target.month] = [];
    monthGroups[target.month].push(target.type);
  });

  var monthKeys = Object.keys(monthGroups).sort(function(a, b) { return a.localeCompare(b); });
  return {
    dialogTitle: 'Save Annual Register Workbook',
    defaultPath: 'annual-register-summary-' + targetYear + '.xlsx',
    year: targetYear,
    sheets: monthKeys.map(function(monthKey) {
      var uniqueTypes = monthGroups[monthKey].filter(function(type, index, arr) {
        return arr.indexOf(type) === index;
      }).sort(function(a, b) {
        return registerSortOrder(a) - registerSortOrder(b);
      });
      var sections = uniqueTypes.map(function(type) {
        var section = buildRegisterWorkbookSection(type, monthKey);
        section.subtitle = 'Period: ' + monthTitleLabel(monthKey) + ' | ' + section.metricLabel + ': ' + section.metricValue;
        return section;
      });
      return {
        name: registerMonthSheetLabel(monthKey),
        title: 'Annual Register Summary - ' + targetYear,
        subtitle: 'Month: ' + monthTitleLabel(monthKey) + ' | Selected Registers: ' + sections.length + ' | Generated: ' + generatedOn,
        sections: sections,
        emptyText: 'No register data available for selected month'
      };
    })
  };
}

function openRegisterModal(type, month) {
  closeRegModal();
  var meta = collectRegisterMeta(type, month);
  if (!meta || !meta.type) return;
  var title = meta.title + ' - ' + monthFullLabel(meta.month);
  var registerWorkbookType = meta.type === 'sales' || meta.type === 'purchase' || meta.type === 'expense';
  var exportButtonLabel = registerWorkbookType ? 'Export .xlsx' : 'Export';
  var exportCaption = registerWorkbookType ? 'Review details and export the CA workbook for this month.' : 'Review details and export this register.';
  var head = '<tr>' + meta.headers.map(function(text) { return '<th>' + ehtml(text) + '</th>'; }).join('') + '</tr>';
  var body = meta.rows.length
    ? meta.rows.map(function(row) { return '<tr>' + row.map(function(col) { return '<td>' + ehtml(col) + '</td>'; }).join('') + '</tr>'; }).join('')
    : '<tr><td colspan="' + meta.headers.length + '" class="dempty">' + ehtml(meta.emptyText) + '</td></tr>';
  var foot = (meta.footerRows && meta.footerRows.length)
    ? meta.footerRows.map(function(row) { return '<tr class="carried">' + row.map(function(col) { return '<td>' + ehtml(col) + '</td>'; }).join('') + '</tr>'; }).join('')
    : '';

  var modal = document.createElement('div');
  modal.id = 'reg-modal-overlay';
  modal.className = 'reg-modal-overlay';
  modal.innerHTML = '<div class="reg-pop-card">' +
    '<div class="reg-pop-head">' +
      '<div><div class="reg-pop-title">' + ehtml(title) + '</div><div class="chart-sub">' + ehtml(exportCaption) + '</div></div>' +
      '<div class="reg-pop-actions">' +
        '<button class="btn btn-s btn-sm" onclick="exportRegisterCsv(\'' + meta.type + '\',\'' + meta.month + '\')">' + ehtml(exportButtonLabel) + '</button>' +
        '<button class="reg-pop-close" onclick="closeRegModal()" aria-label="Close">X</button>' +
      '</div>' +
    '</div>' +
    '<div class="tb-wrap reg-pop-table-wrap"><table class="dtb"><thead>' + head + '</thead><tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table></div>' +
  '</div>';
  modal.addEventListener('click', function(ev) {
    if (ev.target === modal) closeRegModal();
  });
  document.body.appendChild(modal);
}

function closeRegModal() {
  var modal = document.getElementById('reg-modal-overlay');
  if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
}

function exportRegisterCsv(type, month) {
  var selectedMonth = month || new Date().toISOString().slice(0, 7);
  if (type === 'sales' || type === 'purchase' || type === 'expense') {
    return saveRegisterWorkbookFile(buildMonthlyCaWorkbookPayload(selectedMonth));
  }
  var theme = activeThemeMode();
  var exportOptions = {
    theme: theme,
    subtitle: 'Period: ' + monthFullLabel(selectedMonth)
  };
  var rows = [];
  var headers = [];
  var title = '';
  if (type === 'sales') {
    rows = collectSalesRegisterRows(selectedMonth).map(function(r){ return [r.date, r.invoiceNo, r.partyName, r.gstin, (r.taxableValue || 0).toFixed(2), (r.cgst || 0).toFixed(2), (r.sgst || 0).toFixed(2), (r.igst || 0).toFixed(2), (r.totalBill || 0).toFixed(2), r.paymentMode]; });
    headers = ['Date', 'Invoice No', 'Customer Name', 'GSTIN', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Bill', 'Payment Mode'];
    title = 'Sales Register - ' + monthFullLabel(selectedMonth);
    exportOptions.metricLabel = 'Invoices';
    exportOptions.metricValue = String(rows.length);
    return saveReportTextFile({ defaultPath: 'sales-register-detailed-' + selectedMonth + '.xls', content: buildExcelHtml(title, headers, rows, exportOptions) });
  }
  if (type === 'purchase') {
    rows = collectPurchaseRegisterRows(selectedMonth).map(function(r){ return [r.date, r.billNo, r.supplierName, r.supplierGstin, (r.purchaseValue || 0).toFixed(2), (r.inputGst || 0).toFixed(2), (r.totalPaid || 0).toFixed(2)]; });
    headers = ['Date', 'Bill No', 'Supplier Name', 'Supplier GSTIN', 'Purchase Value', 'Input GST', 'Total Paid'];
    title = 'Purchase Register - ' + monthFullLabel(selectedMonth);
    exportOptions.metricLabel = 'Bills';
    exportOptions.metricValue = String(rows.length);
    return saveReportTextFile({ defaultPath: 'purchase-register-' + selectedMonth + '.xls', content: buildExcelHtml(title, headers, rows, exportOptions) });
  }
  if (type === 'expense') {
    rows = collectExpenseRegisterRows(selectedMonth).map(function(r){ return [r.date, r.expenseHead, r.description, (r.amount || 0).toFixed(2), r.paidVia]; });
    headers = ['Date', 'Expense Head', 'Description', 'Amount', 'Paid Via'];
    title = 'Expense Register - ' + monthFullLabel(selectedMonth);
    exportOptions.metricLabel = 'Entries';
    exportOptions.metricValue = String(rows.length);
    return saveReportTextFile({ defaultPath: 'expense-register-' + selectedMonth + '.xls', content: buildExcelHtml(title, headers, rows, exportOptions) });
  }
  if (type === 'payrec') {
    rows = collectPaymentReceiptSummaryRows(selectedMonth).map(function(r) { return [r.date, r.particulars, r.type, r.mode, (r.amount || 0).toFixed(2)]; });
    headers = ['Date', 'Particulars', 'Type', 'Mode', 'Amount'];
    title = 'Payment / Receipt Summary - ' + monthFullLabel(selectedMonth);
    exportOptions.metricLabel = 'Records';
    exportOptions.metricValue = String(rows.length);
    return saveReportTextFile({ defaultPath: 'payment-receipt-summary-' + selectedMonth + '.xls', content: buildExcelHtml(title, headers, rows, exportOptions) });
  }
  return Promise.resolve({ ok: false, error: 'unsupported-register-type' });
}

function collectAllBillMonths() { return DB.bills().map(function(b){ return String(b.date||'').slice(0,7); }).filter(Boolean).filter(function(v, i, a){ return a.indexOf(v) === i; }); }
function collectAllPurchaseMonths() { return DB.purchases().map(function(p){ return String(p.date||'').slice(0,7); }).filter(Boolean).filter(function(v,i,a){ return a.indexOf(v)===i; }); }
function collectAllExpenseMonths() { return DB.expenses().map(function(e){ return String(e.date||'').slice(0,7); }).filter(Boolean).filter(function(v,i,a){ return a.indexOf(v)===i; }); }

function exportSalesRegisterCsv() {
  var monthEl = document.getElementById('reg-month');
  var state = getRegisterHubState();
  var month = (monthEl && monthEl.value) || state.month || new Date().toISOString().slice(0, 7);
  return exportRegisterCsv('sales', month);
}

function exportPurchaseRegisterCsv() {
  var monthEl = document.getElementById('reg-month');
  var state = getRegisterHubState();
  var month = (monthEl && monthEl.value) || state.month || new Date().toISOString().slice(0, 7);
  return exportRegisterCsv('purchase', month);
}

function exportExpenseRegisterCsv() {
  var monthEl = document.getElementById('reg-month');
  var state = getRegisterHubState();
  var month = (monthEl && monthEl.value) || state.month || new Date().toISOString().slice(0, 7);
  return exportRegisterCsv('expense', month);
}

function toNum(value) {
  return parseFloat(value) || 0;
}

function pad2(value) {
  var n = parseInt(value, 10) || 0;
  return n < 10 ? '0' + n : String(n);
}

function monthEndIso(prefix) {
  var base = new Date(prefix + '-01T00:00:00');
  var end = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  return [end.getFullYear(), pad2(end.getMonth() + 1), pad2(end.getDate())].join('-');
}

function shouldIncludeLedgerDate(dateValue, monthPrefix, includeBeforeMonth) {
  var date = String(dateValue || '');
  if (date.length < 10) return false;
  var monthStart = monthPrefix + '-01';
  if (includeBeforeMonth) return date < monthStart;
  return date.slice(0, 7) === monthPrefix;
}

function paymentModeAccount(mode, isInbound) {
  var value = String(mode || '').trim().toLowerCase();
  if (value === 'upi') return isInbound ? 'Bank - UPI Receipts' : 'Bank - UPI Payments';
  if (value === 'bank' || value === 'neft' || value === 'rtgs' || value === 'imps') return 'Bank Account';
  if (value === 'card') return isInbound ? 'Bank - Card Settlements' : 'Bank - Card Payments';
  if (value === 'cheque' || value === 'check') return 'Bank - Cheque';
  if (value === 'credit') return 'Accounts Receivable Control';
  if (value === 'cash') return 'Cash-in-Hand';
  return isInbound ? 'Cash/Bank Clearing (Receipts)' : 'Cash/Bank Clearing (Payments)';
}

function getLedgerSupplierMap() {
  var map = {};
  DB.suppliers().forEach(function(supplier) {
    map[supplier.id] = supplier;
  });
  return map;
}

function getLedgerStaffMap() {
  var map = {};
  DB.staff().forEach(function(staff) {
    map[staff.id] = staff;
  });
  return map;
}

function normLedgerLine(line) {
  return {
    account: String(line && line.account ? line.account : 'Unspecified Account'),
    dr: toNum(line && line.dr),
    cr: toNum(line && line.cr)
  };
}

function pushLedgerVoucher(vouchers, payload) {
  var date = String(payload && payload.date ? payload.date : '').slice(0, 10);
  var source = String(payload && payload.source ? payload.source : 'Transaction');
  var ref = String(payload && payload.ref ? payload.ref : '-');
  var narration = String(payload && payload.narration ? payload.narration : '');
  var lines = (payload && payload.lines ? payload.lines : []).map(normLedgerLine).filter(function(line) {
    return line.dr > 0 || line.cr > 0;
  });
  if (!date || !lines.length) return;

  var drTotal = lines.reduce(function(sum, line) { return sum + line.dr; }, 0);
  var crTotal = lines.reduce(function(sum, line) { return sum + line.cr; }, 0);
  var diff = +(drTotal - crTotal).toFixed(2);
  if (Math.abs(diff) >= 0.01) {
    if (diff > 0) lines.push({ account: 'Round Off Adjustment', dr: 0, cr: Math.abs(diff) });
    else lines.push({ account: 'Round Off Adjustment', dr: Math.abs(diff), cr: 0 });
    drTotal = lines.reduce(function(sum, line) { return sum + line.dr; }, 0);
    crTotal = lines.reduce(function(sum, line) { return sum + line.cr; }, 0);
  }

  vouchers.push({
    date: date,
    source: source,
    ref: ref,
    narration: narration,
    lines: lines,
    drTotal: drTotal,
    crTotal: crTotal
  });
}

function isMirroredKhataEntry(entry, customer) {
  if (!entry) return false;
  if (entry.billId) return true;
  var desc = String(entry.desc || '').trim().toLowerCase();
  if (customer && customer.kind === 'creditor') {
    if (desc.indexOf('purchase ') === 0) return true;
    if (desc.indexOf('paid for ') === 0) return true;
    if (desc.indexOf('opening supplier balance') === 0) return true;
  }
  return false;
}

function sortLedgerVouchers(vouchers) {
  return vouchers.sort(function(a, b) {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.source !== b.source) return a.source.localeCompare(b.source);
    return String(a.ref || '').localeCompare(String(b.ref || ''));
  });
}

function buildLedgerVouchers(monthPrefix, includeBeforeMonth) {
  var vouchers = [];
  var custMap = customerMapById();
  var supplierMap = getLedgerSupplierMap();
  var staffMap = getLedgerStaffMap();

  DB.bills().forEach(function(bill) {
    if (!shouldIncludeLedgerDate(bill.date, monthPrefix, includeBeforeMonth)) return;
    var total = toNum(bill.total);
    if (total <= 0) return;
    var sub = toNum(bill.sub);
    var gst = toNum(bill.gst);
    var paymode = String(bill.paymode || 'cash').toLowerCase();
    var party = (bill.transferDebtorName || (bill.customer && bill.customer.name) || 'Walk-in Customer').trim();
    var creditSale = paymode === 'credit' || !!bill.transferToDebtor;
    var lines = [];
    if (creditSale && party && party.toLowerCase() !== 'walk-in customer') {
      lines.push({ account: 'Accounts Receivable - ' + party, dr: total });
    } else {
      lines.push({ account: paymentModeAccount(paymode, true), dr: total });
    }
    lines.push({ account: 'Sales Revenue', cr: sub > 0 ? sub : total });
    if (gst > 0) lines.push({ account: 'Output GST Payable', cr: gst });
    pushLedgerVoucher(vouchers, {
      date: bill.date,
      source: 'Sales Invoice',
      ref: bill.billNo || ('BILL-' + bill.id),
      narration: (bill.type || 'sale').toUpperCase() + ' sale to ' + party,
      lines: lines
    });
  });

  DB.entries().forEach(function(entry) {
    if (!shouldIncludeLedgerDate(entry.date, monthPrefix, includeBeforeMonth)) return;
    var amount = toNum(entry.amount);
    if (amount <= 0) return;
    var customer = custMap[entry.custId] || null;
    if (isMirroredKhataEntry(entry, customer)) return;
    var kind = customer && customer.kind === 'creditor' ? 'creditor' : 'debtor';
    var partyName = customer && customer.name ? customer.name : ('Account #' + entry.custId);
    var lines;
    if (kind === 'creditor') {
      if (entry.type === 'debit') {
        lines = [
          { account: 'Purchases - Creditors', dr: amount },
          { account: 'Accounts Payable - ' + partyName, cr: amount }
        ];
      } else {
        lines = [
          { account: 'Accounts Payable - ' + partyName, dr: amount },
          { account: 'Cash-in-Hand', cr: amount }
        ];
      }
    } else if (entry.type === 'credit') {
      lines = [
        { account: 'Accounts Receivable - ' + partyName, dr: amount },
        { account: 'Sales Revenue - Khata', cr: amount }
      ];
    } else {
      lines = [
        { account: 'Cash-in-Hand', dr: amount },
        { account: 'Accounts Receivable - ' + partyName, cr: amount }
      ];
    }
    pushLedgerVoucher(vouchers, {
      date: entry.date,
      source: 'Khata Entry',
      ref: 'KH-' + entry.id,
      narration: (entry.desc || (kind === 'creditor' ? 'Creditor adjustment' : 'Customer adjustment')),
      lines: lines
    });
  });

  DB.expenses().forEach(function(expense) {
    if (!shouldIncludeLedgerDate(expense.date, monthPrefix, includeBeforeMonth)) return;
    var amount = toNum(expense.amount);
    if (amount <= 0) return;
    var categoryLabel = typeof expCategoryLabel === 'function' ? expCategoryLabel(expense.category) : (expense.category || 'General');
    pushLedgerVoucher(vouchers, {
      date: expense.date,
      source: 'Expense Voucher',
      ref: 'EXP-' + expense.id,
      narration: expense.title || expense.desc || categoryLabel,
      lines: [
        { account: 'Expense - ' + categoryLabel, dr: amount },
        { account: paymentModeAccount(expense.mode, false), cr: amount }
      ]
    });
  });

  DB.purchases().forEach(function(purchase) {
    if (!shouldIncludeLedgerDate(purchase.date, monthPrefix, includeBeforeMonth)) return;
    var total = toNum(purchase.total);
    if (total <= 0) return;
    var supplier = supplierMap[purchase.supplierId];
    var supplierName = (supplier && supplier.name) || purchase.supplierName || ('Supplier #' + purchase.supplierId);
    pushLedgerVoucher(vouchers, {
      date: purchase.date,
      source: 'Purchase Bill',
      ref: purchase.invoiceNo || ('PUR-' + purchase.id),
      narration: purchase.note || 'Purchase from ' + supplierName,
      lines: [
        { account: 'Purchases - Inventory', dr: total },
        { account: 'Accounts Payable - ' + supplierName, cr: total }
      ]
    });
    var paid = Math.min(total, Math.max(0, toNum(purchase.paid)));
    if (paid > 0) {
      pushLedgerVoucher(vouchers, {
        date: purchase.date,
        source: 'Purchase Settlement',
        ref: purchase.invoiceNo || ('PURPAY-' + purchase.id),
        narration: 'Payment against purchase ' + (purchase.invoiceNo || purchase.id),
        lines: [
          { account: 'Accounts Payable - ' + supplierName, dr: paid },
          { account: 'Cash-in-Hand', cr: paid }
        ]
      });
    }
  });

  DB.get('sup-payments').forEach(function(payment) {
    if (!shouldIncludeLedgerDate(payment.date, monthPrefix, includeBeforeMonth)) return;
    var amount = toNum(payment.amount);
    if (amount <= 0) return;
    var supplier = supplierMap[payment.supplierId];
    var supplierName = (supplier && supplier.name) || ('Supplier #' + payment.supplierId);
    pushLedgerVoucher(vouchers, {
      date: payment.date,
      source: 'Supplier Payment',
      ref: 'SP-' + payment.id,
      narration: payment.note || 'Supplier payment',
      lines: [
        { account: 'Accounts Payable - ' + supplierName, dr: amount },
        { account: paymentModeAccount(payment.mode, false), cr: amount }
      ]
    });
  });

  DB.get('staff-advances').forEach(function(advance) {
    if (!shouldIncludeLedgerDate(advance.date, monthPrefix, includeBeforeMonth)) return;
    var amount = toNum(advance.amount);
    if (amount <= 0) return;
    var staff = staffMap[advance.staffId];
    var staffName = (staff && staff.name) || ('Staff #' + advance.staffId);
    pushLedgerVoucher(vouchers, {
      date: advance.date,
      source: 'Staff Advance',
      ref: 'STA-' + advance.id,
      narration: advance.note || 'Advance paid to ' + staffName,
      lines: [
        { account: 'Staff Advance - ' + staffName, dr: amount },
        { account: 'Cash-in-Hand', cr: amount }
      ]
    });
  });

  getInventoryReturns().forEach(function(ret) {
    if (!shouldIncludeLedgerDate(ret.date, monthPrefix, includeBeforeMonth)) return;
    var qty = toNum(ret.qty);
    if (qty <= 0) return;
    var value = qty * toNum(ret.cost);
    var taxable = ret.taxable > 0 ? toNum(ret.taxable) : toNum(ret.amount);
    var gstVal = toNum(ret.gst);
    var gross = toNum(ret.amount);
    if (ret.type === 'sales') {
      var lines = [
        { account: 'Sales Return & Allowances', dr: taxable }
      ];
      if (gstVal > 0) lines.push({ account: 'Output GST Reversal', dr: gstVal });
      lines.push({ account: 'Accounts Receivable - Return Control', cr: gross });
      if (value > 0) {
        lines.push({ account: 'Inventory Asset', dr: value });
        lines.push({ account: 'Cost of Goods Sold', cr: value });
      }
      pushLedgerVoucher(vouchers, {
        date: ret.date,
        source: 'Sales Return',
        ref: ret.source || ('SR-' + ret.id),
        narration: (ret.note || ('Sales return for ' + (ret.itemName || 'item'))),
        lines: lines
      });
      return;
    }
    if (value <= 0) return;
    pushLedgerVoucher(vouchers, {
      date: ret.date,
      source: 'Purchase Return',
      ref: ret.source || ('PR-' + ret.id),
      narration: (ret.note || ('Purchase return for ' + (ret.itemName || 'item'))),
      lines: [
        { account: 'Accounts Payable - Return Control', dr: value },
        { account: 'Inventory Asset', cr: value }
      ]
    });
  });

  return sortLedgerVouchers(vouchers);
}

function aggregateLedgerBalances(vouchers) {
  var balances = {};
  (vouchers || []).forEach(function(voucher) {
    (voucher.lines || []).forEach(function(line) {
      balances[line.account] = (balances[line.account] || 0) + toNum(line.dr) - toNum(line.cr);
    });
  });
  return balances;
}

function buildAccountLedgers(openingBalances, monthVouchers) {
  var postingsByAccount = {};
  var accountSet = {};
  Object.keys(openingBalances || {}).forEach(function(account) { accountSet[account] = true; });
  (monthVouchers || []).forEach(function(voucher) {
    (voucher.lines || []).forEach(function(line) {
      accountSet[line.account] = true;
      if (!postingsByAccount[line.account]) postingsByAccount[line.account] = [];
      postingsByAccount[line.account].push({
        date: voucher.date,
        source: voucher.source,
        ref: voucher.ref,
        narration: voucher.narration,
        dr: toNum(line.dr),
        cr: toNum(line.cr)
      });
    });
  });

  return Object.keys(accountSet).sort().map(function(account) {
    var rows = postingsByAccount[account] || [];
    rows.sort(function(a, b) {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.source !== b.source) return a.source.localeCompare(b.source);
      return String(a.ref || '').localeCompare(String(b.ref || ''));
    });
    var running = toNum(openingBalances[account]);
    var renderedRows = rows.map(function(row) {
      running += row.dr - row.cr;
      return {
        date: row.date,
        source: row.source,
        ref: row.ref,
        narration: row.narration,
        dr: row.dr,
        cr: row.cr,
        balance: running
      };
    });
    return {
      account: account,
      opening: toNum(openingBalances[account]),
      rows: renderedRows,
      closing: running
    };
  }).filter(function(accountLedger) {
    return Math.abs(accountLedger.opening) >= 0.01 || accountLedger.rows.length > 0;
  });
}

function formatDrCrBalance(balance) {
  var value = Math.abs(toNum(balance));
  if (value < 0.01) return 'Rs. 0.00';
  return rs(value) + (balance >= 0 ? ' Dr' : ' Cr');
}

function buildMonthlyLedgerData(monthPrefix) {
  var month = monthPrefix || new Date().toISOString().slice(0, 7);
  var before = buildLedgerVouchers(month, true);
  var monthVouchers = buildLedgerVouchers(month, false);
  var openingBalances = aggregateLedgerBalances(before);
  var accountLedgers = buildAccountLedgers(openingBalances, monthVouchers);
  var totals = {
    vouchers: monthVouchers.length,
    lines: monthVouchers.reduce(function(sum, voucher) { return sum + (voucher.lines || []).length; }, 0),
    debit: monthVouchers.reduce(function(sum, voucher) { return sum + toNum(voucher.drTotal); }, 0),
    credit: monthVouchers.reduce(function(sum, voucher) { return sum + toNum(voucher.crTotal); }, 0)
  };
  var diff = +(totals.debit - totals.credit).toFixed(2);
  return {
    month: month,
    fromDate: month + '-01',
    toDate: monthEndIso(month),
    isCurrentMonth: month === new Date().toISOString().slice(0, 7),
    generatedAt: new Date(),
    vouchers: monthVouchers,
    accounts: accountLedgers,
    totals: totals,
    diff: diff
  };
}

function buildMonthlyLedgerHtml(data) {
  var s = DB.settings();
  var monthLabelText = monthLabel(data.month);
  var generatedLabel = data.generatedAt.toLocaleString('en-IN');
  var statusText = data.isCurrentMonth ? ('PROVISIONAL - month in progress till ' + generatedLabel) : 'FINAL - completed accounting month';
  var company = ehtml((s && s.name) || 'VyapaarOS Business');
  var gstin = ehtml((s && s.gstin) || 'N/A');
  var addr = ehtml((s && (((s.addr || '') + ' ' + (s.city || '')).trim())) || 'N/A');
  var mismatchText = Math.abs(data.diff) < 0.01 ? 'Balanced' : ('Difference: ' + rs(Math.abs(data.diff)));
  var accountSections = '';
  data.accounts.forEach(function(accountLedger) {
    var drRows = [];
    var crRows = [];
    var pushRow = function(target, date, particular, source, amount) {
      target.push({
        date: date || '',
        particular: particular || '',
        source: source || '',
        amount: amount || 0
      });
    };

    if (accountLedger.opening > 0) {
      pushRow(drRows, data.fromDate, 'Opening Balance b/f', 'Balance', accountLedger.opening);
    } else if (accountLedger.opening < 0) {
      pushRow(crRows, data.fromDate, 'Opening Balance b/f', 'Balance', Math.abs(accountLedger.opening));
    }

    (accountLedger.rows || []).forEach(function(row) {
      var sourceText = String(row.source || '') + (row.ref ? (' #' + row.ref) : '');
      if (row.dr > 0) pushRow(drRows, row.date, row.narration || '-', sourceText, row.dr);
      if (row.cr > 0) pushRow(crRows, row.date, row.narration || '-', sourceText, row.cr);
    });

    if (accountLedger.closing > 0) {
      pushRow(crRows, data.toDate, 'Closing Balance c/d', 'Balance', Math.abs(accountLedger.closing));
    } else if (accountLedger.closing < 0) {
      pushRow(drRows, data.toDate, 'Closing Balance c/d', 'Balance', Math.abs(accountLedger.closing));
    }

    var drTotal = drRows.reduce(function(sum, row) { return sum + (parseFloat(row.amount) || 0); }, 0);
    var crTotal = crRows.reduce(function(sum, row) { return sum + (parseFloat(row.amount) || 0); }, 0);
    var totalRows = Math.max(drRows.length, crRows.length, 1);
    var rowsHtml = '';
    for (var i = 0; i < totalRows; i++) {
      var dr = drRows[i];
      var cr = crRows[i];
      rowsHtml += '<tr>' +
        '<td class="txt" title="' + ehtml(dr ? dr.date : '') + '">' + ehtml(dr ? dr.date : '') + '</td>' +
        '<td class="txt" title="' + ehtml(dr ? dr.particular : '') + '">' + ehtml(dr ? dr.particular : '') + '</td>' +
        '<td class="txt" title="' + ehtml(dr ? dr.source : '') + '">' + ehtml(dr ? dr.source : '') + '</td>' +
        '<td class="num">' + (dr ? rs(dr.amount) : '') + '</td>' +
        '<td class="mid-col"></td>' +
        '<td class="txt" title="' + ehtml(cr ? cr.date : '') + '">' + ehtml(cr ? cr.date : '') + '</td>' +
        '<td class="txt" title="' + ehtml(cr ? cr.particular : '') + '">' + ehtml(cr ? cr.particular : '') + '</td>' +
        '<td class="txt" title="' + ehtml(cr ? cr.source : '') + '">' + ehtml(cr ? cr.source : '') + '</td>' +
        '<td class="num">' + (cr ? rs(cr.amount) : '') + '</td>' +
      '</tr>';
    }
    rowsHtml += '<tr class="tot-row">' +
      '<td colspan="3"><b>Total</b></td><td class="num"><b>' + rs(drTotal) + '</b></td>' +
      '<td class="mid-col"></td>' +
      '<td colspan="3"><b>Total</b></td><td class="num"><b>' + rs(crTotal) + '</b></td>' +
      '</tr>';

    accountSections += '<div class="ledger-block">' +
      '<div class="ledger-title">' + ehtml(String(accountLedger.account || 'Ledger Account').toUpperCase()) + '</div>' +
      '<table class="ledger-table">' +
      '<colgroup><col style="width:64px;"><col style="width:132px;"><col style="width:96px;"><col style="width:86px;"><col style="width:8px;"><col style="width:64px;"><col style="width:132px;"><col style="width:96px;"><col style="width:86px;"></colgroup>' +
      '<thead>' +
      '<tr><th colspan="4" class="side-h">DR</th><th class="mid-col"></th><th colspan="4" class="side-h">CR</th></tr>' +
      '<tr><th>Date</th><th>Particular</th><th>Source</th><th class="num">Amount</th><th class="mid-col"></th><th>Date</th><th>Particular</th><th>Source</th><th class="num">Amount</th></tr>' +
      '</thead><tbody>' + rowsHtml + '</tbody></table></div>';
  });
  if (!accountSections) accountSections = '<div class="empty">No account ledgers generated for this month.</div>';

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Monthly General Ledger - ' + data.month + '</title>';
  html += '<style>body{font-family:Arial,Helvetica,sans-serif;color:#000;background:#fff;margin:0;padding:16px}h1,h2,h3{margin:0}';
  html += '.hdr{border:2px solid #000;padding:10px;margin-bottom:14px}.sub{font-size:12px;margin-top:4px;line-height:1.55}';
  html += '.status{margin-top:8px;border:1px solid #000;padding:6px 8px;font-size:11px;font-weight:700;display:inline-block}';
  html += '.sum{display:grid;grid-template-columns:repeat(5,minmax(110px,1fr));gap:8px;margin:12px 0 14px}';
  html += '.card{border:1px solid #000;padding:8px}.lbl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.7px}.val{font-size:13px;font-weight:700;margin-top:4px}';
  html += '.ledger-wrap{margin-top:8px}.ledger-block{margin:26px 0 36px}.ledger-title{font-size:13px;font-weight:700;text-align:center;letter-spacing:.5px;padding:6px 8px;border:1px solid #000;border-bottom:none;max-width:770px;margin:0 auto}';
  html += '.ledger-table{width:100%;max-width:770px;margin:0 auto;border-collapse:collapse;table-layout:fixed}.ledger-table th,.ledger-table td{border:1px solid #000;padding:4px 6px;font-size:10px;vertical-align:top}';
  html += '.ledger-table th{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.5px}.ledger-table .side-h{text-align:center;font-size:11px}';
  html += '.ledger-table .mid-col{padding:0;background:#fff;border-left:2px solid #000;border-right:2px solid #000}';
  html += '.num{text-align:right;font-family:"Courier New",monospace}.txt{word-break:break-word;line-height:1.3}';
  html += '.tot-row td{font-weight:700}.foot{margin-top:14px;font-size:11px;border-top:1px solid #000;padding-top:7px}.empty{border:1px solid #000;padding:12px;font-size:12px}';
  html += '@media print{body{padding:8px}.ledger-block{page-break-inside:avoid}}</style></head><body>';
  html += '<div class="hdr"><h1 style="font-size:20px;">Monthly General Ledger</h1>';
  html += '<div class="sub"><b>Entity:</b> ' + company + '<br><b>GSTIN:</b> ' + gstin + '<br><b>Address:</b> ' + addr + '</div>';
  html += '<div class="sub"><b>Period:</b> ' + ehtml(monthLabelText) + ' (' + ehtml(data.fromDate) + ' to ' + ehtml(data.toDate) + ')<br><b>Generated:</b> ' + ehtml(generatedLabel) + '</div>';
  html += '<div class="status">' + ehtml(statusText) + '</div></div>';
  html += '<div class="sum">';
  html += '<div class="card"><div class="lbl">Journal Vouchers</div><div class="val">' + data.totals.vouchers + '</div></div>';
  html += '<div class="card"><div class="lbl">Posting Lines</div><div class="val">' + data.totals.lines + '</div></div>';
  html += '<div class="card"><div class="lbl">Total Debit</div><div class="val">' + rs(data.totals.debit) + '</div></div>';
  html += '<div class="card"><div class="lbl">Total Credit</div><div class="val">' + rs(data.totals.credit) + '</div></div>';
  html += '<div class="card"><div class="lbl">Control Check</div><div class="val">' + ehtml(mismatchText) + '</div></div>';
  html += '</div>';
  html += '<div class="ledger-wrap">' + accountSections + '</div>';
  html += '<div class="foot"><b>Notes:</b> Ledger is rendered in classic T-format (Dr/Cr) with compact columns for date, particular, source and amount.</div>';
  html += '</body></html>';
  return html;
}

function openMonthlyLedgerDocument() {
  var monthEl = document.getElementById('ledger-month');
  var month = monthEl && monthEl.value ? monthEl.value : new Date().toISOString().slice(0, 7);
  if (!monthEl) {
    toast('Ledger month selector is not available');
    return Promise.resolve({ ok: false, error: 'month-selector-missing' });
  }
  monthEl.value = month;
  var data = buildMonthlyLedgerData(month);
  var html = buildMonthlyLedgerHtml(data);
  if (!window.appBridge || typeof window.appBridge.openHtmlExternal !== 'function') {
    var blob = new Blob([html], { type: 'text/html' });
    var url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(function() { URL.revokeObjectURL(url); }, 30000);
    toast('Ledger opened in browser');
    return Promise.resolve({ ok: true, fallback: true });
  }
  return window.appBridge.openHtmlExternal({
    html: html,
    title: 'Monthly General Ledger - ' + month,
    fileNamePrefix: 'monthly-general-ledger-' + month
  }).then(function(result) {
    if (result && result.ok) toast('Ledger opened: ' + result.filePath);
    else toast('Could not open monthly ledger');
    return result;
  }).catch(function(error) {
    toast('Ledger open failed');
    return { ok: false, error: String(error && error.message ? error.message : error || 'ledger-open-failed') };
  });
}

function initReports() {
  var rp = document.getElementById('page-reports');
  if (!rp) {
    console.warn('initReports: page-reports element not found');
    return;
  }
  
  var cur = new Date().toISOString().slice(0, 7);
  var om = document.getElementById('ov-month');
  var cm = document.getElementById('col-month');
  var im = document.getElementById('inv-month');
  var gm = document.getElementById('gstr-month');
  var pm = document.getElementById('pnl-month');
  var rg = document.getElementById('reg-month-grid');
  
  if (om && !om.value) om.value = cur;
  if (cm && !cm.value) cm.value = cur;
  if (im && !im.value) im.value = cur;
  if (gm && !gm.value) gm.value = cur;
  if (pm && !pm.value) pm.value = cur;
  
  // Safely call each report render function with error handling
  var renderReports = [
    { cond: om, fn: 'renderOverviewReport' },
    { cond: cm, fn: 'renderCollectionsReport' },
    { cond: im, fn: 'renderInventoryReport' },
    { cond: gm, fn: 'renderGstrReport' },
    { cond: pm, fn: 'renderPnlReport' },
    { cond: rg, fn: 'renderRegistersHub' }
  ];
  
  renderReports.forEach(function(item) {
    if (item.cond && typeof window[item.fn] === 'function') {
      try {
        window[item.fn]();
      } catch (e) {
        console.error('Error calling ' + item.fn + ':', e);
      }
    }
  });
}

function renderReportsIfVisible() {
  if (document.getElementById('page-reports') && document.getElementById('page-reports').classList.contains('active')) initReports();
}
