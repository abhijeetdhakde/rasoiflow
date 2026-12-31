import { store } from '../store.js';
import { GAS_CODE } from '../gas-template.js';
import { esc, formatDateTime, showToast, copyText, downloadTextFile, exportCsv } from '../ui-helpers.js';

export function renderSheetsSetupView(root) {
  const cfg = store.state.config;
  const connected = store.isConnected();
  const queueLen = store.state.syncQueue.length;

  root.innerHTML = `
    <div class="card card-pad" style="background:${connected ? 'var(--green-soft)' : 'var(--surface)'};border-color:${connected ? '#B8DEC9' : 'var(--border)'};">
      <div class="flex-between flex-wrap gap-3">
        <div>
          <div class="flex-center gap-2">
            <span class="status-dot ${connected ? 'connected' : 'local'}"></span>
            <h2 class="card-title">${connected ? 'Connected to Google Sheets' : 'Running in Local Offline Mode'}</h2>
          </div>
          <p class="text-xs muted mt-1">
            ${connected ? `Last synced: ${esc(formatDateTime(store.state.lastSyncedAt))}` : 'All features work locally right now. Paste your free Google Apps Script Web App URL below to persist everything in Google Sheets & enable real Gmail sending.'}
            ${queueLen > 0 ? ` · <strong style="color:var(--amber);">${queueLen} queued offline update(s)</strong>` : ''}
          </p>
        </div>
        <div class="flex gap-2">
          ${connected ? `<button class="btn btn-secondary btn-sm" id="pull-sheets-btn">↓ Pull from Sheet</button>` : ''}
          ${connected ? `<button class="btn btn-dark btn-sm" id="push-sheets-btn">↑ Push All Data to Sheet</button>` : ''}
        </div>
      </div>

      <div class="flex flex-wrap gap-2 mt-3" style="align-items:flex-end;">
        <div class="field" style="flex:1;min-width:260px;">
          <label class="field-label">Google Apps Script Web App URL</label>
          <input class="input" id="gas-url-input" placeholder="https://script.google.com/macros/s/AKfycb.../exec" value="${esc(cfg.gasUrl || '')}">
        </div>
        <button class="btn btn-secondary" id="test-gas-btn">Test Ping</button>
        <button class="btn btn-primary" id="save-gas-btn">Save & Connect</button>
      </div>
      <div id="gas-test-status" class="text-xs mt-2 muted"></div>
    </div>

    <div class="two-col mt-4">
      <!-- 5-Step Setup Wizard -->
      <section class="card card-pad">
        <h2 class="card-title mb-2">3-Minute Free Google Sheets Setup (₹0 Forever)</h2>
        <div class="step-list">
          <div class="step-item">
            <span class="step-num">1</span>
            <div class="text-sm">Create a blank spreadsheet at <a href="https://sheets.new" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600;">sheets.new</a> and name it <strong>RasoiFlow DB</strong>.</div>
          </div>
          <div class="step-item">
            <span class="step-num">2</span>
            <div class="text-sm">Click <strong>Extensions → Apps Script</strong>, delete the starter code, and paste our <code>Code.gs</code> script below. Save it.</div>
          </div>
          <div class="step-item">
            <span class="step-num">3</span>
            <div class="text-sm">Select <code>setupDatabase</code> from the top dropdown and click <strong>Run</strong> (approve permissions once). It creates all <strong>9 tabs</strong> automatically: Config, Tables, Menu, Orders, Inventory, InventoryLedger, Staff, EmailLog & Feedback.</div>
          </div>
          <div class="step-item">
            <span class="step-num">4</span>
            <div class="text-sm"><em>(Optional)</em> Run <code>installTriggers</code> once to activate automatic nightly closing emails, 2-hour low-stock checks & feedback emails.</div>
          </div>
          <div class="step-item">
            <span class="step-num">5</span>
            <div class="text-sm">Click <strong>Deploy → New deployment → Web app</strong>. Set <em>Execute as</em>: <strong>Me</strong>, <em>Who has access</em>: <strong>Anyone</strong>. Paste the URL above and click <strong>Push All Data to Sheet</strong> to seed it!</div>
          </div>
        </div>
      </section>

      <!-- Backup CSVs & Data Control -->
      <section class="card card-pad">
        <h2 class="card-title">Backup & Export CSVs</h2>
        <p class="text-xs muted mt-1">Export any table as a clean CSV file for manual Google Sheets import, accounting, or GST filing.</p>
        <div class="flex flex-wrap gap-2 mt-3">
          <button class="btn btn-secondary btn-sm" data-csv="orders">Export Orders CSV</button>
          <button class="btn btn-secondary btn-sm" data-csv="menu">Export Menu CSV</button>
          <button class="btn btn-secondary btn-sm" data-csv="inventory">Export Inventory CSV</button>
          <button class="btn btn-secondary btn-sm" data-csv="ledger">Export Ledger CSV</button>
          <button class="btn btn-secondary btn-sm" data-csv="staff">Export Staff CSV</button>
          <button class="btn btn-secondary btn-sm" data-csv="emaillog">Export Email Log CSV</button>
        </div>

        <div style="margin-top:22px;padding-top:16px;border-top:1px solid var(--border);">
          <h3 class="card-title">Offline Resilience</h3>
          <p class="text-xs muted mt-1">If Wi-Fi drops during rush hour, orders save immediately to this device and queue for Google Sheets sync.</p>
          <div class="flex gap-2 mt-2">
            <button class="btn btn-secondary btn-sm" id="flush-queue-btn" ${queueLen === 0 ? 'disabled' : ''}>Flush Offline Queue (${queueLen})</button>
            <button class="btn btn-danger btn-sm" id="reset-demo-btn">Reset Demo Data</button>
          </div>
        </div>
      </section>
    </div>

    <!-- Copy / Download Code.gs -->
    <section class="card card-pad mt-4">
      <div class="flex-between flex-wrap gap-2 mb-2">
        <div>
          <h2 class="card-title">Backend Script: <code>google-apps-script/Code.gs</code></h2>
          <p class="text-xs muted mt-1">Includes full Sheets CRUD API, recipe auto-deduction, Gmail receipt/PO/report emails, Telegram alerts & triggers.</p>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-secondary btn-sm" id="copy-gas-btn">📋 Copy Code.gs</button>
          <button class="btn btn-dark btn-sm" id="download-gas-btn">↓ Download Code.gs</button>
        </div>
      </div>
      <div class="code-box" id="gas-code-preview">${esc(GAS_CODE)}</div>
    </section>
  `;

  const statusBox = root.querySelector('#gas-test-status');
  const urlInput = root.querySelector('#gas-url-input');

  root.querySelector('#test-gas-btn').addEventListener('click', async () => {
    statusBox.textContent = 'Pinging Google Apps Script Web App...';
    const res = await store.testConnection(urlInput.value);
    if (res.ok) {
      statusBox.innerHTML = `<span style="color:var(--green);font-weight:700;">✅ Connected to "${esc(res.spreadsheet || 'Google Sheet')}"!</span>`;
    } else {
      statusBox.innerHTML = `<span style="color:var(--red);font-weight:700;">❌ ${esc(res.error || 'Could not reach Web App URL. Make sure access is set to "Anyone".')}</span>`;
    }
  });

  root.querySelector('#save-gas-btn').addEventListener('click', async () => {
    const val = urlInput.value.trim();
    if (val && !val.startsWith('https://script.google.com/')) {
      return showToast('URL must start with https://script.google.com/', 'warn');
    }
    store.state.config.gasUrl = val;
    store.emit();
    showToast(val ? 'Google Sheets URL saved! Click "Push All Data to Sheet" to initialize.' : 'Disconnected (Local Mode).', 'success');
  });

  const pullBtn = root.querySelector('#pull-sheets-btn');
  if (pullBtn) pullBtn.addEventListener('click', async () => {
    showToast('Pulling latest data from Google Sheets...', 'info');
    const res = await store.pullFromSheets();
    if (res.ok) showToast('Synced latest rows from Google Sheets!', 'success');
    else showToast(res.error || 'Pull failed.', 'error');
  });

  const pushBtn = root.querySelector('#push-sheets-btn');
  if (pushBtn) pushBtn.addEventListener('click', async () => {
    if (!confirm('Overwrite all 9 tabs in your connected Google Sheet with the current app data?')) return;
    showToast('Pushing all data to Google Sheets...', 'info');
    const res = await store.pushAllToSheets();
    if (res.ok) showToast('All 9 tabs populated in Google Sheets!', 'success');
    else showToast(res.error || 'Push failed.', 'error');
  });

  const flushBtn = root.querySelector('#flush-queue-btn');
  if (flushBtn) flushBtn.addEventListener('click', async () => {
    const res = await store.flushSyncQueue();
    showToast(`Synced ${res.flushed} queued item(s). ${res.remaining || 0} remaining.`, 'success');
  });

  root.querySelector('#reset-demo-btn').addEventListener('click', () => {
    if (confirm('Reset local demo restaurant data to defaults?')) store.resetDemoData();
  });

  root.querySelector('#copy-gas-btn').addEventListener('click', async () => {
    await copyText(GAS_CODE);
    showToast('Code.gs copied to clipboard! Paste into Extensions → Apps Script.', 'success');
  });

  root.querySelector('#download-gas-btn').addEventListener('click', () => {
    downloadTextFile('Code.gs', GAS_CODE);
    showToast('Downloaded Code.gs!', 'success');
  });

  root.querySelectorAll('[data-csv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.csv;
      const s = store.state;
      if (kind === 'orders') exportCsv('rasoiflow-orders.csv', ['id', 'orderNumber', 'createdAt', 'type', 'tableName', 'customerName', 'customerEmail', 'items', 'subtotal', 'discount', 'gst', 'total', 'paymentMode', 'status'], s.orders);
      if (kind === 'menu') exportCsv('rasoiflow-menu.csv', ['id', 'name', 'category', 'station', 'price', 'gstPercent', 'veg', 'available', 'recipe'], s.menu);
      if (kind === 'inventory') exportCsv('rasoiflow-inventory.csv', ['id', 'name', 'category', 'stock', 'minStock', 'unit', 'unitCost', 'supplierName', 'supplierEmail'], s.inventory);
      if (kind === 'ledger') exportCsv('rasoiflow-ledger.csv', ['id', 'timestamp', 'itemName', 'type', 'delta', 'newStock', 'valueImpact', 'reason'], s.inventoryLedger);
      if (kind === 'staff') exportCsv('rasoiflow-staff.csv', ['id', 'name', 'role', 'shift', 'phone', 'checkedIn', 'dailyRate'], s.staff);
      if (kind === 'emaillog') exportCsv('rasoiflow-email-log.csv', ['id', 'timestamp', 'type', 'recipient', 'subject', 'status', 'details'], s.emailLog);
      showToast(`Exported ${kind} CSV!`, 'success');
    });
  });
}
