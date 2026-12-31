import { store } from '../store.js';
import { esc, money, showToast, openModal, closeModal } from '../ui-helpers.js';

export function renderMenuView(root) {
  const state = store.state;
  const cur = state.config.currency || '₹';

  root.innerHTML = `
    <div class="flex-between flex-wrap gap-2 mb-2">
      <div>
        <p class="muted text-sm">${state.menu.length} dishes · ${state.menu.filter((m) => m.available).length} available · Recipe costs linked to live Inventory</p>
      </div>
      <button class="btn btn-primary btn-sm" id="add-menu-btn">+ Add Dish</button>
    </div>

    <div class="card mt-3">
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Dish</th>
              <th>Category / Station</th>
              <th class="num">Price</th>
              <th class="num">Recipe Cost</th>
              <th class="num">Food Cost %</th>
              <th>Available</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${state.menu.map((m) => {
              const cost = store.getDishCost(m);
              const fcPct = m.price > 0 ? (cost / m.price) * 100 : 0;
              const fcBadge = fcPct === 0 ? 'badge-neutral' : fcPct <= 30 ? 'badge-green' : fcPct <= 38 ? 'badge-amber' : 'badge-red';
              return `
                <tr>
                  <td>
                    <div class="flex-center gap-2">
                      <span class="veg-dot ${m.veg ? '' : 'nonveg'}"></span>
                      <strong>${esc(m.name)}</strong>
                    </div>
                    <div class="text-xs muted">${(m.recipe || []).length} recipe ingredient(s)</div>
                  </td>
                  <td>
                    <div>${esc(m.category)}</div>
                    <div class="text-xs muted">${esc(m.station)}</div>
                  </td>
                  <td class="num fw-700">${money(m.price, cur)}</td>
                  <td class="num">${money(cost, cur)}</td>
                  <td class="num"><span class="badge ${fcBadge}">${cost > 0 ? fcPct.toFixed(1) + '%' : 'Unlinked'}</span></td>
                  <td>
                    <label class="switch" title="Toggle dish availability (86'd)">
                      <input type="checkbox" data-toggle-avail="${esc(m.id)}" ${m.available ? 'checked' : ''}>
                      <span class="slider"></span>
                    </label>
                  </td>
                  <td>
                    <div class="flex gap-2">
                      <button class="btn btn-secondary btn-sm" data-edit-menu="${esc(m.id)}">Edit</button>
                      <button class="btn btn-danger btn-sm" data-del-menu="${esc(m.id)}">Del</button>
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

  root.querySelector('#add-menu-btn').addEventListener('click', () => openMenuModal(null));
  root.querySelectorAll('[data-edit-menu]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = state.menu.find((x) => x.id === btn.dataset.editMenu);
      if (m) openMenuModal(m);
    });
  });
  root.querySelectorAll('[data-toggle-avail]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const m = state.menu.find((x) => x.id === chk.dataset.toggleAvail);
      if (m) {
        m.available = chk.checked;
        store.saveMenuItem(m);
        showToast(`${m.name} marked ${m.available ? 'Available' : "Out of Stock (86'd)"}.`, 'info');
      }
    });
  });
  root.querySelectorAll('[data-del-menu]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = state.menu.find((x) => x.id === btn.dataset.delMenu);
      if (m && confirm(`Delete "${m.name}" from menu?`)) {
        store.deleteMenuItem(m.id);
        showToast(`Deleted ${m.name}.`, 'info');
      }
    });
  });
}

function openMenuModal(existing) {
  const item = existing ? JSON.parse(JSON.stringify(existing)) : {
    id: '',
    name: '',
    category: 'Curries',
    station: 'Main Kitchen',
    price: 250,
    gstPercent: 5,
    veg: true,
    available: true,
    description: '',
    recipe: []
  };

  const renderRecipeRows = (recipe) => {
    if (!recipe.length) return `<div class="text-xs muted">No ingredients linked yet — add below for auto stock deduction.</div>`;
    return recipe.map((r, idx) => `
      <div class="flex gap-2 mt-1" style="align-items:center;">
        <select class="select" data-ing-idx="${idx}" style="flex:1;padding:6px 8px;font-size:12.5px;">
          ${store.state.inventory.map((inv) => `<option value="${esc(inv.id)}" ${inv.id === r.ingredientId ? 'selected' : ''}>${esc(inv.name)} (${esc(inv.unit)})</option>`).join('')}
        </select>
        <input class="input" type="number" step="0.01" min="0.001" data-qty-idx="${idx}" value="${r.qty}" style="width:92px;padding:6px 8px;font-size:12.5px;">
        <button class="btn btn-danger btn-sm" data-rm-ing="${idx}" type="button">✕</button>
      </div>
    `).join('');
  };

  openModal({
    title: existing ? `Edit Dish — ${existing.name}` : 'Add Menu Dish',
    wide: true,
    bodyHtml: `
      <div class="form-grid">
        <div class="field full"><label class="field-label">Dish Name</label><input class="input" id="m-name" value="${esc(item.name)}" placeholder="e.g. Kadhai Paneer"></div>
        <div class="field"><label class="field-label">Category</label>
          <select class="select" id="m-cat">
            ${['Starters', 'Curries', 'Biryani & Rice', 'Breads', 'Beverages', 'Desserts', 'Combos'].map((c) => `<option ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label class="field-label">Kitchen Station</label>
          <select class="select" id="m-station">
            ${['Main Kitchen', 'Tandoor & Grill', 'Bar & Drinks', 'Desserts'].map((s) => `<option ${item.station === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label class="field-label">Price (${esc(store.state.config.currency)})</label><input class="input" id="m-price" type="number" min="0" value="${item.price}"></div>
        <div class="field"><label class="field-label">Dietary Type</label>
          <select class="select" id="m-veg">
            <option value="true" ${item.veg ? 'selected' : ''}>Vegetarian</option>
            <option value="false" ${!item.veg ? 'selected' : ''}>Non-Vegetarian</option>
          </select>
        </div>
        <div class="field full"><label class="field-label">Short Description</label><input class="input" id="m-desc" value="${esc(item.description || '')}"></div>
      </div>

      <div class="mt-3" style="padding-top:14px;border-top:1px solid var(--border);">
        <div class="flex-between">
          <div>
            <div class="fw-700 text-sm">Linked Recipe (Auto-Deducts Inventory)</div>
            <div class="text-xs muted">Used for stock deduction & real-time food cost %</div>
          </div>
          <button class="btn btn-secondary btn-sm" id="add-recipe-row-btn" type="button">+ Ingredient</button>
        </div>
        <div id="recipe-rows-box" class="mt-2">${renderRecipeRows(item.recipe)}</div>
      </div>
    `,
    footHtml: `<button class="btn btn-primary" id="save-menu-btn">Save Dish</button>`,
    onMount(dlg) {
      const box = dlg.querySelector('#recipe-rows-box');
      const syncRecipeInputs = () => {
        box.querySelectorAll('[data-ing-idx]').forEach((el) => {
          item.recipe[Number(el.dataset.ingIdx)].ingredientId = el.value;
        });
        box.querySelectorAll('[data-qty-idx]').forEach((el) => {
          item.recipe[Number(el.dataset.qtyIdx)].qty = Number(el.value) || 0;
        });
      };
      const rebind = () => {
        box.querySelectorAll('[data-rm-ing]').forEach((btn) => {
          btn.addEventListener('click', () => {
            syncRecipeInputs();
            item.recipe.splice(Number(btn.dataset.rmIng), 1);
            box.innerHTML = renderRecipeRows(item.recipe);
            rebind();
          });
        });
      };
      rebind();

      dlg.querySelector('#add-recipe-row-btn').addEventListener('click', () => {
        syncRecipeInputs();
        const first = store.state.inventory[0];
        if (!first) return showToast('Add inventory ingredients first.', 'warn');
        item.recipe.push({ ingredientId: first.id, qty: 0.1 });
        box.innerHTML = renderRecipeRows(item.recipe);
        rebind();
      });

      dlg.querySelector('#save-menu-btn').addEventListener('click', () => {
        syncRecipeInputs();
        const name = dlg.querySelector('#m-name').value.trim();
        if (!name) return showToast('Enter a dish name.', 'warn');
        item.name = name;
        item.category = dlg.querySelector('#m-cat').value;
        item.station = dlg.querySelector('#m-station').value;
        item.price = Number(dlg.querySelector('#m-price').value) || 0;
        item.veg = dlg.querySelector('#m-veg').value === 'true';
        item.description = dlg.querySelector('#m-desc').value.trim();
        store.saveMenuItem(item);
        closeModal();
        showToast(`${item.name} saved!`, 'success');
      });
    }
  });
}
