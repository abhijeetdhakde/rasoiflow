import { store } from './store.js';
import { formatElapsed, elapsedMinutes, showToast, closeModal } from './ui-helpers.js';
import { renderPosView } from './views/pos.js';
import { renderTablesView } from './views/tables.js';
import { renderKdsView } from './views/kds.js';
import { renderQrMenuView } from './views/qr-menu.js';
import { renderMenuView } from './views/menu.js';
import { renderInventoryView } from './views/inventory.js';
import { renderStaffView } from './views/staff.js';
import { renderAnalyticsView } from './views/analytics.js';
import { renderAutomationsView } from './views/automations.js';
import { renderSheetsSetupView } from './views/sheets-setup.js';

const VIEWS = {
  pos: { title: 'POS Billing', subtitle: 'Tap dishes to build dine-in, takeaway, or delivery orders', render: renderPosView },
  tables: { title: 'Tables & Floor Map', subtitle: 'Track occupancy, reserve seats, or launch a table bill', render: renderTablesView },
  kds: { title: 'Kitchen Display (KDS)', subtitle: 'Live station-routed tickets with prep timers and KOT print', render: renderKdsView },
  qr: { title: 'QR Menu & Table Cards', subtitle: 'Customer self-ordering menu, feedback form & printable QR tent cards', render: renderQrMenuView },
  menu: { title: 'Menu & Recipes', subtitle: 'Manage dishes, 86\'d availability & linked recipe food cost %', render: renderMenuView },
  inventory: { title: 'Inventory & Purchase Orders', subtitle: 'Auto-deducted stock levels, wastage ledger & Gmail supplier POs', render: renderInventoryView },
  staff: { title: 'Staff & Shifts', subtitle: 'Team roster, roles, daily check-in/out & shift wage tracker', render: renderStaffView },
  analytics: { title: 'Analytics & EOD Report', subtitle: 'Revenue trends, food cost %, cash check & nightly email summary', render: renderAnalyticsView },
  automations: { title: 'Email & Telegram Automations', subtitle: 'Automated Gmail receipts, low-stock alerts, closing reports & logs', render: renderAutomationsView },
  sheets: { title: 'Google Sheets Setup', subtitle: 'Connect your free Google Sheet database, Apps Script & CSV exports', render: renderSheetsSetupView }
};

const ROLE_DEFAULT_VIEW = {
  Owner: 'pos',
  Manager: 'analytics',
  Cashier: 'pos',
  Waiter: 'tables',
  Chef: 'kds'
};

let currentView = 'pos';
const viewRoot = document.getElementById('view-root');

function getInitialView() {
  const hash = (window.location.hash || '').replace('#', '').trim();
  if (hash && VIEWS[hash]) return hash;
  if (new URLSearchParams(window.location.search).get('table')) return 'qr';
  return 'pos';
}

function navigate(viewKey) {
  if (!VIEWS[viewKey]) return;
  currentView = viewKey;
  if (window.location.hash !== `#${viewKey}`) {
    history.replaceState(null, '', `#${viewKey}`);
  }
  document.getElementById('page-title').textContent = VIEWS[viewKey].title;
  document.getElementById('page-subtitle').textContent = VIEWS[viewKey].subtitle;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewKey);
  });
  closeMobileSidebar();
  VIEWS[viewKey].render(viewRoot, navigate);
  updateShellChrome();
}

function updateShellChrome() {
  const s = store.state;
  const brandEl = document.getElementById('sidebar-brand-name');
  if (brandEl) brandEl.textContent = s.config.restaurantName.split(' ')[0] || 'RasoiFlow';

  const occ = s.tables.filter((t) => t.status === 'Occupied').length;
  const kdsActive = s.orders.filter((o) => ['New', 'Preparing', 'Ready'].includes(o.status)).length;
  const lowStock = store.getLowStockItems().length;

  document.getElementById('badge-occupied-tables').textContent = occ;
  document.getElementById('badge-active-kds').textContent = kdsActive;
  document.getElementById('badge-low-stock').textContent = lowStock;

  const connected = store.isConnected();
  const dot = document.getElementById('sheets-status-dot');
  const label = document.getElementById('sheets-status-label');
  dot.className = `status-dot ${connected ? 'connected' : 'local'}`;
  label.textContent = connected ? 'Google Sheets Live' : 'Local Demo Mode';

  const qBtn = document.getElementById('sync-queue-btn');
  const qCnt = document.getElementById('sync-queue-count');
  if (s.syncQueue.length > 0 && connected) {
    qBtn.classList.remove('hidden');
    qCnt.textContent = s.syncQueue.length;
  } else {
    qBtn.classList.add('hidden');
  }
}

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('open');
}

function tickClockAndTimers() {
  const clk = document.getElementById('sidebar-clock');
  if (clk) clk.textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  document.querySelectorAll('[data-timer-iso]').forEach((el) => {
    const iso = el.dataset.timerIso;
    el.textContent = formatElapsed(iso);
    const parent = el.closest('.kot-ticket');
    const isReady = parent && parent.classList.contains('status-ready');
    el.classList.toggle('late', elapsedMinutes(iso) >= 15 && !isReady);
  });
}

// Re-render current view on store changes (unless user is actively typing inside an input on non-modal views)
store.subscribe(() => {
  updateShellChrome();
  const active = document.activeElement;
  const typing = active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) && viewRoot.contains(active);
  if (!typing) {
    VIEWS[currentView].render(viewRoot, navigate);
  }
});

// Event Wiring
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => navigate(btn.dataset.view));
});
document.getElementById('open-sidebar-btn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-backdrop').classList.add('open');
});
document.getElementById('close-sidebar-btn').addEventListener('click', closeMobileSidebar);
document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);
document.getElementById('sheets-status-pill').addEventListener('click', () => navigate('sheets'));
document.getElementById('quick-new-order-btn').addEventListener('click', () => navigate('pos'));
document.getElementById('sync-queue-btn').addEventListener('click', async () => {
  const res = await store.flushSyncQueue();
  showToast(`Synced ${res.flushed} offline update(s) to Google Sheets.`, 'success');
});
document.getElementById('role-select').addEventListener('change', (e) => {
  const role = e.target.value;
  showToast(`Switched view role to ${role}.`, 'info');
  navigate(ROLE_DEFAULT_VIEW[role] || 'pos');
});
document.getElementById('modal-backdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modal-backdrop') closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});
window.addEventListener('hashchange', () => {
  const h = (window.location.hash || '').replace('#', '');
  if (h && VIEWS[h] && h !== currentView) navigate(h);
});

// Boot
currentView = getInitialView();
navigate(currentView);
tickClockAndTimers();
setInterval(tickClockAndTimers, 1000);
