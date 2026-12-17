import { api } from './api.js';

const GUEST_CART_KEY = 'codealpha_guest_cart';
const FREE_SHIPPING_THRESHOLD = 2999;

let activeUserRef = null;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function sanitizeImageUrl(url) {
  if (!url || typeof url !== 'string') return '/images/products/pulse-dac.svg';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Fallback below
  }
  return '/images/products/pulse-dac.svg';
}

export function showToast(message, isError = false) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast${isError ? ' is-error' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3400);
}

// Guest Cart LocalStorage helpers
export function getGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestCart(items) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

export function clearGuestCart() {
  localStorage.removeItem(GUEST_CART_KEY);
}

export function addToGuestCart(product, quantity = 1) {
  const cart = getGuestCart();
  const existing = cart.find((item) => item.productId === product.id);
  const nextQty = (existing ? existing.quantity : 0) + quantity;
  if (nextQty > product.stock) {
    throw new Error(`Only ${product.stock} unit(s) available in stock.`);
  }
  if (existing) {
    existing.quantity = nextQty;
  } else {
    cart.push({
      productId: product.id,
      name: product.name,
      price: Number(product.price),
      category: product.category,
      image_url: product.image_url,
      stock: product.stock,
      quantity,
    });
  }
  saveGuestCart(cart);
  return computeGuestCartTotals(cart);
}

export function computeGuestCartTotals(items) {
  const itemCount = items.reduce((sum, i) => sum + Number(i.quantity), 0);
  const subtotal = Number(
    items.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0).toFixed(2)
  );
  const tax = Number((subtotal * 0.08).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));
  return { items, itemCount, subtotal, tax, total };
}

export async function refreshCartBadge(currentUser) {
  activeUserRef = currentUser;
  const badges = document.querySelectorAll('[data-cart-count]');
  let count = 0;

  if (currentUser) {
    try {
      const cart = await api.get('/api/cart');
      count = cart.itemCount || 0;
    } catch {
      count = 0;
    }
  } else {
    const guest = getGuestCart();
    count = guest.reduce((sum, item) => sum + Number(item.quantity), 0);
  }

  badges.forEach((el) => {
    el.textContent = String(count);
  });
}

// Slide-Over Cart Drawer
function ensureCartDrawerElements() {
  if (document.getElementById('slide-cart-drawer')) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'slide-cart-backdrop';
  backdrop.className = 'drawer-backdrop';

  const drawer = document.createElement('aside');
  drawer.id = 'slide-cart-drawer';
  drawer.className = 'cart-drawer';
  drawer.setAttribute('aria-label', 'Shopping bag drawer');
  drawer.innerHTML = `
    <div class="cart-drawer-header">
      <div>
        <strong style="font-family:var(--font-display); font-size:1.0625rem;">Your Bag</strong>
        <span id="drawer-item-label" style="font-size:0.8125rem; color:var(--text-muted); margin-left:0.375rem;"></span>
      </div>
      <button type="button" id="drawer-close-btn" class="icon-btn" style="min-height:34px; padding:0.25rem 0.625rem;" aria-label="Close bag">Close</button>
    </div>
    <div class="cart-drawer-shipping">
      <div id="drawer-shipping-text">Add items to qualify for complimentary shipping (&#8377;2,999+).</div>
      <div class="shipping-progress-track">
        <div id="drawer-shipping-bar" class="shipping-progress-fill" style="width:0%;"></div>
      </div>
    </div>
    <div id="drawer-cart-body" class="cart-drawer-body"></div>
    <div id="drawer-cart-footer" class="cart-drawer-footer"></div>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  const close = () => {
    backdrop.classList.remove('is-open');
    drawer.classList.remove('is-open');
  };

  backdrop.addEventListener('click', close);
  drawer.querySelector('#drawer-close-btn').addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
      close();
    }
  });
}

async function getDrawerCartData() {
  if (activeUserRef) {
    return api.get('/api/cart');
  }
  return computeGuestCartTotals(getGuestCart());
}

async function updateDrawerQty(productId, nextQty) {
  if (activeUserRef) {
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

export async function openCartDrawer() {
  ensureCartDrawerElements();
  const backdrop = document.getElementById('slide-cart-backdrop');
  const drawer = document.getElementById('slide-cart-drawer');
  backdrop.classList.add('is-open');
  drawer.classList.add('is-open');
  await renderCartDrawerContents();
}

async function renderCartDrawerContents() {
  const body = document.getElementById('drawer-cart-body');
  const footer = document.getElementById('drawer-cart-footer');
  const label = document.getElementById('drawer-item-label');
  const shippingText = document.getElementById('drawer-shipping-text');
  const shippingBar = document.getElementById('drawer-shipping-bar');
  if (!body || !footer) return;

  try {
    const cart = await getDrawerCartData();
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = String(cart.itemCount || 0);
    });
    label.textContent = `(${cart.itemCount || 0})`;

    const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - Number(cart.subtotal || 0));
    const pct = Math.min(100, Math.round(((cart.subtotal || 0) / FREE_SHIPPING_THRESHOLD) * 100));
    shippingBar.style.width = `${pct}%`;
    shippingText.textContent =
      remaining === 0
        ? 'You unlocked complimentary standard shipping.'
        : `Add ${formatCurrency(remaining)} more for complimentary shipping.`;

    if (!cart.items || cart.items.length === 0) {
      body.innerHTML = `
        <div style="text-align:center; padding:3rem 1rem;">
          <p style="font-weight:600; margin:0 0 0.5rem;">Your bag is currently empty</p>
          <p style="font-size:0.875rem; color:var(--text-muted); margin:0 0 1.25rem;">Browse our catalog to add workspace, audio, or carry objects.</p>
          <a href="/shop" class="btn btn-primary btn-sm">Explore Shop</a>
        </div>
      `;
      footer.innerHTML = '';
      return;
    }

    body.innerHTML = '';
    cart.items.forEach((item) => {
      const row = document.createElement('div');
      row.style.display = 'grid';
      row.style.gridTemplateColumns = '72px 1fr';
      row.style.gap = '0.875rem';
      row.style.paddingBottom = '0.875rem';
      row.style.borderBottom = '1px solid var(--border-hairline)';

      row.innerHTML = `
        <a href="/product?id=${item.productId}" style="width:72px; height:54px; border-radius:6px; overflow:hidden; background:var(--bg-subtle); border:1px solid var(--border-hairline);">
          <img src="${escapeHtml(sanitizeImageUrl(item.image_url))}" alt="${escapeHtml(item.name)}" style="width:100%; height:100%; object-fit:cover;" referrerpolicy="no-referrer" />
        </a>
        <div style="display:flex; flex-direction:column; gap:0.375rem;">
          <div style="display:flex; justify-content:space-between; gap:0.5rem;">
            <a href="/product?id=${item.productId}" style="font-size:0.875rem; font-weight:600; line-height:1.3;">${escapeHtml(item.name)}</a>
            <span class="tabular-nums" style="font-size:0.875rem; font-weight:700;">${formatCurrency(item.price * item.quantity)}</span>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div class="qty-stepper" style="transform:scale(0.88); transform-origin:left center;">
              <button type="button" class="js-d-dec" aria-label="Decrease quantity">-</button>
              <span class="tabular-nums">${item.quantity}</span>
              <button type="button" class="js-d-inc" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="js-d-rem" style="border:0; background:transparent; font-size:0.75rem; color:var(--text-muted); cursor:pointer; text-decoration:underline;">Remove</button>
          </div>
        </div>
      `;

      row.querySelector('.js-d-dec').addEventListener('click', async () => {
        try {
          await updateDrawerQty(item.productId, item.quantity - 1);
          await renderCartDrawerContents();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      row.querySelector('.js-d-inc').addEventListener('click', async () => {
        try {
          await updateDrawerQty(item.productId, item.quantity + 1);
          await renderCartDrawerContents();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      row.querySelector('.js-d-rem').addEventListener('click', async () => {
        try {
          await updateDrawerQty(item.productId, 0);
          await renderCartDrawerContents();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      body.appendChild(row);
    });

    const checkoutHref = activeUserRef ? '/checkout' : '/login?redirect=/checkout';
    footer.innerHTML = `
      <div class="summary-row" style="padding-block:0.25rem;">
        <span style="color:var(--text-secondary);">Subtotal</span>
        <span class="tabular-nums" style="font-weight:700;">${formatCurrency(cart.subtotal)}</span>
      </div>
      <div class="summary-row" style="padding-block:0.25rem; font-size:0.8125rem; color:var(--text-muted);">
        <span>Estimated Tax (8%)</span>
        <span class="tabular-nums">${formatCurrency(cart.tax)}</span>
      </div>
      <div class="summary-row" style="padding-top:0.625rem; margin-top:0.375rem; border-top:1px solid var(--border-hairline); font-weight:700;">
        <span>Total</span>
        <span class="tabular-nums">${formatCurrency(cart.total)}</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.625rem; margin-top:0.875rem;">
        <a href="/cart" class="btn btn-secondary btn-sm">View Bag</a>
        <a href="${checkoutHref}" class="btn btn-primary btn-sm">Checkout</a>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

export async function handleAddToCart(product, quantity = 1, currentUser = null) {
  activeUserRef = currentUser;
  let result;
  if (currentUser) {
    result = await api.post('/api/cart', { productId: product.id, quantity });
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = String(result.itemCount || 0);
    });
  } else {
    result = addToGuestCart(product, quantity);
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = String(result.itemCount || 0);
    });
  }

  showToast(`Added "${product.name}" to your bag.`);
  const path = window.location.pathname;
  if (!path.includes('/cart') && !path.includes('/checkout')) {
    await openCartDrawer();
  }
  return result;
}

export function renderProductCard(product, { onAdd } = {}) {
  const card = document.createElement('article');
  card.className = 'product-card';

  const safeImg = sanitizeImageUrl(product.image_url);
  const safeName = escapeHtml(product.name);
  const safeCategory = escapeHtml(product.category);
  const safeDesc = escapeHtml(product.description);
  const stockNum = Number(product.stock);
  const outOfStock = stockNum <= 0;
  const lowStock = stockNum > 0 && stockNum <= 5;
  const stockText = outOfStock
    ? 'Out of stock'
    : lowStock
      ? `Only ${stockNum} left`
      : 'In stock';

  card.innerHTML = `
    <div class="product-media">
      <a href="/product?id=${product.id}" aria-label="${safeName}">
        <img src="${escapeHtml(safeImg)}" alt="${safeName}" loading="lazy" referrerpolicy="no-referrer" />
      </a>
      <a href="/product?id=${product.id}" class="product-quick-link">View Details</a>
    </div>
    <div class="product-body">
      <div class="product-meta-line">
        <span>${safeCategory}</span>
        <span class="tabular-nums">${Number(product.rating).toFixed(1)} &#9733;</span>
      </div>
      <h3 class="product-title">
        <a href="/product?id=${product.id}">${safeName}</a>
      </h3>
      <p class="product-excerpt">${safeDesc}</p>
      <div class="product-footer">
        <div>
          <div class="product-price tabular-nums">${formatCurrency(product.price)}</div>
          <div class="product-stock-note${lowStock ? ' is-low' : ''}">${stockText}</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" ${outOfStock ? 'disabled' : ''}>
          ${outOfStock ? 'Sold Out' : 'Add to Cart'}
        </button>
      </div>
    </div>
  `;

  const img = card.querySelector('img');
  img.addEventListener('error', () => {
    img.src = '/images/products/pulse-dac.svg';
  });

  const btn = card.querySelector('button');
  if (btn && !outOfStock && onAdd) {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const original = btn.textContent;
      btn.textContent = 'Adding...';
      try {
        await onAdd(product);
      } catch (err) {
        showToast(err.message || 'Could not add item to cart.', true);
      } finally {
        btn.disabled = false;
        btn.textContent = original;
      }
    });
  }

  return card;
}

export function initLayoutChrome() {
  // Dismissible shipping banner
  const promo = document.getElementById('promo-strip');
  const closePromo = document.getElementById('promo-close');
  if (promo && sessionStorage.getItem('promo_dismissed') === '1') {
    promo.classList.add('is-hidden');
  }
  if (closePromo && promo) {
    closePromo.addEventListener('click', () => {
      promo.classList.add('is-hidden');
      sessionStorage.setItem('promo_dismissed', '1');
    });
  }

  // Mobile menu toggle
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  // Navbar search forms
  document.querySelectorAll('.js-nav-search').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = form.querySelector('input');
      const query = input ? input.value.trim() : '';
      window.location.href = query ? `/shop?search=${encodeURIComponent(query)}` : '/shop';
    });
  });

  // Wire navbar Cart link to open slide-over drawer when not on cart/checkout
  const path = window.location.pathname;
  if (!path.includes('/cart') && !path.includes('/checkout')) {
    document.querySelectorAll('a[href="/cart"].icon-btn').forEach((cartLink) => {
      cartLink.addEventListener('click', (e) => {
        e.preventDefault();
        openCartDrawer();
      });
    });
  }
}
