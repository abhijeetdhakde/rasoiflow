import { createSeedState } from './seed.js';
import { playKitchenChime, showToast } from './ui-helpers.js';

const STORAGE_KEY = 'rasoiflow_state_v1';

class RestaurantStore {
  constructor() {
    this.listeners = new Set();
    this.state = this.loadState();
    this.syncing = false;
  }

  loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.menu && parsed.config) {
          return parsed;
        }
      }
    } catch (_) {}
    const seeded = createSeedState();
    this.saveToLocal(seeded);
    return seeded;
  }

  saveToLocal(state = this.state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.saveToLocal();
    this.listeners.forEach((fn) => fn(this.state));
  }

  resetDemoData() {
    const gasUrl = this.state.config.gasUrl || '';
    const fresh = createSeedState();
    fresh.config.gasUrl = gasUrl;
    this.state = fresh;
    this.emit();
    showToast('Demo restaurant data restored.', 'success');
  }

  /* ==================== GOOGLE SHEETS API CLIENT ==================== */

  isConnected() {
    return Boolean(this.state.config.gasUrl && this.state.config.gasUrl.startsWith('https://script.google.com/'));
  }

  async callGas(action, payload = {}, { queueOnFail = true } = {}) {
    const url = this.state.config.gasUrl;
    if (!url || !url.startsWith('https://script.google.com/')) {
      return { ok: false, offline: true, local: true };
    }
    try {
      // Use text/plain to prevent CORS preflight OPTIONS failure on Google Apps Script
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, ...payload })
      });
      const json = await resp.json();
      if (json && json.ok) {
        this.state.lastSyncedAt = new Date().toISOString();
        this.saveToLocal();
      }
      return json;
    } catch (err) {
      if (queueOnFail && !['ping', 'bootstrap', 'syncAll'].includes(action)) {
        this.state.syncQueue.push({
          id: 'Q-' + Date.now() + '-' + Math.floor(Math.random() * 999),
          action,
          payload,
          queuedAt: new Date().toISOString()
        });
        this.emit();
      }
      return { ok: false, offline: true, error: String(err) };
    }
  }

  async testConnection(urlOverride) {
    const url = (urlOverride || this.state.config.gasUrl || '').trim();
    if (!url.startsWith('https://script.google.com/')) {
      return { ok: false, error: 'URL must start with https://script.google.com/' };
    }
    try {
      const resp = await fetch(`${url}${url.includes('?') ? '&' : '?'}action=ping`);
      const json = await resp.json();
      return json;
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }

  async pullFromSheets() {
    if (!this.isConnected()) return { ok: false, error: 'No Google Sheets Web App URL saved.' };
    const res = await this.callGas('bootstrap', {}, { queueOnFail: false });
    if (res.ok && res.data) {
      const gasUrl = this.state.config.gasUrl;
      const d = res.data;
      this.state = {
        ...this.state,
        config: {
          ...this.state.config,
          ...d.config,
          gasUrl,
          autoDailyReportEmail: String(d.config.autoDailyReportEmail) === 'true',
          autoLowStockEmail: String(d.config.autoLowStockEmail) === 'true',
          autoSupplierDrafts: String(d.config.autoSupplierDrafts) === 'true',
          autoReceiptEmail: String(d.config.autoReceiptEmail) === 'true',
          autoFeedbackEmail: String(d.config.autoFeedbackEmail) === 'true',
          autoLowRatingAlert: String(d.config.autoLowRatingAlert) === 'true',
          autoTelegramKitchen: String(d.config.autoTelegramKitchen) === 'true'
        },
        tables: d.tables && d.tables.length ? d.tables : this.state.tables,
        menu: d.menu && d.menu.length ? d.menu : this.state.menu,
        orders: d.orders || [],
        inventory: d.inventory && d.inventory.length ? d.inventory : this.state.inventory,
        inventoryLedger: d.inventoryLedger || [],
        staff: d.staff && d.staff.length ? d.staff : this.state.staff,
        emailLog: d.emailLog || [],
        feedback: d.feedback || [],
        lastSyncedAt: new Date().toISOString()
      };
      this.emit();
    }
    return res;
  }

  async pushAllToSheets() {
    if (!this.isConnected()) return { ok: false, error: 'Connect a Google Sheets Web App URL first.' };
    const res = await this.callGas('syncAll', {
      state: {
        config: this.state.config,
        tables: this.state.tables,
        menu: this.state.menu,
        orders: this.state.orders,
        inventory: this.state.inventory,
        inventoryLedger: this.state.inventoryLedger,
        staff: this.state.staff,
        emailLog: this.state.emailLog,
        feedback: this.state.feedback
      }
    }, { queueOnFail: false });
    if (res.ok) {
      this.state.syncQueue = [];
      this.state.lastSyncedAt = new Date().toISOString();
      this.emit();
    }
    return res;
  }

  async flushSyncQueue() {
    if (this.syncing || !this.isConnected() || this.state.syncQueue.length === 0) return { flushed: 0 };
    this.syncing = true;
    const remaining = [];
    let flushed = 0;
    for (const item of this.state.syncQueue) {
      const res = await this.callGas(item.action, item.payload, { queueOnFail: false });
      if (res.ok) flushed++;
      else remaining.push(item);
    }
    this.state.syncQueue = remaining;
    this.syncing = false;
    this.emit();
    return { flushed, remaining: remaining.length };
  }

  /* ==================== DOMAIN HELPERS ==================== */

  getLowStockItems() {
    return this.state.inventory.filter((i) => Number(i.stock) <= Number(i.minStock));
  }

  getDishCost(menuItem) {
    if (!menuItem || !Array.isArray(menuItem.recipe)) return 0;
    return menuItem.recipe.reduce((sum, r) => {
      const ing = this.state.inventory.find((i) => i.id === r.ingredientId);
      return sum + (ing ? Number(ing.unitCost) * Number(r.qty) : 0);
    }, 0);
  }

  logEmailLocal(type, recipient, subject, status, details = '') {
    this.state.emailLog.unshift({
      id: 'LOG-' + Date.now() + '-' + Math.floor(Math.random() * 999),
      timestamp: new Date().toISOString(),
      type,
      recipient,
      subject,
      status,
      details
    });
    if (this.state.emailLog.length > 200) this.state.emailLog.pop();
  }

  updateConfig(partial) {
    this.state.config = { ...this.state.config, ...partial };
    this.emit();
    if (this.isConnected()) {
      this.callGas('saveConfig', { config: this.state.config });
    }
  }

  /* ==================== ORDERS & KDS ==================== */

  placeOrder({ type, tableId, customerName, customerEmail, customerPhone, items, discount = 0, paymentMode = 'UPI', notes = '', markPaid = false }) {
    const subtotal = items.reduce((s, i) => s + Number(i.price) * Number(i.qty), 0);
    const clampedDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
    const taxable = Math.max(0, subtotal - clampedDiscount);
    const gstRate = Number(this.state.config.gstDefault) || 5;
    const gst = Number((taxable * (gstRate / 100)).toFixed(2));
    const total = Number((taxable + gst).toFixed(2));

    const table = this.state.tables.find((t) => t.id === tableId);
    const seq = this.state.nextOrderSeq++;
    const order = {
      id: `ORD-${seq}`,
      orderNumber: `#${seq}`,
      createdAt: new Date().toISOString(),
      type,
      tableId: type === 'Dine-In' ? (tableId || '') : '',
      tableName: type === 'Dine-In' && table ? table.name : '',
      customerName: customerName || '',
      customerEmail: customerEmail || '',
      customerPhone: customerPhone || '',
      items: items.map((i) => ({ ...i })),
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(clampedDiscount.toFixed(2)),
      gst,
      total,
      paymentMode,
      status: markPaid ? 'Paid' : 'New',
      notes: notes || '',
      readyAt: markPaid ? new Date().toISOString() : '',
      paidAt: markPaid ? new Date().toISOString() : '',
      receiptSent: false,
      feedbackSent: false
    };

    this.state.orders.unshift(order);

    // Update table state
    if (type === 'Dine-In' && table) {
      table.status = markPaid ? 'Available' : 'Occupied';
      table.currentOrderId = markPaid ? '' : order.id;
    }

    // Auto-deduct recipe inventory locally
    order.items.forEach((line) => {
      const m = this.state.menu.find((x) => x.id === line.menuId);
      if (!m || !Array.isArray(m.recipe)) return;
      m.recipe.forEach((r) => {
        const delta = -(Number(r.qty) * Number(line.qty));
        if (delta < 0) {
          this.adjustStockLocal(r.ingredientId, delta, 'Order Deduction', `Order ${order.orderNumber} (${line.name})`, order.id);
        }
      });
    });

    // Trigger receipt log locally when auto-sending
    if (markPaid && this.state.config.autoReceiptEmail && order.customerEmail) {
      order.receiptSent = true;
      this.logEmailLocal(
        'Customer Receipt',
        order.customerEmail,
        `Your Bill ${order.orderNumber} — ${this.state.config.restaurantName}`,
        this.isConnected() ? 'Queued via Gmail' : 'Simulated',
        `Total ${this.state.config.currency}${order.total.toFixed(2)} (${paymentMode})`
      );
    }

    // Low-stock trigger notice
    if (this.state.config.autoLowStockEmail && this.getLowStockItems().length > 0 && !this.isConnected()) {
      // Avoid spamming duplicate logs per order
      const recent = this.state.emailLog[0];
      if (!recent || recent.type !== 'Low Stock Alert' || (Date.now() - new Date(recent.timestamp).getTime()) > 120000) {
        this.logEmailLocal(
          'Low Stock Alert',
          this.state.config.ownerEmail || 'owner@example.com',
          `Low Stock Alert (${this.getLowStockItems().length} items) — ${this.state.config.restaurantName}`,
          'Simulated',
          'Auto-triggered after recipe inventory deduction'
        );
      }
    }

    playKitchenChime();
    this.emit();

    if (this.isConnected()) {
      this.callGas('saveOrder', { order });
    }

    return order;
  }

  updateOrderStatus(orderId, status) {
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order) return;
    order.status = status;
    if (status === 'Ready') order.readyAt = new Date().toISOString();
    if (status === 'Cancelled' && order.tableId) {
      const tbl = this.state.tables.find((t) => t.id === order.tableId);
      if (tbl) { tbl.status = 'Available'; tbl.currentOrderId = ''; }
    }
    this.emit();
    if (this.isConnected()) {
      this.callGas('updateOrderStatus', { orderId, status, tableId: order.tableId });
    }
  }

  markOrderPaid(orderId, paymentMode, sendReceipt = true) {
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order) return null;
    order.status = 'Paid';
    order.paymentMode = paymentMode || order.paymentMode || 'UPI';
    order.paidAt = new Date().toISOString();

    if (order.tableId) {
      const tbl = this.state.tables.find((t) => t.id === order.tableId);
      if (tbl) { tbl.status = 'Available'; tbl.currentOrderId = ''; }
    }

    if (sendReceipt && order.customerEmail) {
      order.receiptSent = true;
      this.logEmailLocal(
        'Customer Receipt',
        order.customerEmail,
        `Your Bill ${order.orderNumber} — ${this.state.config.restaurantName}`,
        this.isConnected() ? 'Sent via Gmail' : 'Simulated',
        `Paid via ${order.paymentMode}`
      );
    }

    this.emit();
    if (this.isConnected()) {
      this.callGas('markOrderPaid', { orderId, paymentMode: order.paymentMode, sendReceipt });
    }
    return order;
  }

  /* ==================== MENU ==================== */

  saveMenuItem(item) {
    const idx = this.state.menu.findIndex((m) => m.id === item.id);
    if (idx >= 0) this.state.menu[idx] = { ...item };
    else {
      item.id = 'M-' + Date.now();
      this.state.menu.push(item);
    }
    this.emit();
    if (this.isConnected()) this.callGas('saveMenuItem', { item });
    return item;
  }

  deleteMenuItem(id) {
    this.state.menu = this.state.menu.filter((m) => m.id !== id);
    this.emit();
    if (this.isConnected()) this.callGas('deleteMenuItem', { id });
  }

  /* ==================== INVENTORY ==================== */

  adjustStockLocal(itemId, delta, type, reason, refOrderId = '') {
    const item = this.state.inventory.find((i) => i.id === itemId);
    if (!item) return null;
    const newStock = Math.max(0, Number((Number(item.stock) + Number(delta)).toFixed(3)));
    item.stock = newStock;
    item.lastUpdated = new Date().toISOString();
    this.state.inventoryLedger.unshift({
      id: 'LED-' + Date.now() + '-' + Math.floor(Math.random() * 999),
      timestamp: new Date().toISOString(),
      itemId: item.id,
      itemName: item.name,
      type,
      delta: Number(delta),
      newStock,
      reason,
      refOrderId,
      valueImpact: Number((Number(delta) * Number(item.unitCost || 0)).toFixed(2))
    });
    if (this.state.inventoryLedger.length > 300) this.state.inventoryLedger.pop();
    return item;
  }

  adjustStock(itemId, delta, type, reason) {
    const item = this.adjustStockLocal(itemId, delta, type, reason);
    this.emit();
    if (this.isConnected()) {
      this.callGas('adjustStock', { itemId, delta, type, reason });
    }
    return item;
  }

  saveInventoryItem(item) {
    const idx = this.state.inventory.findIndex((i) => i.id === item.id);
    item.lastUpdated = new Date().toISOString();
    if (idx >= 0) this.state.inventory[idx] = { ...item };
    else {
      item.id = 'INV-' + Date.now();
      this.state.inventory.push(item);
    }
    this.emit();
    if (this.isConnected()) this.callGas('saveInventoryItem', { item });
    return item;
  }

  /* ==================== TABLES & STAFF ==================== */

  saveTable(table) {
    const idx = this.state.tables.findIndex((t) => t.id === table.id);
    if (idx >= 0) this.state.tables[idx] = { ...table };
    else {
      table.id = 'T-' + Date.now();
      this.state.tables.push(table);
    }
    this.emit();
    if (this.isConnected()) this.callGas('saveTable', { table });
  }

  saveStaff(person) {
    const idx = this.state.staff.findIndex((s) => s.id === person.id);
    if (idx >= 0) this.state.staff[idx] = { ...person };
    else {
      person.id = 'ST-' + Date.now();
      this.state.staff.push(person);
    }
    this.emit();
    if (this.isConnected()) this.callGas('saveStaff', { staff: person });
  }

  toggleAttendance(staffId) {
    const s = this.state.staff.find((x) => x.id === staffId);
    if (!s) return;
    s.checkedIn = !s.checkedIn;
    if (s.checkedIn) s.lastCheckIn = new Date().toISOString();
    this.emit();
    if (this.isConnected()) this.callGas('toggleAttendance', { staffId, checkedIn: s.checkedIn });
  }

  /* ==================== FEEDBACK & EMAIL ACTIONS ==================== */

  submitFeedback({ orderId, customerName, customerEmail, rating, comment }) {
    const fb = {
      id: 'FB-' + Date.now(),
      timestamp: new Date().toISOString(),
      orderId,
      customerName,
      customerEmail,
      rating: Number(rating),
      comment
    };
    this.state.feedback.unshift(fb);
    if (this.state.config.autoLowRatingAlert && fb.rating <= 3) {
      this.logEmailLocal(
        'Low Rating Alert',
        this.state.config.ownerEmail || 'owner@example.com',
        `Low Rating Alert (${fb.rating}/5) — ${this.state.config.restaurantName}`,
        this.isConnected() ? 'Sent via Gmail' : 'Simulated',
        comment || 'No comment'
      );
    }
    this.emit();
    if (this.isConnected()) this.callGas('submitFeedback', { feedback: fb });
    return fb;
  }

  async triggerDailyReport(cashInDrawer = '') {
    const metrics = this.computeAnalytics();
    const subject = `📊 Daily Closing Report — ${this.state.config.restaurantName}`;
    if (this.isConnected()) {
      const res = await this.callGas('sendDailyReport', { cashInDrawer }, { queueOnFail: false });
      if (res.ok) {
        this.logEmailLocal('Daily Closing Report', this.state.config.ownerEmail, subject, 'Sent via Gmail', `Revenue ${this.state.config.currency}${metrics.todayRevenue.toFixed(2)}`);
        this.emit();
        return res;
      }
      return res;
    }
    this.logEmailLocal('Daily Closing Report', this.state.config.ownerEmail || 'owner@example.com', subject, 'Simulated', `Revenue ${this.state.config.currency}${metrics.todayRevenue.toFixed(2)} (Connect Google Sheets to deliver via Gmail)`);
    this.emit();
    return { ok: true, simulated: true };
  }

  async triggerLowStockEmails(createDrafts = true) {
    const low = this.getLowStockItems();
    if (low.length === 0) return { ok: false, error: 'All inventory levels are above minimum stock.' };
    if (this.isConnected()) {
      const res = await this.callGas('sendLowStockAlerts', { createDrafts }, { queueOnFail: false });
      if (res.ok) {
        this.logEmailLocal('Low Stock Alert', this.state.config.ownerEmail, `Low Stock Alert (${low.length} items)`, 'Sent via Gmail', `${res.data?.draftsCreated || 0} supplier drafts created`);
        this.emit();
      }
      return res;
    }
    this.logEmailLocal('Low Stock Alert', this.state.config.ownerEmail || 'owner@example.com', `Low Stock Alert (${low.length} items)`, 'Simulated', low.map((i) => i.name).join(', '));
    if (createDrafts) {
      const suppliers = [...new Set(low.map((i) => i.supplierEmail).filter(Boolean))];
      suppliers.forEach((email) => {
        this.logEmailLocal('Supplier PO Draft', email, `Purchase Order — ${this.state.config.restaurantName}`, 'Simulated Draft', 'Connect Google Sheets to create real Gmail drafts');
      });
    }
    this.emit();
    return { ok: true, simulated: true, count: low.length };
  }

  async triggerSupplierPO(supplierEmail, supplierName, items, asDraft = true) {
    if (this.isConnected()) {
      const res = await this.callGas('sendSupplierPO', { supplierEmail, supplierName, items, asDraft }, { queueOnFail: false });
      if (res.ok) {
        this.logEmailLocal(asDraft ? 'Supplier PO Draft' : 'Supplier PO Sent', supplierEmail, `Purchase Order — ${supplierName}`, asDraft ? 'Draft Created' : 'Sent via Gmail', `${items.length} items`);
        this.emit();
      }
      return res;
    }
    this.logEmailLocal(asDraft ? 'Supplier PO Draft' : 'Supplier PO Sent', supplierEmail, `Purchase Order — ${supplierName}`, 'Simulated', `${items.length} items`);
    this.emit();
    return { ok: true, simulated: true };
  }

  async triggerFeedbackEmails() {
    const pending = this.state.orders.filter((o) => o.status === 'Paid' && o.customerEmail && !o.feedbackSent);
    if (pending.length === 0) return { ok: false, error: 'No pending customer feedback emails.' };
    if (this.isConnected()) {
      const res = await this.callGas('sendFeedbackEmails', {}, { queueOnFail: false });
      if (res.ok) {
        pending.forEach((o) => { o.feedbackSent = true; });
        this.logEmailLocal('Feedback Request', `${pending.length} customers`, `How was your meal at ${this.state.config.restaurantName}?`, 'Sent via Gmail', `Sent to ${res.data?.sentCount ?? pending.length} guests`);
        this.emit();
      }
      return res;
    }
    pending.forEach((o) => {
      o.feedbackSent = true;
      this.logEmailLocal('Feedback Request', o.customerEmail, `How was your meal at ${this.state.config.restaurantName}?`, 'Simulated', `Order ${o.orderNumber}`);
    });
    this.emit();
    return { ok: true, simulated: true, sentCount: pending.length };
  }

  async triggerCustomerReceipt(order) {
    if (!order.customerEmail) return { ok: false, error: 'Add a customer email address first.' };
    if (this.isConnected()) {
      const res = await this.callGas('sendCustomerReceipt', { order }, { queueOnFail: false });
      if (res.ok) {
        order.receiptSent = true;
        this.logEmailLocal('Customer Receipt', order.customerEmail, `Your Bill ${order.orderNumber}`, 'Sent via Gmail', `Total ${this.state.config.currency}${order.total.toFixed(2)}`);
        this.emit();
      }
      return res;
    }
    order.receiptSent = true;
    this.logEmailLocal('Customer Receipt', order.customerEmail, `Your Bill ${order.orderNumber}`, 'Simulated', `Total ${this.state.config.currency}${order.total.toFixed(2)}`);
    this.emit();
    return { ok: true, simulated: true };
  }

  /* ==================== ANALYTICS ==================== */

  computeAnalytics() {
    const todayStr = new Date().toDateString();
    const paidOrders = this.state.orders.filter((o) => o.status === 'Paid' && new Date(o.createdAt).toDateString() === todayStr);
    const allOrdersToday = this.state.orders.filter((o) => new Date(o.createdAt).toDateString() === todayStr && o.status !== 'Cancelled');

    const todayRevenue = paidOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const todayGst = paidOrders.reduce((s, o) => s + Number(o.gst || 0), 0);
    const todayDiscount = paidOrders.reduce((s, o) => s + Number(o.discount || 0), 0);
    const avgOrderValue = paidOrders.length ? todayRevenue / paidOrders.length : 0;

    // Estimated recipe food cost across paid orders
    let totalRecipeCost = 0;
    let totalSubtotal = 0;
    const byMode = {};
    const dishMap = {};
    const orderHours = paidOrders.map((o) => new Date(o.createdAt).getHours());
    const minHour = orderHours.length ? Math.min(10, ...orderHours) : 10;
    const maxHour = orderHours.length ? Math.max(22, ...orderHours) : 22;
    const hourly = Array.from({ length: maxHour - minHour + 1 }, (_, idx) => ({ hour: minHour + idx, revenue: 0, orders: 0 }));

    paidOrders.forEach((o) => {
      const mode = o.paymentMode || 'UPI';
      byMode[mode] = (byMode[mode] || 0) + Number(o.total || 0);
      totalSubtotal += Number(o.subtotal || 0);
      const hr = new Date(o.createdAt).getHours();
      const bucket = hourly.find((h) => h.hour === hr);
      if (bucket) { bucket.revenue += Number(o.total || 0); bucket.orders++; }

      (o.items || []).forEach((line) => {
        const m = this.state.menu.find((x) => x.id === line.menuId);
        totalRecipeCost += this.getDishCost(m) * Number(line.qty || 1);
        if (!dishMap[line.name]) dishMap[line.name] = { name: line.name, qty: 0, revenue: 0 };
        dishMap[line.name].qty += Number(line.qty || 1);
        dishMap[line.name].revenue += Number(line.price) * Number(line.qty || 1);
      });
    });

    const foodCostPct = totalSubtotal > 0 ? (totalRecipeCost / totalSubtotal) * 100 : 0;

    // Average prep time
    const timed = allOrdersToday.filter((o) => o.readyAt);
    const avgPrepMins = timed.length
      ? timed.reduce((s, o) => s + Math.max(1, (new Date(o.readyAt) - new Date(o.createdAt)) / 60000), 0) / timed.length
      : 0;

    // Wastage today
    const wasteValue = this.state.inventoryLedger
      .filter((l) => l.type === 'Wastage' && new Date(l.timestamp).toDateString() === todayStr)
      .reduce((s, l) => s + Math.abs(Number(l.valueImpact || 0)), 0);

    const topDishes = Object.values(dishMap).sort((a, b) => b.revenue - a.revenue).slice(0, 6);

    return {
      todayRevenue,
      todayGst,
      todayDiscount,
      paidCount: paidOrders.length,
      openCount: this.state.orders.filter((o) => ['New', 'Preparing', 'Ready'].includes(o.status)).length,
      avgOrderValue,
      foodCostPct,
      avgPrepMins,
      wasteValue,
      byMode,
      hourly,
      topDishes,
      expectedCash: byMode.Cash || 0
    };
  }
}

export const store = new RestaurantStore();
