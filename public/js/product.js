import { api } from './api.js';
import { initAuthNavbar } from './auth.js';
import {
  escapeHtml,
  formatCurrency,
  handleAddToCart,
  initLayoutChrome,
  renderProductCard,
  sanitizeImageUrl,
  showToast,
} from './store.js';

function renderReviewsList(container, reviews) {
  if (!container) return;
  if (!reviews || reviews.length === 0) {
    container.innerHTML = `
      <p style="color:var(--text-muted); margin:0;">No customer reviews yet. Be the first to review this item.</p>
    `;
    return;
  }

  container.innerHTML = '';
  reviews.forEach((rev) => {
    const item = document.createElement('div');
    item.className = 'review-item';
    const stars = '&#9733;'.repeat(Number(rev.rating)) + '&#9734;'.repeat(5 - Number(rev.rating));
    item.innerHTML = `
      <div style="display:flex; justify-content:space-between; gap:1rem; margin-bottom:0.375rem;">
        <strong>${escapeHtml(rev.authorName)}</strong>
        <span style="color:var(--accent-warm); letter-spacing:0.06em;" aria-label="${rev.rating} out of 5 stars">${stars}</span>
      </div>
      <p style="margin:0 0 0.25rem; color:var(--text-secondary);">${escapeHtml(rev.comment)}</p>
      <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(new Date(rev.createdAt).toLocaleDateString())}</div>
    `;
    container.appendChild(item);
  });
}

async function initProductDetails() {
  initLayoutChrome();
  const { user } = await initAuthNavbar();

  const container = document.getElementById('pdp-container');
  const relatedGrid = document.getElementById('related-products-grid');
  const relatedSection = document.getElementById('related-section');
  const reviewsList = document.getElementById('reviews-list');
  const reviewFormWrap = document.getElementById('review-form-wrap');

  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get('id'));

  if (!id || id <= 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>Product not specified</h2>
        <p style="color: var(--text-muted);">Browse the full catalog to select a product.</p>
        <a href="/shop" class="btn btn-primary">Return to Shop</a>
      </div>
    `;
    return;
  }

  try {
    const { product, relatedProducts, reviews } = await api.get(`/api/products/${id}`);
    document.title = `${product.name} — CodeAlpha_EcommerceStore`;

    const outOfStock = Number(product.stock) <= 0;
    const stockLabel = outOfStock
      ? 'Out of Stock'
      : product.stock <= 5
        ? `Low Stock (${product.stock} remaining)`
        : `In Stock (${product.stock} available)`;

    const stockClass = outOfStock ? 'status-error' : 'status-delivered';
    let selectedQty = 1;

    container.innerHTML = `
      <nav aria-label="Breadcrumb" style="font-size: 0.875rem; color: var(--text-muted); margin-bottom: 1.5rem;">
        <a href="/shop">Shop</a> / <a href="/shop?category=${encodeURIComponent(product.category)}">${escapeHtml(product.category)}</a> / <span style="color: var(--text-primary);">${escapeHtml(product.name)}</span>
      </nav>
      <div class="pdp-grid">
        <div class="pdp-gallery">
          <img id="pdp-image" src="${escapeHtml(sanitizeImageUrl(product.image_url))}" alt="${escapeHtml(product.name)}" referrerpolicy="no-referrer" />
        </div>
        <div class="pdp-module">
          <div class="product-meta-line" style="margin-bottom: 0.5rem;">
            <span>${escapeHtml(product.category)}</span>
            <span id="pdp-rating-label" class="tabular-nums">${Number(product.rating).toFixed(1)} &#9733; Rating</span>
          </div>
          <h1 style="font-family: var(--font-display); font-size: clamp(1.625rem, 2.5vw, 2.125rem); line-height: 1.2; margin: 0 0 0.75rem;">${escapeHtml(product.name)}</h1>
          <div class="tabular-nums" style="font-size: 1.5rem; font-weight: 700; margin-bottom: 1rem;">${formatCurrency(product.price)}</div>
          <p class="status-text ${stockClass}" style="margin: 0 0 1.25rem;">${escapeHtml(stockLabel)}</p>
          <p style="color: var(--text-secondary); margin: 0 0 1.75rem;">${escapeHtml(product.description)}</p>

          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-bottom: 1.25rem;">
            <div class="qty-stepper" aria-label="Quantity selector">
              <button type="button" id="qty-dec" aria-label="Decrease quantity" ${outOfStock ? 'disabled' : ''}>-</button>
              <span id="qty-value">1</span>
              <button type="button" id="qty-inc" aria-label="Increase quantity" ${outOfStock ? 'disabled' : ''}>+</button>
            </div>
            <button type="button" id="pdp-add-btn" class="btn btn-primary" style="flex: 1;" ${outOfStock ? 'disabled' : ''}>
              ${outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>
          </div>

          <div style="border-top: 1px solid var(--border-hairline); padding-top: 1rem; font-size: 0.875rem; color: var(--text-muted);">
            Complimentary shipping on orders over &#8377;2,999 · 30-day studio return policy · Cash on Delivery &amp; Card accepted
          </div>
        </div>
      </div>
    `;

    const pdpImg = document.getElementById('pdp-image');
    pdpImg.addEventListener('error', () => {
      pdpImg.src = '/images/products/pulse-dac.svg';
    });

    const qtyVal = document.getElementById('qty-value');
    const decBtn = document.getElementById('qty-dec');
    const incBtn = document.getElementById('qty-inc');
    const addBtn = document.getElementById('pdp-add-btn');

    if (decBtn && incBtn) {
      decBtn.addEventListener('click', () => {
        if (selectedQty > 1) {
          selectedQty -= 1;
          qtyVal.textContent = String(selectedQty);
        }
      });
      incBtn.addEventListener('click', () => {
        if (selectedQty < product.stock) {
          selectedQty += 1;
          qtyVal.textContent = String(selectedQty);
        } else {
          showToast(`Maximum ${product.stock} available in stock.`, true);
        }
      });
    }

    if (addBtn && !outOfStock) {
      addBtn.addEventListener('click', async () => {
        addBtn.disabled = true;
        addBtn.textContent = 'Adding...';
        try {
          await handleAddToCart(product, selectedQty, user);
        } catch (err) {
          showToast(err.message || 'Could not add item to cart.', true);
        } finally {
          addBtn.disabled = false;
          addBtn.textContent = 'Add to Cart';
        }
      });
    }

    // Customer Reviews
    renderReviewsList(reviewsList, reviews);
    if (reviewFormWrap) {
      if (user) {
        reviewFormWrap.innerHTML = `
          <form id="review-form" class="surface-panel">
            <h3 style="font-family:var(--font-display); margin:0 0 1rem;">Write a Review</h3>
            <div class="field">
              <label for="review-rating">Rating</label>
              <select id="review-rating" name="rating" class="select">
                <option value="5">5 Stars — Exceptional</option>
                <option value="4">4 Stars — Very Good</option>
                <option value="3">3 Stars — Good</option>
                <option value="2">2 Stars — Fair</option>
                <option value="1">1 Star — Poor</option>
              </select>
            </div>
            <div class="field">
              <label for="review-comment">Your Review</label>
              <textarea id="review-comment" name="comment" class="textarea" required minlength="4" placeholder="Share how this object fits into your daily workflow..."></textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Publish Review</button>
          </form>
        `;
        const reviewForm = document.getElementById('review-form');
        reviewForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const rating = Number(reviewForm.rating.value);
          const comment = reviewForm.comment.value.trim();
          if (comment.length < 4) {
            showToast('Please write at least 4 characters for your review.', true);
            return;
          }
          const btn = reviewForm.querySelector('button[type="submit"]');
          btn.disabled = true;
          try {
            const res = await api.post(`/api/products/${id}/reviews`, { rating, comment });
            renderReviewsList(reviewsList, res.reviews);
            const ratingLabel = document.getElementById('pdp-rating-label');
            if (ratingLabel && res.rating) {
              ratingLabel.innerHTML = `${Number(res.rating).toFixed(1)} &#9733; Rating`;
            }
            reviewForm.reset();
            showToast('Thank you! Your review has been published.');
          } catch (err) {
            showToast(err.message || 'Could not publish review.', true);
          } finally {
            btn.disabled = false;
          }
        });
      } else {
        reviewFormWrap.innerHTML = `
          <div class="surface-panel">
            <h3 style="font-family:var(--font-display); margin:0 0 0.5rem;">Have you used this item?</h3>
            <p style="color:var(--text-secondary); margin:0 0 1rem; font-size:0.9375rem;">Sign in to leave a verified rating and review.</p>
            <a href="/login?redirect=${encodeURIComponent('/product?id=' + id)}" class="btn btn-secondary btn-sm">Sign In to Review</a>
          </div>
        `;
      }
    }

    // Related Products
    if (relatedGrid && Array.isArray(relatedProducts) && relatedProducts.length > 0) {
      relatedGrid.innerHTML = '';
      relatedProducts.forEach((rel) => {
        relatedGrid.appendChild(
          renderProductCard(rel, {
            onAdd: (item) => handleAddToCart(item, 1, user),
          })
        );
      });
    } else if (relatedSection) {
      relatedSection.style.display = 'none';
    }
  } catch (err) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>Product not found</h2>
        <p style="color: var(--text-muted);">${escapeHtml(err.message)}</p>
        <a href="/shop" class="btn btn-primary">Browse Catalog</a>
      </div>
    `;
  }
}

initProductDetails();
