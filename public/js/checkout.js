import { api } from './api.js';
import { initAuthNavbar } from './auth.js';
import {
  escapeHtml,
  formatCurrency,
  initLayoutChrome,
  showToast,
} from './store.js';

async function initCheckoutPage() {
  initLayoutChrome();
  const { user } = await initAuthNavbar();

  if (!user) {
    window.location.href = '/login?redirect=/checkout';
    return;
  }

  const form = document.getElementById('checkout-form');
  const summaryBox = document.getElementById('checkout-summary');
  const errorBox = document.getElementById('checkout-error');
  const cardFields = document.getElementById('card-details-fields');
  const paymentRadios = document.querySelectorAll('input[name="paymentMethod"]');

  if (form && form.fullName && !form.fullName.value) {
    form.fullName.value = user.name || '';
  }

  function updatePaymentUi() {
    const selected = document.querySelector('input[name="paymentMethod"]:checked')?.value || 'cod';
    document.querySelectorAll('.payment-option').forEach((label) => {
      const radio = label.querySelector('input');
      label.classList.toggle('is-selected', Boolean(radio && radio.checked));
    });
    if (cardFields) {
      cardFields.style.display = selected === 'card' ? 'block' : 'none';
    }
  }

  paymentRadios.forEach((radio) => {
    radio.addEventListener('change', updatePaymentUi);
  });
  updatePaymentUi();

  try {
    const cart = await api.get('/api/cart');
    if (!cart.items || cart.items.length === 0) {
      window.location.href = '/cart';
      return;
    }

    const itemsHtml = cart.items
      .map(
        (item) => `
          <div class="summary-row" style="font-size:0.875rem;">
            <span>${escapeHtml(item.name)} &times; ${item.quantity}</span>
            <span class="tabular-nums">${formatCurrency(item.price * item.quantity)}</span>
          </div>
        `
      )
      .join('');

    summaryBox.innerHTML = `
      <div class="surface-panel">
        <h2 style="font-family:var(--font-display); font-size:1.25rem; margin:0 0 1rem;">Review Items</h2>
        ${itemsHtml}
        <div style="border-top:1px solid var(--border-hairline); margin-top:0.75rem; padding-top:0.75rem;">
          <div class="summary-row">
            <span>Subtotal</span>
            <span class="tabular-nums">${formatCurrency(cart.subtotal)}</span>
          </div>
          <div class="summary-row">
            <span>Tax (8%)</span>
            <span class="tabular-nums">${formatCurrency(cart.tax)}</span>
          </div>
          <div class="summary-row summary-total">
            <span>Total Due</span>
            <span class="tabular-nums">${formatCurrency(cart.total)}</span>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    summaryBox.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorBox.classList.add('sr-only');
      errorBox.textContent = '';

      const paymentMethod =
        document.querySelector('input[name="paymentMethod"]:checked')?.value || 'cod';

      const shippingAddress = {
        fullName: form.fullName.value.trim(),
        phone: form.phone.value.trim(),
        street: form.street.value.trim(),
        city: form.city.value.trim(),
        postalCode: form.postalCode.value.trim(),
        country: form.country.value.trim(),
      };

      if (Object.values(shippingAddress).some((v) => v.length < 2)) {
        errorBox.textContent = 'Please complete all shipping address fields.';
        errorBox.classList.remove('sr-only');
        return;
      }

      if (paymentMethod === 'card') {
        const cardNum = form.cardNumber.value.replace(/\s+/g, '');
        const cardExp = form.cardExpiry.value.trim();
        const cardCvc = form.cardCvc.value.trim();
        if (cardNum.length < 12 || !/^\d+$/.test(cardNum)) {
          errorBox.textContent = 'Please enter a valid demo card number (12-19 digits).';
          errorBox.classList.remove('sr-only');
          return;
        }
        if (!/^\d{2}\/\d{2}$/.test(cardExp)) {
          errorBox.textContent = 'Card expiry must be in MM/YY format.';
          errorBox.classList.remove('sr-only');
          return;
        }
        if (!/^\d{3,4}$/.test(cardCvc)) {
          errorBox.textContent = 'Please enter a 3 or 4 digit CVC.';
          errorBox.classList.remove('sr-only');
          return;
        }
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Placing Order...';

      try {
        const { order } = await api.post('/api/orders', {
          shippingAddress,
          paymentMethod,
        });
        showToast('Order placed successfully!');
        window.location.href = `/confirmation?orderId=${order.id}`;
      } catch (err) {
        errorBox.textContent = err.message || 'Could not place order.';
        errorBox.classList.remove('sr-only');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Place Order';
      }
    });
  }
}

initCheckoutPage();
