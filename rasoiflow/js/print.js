import { esc, money, formatDateTime } from './ui-helpers.js';
import { generateQrSvg } from './qr.js';

export function printReceipt(order, config) {
  const cur = config.currency || '₹';
  const upiLink = `upi://pay?pa=${encodeURIComponent(config.upiId || 'merchant@upi')}&pn=${encodeURIComponent(config.restaurantName || 'Restaurant')}&am=${Number(order.total).toFixed(2)}&cu=INR&tn=${encodeURIComponent('Order ' + order.orderNumber)}`;
  const area = document.getElementById('print-area');
  area.innerHTML = `
    <div class="receipt-paper">
      <div style="text-align:center;margin-bottom:8px;">
        <div style="font-size:17px;font-weight:700;">${esc(config.restaurantName)}</div>
        <div style="font-size:11px;">${esc(config.address)}</div>
        <div style="font-size:11px;">Ph: ${esc(config.phone)}</div>
        <div style="font-size:11px;">GSTIN: ${esc(config.gstin)}</div>
      </div>
      <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:6px 0;margin:8px 0;">
        <div><strong>Bill:</strong> ${esc(order.orderNumber)} (${esc(order.type)}${order.tableName ? ' · ' + esc(order.tableName) : ''})</div>
        <div><strong>Date:</strong> ${esc(formatDateTime(order.createdAt))}</div>
        ${order.customerName ? `<div><strong>Guest:</strong> ${esc(order.customerName)}</div>` : ''}
        <div><strong>Status:</strong> ${esc(order.status)} · ${esc(order.paymentMode || 'UPI')}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="border-bottom:1px solid #000;">
            <th style="text-align:left;padding:3px 0;">Item</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Amt</th>
          </tr>
        </thead>
        <tbody>
          ${(order.items || []).map((i) => `
            <tr>
              <td style="padding:3px 0;">${esc(i.name)}</td>
              <td style="text-align:center;">${i.qty}</td>
              <td style="text-align:right;">${money(Number(i.price) * Number(i.qty), cur)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div style="border-top:1px dashed #000;margin-top:8px;padding-top:6px;">
        <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>${money(order.subtotal, cur)}</span></div>
        ${Number(order.discount) > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Discount</span><span>-${money(order.discount, cur)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;"><span>GST (${config.gstDefault || 5}%)</span><span>${money(order.gst, cur)}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:700;margin-top:5px;border-top:1px solid #000;padding-top:5px;">
          <span>TOTAL</span><span>${money(order.total, cur)}</span>
        </div>
      </div>
      ${order.status !== 'Paid' ? `
        <div style="text-align:center;margin-top:12px;">
          <div style="font-size:11px;margin-bottom:4px;">Scan & Pay via UPI</div>
          ${generateQrSvg(upiLink, 128, '#000000')}
          <div style="font-size:10px;">${esc(config.upiId)}</div>
        </div>
      ` : ''}
      <div style="text-align:center;margin-top:14px;font-size:11px;">
        Thank you for dining with us!<br>Visit again soon.
      </div>
    </div>
  `;
  setTimeout(() => window.print(), 100);
}

export function printKot(order) {
  const area = document.getElementById('print-area');
  area.innerHTML = `
    <div class="receipt-paper">
      <div style="text-align:center;border-bottom:2px solid #000;padding-bottom:6px;margin-bottom:8px;">
        <div style="font-size:16px;font-weight:700;">KITCHEN ORDER TICKET</div>
        <div style="font-size:20px;font-weight:700;">${esc(order.orderNumber)}</div>
        <div>${esc(order.type)} ${order.tableName ? '· TABLE ' + esc(order.tableName) : ''}</div>
        <div style="font-size:11px;">${esc(formatDateTime(order.createdAt))}</div>
      </div>
      ${(order.items || []).map((i) => `
        <div style="padding:5px 0;border-bottom:1px dashed #666;">
          <div style="font-size:14px;font-weight:700;">${i.qty} × ${esc(i.name)}</div>
          <div style="font-size:11px;">Station: ${esc(i.station || 'Main Kitchen')}${i.notes ? ' · Note: ' + esc(i.notes) : ''}</div>
        </div>
      `).join('')}
      ${order.notes ? `<div style="margin-top:8px;padding:6px;border:1px solid #000;"><strong>ORDER NOTE:</strong> ${esc(order.notes)}</div>` : ''}
    </div>
  `;
  setTimeout(() => window.print(), 100);
}

export function printQrCards(tables, config) {
  const baseUrl = window.location.href.split('#')[0].split('?')[0];
  const area = document.getElementById('print-area');
  area.innerHTML = `
    <h2 style="text-align:center;margin-bottom:16px;">${esc(config.restaurantName)} — Table QR Ordering Cards</h2>
    <div class="qr-print-grid">
      ${tables.map((t) => {
        const url = `${baseUrl}?table=${encodeURIComponent(t.id)}#qr`;
        return `
          <div class="qr-table-card">
            <div style="font-weight:700;font-size:14px;">${esc(config.restaurantName)}</div>
            <div style="font-size:20px;font-weight:700;">Table ${esc(t.name)}</div>
            ${generateQrSvg(url, 148, '#1F1A17')}
            <div style="font-size:11px;color:#444;">Scan to view menu & order</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
  setTimeout(() => window.print(), 120);
}
