import { store } from '../store.js';
import { esc, elapsedMinutes, formatElapsed, showToast } from '../ui-helpers.js';
import { printKot } from '../print.js';
import { openSettleOrderModal } from './pos.js';

let stationFilter = 'All';

export function renderKdsView(root) {
  const state = store.state;
  const activeOrders = state.orders
    .filter((o) => ['New', 'Preparing', 'Ready'].includes(o.status))
    .slice()
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  const stations = ['All', 'Main Kitchen', 'Tandoor & Grill', 'Bar & Drinks', 'Desserts'];
  const visible = activeOrders.filter((o) => {
    if (stationFilter === 'All') return true;
    return (o.items || []).some((i) => i.station === stationFilter);
  });

  const newCnt = activeOrders.filter((o) => o.status === 'New').length;
  const prepCnt = activeOrders.filter((o) => o.status === 'Preparing').length;
  const readyCnt = activeOrders.filter((o) => o.status === 'Ready').length;

  root.innerHTML = `
    <div class="flex-between flex-wrap gap-3 mb-2">
      <div class="chip-row">
        ${stations.map((s) => `
          <button class="chip ${stationFilter === s ? 'active' : ''}" data-station="${esc(s)}">${esc(s)}</button>
        `).join('')}
      </div>
      <div class="flex-center gap-2">
        <span class="badge badge-accent">${newCnt} New</span>
        <span class="badge badge-amber">${prepCnt} Preparing</span>
        <span class="badge badge-green">${readyCnt} Ready</span>
      </div>
    </div>

    ${visible.length === 0 ? `
      <div class="card card-pad mt-3" style="text-align:center;padding:56px 20px;">
        <div style="font-size:34px;margin-bottom:8px;">👨‍🍳</div>
        <h2 style="font-size:16px;">All caught up!</h2>
        <p class="muted text-sm mt-1">No active kitchen tickets for <strong>${esc(stationFilter)}</strong> right now.</p>
      </div>
    ` : `
      <div class="kds-grid mt-3">
        ${visible.map((o) => {
          const mins = elapsedMinutes(o.createdAt);
          const late = mins >= 15 && o.status !== 'Ready';
          const items = stationFilter === 'All' ? o.items : o.items.filter((i) => i.station === stationFilter);
          return `
            <article class="kot-ticket status-${o.status.toLowerCase()}">
              <div class="kot-head">
                <div>
                  <div style="font-size:17px;font-weight:800;">${esc(o.orderNumber)}</div>
                  <div class="text-xs muted fw-600">${esc(o.type)}${o.tableName ? ` · Table ${esc(o.tableName)}` : ''}${o.customerName ? ` · ${esc(o.customerName)}` : ''}</div>
                </div>
                <span class="kot-timer ${late ? 'late' : ''}" data-timer-iso="${esc(o.createdAt)}">${formatElapsed(o.createdAt)}</span>
              </div>
              <div class="kot-body">
                ${items.map((i) => `
                  <div class="kot-item">
                    <span class="kot-qty">${i.qty}×</span>
                    <div style="flex:1;">
                      <div class="fw-600">${esc(i.name)}</div>
                      <div class="text-xs muted">${esc(i.station)}${i.notes ? ` · <strong style="color:var(--accent);">${esc(i.notes)}</strong>` : ''}</div>
                    </div>
                  </div>
                `).join('')}
                ${o.notes ? `<div class="text-xs mt-2" style="background:var(--amber-soft);color:var(--amber);padding:7px 9px;border-radius:6px;font-weight:600;">Note: ${esc(o.notes)}</div>` : ''}
              </div>
              <div class="kot-actions">
                <button class="btn btn-secondary btn-sm" data-print-kot="${esc(o.id)}" title="Print ticket">🖨️</button>
                ${o.status === 'New' ? `<button class="btn btn-dark btn-sm" style="flex:1;" data-kds-status="${esc(o.id)}" data-next="Preparing">Start Preparing</button>` : ''}
                ${o.status === 'Preparing' ? `<button class="btn btn-success btn-sm" style="flex:1;" data-kds-status="${esc(o.id)}" data-next="Ready">Mark Ready</button>` : ''}
                ${o.status === 'Ready' ? `<button class="btn btn-primary btn-sm" style="flex:1;" data-settle="${esc(o.id)}">Serve & Settle</button>` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `}
  `;

  root.querySelectorAll('[data-station]').forEach((btn) => {
    btn.addEventListener('click', () => { stationFilter = btn.dataset.station; renderKdsView(root); });
  });
  root.querySelectorAll('[data-kds-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateOrderStatus(btn.dataset.kdsStatus, btn.dataset.next);
      showToast(`Ticket moved to ${btn.dataset.next}.`, 'success');
    });
  });
  root.querySelectorAll('[data-settle]').forEach((btn) => {
    btn.addEventListener('click', () => openSettleOrderModal(btn.dataset.settle));
  });
  root.querySelectorAll('[data-print-kot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const o = state.orders.find((x) => x.id === btn.dataset.printKot);
      if (o) printKot(o);
    });
  });
}
