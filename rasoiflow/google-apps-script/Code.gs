/**
 * RasoiFlow — Free Restaurant Management & Automation Backend
 * Powered by Google Sheets + Gmail (MailApp/GmailApp) + Telegram Bot API
 *
 * SETUP (3 minutes, ₹0/month):
 * 1. Create a blank Google Sheet at https://sheets.new
 * 2. Go to Extensions -> Apps Script
 * 3. Paste this entire file into Code.gs and Save
 * 4. Select `setupDatabase` from the toolbar dropdown and click Run (approve permissions)
 * 5. (Optional) Select `installTriggers` and click Run for automatic daily email reports
 * 6. Click Deploy -> New deployment -> Select type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 7. Copy the Web App URL and paste it into RasoiFlow -> Google Sheets Setup
 */

const SHEET_SCHEMAS = {
  Config: ['key', 'value'],
  Tables: ['id', 'name', 'section', 'seats', 'status', 'currentOrderId'],
  Menu: ['id', 'name', 'category', 'station', 'price', 'gstPercent', 'veg', 'available', 'description', 'recipeJson'],
  Orders: ['id', 'orderNumber', 'createdAt', 'type', 'tableId', 'tableName', 'customerName', 'customerEmail', 'customerPhone', 'itemsJson', 'subtotal', 'discount', 'gst', 'total', 'paymentMode', 'status', 'notes', 'readyAt', 'paidAt', 'receiptSent', 'feedbackSent'],
  Inventory: ['id', 'name', 'category', 'stock', 'minStock', 'unit', 'unitCost', 'supplierName', 'supplierEmail', 'supplierPhone', 'lastUpdated'],
  InventoryLedger: ['id', 'timestamp', 'itemId', 'itemName', 'type', 'delta', 'newStock', 'reason', 'refOrderId', 'valueImpact'],
  Staff: ['id', 'name', 'role', 'shift', 'phone', 'email', 'checkedIn', 'lastCheckIn', 'dailyRate'],
  EmailLog: ['id', 'timestamp', 'type', 'recipient', 'subject', 'status', 'details'],
  Feedback: ['id', 'timestamp', 'orderId', 'customerName', 'customerEmail', 'rating', 'comment']
};

const DEFAULT_CONFIG = {
  restaurantName: 'RasoiFlow Kitchen & Grill',
  tagline: 'Wood-fired flavours, swift service',
  address: '42 MG Road, Indiranagar, Bengaluru 560038',
  phone: '+91 98765 43210',
  gstin: '29AABCR1234F1Z5',
  currency: '₹',
  gstDefault: '5',
  upiId: 'rasoiflow@upi',
  ownerEmail: '',
  googleReviewUrl: 'https://g.page/r/your-restaurant-review/review',
  telegramBotToken: '',
  telegramChatId: '',
  autoDailyReportEmail: 'true',
  autoLowStockEmail: 'true',
  autoSupplierDrafts: 'true',
  autoReceiptEmail: 'true',
  autoFeedbackEmail: 'true',
  autoLowRatingAlert: 'true',
  autoTelegramKitchen: 'false'
};

/**
 * Run this once after pasting Code.gs to create all 9 tabs with headers.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_SCHEMAS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      const headers = SHEET_SCHEMAS[name];
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#1F1A17')
        .setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    }
  });

  // Seed default config if empty
  const cfgSheet = ss.getSheetByName('Config');
  if (cfgSheet.getLastRow() === 1) {
    const rows = Object.keys(DEFAULT_CONFIG).map(function (k) {
      return [k, DEFAULT_CONFIG[k]];
    });
    cfgSheet.getRange(2, 1, rows.length, 2).setValues(rows);
  }

  return 'RasoiFlow database initialized with ' + Object.keys(SHEET_SCHEMAS).length + ' tabs.';
}

/**
 * Run once to enable automatic time-driven email automations (₹0 free triggers).
 */
function installTriggers() {
  const managed = ['scheduledDailyReport', 'scheduledLowStockCheck', 'scheduledFeedbackFollowup'];
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (managed.indexOf(trigger.getHandlerFunction()) !== -1) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Daily closing report between 11 PM and midnight
  ScriptApp.newTrigger('scheduledDailyReport')
    .timeBased()
    .everyDays(1)
    .atHour(23)
    .create();

  // Check low stock every 2 hours
  ScriptApp.newTrigger('scheduledLowStockCheck')
    .timeBased()
    .everyHours(2)
    .create();

  // Send customer feedback emails every 4 hours
  ScriptApp.newTrigger('scheduledFeedbackFollowup')
    .timeBased()
    .everyHours(4)
    .create();

  return 'Installed 3 automatic triggers (Daily Report, Low-Stock Check, Feedback Follow-up).';
}

function scheduledDailyReport() {
  const cfg = getConfigMap();
  if (String(cfg.autoDailyReportEmail) === 'true' && cfg.ownerEmail) {
    sendDailySalesReport();
  }
}

function scheduledLowStockCheck() {
  const cfg = getConfigMap();
  if (String(cfg.autoLowStockEmail) === 'true' && cfg.ownerEmail) {
    sendLowStockAlerts(true);
  }
}

function scheduledFeedbackFollowup() {
  const cfg = getConfigMap();
  if (String(cfg.autoFeedbackEmail) === 'true') {
    sendPendingFeedbackEmails();
  }
}

/* ==================== HTTP ROUTER ==================== */

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';
    if (action === 'bootstrap') {
      return jsonResponse({ ok: true, data: getBootstrapData() });
    }
    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        service: 'RasoiFlow Google Sheets API',
        spreadsheet: SpreadsheetApp.getActiveSpreadsheet().getName(),
        timestamp: new Date().toISOString()
      });
    }
    return jsonResponse({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = payload.action || '';
    let result = {};

    switch (action) {
      case 'ping':
        result = {
          service: 'RasoiFlow Google Sheets API',
          spreadsheet: SpreadsheetApp.getActiveSpreadsheet().getName(),
          timestamp: new Date().toISOString()
        };
        break;
      case 'bootstrap':
        result = getBootstrapData();
        break;
      case 'saveConfig':
        result = saveConfigMap(payload.config || {});
        break;
      case 'saveOrder':
        result = handleSaveOrder(payload.order);
        break;
      case 'updateOrderStatus':
        result = handleUpdateOrderStatus(payload.orderId, payload.status, payload.tableId);
        break;
      case 'markOrderPaid':
        result = handleMarkOrderPaid(payload.orderId, payload.paymentMode, payload.sendReceipt);
        break;
      case 'saveMenuItem':
        upsertObject('Menu', normalizeMenuForSheet(payload.item));
        result = { saved: true };
        break;
      case 'deleteMenuItem':
        deleteById('Menu', payload.id);
        result = { deleted: true };
        break;
      case 'saveInventoryItem':
        upsertObject('Inventory', payload.item);
        result = { saved: true };
        break;
      case 'adjustStock':
        result = handleAdjustStock(payload.itemId, Number(payload.delta), payload.type, payload.reason, payload.refOrderId || '');
        break;
      case 'saveStaff':
        upsertObject('Staff', payload.staff);
        result = { saved: true };
        break;
      case 'toggleAttendance':
        result = handleToggleAttendance(payload.staffId, payload.checkedIn);
        break;
      case 'saveTable':
        upsertObject('Tables', payload.table);
        result = { saved: true };
        break;
      case 'submitFeedback':
        result = handleSubmitFeedback(payload.feedback);
        break;
      case 'sendDailyReport':
        result = sendDailySalesReport(payload.dateStr, payload.cashInDrawer);
        break;
      case 'sendLowStockAlerts':
        result = sendLowStockAlerts(Boolean(payload.createDrafts));
        break;
      case 'sendSupplierPO':
        result = sendSupplierPO(payload.supplierEmail, payload.supplierName, payload.items || [], Boolean(payload.asDraft));
        break;
      case 'sendCustomerReceipt':
        result = sendCustomerReceiptEmail(payload.order);
        break;
      case 'sendFeedbackEmails':
        result = sendPendingFeedbackEmails(payload.orderId);
        break;
      case 'testEmail':
        result = sendTestEmail(payload.recipient);
        break;
      case 'testTelegram':
        result = sendTelegramMessage('🔔 RasoiFlow test alert — Kitchen Telegram bot is connected!');
        break;
      case 'syncAll':
        result = handleSyncAll(payload.state || {});
        break;
      default:
        return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
    }

    return jsonResponse({ ok: true, data: result });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ==================== SHEET HELPERS ==================== */

function getSheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(name);
  }
  return sheet;
}

function readAllObjects(name) {
  const sheet = getSheet(name);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  return values.slice(1)
    .filter(function (row) { return row.join('') !== ''; })
    .map(function (row) {
      const obj = {};
      headers.forEach(function (h, i) {
        obj[h] = row[i];
      });
      return obj;
    });
}

function upsertObject(name, obj) {
  const sheet = getSheet(name);
  const headers = SHEET_SCHEMAS[name];
  const values = sheet.getDataRange().getValues();
  const idIdx = headers.indexOf('id');
  let rowIndex = -1;

  if (idIdx !== -1 && obj.id) {
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][idIdx]) === String(obj.id)) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  const rowValues = headers.map(function (h) {
    const val = obj[h];
    if (val === undefined || val === null) return '';
    if (typeof val === 'object') return JSON.stringify(val);
    return val;
  });

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, headers.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function deleteById(name, id) {
  const sheet = getSheet(name);
  const values = sheet.getDataRange().getValues();
  const idIdx = SHEET_SCHEMAS[name].indexOf('id');
  for (let i = values.length - 1; i >= 1; i--) {
    if (String(values[i][idIdx]) === String(id)) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  return false;
}

function replaceSheetRows(name, rows) {
  const sheet = getSheet(name);
  const headers = SHEET_SCHEMAS[name];
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#1F1A17')
    .setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
  if (rows && rows.length > 0) {
    const matrix = rows.map(function (obj) {
      return headers.map(function (h) {
        const val = obj[h];
        if (val === undefined || val === null) return '';
        if (typeof val === 'object') return JSON.stringify(val);
        return val;
      });
    });
    sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  }
}

function getConfigMap() {
  const rows = readAllObjects('Config');
  const map = Object.assign({}, DEFAULT_CONFIG);
  rows.forEach(function (r) {
    if (r.key) map[String(r.key)] = r.value;
  });
  return map;
}

function saveConfigMap(cfg) {
  const merged = Object.assign({}, getConfigMap(), cfg);
  const rows = Object.keys(merged).map(function (k) {
    return { key: k, value: String(merged[k] === undefined ? '' : merged[k]) };
  });
  replaceSheetRows('Config', rows);
  return merged;
}

function logEmail(type, recipient, subject, status, details) {
  upsertObject('EmailLog', {
    id: 'LOG-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    timestamp: new Date().toISOString(),
    type: type,
    recipient: recipient || '',
    subject: subject || '',
    status: status,
    details: details || ''
  });
}

/* ==================== BOOTSTRAP & SYNC ==================== */

function parseJsonSafe(str, fallback) {
  if (typeof str === 'object' && str !== null) return str;
  try {
    return JSON.parse(str);
  } catch (_) {
    return fallback;
  }
}

function toBool(v) {
  return v === true || String(v).toLowerCase() === 'true';
}

function normalizeMenuForSheet(item) {
  return Object.assign({}, item, {
    recipeJson: JSON.stringify(item.recipe || [])
  });
}

function normalizeOrderForSheet(order) {
  return Object.assign({}, order, {
    itemsJson: JSON.stringify(order.items || [])
  });
}

function getBootstrapData() {
  const cfg = getConfigMap();
  const menu = readAllObjects('Menu').map(function (m) {
    return {
      id: m.id,
      name: m.name,
      category: m.category,
      station: m.station,
      price: Number(m.price) || 0,
      gstPercent: Number(m.gstPercent) || 5,
      veg: toBool(m.veg),
      available: toBool(m.available),
      description: m.description || '',
      recipe: parseJsonSafe(m.recipeJson, [])
    };
  });

  const orders = readAllObjects('Orders').map(function (o) {
    return Object.assign({}, o, {
      items: parseJsonSafe(o.itemsJson, []),
      subtotal: Number(o.subtotal) || 0,
      discount: Number(o.discount) || 0,
      gst: Number(o.gst) || 0,
      total: Number(o.total) || 0,
      receiptSent: toBool(o.receiptSent),
      feedbackSent: toBool(o.feedbackSent)
    });
  });

  const inventory = readAllObjects('Inventory').map(function (i) {
    return Object.assign({}, i, {
      stock: Number(i.stock) || 0,
      minStock: Number(i.minStock) || 0,
      unitCost: Number(i.unitCost) || 0
    });
  });

  const inventoryLedger = readAllObjects('InventoryLedger').map(function (l) {
    return Object.assign({}, l, {
      delta: Number(l.delta) || 0,
      newStock: Number(l.newStock) || 0,
      valueImpact: Number(l.valueImpact) || 0
    });
  });

  const tables = readAllObjects('Tables').map(function (t) {
    return Object.assign({}, t, {
      seats: Number(t.seats) || 4
    });
  });

  const staff = readAllObjects('Staff').map(function (s) {
    return Object.assign({}, s, {
      checkedIn: toBool(s.checkedIn),
      dailyRate: Number(s.dailyRate) || 0
    });
  });

  const emailLog = readAllObjects('EmailLog');
  const feedback = readAllObjects('Feedback').map(function (f) {
    return Object.assign({}, f, { rating: Number(f.rating) || 0 });
  });

  return {
    config: cfg,
    tables: tables,
    menu: menu,
    orders: orders,
    inventory: inventory,
    inventoryLedger: inventoryLedger,
    staff: staff,
    emailLog: emailLog,
    feedback: feedback
  };
}

function handleSyncAll(state) {
  if (state.config) saveConfigMap(state.config);
  if (state.tables) replaceSheetRows('Tables', state.tables);
  if (state.menu) replaceSheetRows('Menu', state.menu.map(normalizeMenuForSheet));
  if (state.orders) replaceSheetRows('Orders', state.orders.map(normalizeOrderForSheet));
  if (state.inventory) replaceSheetRows('Inventory', state.inventory);
  if (state.inventoryLedger) replaceSheetRows('InventoryLedger', state.inventoryLedger);
  if (state.staff) replaceSheetRows('Staff', state.staff);
  if (state.emailLog) replaceSheetRows('EmailLog', state.emailLog);
  if (state.feedback) replaceSheetRows('Feedback', state.feedback);
  return { synced: true, timestamp: new Date().toISOString() };
}

/* ==================== DOMAIN HANDLERS ==================== */

function handleSaveOrder(order) {
  upsertObject('Orders', normalizeOrderForSheet(order));

  // Update table if dine-in
  if (order.type === 'Dine-In' && order.tableId) {
    const tables = readAllObjects('Tables');
    const tbl = tables.find(function (t) { return String(t.id) === String(order.tableId); });
    if (tbl) {
      tbl.status = order.status === 'Paid' ? 'Available' : 'Occupied';
      tbl.currentOrderId = order.status === 'Paid' ? '' : order.id;
      upsertObject('Tables', tbl);
    }
  }

  // Deduct recipe inventory
  if (order.items && order.items.length > 0) {
    const menuItems = readAllObjects('Menu');
    order.items.forEach(function (line) {
      const m = menuItems.find(function (x) { return String(x.id) === String(line.menuId); });
      if (m && m.recipeJson) {
        const recipe = parseJsonSafe(m.recipeJson, []);
        recipe.forEach(function (r) {
          const qty = (Number(r.qty) || 0) * (Number(line.qty) || 1);
          if (qty > 0) {
            handleAdjustStock(r.ingredientId, -qty, 'Order Deduction', 'Order ' + order.orderNumber + ' (' + line.name + ')', order.id);
          }
        });
      }
    });
  }

  const cfg = getConfigMap();

  // Send Telegram kitchen alert if enabled
  if (toBool(cfg.autoTelegramKitchen) && cfg.telegramBotToken && cfg.telegramChatId) {
    const itemsText = (order.items || []).map(function (i) { return '• ' + i.qty + '× ' + i.name + (i.notes ? ' (' + i.notes + ')' : ''); }).join('\n');
    sendTelegramMessage(
      '🔥 NEW ORDER ' + order.orderNumber + ' [' + order.type + (order.tableName ? ' · ' + order.tableName : '') + ']\n' +
      itemsText + '\n' +
      'Total: ' + cfg.currency + Number(order.total).toFixed(2) + (order.notes ? '\nNote: ' + order.notes : '')
    );
  }

  // Auto-send receipt if already paid
  if (order.status === 'Paid' && toBool(cfg.autoReceiptEmail) && order.customerEmail && !order.receiptSent) {
    sendCustomerReceiptEmail(order);
  }

  return { saved: true, orderId: order.id };
}

function handleUpdateOrderStatus(orderId, status, tableId) {
  const orders = readAllObjects('Orders');
  const found = orders.find(function (o) { return String(o.id) === String(orderId); });
  if (!found) return { updated: false };
  found.status = status;
  if (status === 'Ready') found.readyAt = new Date().toISOString();
  upsertObject('Orders', found);

  if ((status === 'Paid' || status === 'Cancelled') && (tableId || found.tableId)) {
    const tables = readAllObjects('Tables');
    const tbl = tables.find(function (t) { return String(t.id) === String(tableId || found.tableId); });
    if (tbl) {
      tbl.status = 'Available';
      tbl.currentOrderId = '';
      upsertObject('Tables', tbl);
    }
  }
  return { updated: true };
}

function handleMarkOrderPaid(orderId, paymentMode, sendReceipt) {
  const orders = readAllObjects('Orders');
  const found = orders.find(function (o) { return String(o.id) === String(orderId); });
  if (!found) return { updated: false };
  found.status = 'Paid';
  found.paymentMode = paymentMode || found.paymentMode || 'UPI';
  found.paidAt = new Date().toISOString();

  if (found.tableId) {
    const tables = readAllObjects('Tables');
    const tbl = tables.find(function (t) { return String(t.id) === String(found.tableId); });
    if (tbl) {
      tbl.status = 'Available';
      tbl.currentOrderId = '';
      upsertObject('Tables', tbl);
    }
  }

  const orderObj = Object.assign({}, found, { items: parseJsonSafe(found.itemsJson, []) });
  upsertObject('Orders', found);

  const cfg = getConfigMap();
  if ((sendReceipt || toBool(cfg.autoReceiptEmail)) && orderObj.customerEmail) {
    sendCustomerReceiptEmail(orderObj);
  }
  return { updated: true };
}

function handleAdjustStock(itemId, delta, type, reason, refOrderId) {
  const inv = readAllObjects('Inventory');
  const item = inv.find(function (i) { return String(i.id) === String(itemId); });
  if (!item) return { adjusted: false };
  const newStock = Math.max(0, Number((Number(item.stock) + Number(delta)).toFixed(3)));
  item.stock = newStock;
  item.lastUpdated = new Date().toISOString();
  upsertObject('Inventory', item);

  upsertObject('InventoryLedger', {
    id: 'LED-' + Date.now() + '-' + Math.floor(Math.random() * 999),
    timestamp: new Date().toISOString(),
    itemId: item.id,
    itemName: item.name,
    type: type || (delta < 0 ? 'Adjustment' : 'Restock'),
    delta: Number(delta),
    newStock: newStock,
    reason: reason || '',
    refOrderId: refOrderId || '',
    valueImpact: Number((Number(delta) * (Number(item.unitCost) || 0)).toFixed(2))
  });

  return { adjusted: true, newStock: newStock };
}

function handleToggleAttendance(staffId, checkedIn) {
  const staff = readAllObjects('Staff');
  const s = staff.find(function (x) { return String(x.id) === String(staffId); });
  if (!s) return { updated: false };
  s.checkedIn = Boolean(checkedIn);
  if (checkedIn) s.lastCheckIn = new Date().toISOString();
  upsertObject('Staff', s);
  return { updated: true };
}

function handleSubmitFeedback(fb) {
  upsertObject('Feedback', fb);
  const cfg = getConfigMap();
  if (toBool(cfg.autoLowRatingAlert) && Number(fb.rating) <= 3 && cfg.ownerEmail) {
    const subject = '⚠️ Low Rating Alert (' + fb.rating + '/5) — ' + cfg.restaurantName;
    const body = 'Customer: ' + (fb.customerName || 'Guest') + '\nRating: ' + fb.rating + '/5\nOrder: ' + (fb.orderId || 'N/A') + '\nComment: ' + (fb.comment || '(no comment)');
    try {
      MailApp.sendEmail(cfg.ownerEmail, subject, body);
      logEmail('Low Rating Alert', cfg.ownerEmail, subject, 'Sent', body);
    } catch (err) {
      logEmail('Low Rating Alert', cfg.ownerEmail, subject, 'Error', String(err));
    }
  }
  return { saved: true };
}

/* ==================== EMAIL & TELEGRAM AUTOMATION ==================== */

function sendTestEmail(recipient) {
  const cfg = getConfigMap();
  const to = recipient || cfg.ownerEmail;
  if (!to) throw new Error('No recipient email configured.');
  const subject = '✅ Test Email — ' + cfg.restaurantName + ' (RasoiFlow)';
  const htmlBody =
    '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e8e1d6;border-radius:12px;">' +
    '<h2 style="color:#C84B21;margin-top:0;">RasoiFlow Email Automation Connected</h2>' +
    '<p>Your Google Sheets + Gmail automation engine is working smoothly.</p>' +
    '<p style="color:#6B5F55;font-size:13px;">Remaining daily Gmail quota: <strong>' + MailApp.getRemainingDailyQuota() + '</strong> emails today.</p>' +
    '</div>';
  MailApp.sendEmail({ to: to, subject: subject, htmlBody: htmlBody });
  logEmail('Test Email', to, subject, 'Sent', 'Remaining quota: ' + MailApp.getRemainingDailyQuota());
  return { sent: true, to: to, remainingQuota: MailApp.getRemainingDailyQuota() };
}

function sendCustomerReceiptEmail(order) {
  const cfg = getConfigMap();
  if (!order || !order.customerEmail) return { sent: false, reason: 'No customer email' };

  const items = Array.isArray(order.items) ? order.items : parseJsonSafe(order.itemsJson, []);
  const itemRows = items.map(function (i) {
    return '<tr><td style="padding:8px 0;border-bottom:1px solid #eee;">' + i.qty + ' × ' + i.name + '</td>' +
           '<td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;">' + cfg.currency + (Number(i.price) * Number(i.qty)).toFixed(2) + '</td></tr>';
  }).join('');

  const subject = 'Your Bill ' + order.orderNumber + ' — ' + cfg.restaurantName;
  const htmlBody =
    '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e8e1d6;border-radius:12px;color:#1F1A17;">' +
    '<h2 style="margin:0;color:#C84B21;">' + cfg.restaurantName + '</h2>' +
    '<p style="margin:4px 0 16px;font-size:12px;color:#6B5F55;">' + cfg.address + '<br>GSTIN: ' + cfg.gstin + ' · ' + cfg.phone + '</p>' +
    '<p style="font-size:14px;"><strong>Order:</strong> ' + order.orderNumber + ' &nbsp;|&nbsp; <strong>Mode:</strong> ' + (order.paymentMode || 'UPI') + '</p>' +
    '<table style="width:100%;border-collapse:collapse;font-size:14px;">' + itemRows + '</table>' +
    '<div style="margin-top:14px;text-align:right;font-size:14px;">' +
    'Subtotal: ' + cfg.currency + Number(order.subtotal).toFixed(2) + '<br>' +
    (Number(order.discount) > 0 ? 'Discount: -' + cfg.currency + Number(order.discount).toFixed(2) + '<br>' : '') +
    'GST: ' + cfg.currency + Number(order.gst).toFixed(2) + '<br>' +
    '<strong style="font-size:17px;">Total Paid: ' + cfg.currency + Number(order.total).toFixed(2) + '</strong></div>' +
    '<hr style="border:none;border-top:1px solid #e8e1d6;margin:20px 0;">' +
    '<p style="font-size:13px;color:#6B5F55;margin-bottom:0;">Thank you for dining with us! ' +
    (cfg.googleReviewUrl ? '<a href="' + cfg.googleReviewUrl + '" style="color:#C84B21;">Share a quick review</a>.' : '') + '</p>' +
    '</div>';

  try {
    MailApp.sendEmail({ to: order.customerEmail, subject: subject, htmlBody: htmlBody });
    logEmail('Customer Receipt', order.customerEmail, subject, 'Sent', 'Order ' + order.orderNumber);
    // Mark receiptSent in sheet
    const allOrders = readAllObjects('Orders');
    const rec = allOrders.find(function (o) { return String(o.id) === String(order.id); });
    if (rec) {
      rec.receiptSent = true;
      upsertObject('Orders', rec);
    }
    return { sent: true, to: order.customerEmail };
  } catch (err) {
    logEmail('Customer Receipt', order.customerEmail, subject, 'Error', String(err));
    return { sent: false, error: String(err) };
  }
}

function sendLowStockAlerts(createDrafts) {
  const cfg = getConfigMap();
  if (!cfg.ownerEmail) return { sent: false, reason: 'Owner email not configured' };

  const inv = readAllObjects('Inventory');
  const lowItems = inv.filter(function (i) { return Number(i.stock) <= Number(i.minStock); });
  if (lowItems.length === 0) return { sent: false, reason: 'All stock levels are healthy.' };

  const rowsHtml = lowItems.map(function (i) {
    const isCrit = Number(i.stock) <= Number(i.minStock) * 0.4;
    return '<tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>' + i.name + '</strong></td>' +
           '<td style="padding:8px;border-bottom:1px solid #eee;color:' + (isCrit ? '#B42318' : '#B86B00') + ';">' + i.stock + ' ' + i.unit + '</td>' +
           '<td style="padding:8px;border-bottom:1px solid #eee;">' + i.minStock + ' ' + i.unit + '</td>' +
           '<td style="padding:8px;border-bottom:1px solid #eee;">' + (i.supplierName || '-') + '</td></tr>';
  }).join('');

  const subject = '⚠️ Low Stock Alert (' + lowItems.length + ' items) — ' + cfg.restaurantName;
  const htmlBody =
    '<div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;padding:20px;border:1px solid #e8e1d6;border-radius:12px;">' +
    '<h2 style="color:#B42318;margin-top:0;">Low Stock Alert — ' + lowItems.length + ' items need restock</h2>' +
    '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
    '<tr style="background:#F7F4EF;text-align:left;"><th style="padding:8px;">Ingredient</th><th style="padding:8px;">Current</th><th style="padding:8px;">Minimum</th><th style="padding:8px;">Supplier</th></tr>' +
    rowsHtml + '</table></div>';

  MailApp.sendEmail({ to: cfg.ownerEmail, subject: subject, htmlBody: htmlBody });
  logEmail('Low Stock Alert', cfg.ownerEmail, subject, 'Sent', lowItems.length + ' items flagged');

  let draftsCreated = 0;
  if (createDrafts || toBool(cfg.autoSupplierDrafts)) {
    const bySupplier = {};
    lowItems.forEach(function (item) {
      if (!item.supplierEmail) return;
      if (!bySupplier[item.supplierEmail]) bySupplier[item.supplierEmail] = { name: item.supplierName || 'Supplier', items: [] };
      bySupplier[item.supplierEmail].items.push(item);
    });
    Object.keys(bySupplier).forEach(function (email) {
      const grp = bySupplier[email];
      sendSupplierPO(email, grp.name, grp.items, true);
      draftsCreated++;
    });
  }

  return { sent: true, flaggedCount: lowItems.length, draftsCreated: draftsCreated };
}

function sendSupplierPO(supplierEmail, supplierName, items, asDraft) {
  const cfg = getConfigMap();
  if (!supplierEmail || !items || items.length === 0) return { sent: false, reason: 'Missing supplier email or items' };

  const lines = items.map(function (i) {
    const reorderQty = i.orderQty || Math.max(Number(i.minStock) * 2 - Number(i.stock), Number(i.minStock));
    return '• ' + i.name + ': ' + Number(reorderQty).toFixed(1) + ' ' + i.unit;
  }).join('\n');

  const subject = 'Purchase Order — ' + cfg.restaurantName + ' (' + new Date().toLocaleDateString('en-IN') + ')';
  const body =
    'Hi ' + (supplierName || 'Team') + ',\n\n' +
    'Please arrange delivery for the following restock items:\n\n' +
    lines + '\n\n' +
    'Delivery address: ' + cfg.address + '\n' +
    'Contact: ' + cfg.phone + '\n\n' +
    'Thank you,\n' + cfg.restaurantName;

  if (asDraft) {
    GmailApp.createDraft(supplierEmail, subject, body);
    logEmail('Supplier PO Draft', supplierEmail, subject, 'Draft Created', items.length + ' items');
    return { draft: true, to: supplierEmail };
  } else {
    MailApp.sendEmail(supplierEmail, subject, body);
    logEmail('Supplier PO Sent', supplierEmail, subject, 'Sent', items.length + ' items');
    return { sent: true, to: supplierEmail };
  }
}

function sendDailySalesReport(dateStr, cashInDrawer) {
  const cfg = getConfigMap();
  if (!cfg.ownerEmail) return { sent: false, reason: 'Owner email not configured' };

  const targetDate = dateStr ? new Date(dateStr).toDateString() : new Date().toDateString();
  const orders = readAllObjects('Orders');
  const todayPaid = orders.filter(function (o) {
    return o.status === 'Paid' && new Date(o.createdAt).toDateString() === targetDate;
  });

  let revenue = 0, gstTotal = 0, discountTotal = 0;
  const byMode = {};
  const dishCounts = {};

  todayPaid.forEach(function (o) {
    const tot = Number(o.total) || 0;
    revenue += tot;
    gstTotal += Number(o.gst) || 0;
    discountTotal += Number(o.discount) || 0;
    const mode = o.paymentMode || 'UPI';
    byMode[mode] = (byMode[mode] || 0) + tot;
    parseJsonSafe(o.itemsJson, []).forEach(function (i) {
      dishCounts[i.name] = (dishCounts[i.name] || 0) + (Number(i.qty) || 1);
    });
  });

  const topDishes = Object.keys(dishCounts)
    .map(function (n) { return { name: n, qty: dishCounts[n] }; })
    .sort(function (a, b) { return b.qty - a.qty; })
    .slice(0, 5);

  const modeHtml = Object.keys(byMode).map(function (m) {
    return '<li><strong>' + m + ':</strong> ' + cfg.currency + byMode[m].toFixed(2) + '</li>';
  }).join('') || '<li>No paid orders recorded.</li>';

  const dishHtml = topDishes.map(function (d) {
    return '<li>' + d.name + ' — <strong>' + d.qty + ' sold</strong></li>';
  }).join('') || '<li>—</li>';

  const lowCount = readAllObjects('Inventory').filter(function (i) { return Number(i.stock) <= Number(i.minStock); }).length;
  const expectedCash = byMode['Cash'] || 0;
  const cashNote = cashInDrawer !== undefined && cashInDrawer !== ''
    ? '<p><strong>Cash Reconciliation:</strong> Expected ' + cfg.currency + expectedCash.toFixed(2) + ' vs Counted ' + cfg.currency + Number(cashInDrawer).toFixed(2) + ' (Variance: ' + cfg.currency + (Number(cashInDrawer) - expectedCash).toFixed(2) + ')</p>'
    : '';

  const subject = '📊 Daily Closing Report — ' + cfg.restaurantName + ' (' + targetDate + ')';
  const htmlBody =
    '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e8e1d6;border-radius:12px;">' +
    '<h2 style="color:#C84B21;margin-top:0;">Daily Closing Report</h2>' +
    '<p style="color:#6B5F55;margin-top:-10px;">' + cfg.restaurantName + ' · ' + targetDate + '</p>' +
    '<table style="width:100%;background:#F7F4EF;border-radius:8px;padding:12px;margin:14px 0;">' +
    '<tr><td><strong>Paid Orders:</strong> ' + todayPaid.length + '</td><td><strong>Revenue:</strong> ' + cfg.currency + revenue.toFixed(2) + '</td></tr>' +
    '<tr><td><strong>GST Collected:</strong> ' + cfg.currency + gstTotal.toFixed(2) + '</td><td><strong>Discounts:</strong> ' + cfg.currency + discountTotal.toFixed(2) + '</td></tr>' +
    '</table>' +
    '<h4>Payment Breakdown</h4><ul>' + modeHtml + '</ul>' +
    cashNote +
    '<h4>Top Selling Dishes</h4><ul>' + dishHtml + '</ul>' +
    '<p style="color:' + (lowCount > 0 ? '#B42318' : '#256D4C') + ';"><strong>Inventory Status:</strong> ' + (lowCount > 0 ? lowCount + ' items below minimum stock' : 'All items healthy') + '</p>' +
    '</div>';

  MailApp.sendEmail({ to: cfg.ownerEmail, subject: subject, htmlBody: htmlBody });
  logEmail('Daily Closing Report', cfg.ownerEmail, subject, 'Sent', 'Revenue: ' + cfg.currency + revenue.toFixed(2));
  return { sent: true, to: cfg.ownerEmail, revenue: revenue, orders: todayPaid.length };
}

function sendPendingFeedbackEmails(specificOrderId) {
  const cfg = getConfigMap();
  const orders = readAllObjects('Orders');
  const candidates = orders.filter(function (o) {
    if (specificOrderId) return String(o.id) === String(specificOrderId);
    return o.status === 'Paid' && o.customerEmail && !toBool(o.feedbackSent);
  });

  let sentCount = 0;
  candidates.forEach(function (o) {
    const subject = 'How was your meal at ' + cfg.restaurantName + '?';
    const htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;padding:24px;border:1px solid #e8e1d6;border-radius:12px;">' +
      '<h2 style="color:#C84B21;margin-top:0;">Thank you for visiting ' + cfg.restaurantName + '!</h2>' +
      '<p>Hi ' + (o.customerName || 'there') + ', we hope you enjoyed your order <strong>' + o.orderNumber + '</strong>.</p>' +
      '<p>Would you take 20 seconds to share your feedback?</p>' +
      (cfg.googleReviewUrl ? '<p><a href="' + cfg.googleReviewUrl + '" style="display:inline-block;background:#C84B21;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Leave a Google Review</a></p>' : '') +
      '<p style="font-size:12px;color:#6B5F55;">Or simply reply to this email — the owner reads every message.</p>' +
      '</div>';
    try {
      MailApp.sendEmail({ to: o.customerEmail, subject: subject, htmlBody: htmlBody });
      o.feedbackSent = true;
      upsertObject('Orders', o);
      logEmail('Feedback Request', o.customerEmail, subject, 'Sent', 'Order ' + o.orderNumber);
      sentCount++;
    } catch (err) {
      logEmail('Feedback Request', o.customerEmail, subject, 'Error', String(err));
    }
  });

  return { sentCount: sentCount };
}

function sendTelegramMessage(text) {
  const cfg = getConfigMap();
  if (!cfg.telegramBotToken || !cfg.telegramChatId) {
    return { sent: false, reason: 'Telegram token or chat ID missing.' };
  }
  const url = 'https://api.telegram.org/bot' + cfg.telegramBotToken + '/sendMessage';
  const resp = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      chat_id: cfg.telegramChatId,
      text: text
    }),
    muteHttpExceptions: true
  });
  return { sent: resp.getResponseCode() === 200, status: resp.getResponseCode(), body: resp.getContentText() };
}
