import { store } from '../store.js';
import { esc, money, showToast } from '../ui-helpers.js';
import { generateQrSvg } from '../qr.js';
import { printQrCards } from '../print.js';

const qrUi = {
  tableId: '',
  cart: [],
  guestName: '',
  guestEmail: '',
  category: 'All'
};

export function renderQrMenuView(root) {
  const state = store.state;
  const cur = state.config.currency || '₹';
  if (!qrUi.tableId && state.tables.length) {
    const paramTable = new URLSearchParams(window.location.search).get('table');
    qrUi.tableId = state.tables.some((t) => t.id === paramTable) ? paramTable : state.tables[0].id;
  }

  const baseUrl = window.location.href.split('#')[0].split('?')[0];
  const categories = ['All', ...new Set(state.menu.filter((m) => m.available).map((m) => m.category))];
  const visibleMenu = state.menu.filter((m) => m.available && (qrUi.category === 'All' || m.category === qrUi.category));
  const cartTotal = qrUi.cart.reduce((s, i) => s + i.price * i.qty, 0);

  root.innerHTML = `
    <div class="qr-split">
      <!-- Live Customer Phone Preview -->
      <section class="phone-frame" aria-label="Customer QR menu preview">
        <div class="qr-hero">
          <div class="text-xs" style="opacity:0.85;text-transform:uppercase;letter-spacing:0.08em;font-weight:700;">Customer Self-Order View</div>
          <h2 class="mt-1">${esc(state.config.restaurantName)}</h2>
          <p class="text-sm" style="opacity:0.9;margin-top:4px;">${esc(state.config.tagline || 'Freshly prepared to order')}</p>
        </div>
        <div style="padding:14px 16px;">
          <div class="field mb-2">
            <label class="field-label">Ordering For Table</label>
            <select class="select" id="qr-table-select">
              ${state.tables.map((t) => `<option value="${esc(t.id)}" ${qrUi.tableId === t.id ? 'selected' : ''}>Table ${esc(t.name)} (${esc(t.section)})</option>`).join('')}
            </select>
          </div>
          <div class="chip-row mb-2">
            ${categories.map((c) => `<button class="chip ${qrUi.category === c ? 'active' : ''}" data-qr-cat="${esc(c)}" style="padding:4px 10px;font-size:11.5px;">${esc(c)}</button>`).join('')}
          </div>
          <div style="max-height:310px;overflow-y:auto;border-top:1px solid var(--border);margin-top:8px;">
            ${visibleMenu.map((m) => {
              const found = qrUi.cart.find((c) => c.menuId === m.id);
              return `
                <div style="padding:10px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;gap:10px;align-items:center;">
                  <div style="min-width:0;">
                    <div class="flex-center gap-2">
                      <span class="veg-dot ${m.veg ? '' : 'nonveg'}"></span>
                      <span class="fw-700 text-sm">${esc(m.name)}</span>
                    </div>
                    <div class="text-xs muted mt-1">${esc(m.description || m.category)}</div>
                    <div class="fw-700 text-sm mt-1" style="color:var(--accent);">${money(m.price, cur)}</div>
                  </div>
                  <button class="btn ${found ? 'btn-primary' : 'btn-secondary'} btn-sm" data-qr-add="${esc(m.id)}">
                    ${found ? `${found.qty} +` : 'Add'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
          <div class="form-grid mt-2" style="gap:8px;">
            <input class="input" id="qr-guest-name" placeholder="Your name" value="${esc(qrUi.guestName)}" style="padding:7px 10px;font-size:12px;">
            <input class="input" id="qr-guest-email" type="email" placeholder="Email (bill & rewards)" value="${esc(qrUi.guestEmail)}" style="padding:7px 10px;font-size:12px;">
          </div>
          <button class="btn btn-primary btn-full mt-2" id="qr-place-order-btn" ${qrUi.cart.length === 0 ? 'disabled' : ''}>
            Place QR Order ${cartTotal > 0 ? `· ${money(cartTotal * (1 + (Number(state.config.gstDefault) || 5) / 100), cur)}` : ''}
          </button>
        </div>
      </section>

      <!-- Printable Table QR Cards + Feedback Form -->
      <section>
        <div class="card card-pad mb-2">
          <div class="flex-between flex-wrap gap-2">
            <div>
              <h2 class="card-title">Printable Table QR Cards</h2>
              <p class="text-xs muted mt-1">Offline vector SVGs — print directly onto tent cards for every table. No paid QR tool needed.</p>
            </div>
            <button class="btn btn-dark btn-sm" id="print-all-qrs-btn">🖨️ Print All Cards</button>
          </div>
        </div>

        <div class="qr-cards-grid mt-3">
          ${state.tables.map((t) => {
            const url = `${baseUrl}?table=${encodeURIComponent(t.id)}#qr`;
            return `
              <div class="qr-table-card">
                <div class="fw-700">${esc(t.name)}</div>
                <div class="qr-svg-wrap">${generateQrSvg(url, 128, '#1F1A17')}</div>
                <div class="text-xs muted">${esc(t.section)} · ${t.seats} seats</div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Quick Guest Feedback Submission -->
        <div class="card card-pad mt-4">
          <h3 class="card-title">Customer Feedback Collector</h3>
          <p class="text-xs muted mt-1">Ratings of 3★ or lower automatically trigger an Owner Alert Email (if enabled).</p>
          <div class="form-grid mt-3">
            <div class="field"><label class="field-label">Guest Name</label><input class="input" id="fb-name" placeholder="Guest name"></div>
            <div class="field"><label class="field-label">Order # (optional)</label><input class="input" id="fb-order" placeholder="#1008"></div>
            <div class="field"><label class="field-label">Rating</label>
              <select class="select" id="fb-rating">
                <option value="5">5 ★ — Loved it</option>
                <option value="4">4 ★ — Great</option>
                <option value="3">3 ★ — Okay (triggers owner alert)</option>
                <option value="2">2 ★ — Needs improvement</option>
                <option value="1">1 ★ — Poor experience</option>
              </select>
            </div>
            <div class="field"><label class="field-label">Email</label><input class="input" id="fb-email" type="email" placeholder="guest@example.com"></div>
            <div class="field full"><label class="field-label">Comment</label><input class="input" id="fb-comment" placeholder="How was the food & service?"></div>
          </div>
          <button class="btn btn-secondary btn-sm mt-2" id="fb-submit-btn">Save Feedback</button>
        </div>
      </section>
    </div>
  `;

  root.querySelector('#qr-table-select').addEventListener('change', (e) => { qrUi.tableId = e.target.value; });
  root.querySelectorAll('[data-qr-cat]').forEach((btn) => {
    btn.addEventListener('click', () => { qrUi.category = btn.dataset.qrCat; renderQrMenuView(root); });
  });
  root.querySelectorAll('[data-qr-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = state.menu.find((x) => x.id === btn.dataset.qrAdd);
      if (!m) return;
      const ex = qrUi.cart.find((c) => c.menuId === m.id);
      if (ex) ex.qty++;
      else qrUi.cart.push({ menuId: m.id, name: m.name, station: m.station, price: Number(m.price), qty: 1, notes: '' });
      renderQrMenuView(root);
    });
  });
  root.querySelector('#qr-guest-name').addEventListener('input', (e) => { qrUi.guestName = e.target.value; });
  root.querySelector('#qr-guest-email').addEventListener('input', (e) => { qrUi.guestEmail = e.target.value; });
  root.querySelector('#qr-place-order-btn').addEventListener('click', () => {
    if (!qrUi.cart.length) return;
    const order = store.placeOrder({
      type: 'Dine-In',
      tableId: qrUi.tableId,
      customerName: qrUi.guestName.trim() || 'QR Guest',
      customerEmail: qrUi.guestEmail.trim(),
      items: qrUi.cart,
      paymentMode: 'UPI',
      notes: 'QR self-order',
      markPaid: false
    });
    qrUi.cart = [];
    qrUi.guestName = '';
    qrUi.guestEmail = '';
    showToast(`QR Order ${order.orderNumber} sent straight to the Kitchen Display!`, 'success');
    renderQrMenuView(root);
  });
  root.querySelector('#print-all-qrs-btn').addEventListener('click', () => printQrCards(state.tables, state.config));
  root.querySelector('#fb-submit-btn').addEventListener('click', () => {
    const rating = Number(root.querySelector('#fb-rating').value);
    store.submitFeedback({
      customerName: root.querySelector('#fb-name').value.trim() || 'Guest',
      orderId: root.querySelector('#fb-order').value.trim(),
      customerEmail: root.querySelector('#fb-email').value.trim(),
      rating,
      comment: root.querySelector('#fb-comment').value.trim()
    });
    showToast(rating <= 3 ? 'Feedback saved & Low Rating Owner Alert triggered!' : 'Thank you! Feedback saved.', rating <= 3 ? 'warn' : 'success');
    renderQrMenuView(root);
  });
}
