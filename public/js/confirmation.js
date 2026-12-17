import { api } from './api.js';
import { initAuthNavbar } from './auth.js';
import { escapeHtml, formatCurrency, initLayoutChrome } from './store.js';

async function initConfirmation() {
  initLayoutChrome();
  const { user } = await initAuthNavbar();

  if (!user) {
    window.location.href = '/login';
    return;
  }

  const container = document.getElementById('confirmation-container');
  const params = new URLSearchParams(window.location.search);
  const orderId = Number(params.get('orderId'));

  if (!orderId || orderId <= 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>No order specified</h2>
        <a href="/orders" class="btn btn-primary" style="margin-top:1rem;">View My Orders</a>
      </div>
    `;
    return;
  }

  try {
    const { order } = await api.get(`/api/orders/${orderId}`);
    const addr = order.shippingAddress || {};
    const paymentLabel = order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card Payment (Demo)';

    const itemsRows = order.items
      .map(
        (item) => `
          <tr>
            <td>${escapeHtml(item.name)}</td>
            <td class="tabular-nums">${item.quantity}</td>
            <td class="tabular-nums">${formatCurrency(item.price)}</td>
            <td class="tabular-nums">${formatCurrency(item.price * item.quantity)}</td>
          </tr>
        `
      )
      .join('');

    container.innerHTML = `
      <div class="surface-panel" style="max-width: 780px; margin: 0 auto;">
        <p class="section-kicker">Order Confirmed</p>
        <h1 style="font-family:var(--font-display); font-size: clamp(1.5rem, 2.5vw, 2rem); margin: 0 0 0.5rem;">
          Order #${order.id} Confirmed — Preparing Shipment
        </h1>
        <p style="color:var(--text-secondary); margin:0 0 1.75rem;">
          Thank you for shopping with CodeAlpha Store. Status: <strong>${escapeHtml(order.status)}</strong> · Payment: <strong>${escapeHtml(paymentLabel)}</strong>
        </p>

        <div class="data-table-wrap" style="margin-bottom: 1.5rem;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Unit Price</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>${itemsRows}</tbody>
          </table>
        </div>

        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1.5rem; margin-bottom: 1.75rem;">
          <div>
            <h3 style="font-size:0.875rem; text-transform:uppercase; color:var(--text-muted); margin:0 0 0.5rem;">Shipping To</h3>
            <p style="margin:0; font-size:0.9375rem;">
              <strong>${escapeHtml(addr.fullName)}</strong><br />
              ${escapeHtml(addr.street)}<br />
              ${escapeHtml(addr.city)}, ${escapeHtml(addr.postalCode)}<br />
              ${escapeHtml(addr.country)}<br />
              Phone: ${escapeHtml(addr.phone)}
            </p>
          </div>
          <div>
            <h3 style="font-size:0.875rem; text-transform:uppercase; color:var(--text-muted); margin:0 0 0.5rem;">Payment Summary</h3>
            <div class="summary-row"><span>Subtotal</span><span class="tabular-nums">${formatCurrency(order.subtotal)}</span></div>
            <div class="summary-row"><span>Tax</span><span class="tabular-nums">${formatCurrency(order.tax)}</span></div>
            <div class="summary-row summary-total"><span>Total</span><span class="tabular-nums">${formatCurrency(order.totalPrice)}</span></div>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.75rem;">
          <a href="/orders" class="btn btn-primary">View My Orders</a>
          <a href="/shop" class="btn btn-secondary">Continue Shopping</a>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

initConfirmation();
