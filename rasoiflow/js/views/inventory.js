import { store } from '../store.js';
import { esc, money, formatDateTime, showToast, openModal, closeModal } from '../ui-helpers.js';

let activeTab = 'stock';

export function renderInventoryView(root) {
  const state = store.state;
  const cur = state.config.currency || '₹';
  const lowItems = store.getLowStockItems();
  const totalValue = state.inventory.reduce((s, i) => s + Number(i.stock) * Number(i.unitCost), 0);

  root.innerHTML = `
    <div class="kpi-grid mb-2">
      <div class="kpi-card"><div class="kpi-label">Ingredients Tracked</div><div class="kpi-value">${state.inventory.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Low / Critical Stock</div><div class="kpi-value" style="color:${lowItems.length ? 'var(--red)' : 'var(--green)'};">${lowItems.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Stock Value</div><div class="kpi-value">${money(totalValue, cur)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Today's Ledger Entries</div><div class="kpi-value">${state.inventoryLedger.length}</div></div>
    </div>

    <div class="flex-between flex-wrap gap-2 mt-3 mb-2">
      <div class="segmented">
        <button class="${activeTab === 'stock' ? 'active' : ''}" data-inv-tab="stock">Stock Levels</button>
        <button class="${activeTab === 'po' ? 'active' : ''}" data-inv-tab="po">Low Stock & POs (${lowItems.length})</button>
        <button class="${activeTab === 'ledger' ? 'active' : ''}" data-inv-tab="ledger">Ledger & Wastage</button>
      </div>
      <div class="flex gap-2">
        <button class="btn btn-secondary btn-sm" id="email-low-stock-btn">✉️ Email Low-Stock Alerts</button>
        <button class="btn btn-primary btn-sm" id="add-inv-btn">+ Add Ingredient</button>
      </div>
    </div>

    ${activeTab === 'stock' ? renderStockTable(state, cur) : ''}
    ${activeTab === 'po' ? renderPoPanel(lowItems, cur) : ''}
    ${activeTab === 'ledger' ? renderLedgerTable(state, cur) : ''}
  `;

  root.querySelectorAll('[data-inv-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { activeTab = btn.dataset.invTab; renderInventoryView(root); });
  });
  root.querySelector('#add-inv-btn').addEventListener('click', () => openInventoryModal(null));
  root.querySelector('#email-low-stock-btn').addEventListener('click', async () => {
    const res = await store.triggerLowStockEmails(true);
    if (res.ok) {
      showToast(res.simulated ? 'Low-stock email & supplier PO drafts logged (connect Google Sheets for live Gmail).' : 'Low-stock alerts & supplier Gmail drafts sent!', 'success');
    } else {
      showToast(res.error || 'No low-stock items found.', 'warn');
    }
  });

  root.querySelectorAll('[data-adjust-id]').forEach((btn) => {
    btn.addEventListener('click', () => openAdjustModal(btn.dataset.adjustId, btn.dataset.adjustType));
  });
  root.querySelectorAll('[data-edit-inv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = state.inventory.find((x) => x.id === btn.dataset.editInv);
      if (i) openInventoryModal(i);
    });
  });
  root.querySelectorAll('[data-send-po]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.dataset.sendPo;
      const name = btn.dataset.supName;
      const items = lowItems.filter((i) => i.supplierEmail === email);
      const asDraft = btn.dataset.asDraft === 'true';
      const res = await store.triggerSupplierPO(email, name, items, asDraft);
      if (res.ok) showToast(asDraft ? `PO draft created for ${name}!` : `PO emailed to ${name}!`, 'success');
      else showToast(res.error || 'Failed to send PO.', 'error');
    });
  });
}

function renderStockTable(state, cur) {
  return `
    <div class="card mt-2">
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Ingredient</th>
              <th>Status</th>
              <th class="num">Current</th>
              <th class="num">Min</th>
              <th class="num">Unit Cost</th>
              <th>Supplier</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${state.inventory.map((i) => {
              const isCrit = Number(i.stock) <= Number(i.minStock) * 0.5;
              const isLow = Number(i.stock) <= Number(i.minStock);
              const badge = isCrit ? `<span class="badge badge-red">Critical</span>` : isLow ? `<span class="badge badge-amber">Low</span>` : `<span class="badge badge-green">OK</span>`;
              return `
                <tr>
                  <td><strong>${esc(i.name)}</strong><div class="text-xs muted">${esc(i.category)}</div></td>
                  <td>${badge}</td>
                  <td class="num fw-700">${Number(i.stock).toFixed(2)} ${esc(i.unit)}</td>
                  <td class="num muted">${i.minStock} ${esc(i.unit)}</td>
                  <td class="num">${money(i.unitCost, cur)}/${esc(i.unit)}</td>
                  <td><div class="text-sm">${esc(i.supplierName || '—')}</div><div class="text-xs muted">${esc(i.supplierEmail || '')}</div></td>
                  <td>
                    <div class="flex gap-2">
                      <button class="btn btn-success btn-sm" data-adjust-id="${esc(i.id)}" data-adjust-type="Restock">+ In</button>
                      <button class="btn btn-danger btn-sm" data-adjust-id="${esc(i.id)}" data-adjust-type="Wastage">Waste</button>
                      <button class="btn btn-secondary btn-sm" data-edit-inv="${esc(i.id)}">Edit</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderPoPanel(lowItems, cur) {
  if (!lowItems.length) {
    return `<div class="card card-pad mt-2" style="text-align:center;padding:42px;"><div style="font-size:28px;">✅</div><div class="fw-700 mt-1">All ingredients are above minimum stock!</div></div>`;
  }
  const bySupplier = {};
  lowItems.forEach((i) => {
    const key = i.supplierEmail || 'unassigned';
    if (!bySupplier[key]) bySupplier[key] = { name: i.supplierName || 'Unassigned Supplier', email: i.supplierEmail || '', items: [] };
    bySupplier[key].items.push(i);
  });

  return `
    <div class="two-col mt-2">
      ${Object.values(bySupplier).map((grp) => {
        const estCost = grp.items.reduce((s, i) => {
          const reorder = Math.max(Number(i.minStock) * 2 - Number(i.stock), Number(i.minStock));
          return s + reorder * Number(i.unitCost);
        }, 0);
        return `
          <div class="card card-pad">
            <div class="flex-between">
              <div>
                <h3 class="card-title">${esc(grp.name)}</h3>
                <div class="text-xs muted">${esc(grp.email || 'Add supplier email')}</div>
              </div>
              <span class="badge badge-amber">Est. ${money(estCost, cur)}</span>
            </div>
            <ul style="margin:12px 0;padding-left:18px;font-size:13px;">
              ${grp.items.map((i) => {
                const reorder = Math.max(Number(i.minStock) * 2 - Number(i.stock), Number(i.minStock));
                return `<li><strong>${esc(i.name)}</strong>: ${i.stock} ${esc(i.unit)} left → Order <strong>${reorder.toFixed(1)} ${esc(i.unit)}</strong></li>`;
              }).join('')}
            </ul>
            <div class="flex gap-2">
              <button class="btn btn-secondary btn-sm" style="flex:1;" data-send-po="${esc(grp.email)}" data-sup-name="${esc(grp.name)}" data-as-draft="true" ${!grp.email ? 'disabled' : ''}>Draft Gmail PO</button>
              <button class="btn btn-primary btn-sm" style="flex:1;" data-send-po="${esc(grp.email)}" data-sup-name="${esc(grp.name)}" data-as-draft="false" ${!grp.email ? 'disabled' : ''}>Send PO Email</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderLedgerTable(state, cur) {
  return `
    <div class="card mt-2">
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Ingredient</th>
              <th>Type</th>
              <th class="num">Change</th>
              <th class="num">New Stock</th>
              <th class="num">Value Impact</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            ${state.inventoryLedger.slice(0, 60).map((l) => `
              <tr>
                <td class="text-xs muted">${esc(formatDateTime(l.timestamp))}</td>
                <td class="fw-600">${esc(l.itemName)}</td>
                <td><span class="badge ${l.type === 'Wastage' ? 'badge-red' : l.type === 'Restock' ? 'badge-green' : 'badge-neutral'}">${esc(l.type)}</span></td>
                <td class="num fw-700" style="color:${l.delta < 0 ? 'var(--red)' : 'var(--green)'};">${l.delta > 0 ? '+' : ''}${Number(l.delta).toFixed(2)}</td>
                <td class="num">${Number(l.newStock).toFixed(2)}</td>
                <td class="num">${money(l.valueImpact, cur)}</td>
                <td class="text-xs muted">${esc(l.reason)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openAdjustModal(itemId, type) {
  const item = store.state.inventory.find((i) => i.id === itemId);
  if (!item) return;
  openModal({
    title: `${type === 'Restock' ? 'Restock' : 'Log Wastage'} — ${item.name}`,
    bodyHtml: `
      <div class="text-sm muted mb-2">Current stock: <strong>${item.stock} ${esc(item.unit)}</strong></div>
      <div class="form-grid">
        <div class="field"><label class="field-label">Quantity (${esc(item.unit)})</label><input class="input" id="adj-qty" type="number" step="0.1" min="0.1" value="1"></div>
        <div class="field"><label class="field-label">Entry Type</label>
          <select class="select" id="adj-type">
            <option ${type === 'Restock' ? 'selected' : ''}>Restock</option>
            <option ${type === 'Wastage' ? 'selected' : ''}>Wastage</option>
            <option>Adjustment</option>
          </select>
        </div>
        <div class="field full"><label class="field-label">Reason / Vendor Invoice</label><input class="input" id="adj-reason" placeholder="${type === 'Restock' ? 'e.g. Morning delivery #INV-22' : 'e.g. Spoilage / prep trim'}"></div>
      </div>
    `,
    footHtml: `<button class="btn ${type === 'Restock' ? 'btn-success' : 'btn-danger'}" id="save-adj-btn">Record Entry</button>`,
    onMount(dlg) {
      dlg.querySelector('#save-adj-btn').addEventListener('click', () => {
        const qty = Math.abs(Number(dlg.querySelector('#adj-qty').value) || 0);
        if (!qty) return showToast('Enter a valid quantity.', 'warn');
        const chosenType = dlg.querySelector('#adj-type').value;
        const delta = chosenType === 'Restock' ? qty : -qty;
        store.adjustStock(item.id, delta, chosenType, dlg.querySelector('#adj-reason').value.trim() || chosenType);
        closeModal();
        showToast(`${chosenType} logged for ${item.name}.`, 'success');
      });
    }
  });
}

function openInventoryModal(existing) {
  const item = existing ? { ...existing } : {
    id: '', name: '', category: 'Produce', stock: 0, minStock: 3, unit: 'kg', unitCost: 100, supplierName: '', supplierEmail: '', supplierPhone: ''
  };
  openModal({
    title: existing ? `Edit ${existing.name}` : 'Add Ingredient',
    bodyHtml: `
      <div class="form-grid">
        <div class="field full"><label class="field-label">Ingredient Name</label><input class="input" id="i-name" value="${esc(item.name)}"></div>
        <div class="field"><label class="field-label">Category</label><input class="input" id="i-cat" value="${esc(item.category)}"></div>
        <div class="field"><label class="field-label">Unit (kg / L / pcs)</label><input class="input" id="i-unit" value="${esc(item.unit)}"></div>
        <div class="field"><label class="field-label">Current Stock</label><input class="input" id="i-stock" type="number" step="0.1" value="${item.stock}"></div>
        <div class="field"><label class="field-label">Minimum Threshold</label><input class="input" id="i-min" type="number" step="0.1" value="${item.minStock}"></div>
        <div class="field"><label class="field-label">Unit Cost (${esc(store.state.config.currency)})</label><input class="input" id="i-cost" type="number" step="0.5" value="${item.unitCost}"></div>
        <div class="field"><label class="field-label">Supplier Name</label><input class="input" id="i-sup" value="${esc(item.supplierName)}"></div>
        <div class="field full"><label class="field-label">Supplier Email (for Auto POs)</label><input class="input" id="i-email" type="email" value="${esc(item.supplierEmail)}"></div>
      </div>
    `,
    footHtml: `<button class="btn btn-primary" id="save-inv-btn">Save Ingredient</button>`,
    onMount(dlg) {
      dlg.querySelector('#save-inv-btn').addEventListener('click', () => {
        const name = dlg.querySelector('#i-name').value.trim();
        if (!name) return showToast('Enter an ingredient name.', 'warn');
        store.saveInventoryItem({
          ...item,
          name,
          category: dlg.querySelector('#i-cat').value.trim() || 'Dry Goods',
          unit: dlg.querySelector('#i-unit').value.trim() || 'kg',
          stock: Number(dlg.querySelector('#i-stock').value) || 0,
          minStock: Number(dlg.querySelector('#i-min').value) || 0,
          unitCost: Number(dlg.querySelector('#i-cost').value) || 0,
          supplierName: dlg.querySelector('#i-sup').value.trim(),
          supplierEmail: dlg.querySelector('#i-email').value.trim()
        });
        closeModal();
        showToast(`${name} saved.`, 'success');
      });
    }
  });
}
