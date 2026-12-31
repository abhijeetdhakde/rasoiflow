import { store } from '../store.js';
import { esc, money, showToast, formatDateTime } from '../ui-helpers.js';

export function renderAnalyticsView(root) {
  const state = store.state;
  const cur = state.config.currency || '₹';
  const m = store.computeAnalytics();
  const maxHrRev = Math.max(1, ...m.hourly.map((h) => h.revenue));
  const modeEntries = Object.entries(m.byMode);
  const maxDishRev = Math.max(1, ...m.topDishes.map((d) => d.revenue));

  // Build crisp SVG hourly bar chart
  const chartW = 560, chartH = 190, padL = 12, padB = 26, padT = 16;
  const slotW = (chartW - padL * 2) / m.hourly.length;
  const barW = Math.max(10, slotW - 10);

  const svgBars = m.hourly.map((h, i) => {
    const x = padL + i * slotW + (slotW - barW) / 2;
    const hPx = Math.max(2, ((chartH - padB - padT) * h.revenue) / maxHrRev);
    const y = chartH - padB - hPx;
    const label = h.hour <= 12 ? `${h.hour}${h.hour === 12 ? 'p' : 'a'}` : `${h.hour - 12}p`;
    return `
      <g>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${hPx.toFixed(1)}" rx="4" fill="${h.revenue > 0 ? '#C84B21' : '#EAE3D8'}">
          <title>${label}: ${money(h.revenue, cur)} (${h.orders} orders)</title>
        </rect>
        <text x="${(x + barW / 2).toFixed(1)}" y="${chartH - 8}" text-anchor="middle" font-size="10" fill="#6F6358">${label}</text>
      </g>
    `;
  }).join('');

  root.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Today's Paid Revenue</div>
        <div class="kpi-value" style="color:var(--accent);">${money(m.todayRevenue, cur)}</div>
        <div class="kpi-hint">${m.paidCount} paid · ${m.openCount} open bills</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Avg Order Value</div>
        <div class="kpi-value">${money(m.avgOrderValue, cur)}</div>
        <div class="kpi-hint">GST collected: ${money(m.todayGst, cur)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Estimated Food Cost %</div>
        <div class="kpi-value" style="color:${m.foodCostPct <= 32 ? 'var(--green)' : 'var(--amber)'};">${m.foodCostPct.toFixed(1)}%</div>
        <div class="kpi-hint">Target: 26% – 32%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Avg Kitchen Prep Time</div>
        <div class="kpi-value">${m.avgPrepMins ? m.avgPrepMins.toFixed(0) + 'm' : '—'}</div>
        <div class="kpi-hint">Today's waste: ${money(m.wasteValue, cur)}</div>
      </div>
    </div>

    <div class="two-col mt-4">
      <section class="card card-pad">
        <div class="flex-between mb-2">
          <h2 class="card-title">Hourly Sales Trend</h2>
          <span class="text-xs muted">${m.hourly[0]?.hour ?? 10}:00 – ${m.hourly[m.hourly.length - 1]?.hour ?? 22}:59</span>
        </div>
        <svg viewBox="0 0 ${chartW} ${chartH}" class="chart-svg" role="img" aria-label="Hourly sales bar chart">
          <line x1="${padL}" y1="${chartH - padB}" x2="${chartW - padL}" y2="${chartH - padB}" stroke="#E5DDD0" />
          ${svgBars}
        </svg>
      </section>

      <section class="card card-pad">
        <h2 class="card-title mb-2">Top Selling Dishes</h2>
        ${m.topDishes.length === 0 ? `<p class="muted text-sm">No paid orders today yet.</p>` : m.topDishes.map((d) => `
          <div class="bar-row">
            <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(d.name)}"><strong>${esc(d.name)}</strong><div class="text-xs muted">${d.qty} sold</div></div>
            <div class="bar-track"><div class="bar-fill" style="width:${(d.revenue / maxDishRev) * 100}%;"></div></div>
            <div class="num fw-700">${money(d.revenue, cur)}</div>
          </div>
        `).join('')}
      </section>
    </div>

    <div class="two-col mt-4">
      <!-- End-of-Day Closing & Cash Reconciliation -->
      <section class="card card-pad">
        <h2 class="card-title">End-of-Day Closing Report & Cash Check</h2>
        <p class="text-xs muted mt-1">Reconcile physical cash drawer, then email the HTML closing report to <strong>${esc(state.config.ownerEmail || 'Owner')}</strong>.</p>
        <div class="mt-3" style="background:var(--surface-warm);padding:12px;border-radius:10px;border:1px solid var(--border);">
          ${modeEntries.length === 0 ? `<div class="text-sm muted">No paid transactions today yet.</div>` : modeEntries.map(([mode, amt]) => `
            <div class="summary-row"><span>${esc(mode)}</span><strong>${money(amt, cur)}</strong></div>
          `).join('')}
          <div class="summary-row total"><span>Expected Cash in Drawer</span><span>${money(m.expectedCash, cur)}</span></div>
        </div>
        <div class="flex gap-2 mt-3" style="align-items:flex-end;">
          <div class="field" style="flex:1;">
            <label class="field-label">Counted Cash (${esc(cur)})</label>
            <input class="input" id="eod-cash-input" type="number" value="${m.expectedCash.toFixed(0)}">
          </div>
          <button class="btn btn-primary" id="send-eod-email-btn">✉️ Email Closing Report</button>
        </div>
        <div class="text-xs muted mt-2" id="eod-variance-text">Variance: ${money(0, cur)}</div>
      </section>

      <!-- Recent Customer Feedback -->
      <section class="card card-pad">
        <h2 class="card-title mb-2">Recent Customer Feedback</h2>
        ${state.feedback.length === 0 ? `<p class="muted text-sm">No reviews collected yet.</p>` : state.feedback.slice(0, 5).map((fb) => `
          <div style="padding:10px 0;border-bottom:1px solid var(--border);">
            <div class="flex-between">
              <strong class="text-sm">${esc(fb.customerName || 'Guest')} ${fb.orderId ? `<span class="muted fw-600">(${esc(fb.orderId)})</span>` : ''}</strong>
              <span class="badge ${fb.rating >= 4 ? 'badge-green' : fb.rating === 3 ? 'badge-amber' : 'badge-red'}">${'★'.repeat(fb.rating)} ${fb.rating}/5</span>
            </div>
            <div class="text-sm muted mt-1">${esc(fb.comment || '—')}</div>
            <div class="text-xs muted mt-1">${esc(formatDateTime(fb.timestamp))}</div>
          </div>
        `).join('')}
      </section>
    </div>
  `;

  const cashInput = root.querySelector('#eod-cash-input');
  const varText = root.querySelector('#eod-variance-text');
  cashInput.addEventListener('input', () => {
    const counted = Number(cashInput.value) || 0;
    const diff = counted - m.expectedCash;
    varText.innerHTML = `Variance: <strong style="color:${diff === 0 ? 'var(--green)' : 'var(--red)'};">${money(diff, cur)}</strong>`;
  });

  root.querySelector('#send-eod-email-btn').addEventListener('click', async () => {
    const res = await store.triggerDailyReport(cashInput.value);
    if (res.ok) {
      showToast(res.simulated ? 'Daily Closing Report logged (connect Google Sheets to send real Gmail).' : 'Daily Closing Report emailed to owner!', 'success');
    } else {
      showToast(res.error || 'Could not send report.', 'error');
    }
  });
}
