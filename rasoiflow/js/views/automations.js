import { store } from '../store.js';
import { esc, formatDateTime, showToast } from '../ui-helpers.js';

export function renderAutomationsView(root) {
  const cfg = store.state.config;
  const connected = store.isConnected();
  const pendingFeedback = store.state.orders.filter((o) => o.status === 'Paid' && o.customerEmail && !o.feedbackSent).length;

  root.innerHTML = `
    <div class="card card-pad mb-2" style="background:${connected ? 'var(--green-soft)' : 'var(--amber-soft)'};border-color:${connected ? '#B8DEC9' : '#EED49B'};">
      <div class="flex-between flex-wrap gap-2">
        <div>
          <strong style="color:${connected ? 'var(--green)' : 'var(--amber)'};">
            ${connected ? '✅ Live Gmail Automation Connected via Google Sheets' : 'ℹ️ Local Simulation Mode (Connect Google Sheets to send real Gmail messages)'}
          </strong>
          <div class="text-xs mt-1" style="color:var(--ink-2);">Free Gmail quota: up to 100 emails/day via your Google account — zero API keys or subscriptions required.</div>
        </div>
        <button class="btn btn-dark btn-sm" id="auto-test-email-btn">✉️ Send Test Email</button>
      </div>
    </div>

    <div class="two-col mt-3">
      <!-- Restaurant Profile & Email Settings -->
      <section class="card card-pad">
        <h2 class="card-title mb-2">Restaurant & Email Settings</h2>
        <div class="form-grid">
          <div class="field full"><label class="field-label">Restaurant Name</label><input class="input" id="cfg-name" value="${esc(cfg.restaurantName)}"></div>
          <div class="field full"><label class="field-label">Tagline</label><input class="input" id="cfg-tagline" value="${esc(cfg.tagline)}"></div>
          <div class="field full"><label class="field-label">Address (shown on receipts & POs)</label><input class="input" id="cfg-address" value="${esc(cfg.address)}"></div>
          <div class="field"><label class="field-label">Phone</label><input class="input" id="cfg-phone" value="${esc(cfg.phone)}"></div>
          <div class="field"><label class="field-label">GSTIN</label><input class="input" id="cfg-gstin" value="${esc(cfg.gstin)}"></div>
          <div class="field"><label class="field-label">Default GST %</label><input class="input" id="cfg-gst" type="number" step="0.5" value="${esc(cfg.gstDefault)}"></div>
          <div class="field"><label class="field-label">Merchant UPI ID (Zero Fee)</label><input class="input" id="cfg-upi" value="${esc(cfg.upiId)}" placeholder="yourname@upi"></div>
          <div class="field full"><label class="field-label">Owner Email (Reports & Alerts)</label><input class="input" id="cfg-owner-email" type="email" value="${esc(cfg.ownerEmail)}" placeholder="owner@gmail.com"></div>
          <div class="field full"><label class="field-label">Google Review URL (for Feedback Emails)</label><input class="input" id="cfg-review-url" value="${esc(cfg.googleReviewUrl)}"></div>
        </div>
        <button class="btn btn-primary btn-sm mt-3" id="save-cfg-btn">Save Restaurant Settings</button>

        <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--border);">
          <h3 class="card-title">Instant Kitchen Alerts via Telegram (Optional, Free)</h3>
          <p class="text-xs muted mt-1">Unlimited free kitchen order pings — faster than email for live rushes.</p>
          <div class="form-grid mt-2">
            <div class="field"><label class="field-label">Bot Token</label><input class="input" id="cfg-tg-token" value="${esc(cfg.telegramBotToken)}" placeholder="123456:ABC-DEF..."></div>
            <div class="field"><label class="field-label">Chat / Group ID</label><input class="input" id="cfg-tg-chat" value="${esc(cfg.telegramChatId)}" placeholder="-1001234567890"></div>
          </div>
          <div class="flex gap-2 mt-2">
            <button class="btn btn-secondary btn-sm" id="save-tg-btn">Save Telegram</button>
            <button class="btn btn-secondary btn-sm" id="test-tg-btn">Test Kitchen Ping</button>
          </div>
        </div>
      </section>

      <!-- Automation Rules & Quick Triggers -->
      <section class="card card-pad">
        <h2 class="card-title mb-2">Automation Workflows</h2>
        ${toggleRow('autoDailyReportEmail', 'Daily Closing Sales Report', 'Auto-emailed nightly at 11 PM with sales, GST, UPI/cash & top dishes', cfg.autoDailyReportEmail)}
        ${toggleRow('autoLowStockEmail', 'Low-Stock Owner Alerts', 'Checked every 2 hours & after deductions when ingredients drop below minimum', cfg.autoLowStockEmail)}
        ${toggleRow('autoSupplierDrafts', 'Auto Supplier PO Gmail Drafts', 'Creates ready-to-review Purchase Order drafts in your Gmail Drafts', cfg.autoSupplierDrafts)}
        ${toggleRow('autoReceiptEmail', 'Customer Digital Bill Emails', 'Sends GST-formatted receipt automatically when a bill is marked Paid', cfg.autoReceiptEmail)}
        ${toggleRow('autoFeedbackEmail', 'Feedback & Google Review Follow-up', 'Polite review invite sent to guests with email after dining', cfg.autoFeedbackEmail)}
        ${toggleRow('autoLowRatingAlert', 'Low-Rating Escalation Alert', 'Instant owner email whenever a guest submits 3★ or lower feedback', cfg.autoLowRatingAlert)}
        ${toggleRow('autoTelegramKitchen', 'Telegram Kitchen Order Ping', 'Sends every new order straight to your kitchen Telegram group', cfg.autoTelegramKitchen)}

        <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border);">
          <div class="fw-700 text-sm mb-2">Run Workflows Right Now</div>
          <div class="flex flex-wrap gap-2">
            <button class="btn btn-secondary btn-sm" id="run-eod-btn">📊 Send Daily Report</button>
            <button class="btn btn-secondary btn-sm" id="run-lowstock-btn">⚠️ Low-Stock Check & POs</button>
            <button class="btn btn-secondary btn-sm" id="run-feedback-btn">⭐ Send Feedback (${pendingFeedback})</button>
          </div>
        </div>
      </section>
    </div>

    <!-- Email & Automation Log -->
    <section class="card mt-4">
      <div class="card-header">
        <h2 class="card-title">Email & Automation Log</h2>
        <span class="text-xs muted">${store.state.emailLog.length} logged events</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Type</th>
              <th>Recipient</th>
              <th>Subject</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            ${store.state.emailLog.slice(0, 40).map((l) => `
              <tr>
                <td class="text-xs muted">${esc(formatDateTime(l.timestamp))}</td>
                <td><span class="badge badge-neutral">${esc(l.type)}</span></td>
                <td class="text-xs">${esc(l.recipient)}</td>
                <td class="text-sm fw-600">${esc(l.subject)}</td>
                <td><span class="badge ${String(l.status).includes('Error') ? 'badge-red' : String(l.status).includes('Sent') ? 'badge-green' : 'badge-amber'}">${esc(l.status)}</span></td>
                <td class="text-xs muted">${esc(l.details)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  root.querySelector('#save-cfg-btn').addEventListener('click', () => {
    store.updateConfig({
      restaurantName: root.querySelector('#cfg-name').value.trim() || 'RasoiFlow',
      tagline: root.querySelector('#cfg-tagline').value.trim(),
      address: root.querySelector('#cfg-address').value.trim(),
      phone: root.querySelector('#cfg-phone').value.trim(),
      gstin: root.querySelector('#cfg-gstin').value.trim(),
      gstDefault: Number(root.querySelector('#cfg-gst').value) || 5,
      upiId: root.querySelector('#cfg-upi').value.trim(),
      ownerEmail: root.querySelector('#cfg-owner-email').value.trim(),
      googleReviewUrl: root.querySelector('#cfg-review-url').value.trim()
    });
    showToast('Restaurant & email settings saved!', 'success');
  });

  root.querySelector('#save-tg-btn').addEventListener('click', () => {
    store.updateConfig({
      telegramBotToken: root.querySelector('#cfg-tg-token').value.trim(),
      telegramChatId: root.querySelector('#cfg-tg-chat').value.trim()
    });
    showToast('Telegram settings saved.', 'success');
  });

  root.querySelector('#test-tg-btn').addEventListener('click', async () => {
    if (!store.isConnected()) return showToast('Connect Google Sheets backend first to trigger Telegram securely.', 'warn');
    const res = await store.callGas('testTelegram', {}, { queueOnFail: false });
    if (res.ok && res.data?.sent) showToast('Telegram test ping sent!', 'success');
    else showToast(res.data?.reason || res.error || 'Telegram ping failed — check Bot Token & Chat ID.', 'error');
  });

  root.querySelectorAll('[data-auto-key]').forEach((chk) => {
    chk.addEventListener('change', () => {
      store.updateConfig({ [chk.dataset.autoKey]: chk.checked });
      showToast('Automation rule updated.', 'info');
    });
  });

  root.querySelector('#auto-test-email-btn').addEventListener('click', async () => {
    const email = store.state.config.ownerEmail;
    if (!store.isConnected()) {
      store.logEmailLocal('Test Email', email || 'owner@example.com', 'Test Email — RasoiFlow', 'Simulated', 'Connect Google Sheets to send real Gmail');
      store.emit();
      return showToast('Test logged locally! Connect Google Sheets to send via real Gmail.', 'warn');
    }
    const res = await store.callGas('testEmail', { recipient: email }, { queueOnFail: false });
    if (res.ok) {
      store.logEmailLocal('Test Email', email, 'Test Email — RasoiFlow', 'Sent via Gmail', `Remaining quota: ${res.data?.remainingQuota ?? '—'}`);
      store.emit();
      showToast(`Test email sent to ${email}!`, 'success');
    } else showToast(res.error || 'Failed to send test email.', 'error');
  });

  root.querySelector('#run-eod-btn').addEventListener('click', async () => {
    const res = await store.triggerDailyReport();
    showToast(res.simulated ? 'Daily report logged (connect Sheets for Gmail delivery).' : 'Daily report emailed!', 'success');
  });

  root.querySelector('#run-lowstock-btn').addEventListener('click', async () => {
    const res = await store.triggerLowStockEmails(true);
    if (res.ok) showToast(res.simulated ? 'Low-stock alerts & PO drafts simulated.' : 'Low-stock email & supplier drafts created!', 'success');
    else showToast(res.error || 'All stock healthy.', 'warn');
  });

  root.querySelector('#run-feedback-btn').addEventListener('click', async () => {
    const res = await store.triggerFeedbackEmails();
    if (res.ok) showToast(`Triggered ${res.sentCount ?? ''} feedback follow-up email(s)!`, 'success');
    else showToast(res.error || 'No pending feedback emails.', 'warn');
  });
}

function toggleRow(key, title, desc, checked) {
  return `
    <div class="flex-between" style="padding:10px 0;border-bottom:1px solid var(--border);align-items:center;">
      <div style="padding-right:12px;">
        <div class="fw-600 text-sm">${esc(title)}</div>
        <div class="text-xs muted">${esc(desc)}</div>
      </div>
      <label class="switch">
        <input type="checkbox" data-auto-key="${esc(key)}" ${checked ? 'checked' : ''}>
        <span class="slider"></span>
      </label>
    </div>
  `;
}
