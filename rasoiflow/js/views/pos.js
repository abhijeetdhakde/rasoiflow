import { store } from '../store.js';
import { esc, money, showToast, openModal, closeModal } from '../ui-helpers.js';
import { printReceipt, printKot } from '../print.js';
import { generateQrSvg } from '../qr.js';

const ui = {
  category: 'All',
  search: '',
  vegOnly: false,
  orderType: 'Dine-In',
  tableId: '',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  paymentMode: 'UPI',
  discount: 0,
  notes: '',
  cart: [] // { menuId, name, station, price, qty, notes }
};

export function preselectTableForPos(tableId) {
  ui.orderType = 'Dine-In';
  ui.tableId = tableId;
}

function getCartTotals() {
  const subtotal = ui.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const disc = Math.min(subtotal, Math.max(0, Number(ui.discount) || 0));
  const taxable = Math.max(0, subtotal - disc);
  const gstRate = Number(store.state.config.gstDefault) || 5;
  const gst = taxable * (gstRate / 100);
  return { subtotal, discount: disc, gstRate, gst, total: taxable + gst };
}

function addToCart(menuItem) {
  if (!menuItem.available) return;
  const existing = ui.cart.find((c) => c.menuId === menuItem.id);
  if (existing) existing.qty += 1;
  else {
    ui.cart.push({
      menuId: menuItem.id,
      name: menuItem.name,
      station: menuItem.station,
      price: Number(menuItem.price),
      qty: 1,
      notes: ''
    });
  }
}

export function renderPosView(root) {
  const state = store.state;
  const cur = state.config.currency || '₹';
  const categories = ['All', ...new Set(state.menu.map((m) => m.category))];
  const filteredMenu = state.menu.filter((m) => {
    if (ui.category !== 'All' && m.category !== ui.category) return false;
    if (ui.vegOnly && !m.veg) return false;
    if (ui.search && !`${m.name} ${m.category} ${m.station}`.toLowerCase().includes(ui.search.toLowerCase())) return false;
    return true;
  });

  const totals = getCartTotals();
  const availTables = state.tables;
  if (!ui.tableId && availTables.length > 0) {
    const free = availTables.find((t) => t.status === 'Available') || availTables[0];
    ui.tableId = free.id;
  }

  root.innerHTML = `
    <div class="pos-layout">
      <section aria-label="Menu items">
        <div class="card card-pad" style="padding:14px 16px;">
          <div class="flex-between flex-wrap gap-2">
            <div style="flex:1;min-width:200px;">
              <input type="search" class="input" id="pos-search" placeholder="Search dishes, category, or station..." value="${esc(ui.search)}">
            </div>
            <button class="chip ${ui.vegOnly ? 'active' : ''}" id="pos-veg-toggle">
              <span class="veg-dot" style="margin-right:4px;vertical-align:-2px;"></span> Veg Only
            </button>
          </div>
          <div class="chip-row mt-2">
            ${categories.map((cat) => `
              <button class="chip ${ui.category === cat ? 'active' : ''}" data-cat="${esc(cat)}">${esc(cat)}</button>
            `).join('')}
          </div>
        </div>

        <div class="pos-menu-grid" id="pos-menu-grid">
          ${filteredMenu.length === 0 ? `<div class="card card-pad muted" style="grid-column:1/-1;text-align:center;">No matching dishes found.</div>` : ''}
          ${filteredMenu.map((m) => {
            const inCart = ui.cart.find((c) => c.menuId === m.id);
            return `
              <button class="dish-card" data-add-id="${esc(m.id)}" ${!m.available ? 'disabled' : ''}>
                ${inCart ? `<span class="dish-qty-pill">${inCart.qty}</span>` : ''}
                <div class="dish-card-top">
                  <span class="veg-dot ${m.veg ? '' : 'nonveg'}" title="${m.veg ? 'Vegetarian' : 'Non-Vegetarian'}"></span>
                  <span class="dish-station">${esc(m.station)}</span>
                </div>
                <div class="dish-name">${esc(m.name)}</div>
                <div class="flex-between" style="margin-top:auto;">
                  <span class="dish-price">${money(m.price, cur)}</span>
                  ${!m.available ? `<span class="badge badge-red">86'd</span>` : `<span class="text-xs muted">+ Add</span>`}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <aside class="cart-panel" aria-label="Current Order Cart">
        <div class="cart-header">
          <div class="flex-between">
            <h2 style="font-size:15px;font-weight:700;">Current Order</h2>
            ${ui.cart.length ? `<button class="btn btn-ghost btn-sm" id="pos-clear-cart">Clear</button>` : ''}
          </div>
          <div class="segmented" style="width:100%;">
            ${['Dine-In', 'Takeaway', 'Delivery'].map((t) => `
              <button style="flex:1;" class="${ui.orderType === t ? 'active' : ''}" data-type="${t}">${t}</button>
            `).join('')}
          </div>
          ${ui.orderType === 'Dine-In' ? `
            <select class="select" id="pos-table-select" aria-label="Select table">
              ${availTables.map((t) => `<option value="${esc(t.id)}" ${ui.tableId === t.id ? 'selected' : ''}>${esc(t.name)} · ${esc(t.section)} (${t.seats} seats · ${t.status})</option>`).join('')}
            </select>
          ` : ''}
          <div class="form-grid" style="gap:8px;">
            <input type="text" class="input" id="pos-cust-name" placeholder="Guest name" value="${esc(ui.customerName)}" style="padding:7px 10px;font-size:12.5px;">
            <input type="email" class="input" id="pos-cust-email" placeholder="Email for receipt" value="${esc(ui.customerEmail)}" style="padding:7px 10px;font-size:12.5px;">
          </div>
        </div>

        <div class="cart-items">
          ${ui.cart.length === 0 ? `
            <div class="cart-empty">
              <div style="font-size:28px;margin-bottom:6px;">🍽️</div>
              Tap any dish on the left to start an order.<br>
              Inventory auto-deducts from linked recipes.
            </div>
          ` : ui.cart.map((line, idx) => `
            <div class="cart-line">
              <div class="cart-line-top">
                <div style="min-width:0;">
                  <div class="fw-600 text-sm">${esc(line.name)}</div>
                  <div class="text-xs muted">${esc(line.station)}</div>
                </div>
                <div class="fw-700 text-sm tabular">${money(line.price * line.qty, cur)}</div>
              </div>
              <div class="cart-line-controls">
                <div class="qty-stepper">
                  <button data-dec="${idx}" aria-label="Decrease quantity">−</button>
                  <span>${line.qty}</span>
                  <button data-inc="${idx}" aria-label="Increase quantity">+</button>
                </div>
                <input type="text" class="input" data-note="${idx}" placeholder="Note (e.g. less spicy)" value="${esc(line.notes)}" style="padding:4px 8px;font-size:11.5px;flex:1;">
              </div>
            </div>
          `).join('')}
        </div>

        <div class="cart-footer">
          <div class="flex gap-2 mb-2">
            <select class="select" id="pos-pay-mode" style="padding:6px 10px;font-size:12.5px;flex:1;">
              ${['UPI', 'Cash', 'Card'].map((p) => `<option value="${p}" ${ui.paymentMode === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
            <input type="number" min="0" class="input" id="pos-discount" placeholder="Disc ${cur}" value="${ui.discount || ''}" style="width:94px;padding:6px 9px;font-size:12.5px;">
          </div>
          <input type="text" class="input mb-2" id="pos-order-notes" placeholder="Order note (allergy, serve order...)" value="${esc(ui.notes)}" style="padding:6px 10px;font-size:12px;">

          <div class="summary-row"><span>Subtotal</span><span>${money(totals.subtotal, cur)}</span></div>
          ${totals.discount > 0 ? `<div class="summary-row"><span>Discount</span><span>−${money(totals.discount, cur)}</span></div>` : ''}
          <div class="summary-row"><span>GST (${totals.gstRate}%)</span><span>${money(totals.gst, cur)}</span></div>
          <div class="summary-row total"><span>Total Payable</span><span>${money(totals.total, cur)}</span></div>

          <div class="flex gap-2 mt-2">
            <button class="btn btn-dark" style="flex:1;" id="pos-send-kot-btn" ${ui.cart.length === 0 ? 'disabled' : ''}>Send to Kitchen</button>
            <button class="btn btn-primary" style="flex:1;" id="pos-pay-btn" ${ui.cart.length === 0 ? 'disabled' : ''}>Pay & Bill</button>
          </div>
        </div>
      </aside>
    </div>

    <!-- Active Bills Bar -->
    ${renderActiveOrdersStrip(state, cur)}
  `;

  // Bind events
  root.querySelector('#pos-search').addEventListener('input', (e) => {
    ui.search = e.target.value;
    renderPosView(root);
    const inp = root.querySelector('#pos-search');
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  });
  root.querySelector('#pos-veg-toggle').addEventListener('click', () => {
    ui.vegOnly = !ui.vegOnly;
    renderPosView(root);
  });
  root.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.category = btn.dataset.cat;
      renderPosView(root);
    });
  });
  root.querySelectorAll('[data-add-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.menu.find((m) => m.id === btn.dataset.addId);
      if (item) { addToCart(item); renderPosView(root); }
    });
  });
  root.querySelectorAll('[data-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.orderType = btn.dataset.type;
      renderPosView(root);
    });
  });
  const tblSel = root.querySelector('#pos-table-select');
  if (tblSel) tblSel.addEventListener('change', (e) => { ui.tableId = e.target.value; });
  root.querySelector('#pos-cust-name').addEventListener('input', (e) => { ui.customerName = e.target.value; });
  root.querySelector('#pos-cust-email').addEventListener('input', (e) => { ui.customerEmail = e.target.value; });
  root.querySelector('#pos-pay-mode').addEventListener('change', (e) => { ui.paymentMode = e.target.value; });
  root.querySelector('#pos-discount').addEventListener('input', (e) => {
    ui.discount = Number(e.target.value) || 0;
    renderPosView(root);
    const inp = root.querySelector('#pos-discount');
    inp.focus();
  });
  root.querySelector('#pos-order-notes').addEventListener('input', (e) => { ui.notes = e.target.value; });

  const clr = root.querySelector('#pos-clear-cart');
  if (clr) clr.addEventListener('click', () => { ui.cart = []; ui.discount = 0; ui.notes = ''; renderPosView(root); });

  root.querySelectorAll('[data-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.dec);
      ui.cart[idx].qty -= 1;
      if (ui.cart[idx].qty <= 0) ui.cart.splice(idx, 1);
      renderPosView(root);
    });
  });
  root.querySelectorAll('[data-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.inc);
      ui.cart[idx].qty += 1;
      renderPosView(root);
    });
  });
  root.querySelectorAll('[data-note]').forEach((inp) => {
    inp.addEventListener('input', (e) => { ui.cart[Number(inp.dataset.note)].notes = e.target.value; });
  });

  root.querySelector('#pos-send-kot-btn').addEventListener('click', () => {
    if (!ui.cart.length) return;
    const order = store.placeOrder({
      type: ui.orderType,
      tableId: ui.tableId,
      customerName: ui.customerName.trim(),
      customerEmail: ui.customerEmail.trim(),
      items: ui.cart,
      discount: ui.discount,
      paymentMode: ui.paymentMode,
      notes: ui.notes.trim(),
      markPaid: false
    });
    showToast(`Order ${order.orderNumber} sent to Kitchen Display & inventory updated!`, 'success');
    resetCart();
    renderPosView(root);
  });

  root.querySelector('#pos-pay-btn').addEventListener('click', () => {
    if (!ui.cart.length) return;
    const order = store.placeOrder({
      type: ui.orderType,
      tableId: ui.tableId,
      customerName: ui.customerName.trim(),
      customerEmail: ui.customerEmail.trim(),
      items: ui.cart,
      discount: ui.discount,
      paymentMode: ui.paymentMode,
      notes: ui.notes.trim(),
      markPaid: false
    });
    resetCart();
    openSettleOrderModal(order.id);
    renderPosView(root);
  });

  root.querySelectorAll('[data-settle-id]').forEach((btn) => {
    btn.addEventListener('click', () => openSettleOrderModal(btn.dataset.settleId));
  });
  root.querySelectorAll('[data-print-kot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const o = store.state.orders.find((x) => x.id === btn.dataset.printKot);
      if (o) printKot(o);
    });
  });
  root.querySelectorAll('[data-print-bill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const o = store.state.orders.find((x) => x.id === btn.dataset.printBill);
      if (o) printReceipt(o, store.state.config);
    });
  });
}

function resetCart() {
  ui.cart = [];
  ui.customerName = '';
  ui.customerEmail = '';
  ui.customerPhone = '';
  ui.discount = 0;
  ui.notes = '';
}

function renderActiveOrdersStrip(state, cur) {
  const recent = state.orders.slice(0, 6);
  return `
    <section class="card mt-4">
      <div class="card-header">
        <h2 class="card-title">Recent & Open Orders</h2>
        <span class="text-xs muted">${state.orders.filter((o) => ['New', 'Preparing', 'Ready'].includes(o.status)).length} active bills</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Type / Table</th>
              <th>Guest</th>
              <th>Status</th>
              <th class="num">Total</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${recent.map((o) => `
              <tr>
                <td class="fw-700">${esc(o.orderNumber)}</td>
                <td>${esc(o.type)}${o.tableName ? ` · <strong>${esc(o.tableName)}</strong>` : ''}</td>
                <td>${esc(o.customerName || 'Walk-in')}${o.customerEmail ? `<div class="text-xs muted">${esc(o.customerEmail)}</div>` : ''}</td>
                <td>${statusBadge(o.status)}</td>
                <td class="num fw-700">${money(o.total, cur)}</td>
                <td>
                  <div class="flex gap-2">
                    <button class="btn btn-secondary btn-sm" data-print-kot="${esc(o.id)}">KOT</button>
                    <button class="btn btn-secondary btn-sm" data-print-bill="${esc(o.id)}">Bill</button>
                    ${o.status !== 'Paid' && o.status !== 'Cancelled' ? `<button class="btn btn-primary btn-sm" data-settle-id="${esc(o.id)}">Settle</button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function statusBadge(status) {
  const map = {
    New: 'badge-accent',
    Preparing: 'badge-amber',
    Ready: 'badge-green',
    Paid: 'badge-blue',
    Cancelled: 'badge-red'
  };
  return `<span class="badge ${map[status] || 'badge-neutral'}">${esc(status)}</span>`;
}

export function openSettleOrderModal(orderId) {
  const order = store.state.orders.find((o) => o.id === orderId);
  if (!order) return;
  const cur = store.state.config.currency || '₹';
  const cfg = store.state.config;
  const upiLink = `upi://pay?pa=${encodeURIComponent(cfg.upiId || 'merchant@upi')}&pn=${encodeURIComponent(cfg.restaurantName)}&am=${Number(order.total).toFixed(2)}&cu=INR&tn=${encodeURIComponent('Bill ' + order.orderNumber)}`;

  openModal({
    title: `Settle Bill ${order.orderNumber} (${money(order.total, cur)})`,
    bodyHtml: `
      <div class="two-col" style="align-items:center;">
        <div>
          <div class="field">
            <label class="field-label">Payment Mode</label>
            <select class="select" id="settle-mode">
              ${['UPI', 'Cash', 'Card'].map((m) => `<option value="${m}" ${order.paymentMode === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </div>
          <div class="field mt-2">
            <label class="field-label">Guest Email (for Digital Receipt)</label>
            <input type="email" class="input" id="settle-email" placeholder="guest@example.com" value="${esc(order.customerEmail)}">
          </div>
          <label class="flex-center mt-2 text-sm" style="cursor:pointer;">
            <input type="checkbox" id="settle-send-email" ${cfg.autoReceiptEmail ? 'checked' : ''}>
            Send automated receipt email after payment
          </label>
          <div class="card card-pad mt-3" style="background:var(--surface-warm);padding:12px;">
            <div class="summary-row"><span>Items (${order.items.reduce((s, i) => s + i.qty, 0)})</span><span>${money(order.subtotal, cur)}</span></div>
            ${order.discount > 0 ? `<div class="summary-row"><span>Discount</span><span>−${money(order.discount, cur)}</span></div>` : ''}
            <div class="summary-row"><span>GST</span><span>${money(order.gst, cur)}</span></div>
            <div class="summary-row total"><span>Payable</span><span>${money(order.total, cur)}</span></div>
          </div>
        </div>
        <div style="text-align:center;">
          <div class="text-xs muted fw-600 mb-2">ZERO-FEE MERCHANT UPI QR</div>
          <div class="qr-svg-wrap" style="display:inline-block;">${generateQrSvg(upiLink, 154, '#1F1A17')}</div>
          <div class="text-xs fw-600 mt-1">${esc(cfg.upiId || 'Configure UPI ID in Automations')}</div>
        </div>
      </div>
    `,
    footHtml: `
      <button class="btn btn-secondary" id="settle-print-btn">Print GST Bill</button>
      <button class="btn btn-success" id="settle-confirm-btn">Mark Paid</button>
    `,
    onMount(dlg) {
      dlg.querySelector('#settle-print-btn').addEventListener('click', () => printReceipt(order, cfg));
      dlg.querySelector('#settle-confirm-btn').addEventListener('click', () => {
        const mode = dlg.querySelector('#settle-mode').value;
        const email = dlg.querySelector('#settle-email').value.trim();
        const sendEmail = dlg.querySelector('#settle-send-email').checked;
        if (email) order.customerEmail = email;
        store.markOrderPaid(order.id, mode, sendEmail);
        closeModal();
        showToast(
          sendEmail && order.customerEmail
            ? `Order ${order.orderNumber} paid (${mode}) & receipt email logged!`
            : `Order ${order.orderNumber} marked Paid (${mode}).`,
          'success'
        );
      });
    }
  });
}
