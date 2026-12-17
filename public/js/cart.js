import { api } from './api.js';
import { initAuthNavbar } from './auth.js';
import {
  computeGuestCartTotals,
  escapeHtml,
  formatCurrency,
  getGuestCart,
  initLayoutChrome,
  refreshCartBadge,
  sanitizeImageUrl,
  saveGuestCart,
  showToast,
} from './store.js';

async function initCartPage() {
  initLayoutChrome();
  const { user } = await initAuthNavbar();

  const itemsContainer = document.getElementById('cart-items-container');
  const summaryContainer = document.getElementById('cart-summary-container');
  const guestNotice = document.getElementById('guest-cart-notice');

  if (!user && guestNotice) {
    guestNotice.classList.remove('sr-only');
  }

  async function fetchCartState() {
    if (user) {
      return api.get('/api/cart');
    }
    return computeGuestCartTotals(getGuestCart());
  }

  async function updateQty(productId, nextQty) {
    if (user) {
      if (nextQty <= 0) {
        return api.delete(`/api/cart/${productId}`);
      }
      return api.put(`/api/cart/${productId}`, { quantity: nextQty });
    }

    const cart = getGuestCart();
    const target = cart.find((i) => i.productId === productId);
    if (!target) return computeGuestCartTotals(cart);

    if (nextQty <= 0) {
      const filtered = cart.filter((i) => i.productId !== productId);
      saveGuestCart(filtered);
      return computeGuestCartTotals(filtered);
    }

    if (nextQty > target.stock) {
      throw new Error(`Only ${target.stock} unit(s) available in stock.`);
    }
    target.quantity = nextQty;
    saveGuestCart(cart);
    return computeGuestCartTotals(cart);
  }

  async function removeItem(productId) {
    if (user) {
      return api.delete(`/api/cart/${productId}`);
    }
    const filtered = getGuestCart().filter((i) => i.productId !== productId);
    saveGuestCart(filtered);
    return computeGuestCartTotals(filtered);
  }

  function renderCart(cart) {
    refreshCartBadge(user);

    if (!cart.items || cart.items.length === 0) {
      itemsContainer.innerHTML = `
        <div class="empty-state">
          <h2 style="margin-top:0;">Your cart is empty</h2>
          <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Explore our curated collection of workspace, audio, and everyday carry objects.</p>
          <a href="/shop" class="btn btn-primary">Explore Shop</a>
        </div>
      `;
      summaryContainer.innerHTML = '';
      return;
    }

    itemsContainer.innerHTML = '';
    const listWrap = document.createElement('div');
    listWrap.style.display = 'flex';
    listWrap.style.flexDirection = 'column';
    listWrap.style.gap = '1rem';

    cart.items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'cart-item-row';

      const safeName = escapeHtml(item.name);
      const safeImg = escapeHtml(sanitizeImageUrl(item.image_url));
      const lineTotal = Number(item.price) * Number(item.quantity);

      row.innerHTML = `
        <a href="/product?id=${item.productId}" class="cart-item-thumb">
          <img src="${safeImg}" alt="${safeName}" referrerpolicy="no-referrer" />
        </a>
        <div style="display:flex; flex-direction:column; gap:0.5rem;">
          <div style="display:flex; justify-content:space-between; gap:1rem; align-items:flex-start;">
            <div>
              <a href="/product?id=${item.productId}" style="font-weight:600; font-family:var(--font-display);">${safeName}</a>
              <div style="font-size:0.8125rem; color:var(--text-muted);">${escapeHtml(item.category)} · ${formatCurrency(item.price)} each</div>
            </div>
            <div class="tabular-nums" style="font-weight:700;">${formatCurrency(lineTotal)}</div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.25rem;">
            <div class="qty-stepper">
              <button type="button" class="js-dec" aria-label="Decrease quantity">-</button>
              <span class="tabular-nums">${item.quantity}</span>
              <button type="button" class="js-inc" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="btn btn-secondary btn-sm js-remove">Remove</button>
          </div>
        </div>
      `;

      const img = row.querySelector('img');
      img.addEventListener('error', () => {
        img.src = '/images/products/mono-speaker.svg';
      });

      row.querySelector('.js-dec').addEventListener('click', async () => {
        try {
          const updated = await updateQty(item.productId, item.quantity - 1);
          renderCart(updated);
        } catch (err) {
          showToast(err.message, true);
        }
      });

      row.querySelector('.js-inc').addEventListener('click', async () => {
        try {
          const updated = await updateQty(item.productId, item.quantity + 1);
          renderCart(updated);
        } catch (err) {
          showToast(err.message, true);
        }
      });

      row.querySelector('.js-remove').addEventListener('click', async () => {
        try {
          const updated = await removeItem(item.productId);
          showToast(`Removed "${item.name}".`);
          renderCart(updated);
        } catch (err) {
          showToast(err.message, true);
        }
      });

      listWrap.appendChild(row);
    });

    itemsContainer.appendChild(listWrap);

    const checkoutTarget = user ? '/checkout' : '/login?redirect=/checkout';
    const checkoutText = user ? 'Proceed to Checkout' : 'Sign In to Checkout';

    summaryContainer.innerHTML = `
      <div class="surface-panel">
        <h2 style="font-family:var(--font-display); font-size:1.25rem; margin:0 0 1rem;">Order Summary</h2>
        <div class="summary-row">
          <span>Subtotal (${cart.itemCount} item${cart.itemCount === 1 ? '' : 's'})</span>
          <span class="tabular-nums">${formatCurrency(cart.subtotal)}</span>
        </div>
        <div class="summary-row">
          <span>Estimated Tax (8%)</span>
          <span class="tabular-nums">${formatCurrency(cart.tax)}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span>Calculated at delivery (Free COD)</span>
        </div>
        <div class="summary-row summary-total">
          <span>Total</span>
          <span class="tabular-nums">${formatCurrency(cart.total)}</span>
        </div>
        <a href="${checkoutTarget}" class="btn btn-primary" style="width:100%; margin-top:1.25rem;">${checkoutText}</a>
        <a href="/shop" class="btn btn-secondary" style="width:100%; margin-top:0.625rem;">Continue Shopping</a>
      </div>
    `;
  }

  try {
    const cart = await fetchCartState();
    renderCart(cart);
  } catch (err) {
    itemsContainer.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

initCartPage();
