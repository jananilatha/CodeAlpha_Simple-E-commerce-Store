import { api } from './api.js';
import { initAuthNavbar } from './auth.js';
import { escapeHtml, formatCurrency, initLayoutChrome, showToast } from './store.js';

function statusBadgeHtml(status) {
  const normalized = String(status || 'Pending').toLowerCase();
  return `<span class="status-text status-${escapeHtml(normalized)}">${escapeHtml(status)}</span>`;
}

async function initOrdersPage() {
  initLayoutChrome();
  const { user, adminClaimAvailable } = await initAuthNavbar();

  if (!user) {
    window.location.href = '/login?redirect=/orders';
    return;
  }

  const userSubtitle = document.getElementById('orders-user-subtitle');
  if (userSubtitle) {
    userSubtitle.textContent = `Signed in as ${user.name} (${user.email})${user.role === 'admin' ? ' — Store Admin' : ''}`;
  }

  const ordersList = document.getElementById('my-orders-list');
  const adminClaimCard = document.getElementById('admin-claim-card');
  const adminSection = document.getElementById('admin-dashboard-section');

  async function loadMyOrders() {
    try {
      const { orders } = await api.get('/api/orders/my');
      if (!orders || orders.length === 0) {
        ordersList.innerHTML = `
          <div class="empty-state">
            <h3 style="margin-top:0;">No orders placed yet</h3>
            <p style="color:var(--text-muted); margin-bottom:1.25rem;">When you complete checkout, your order history and tracking status will appear here.</p>
            <a href="/shop" class="btn btn-primary">Browse Shop</a>
          </div>
        `;
        return;
      }

      ordersList.innerHTML = '';
      orders.forEach((order) => {
        const card = document.createElement('article');
        card.className = 'order-card';
        const addr = order.shippingAddress || {};
        const itemsText = order.items
          .map((i) => `${escapeHtml(i.name)} &times; ${i.quantity} (${formatCurrency(i.price * i.quantity)})`)
          .join('<br />');

        card.innerHTML = `
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:1rem; padding-bottom:0.875rem; border-bottom:1px solid var(--border-hairline); margin-bottom:0.875rem;">
            <div>
              <div style="font-family:var(--font-display); font-weight:700;" class="tabular-nums">Order #${order.id}</div>
              <div style="font-size:0.8125rem; color:var(--text-muted);">${escapeHtml(new Date(order.createdAt).toLocaleString())} · ${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card Payment'}</div>
            </div>
            <div style="text-align:right;">
              <div>${statusBadgeHtml(order.status)}</div>
              <div class="tabular-nums" style="font-weight:700; margin-top:0.25rem;">${formatCurrency(order.totalPrice)}</div>
            </div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:1rem; font-size:0.9375rem;">
            <div>
              <div style="font-size:0.75rem; text-transform:uppercase; color:var(--text-muted); margin-bottom:0.25rem;">Items</div>
              <div>${itemsText}</div>
            </div>
            <div>
              <div style="font-size:0.75rem; text-transform:uppercase; color:var(--text-muted); margin-bottom:0.25rem;">Ship To</div>
              <div>${escapeHtml(addr.fullName)} · ${escapeHtml(addr.street)}, ${escapeHtml(addr.city)} ${escapeHtml(addr.postalCode)}</div>
            </div>
          </div>
          <div style="margin-top:1rem;">
            <a href="/confirmation?orderId=${order.id}" class="btn btn-secondary btn-sm">View Receipt</a>
          </div>
        `;
        ordersList.appendChild(card);
      });
    } catch (err) {
      ordersList.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  // First-run Admin Claim helper (only visible when no admin exists or setup code is enabled)
  if (user.role !== 'admin' && adminClaimAvailable && adminClaimCard) {
    adminClaimCard.classList.remove('sr-only');
    const claimBtn = document.getElementById('claim-admin-btn');
    const codeInput = document.getElementById('admin-setup-code');
    if (claimBtn) {
      claimBtn.addEventListener('click', async () => {
        claimBtn.disabled = true;
        try {
          await api.post('/api/auth/claim-admin', {
            setupCode: codeInput ? codeInput.value.trim() : '',
          });
          showToast('Store Admin privileges activated.');
          window.location.reload();
        } catch (err) {
          showToast(err.message || 'Could not claim admin role.', true);
          claimBtn.disabled = false;
        }
      });
    }
  }

  // Admin Console
  if (user.role === 'admin' && adminSection) {
    adminSection.classList.remove('sr-only');
    await initAdminPanel();
  }

  await loadMyOrders();
}

async function initAdminPanel() {
  const productForm = document.getElementById('admin-product-form');
  const productIdInput = document.getElementById('admin-product-id');
  const formTitle = document.getElementById('admin-form-title');
  const cancelEditBtn = document.getElementById('admin-cancel-edit');
  const productsBody = document.getElementById('admin-products-tbody');
  const ordersBody = document.getElementById('admin-orders-tbody');

  async function refreshAdminProducts() {
    try {
      const { products } = await api.get('/api/products');
      productsBody.innerHTML = '';
      products.forEach((p) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="tabular-nums">#${p.id}</td>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td>${escapeHtml(p.category)}</td>
          <td class="tabular-nums">${formatCurrency(p.price)}</td>
          <td class="tabular-nums">${p.stock}</td>
          <td>
            <div style="display:flex; gap:0.5rem;">
              <button type="button" class="btn btn-secondary btn-sm js-edit-prod">Edit</button>
              <button type="button" class="btn btn-danger btn-sm js-del-prod">Delete</button>
            </div>
          </td>
        `;

        tr.querySelector('.js-edit-prod').addEventListener('click', () => {
          productIdInput.value = String(p.id);
          productForm.name.value = p.name;
          productForm.category.value = p.category;
          productForm.price.value = p.price;
          productForm.stock.value = p.stock;
          productForm.image_url.value = p.image_url;
          productForm.description.value = p.description;
          formTitle.textContent = `Edit Product #${p.id}`;
          cancelEditBtn.classList.remove('sr-only');
          productForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });

        tr.querySelector('.js-del-prod').addEventListener('click', async () => {
          try {
            await api.delete(`/api/products/${p.id}`);
            showToast(`Deleted "${p.name}".`);
            await refreshAdminProducts();
          } catch (err) {
            showToast(err.message, true);
          }
        });

        productsBody.appendChild(tr);
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function refreshAdminOrders() {
    try {
      const { orders } = await api.get('/api/orders');
      ordersBody.innerHTML = '';
      if (!orders.length) {
        ordersBody.innerHTML = '<tr><td colspan="5" style="color:var(--text-muted);">No customer orders yet.</td></tr>';
        return;
      }
      orders.forEach((order) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="tabular-nums">#${order.id}</td>
          <td>${escapeHtml(order.customerName || 'Customer')}<br /><span style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(order.customerEmail || '')}</span></td>
          <td class="tabular-nums">${formatCurrency(order.totalPrice)}</td>
          <td>${statusBadgeHtml(order.status)}</td>
          <td>
            <select class="select js-status-select" style="min-height:36px; width:auto;" aria-label="Order #${order.id} status">
              <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>Shipped</option>
              <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
            </select>
          </td>
        `;

        const select = tr.querySelector('.js-status-select');
        select.addEventListener('change', async () => {
          try {
            await api.put(`/api/orders/${order.id}/status`, { status: select.value });
            showToast(`Order #${order.id} set to ${select.value}.`);
            await refreshAdminOrders();
          } catch (err) {
            showToast(err.message, true);
          }
        });

        ordersBody.appendChild(tr);
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  if (cancelEditBtn) {
    cancelEditBtn.addEventListener('click', () => {
      productIdInput.value = '';
      productForm.reset();
      formTitle.textContent = 'Add New Product';
      cancelEditBtn.classList.add('sr-only');
    });
  }

  if (productForm) {
    productForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: productForm.name.value.trim(),
        category: productForm.category.value.trim(),
        price: Number(productForm.price.value),
        stock: Number(productForm.stock.value),
        image_url: productForm.image_url.value.trim() || '/images/products/mono-speaker.svg',
        description: productForm.description.value.trim(),
      };

      const editId = productIdInput.value;
      try {
        if (editId) {
          await api.put(`/api/products/${editId}`, payload);
          showToast('Product updated.');
        } else {
          await api.post('/api/products', payload);
          showToast('Product added to catalog.');
        }
        productIdInput.value = '';
        productForm.reset();
        formTitle.textContent = 'Add New Product';
        cancelEditBtn.classList.add('sr-only');
        await refreshAdminProducts();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  await Promise.all([refreshAdminProducts(), refreshAdminOrders()]);
}

initOrdersPage();
