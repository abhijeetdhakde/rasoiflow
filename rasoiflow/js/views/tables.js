import { store } from '../store.js';
import { esc, money, elapsedMinutes, showToast, openModal, closeModal } from '../ui-helpers.js';
import { preselectTableForPos, openSettleOrderModal } from './pos.js';

export function renderTablesView(root, navigate) {
  const state = store.state;
  const cur = state.config.currency || '₹';
  const sections = [...new Set(state.tables.map((t) => t.section))];
  const occupiedCount = state.tables.filter((t) => t.status === 'Occupied').length;
  const reservedCount = state.tables.filter((t) => t.status === 'Reserved').length;
  const availableCount = state.tables.filter((t) => t.status === 'Available').length;

  root.innerHTML = `
    <div class="kpi-grid mb-2">
      <div class="kpi-card"><div class="kpi-label">Available</div><div class="kpi-value" style="color:var(--green);">${availableCount}</div></div>
      <div class="kpi-card"><div class="kpi-label">Occupied</div><div class="kpi-value" style="color:var(--accent);">${occupiedCount}</div></div>
      <div class="kpi-card"><div class="kpi-label">Reserved</div><div class="kpi-value" style="color:var(--amber);">${reservedCount}</div></div>
      <div class="kpi-card flex-between" style="align-items:center;">
        <div><div class="kpi-label">Total Seats</div><div class="kpi-value">${state.tables.reduce((s, t) => s + Number(t.seats), 0)}</div></div>
        <button class="btn btn-primary btn-sm" id="add-table-btn">+ Table</button>
      </div>
    </div>

    ${sections.map((sec) => {
      const list = state.tables.filter((t) => t.section === sec);
      return `
        <section class="mt-4">
          <h2 style="font-size:15px;font-weight:700;margin-bottom:10px;">${esc(sec)}</h2>
          <div class="tables-grid">
            ${list.map((t) => {
              const order = t.currentOrderId ? state.orders.find((o) => o.id === t.currentOrderId) : null;
              const badgeCls = t.status === 'Occupied' ? 'badge-accent' : t.status === 'Reserved' ? 'badge-amber' : 'badge-green';
              return `
                <div class="table-tile ${t.status.toLowerCase()}">
                  <div class="flex-between">
                    <span class="table-num">${esc(t.name)}</span>
                    <span class="badge ${badgeCls}">${esc(t.status)}</span>
                  </div>
                  <div class="text-xs muted">${t.seats} Seats · ${esc(t.section)}</div>
                  ${order ? `
                    <div class="text-sm fw-600" style="padding:8px 10px;background:var(--bg);border-radius:8px;">
                      <div>${esc(order.orderNumber)} · ${money(order.total, cur)}</div>
                      <div class="text-xs muted">${esc(order.status)} · ${elapsedMinutes(order.createdAt)}m ago</div>
                    </div>
                  ` : `<div class="text-xs muted" style="min-height:42px;display:flex;align-items:center;">Ready for guests</div>`}
                  <div class="flex gap-2" style="margin-top:auto;">
                    ${order ? `
                      <button class="btn btn-primary btn-sm" style="flex:1;" data-settle="${esc(order.id)}">Settle</button>
                    ` : `
                      <button class="btn btn-dark btn-sm" style="flex:1;" data-order-table="${esc(t.id)}">Take Order</button>
                    `}
                    <button class="btn btn-secondary btn-sm" data-toggle-reserve="${esc(t.id)}" title="Toggle Reserved">${t.status === 'Reserved' ? 'Free' : 'Hold'}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      `;
    }).join('')}
  `;

  root.querySelector('#add-table-btn').addEventListener('click', () => {
    openModal({
      title: 'Add New Table',
      bodyHtml: `
        <div class="form-grid">
          <div class="field"><label class="field-label">Table Name</label><input class="input" id="tbl-name" placeholder="e.g. T-07"></div>
          <div class="field"><label class="field-label">Seats</label><input class="input" id="tbl-seats" type="number" min="1" value="4"></div>
          <div class="field full"><label class="field-label">Section</label><input class="input" id="tbl-section" value="Main Hall"></div>
        </div>
      `,
      footHtml: `<button class="btn btn-primary" id="save-tbl-btn">Save Table</button>`,
      onMount(dlg) {
        dlg.querySelector('#save-tbl-btn').addEventListener('click', () => {
          const name = dlg.querySelector('#tbl-name').value.trim();
          if (!name) return showToast('Enter a table name.', 'warn');
          store.saveTable({
            name,
            seats: Number(dlg.querySelector('#tbl-seats').value) || 4,
            section: dlg.querySelector('#tbl-section').value.trim() || 'Main Hall',
            status: 'Available',
            currentOrderId: ''
          });
          closeModal();
          showToast(`Table ${name} added.`, 'success');
        });
      }
    });
  });

  root.querySelectorAll('[data-order-table]').forEach((btn) => {
    btn.addEventListener('click', () => {
      preselectTableForPos(btn.dataset.orderTable);
      navigate('pos');
    });
  });
  root.querySelectorAll('[data-settle]').forEach((btn) => {
    btn.addEventListener('click', () => openSettleOrderModal(btn.dataset.settle));
  });
  root.querySelectorAll('[data-toggle-reserve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.tables.find((x) => x.id === btn.dataset.toggleReserve);
      if (!t) return;
      if (t.status === 'Occupied') return showToast('Clear the active bill first.', 'warn');
      t.status = t.status === 'Reserved' ? 'Available' : 'Reserved';
      store.saveTable(t);
    });
  });
}
