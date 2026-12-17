import { api } from './api.js';
import { initAuthNavbar } from './auth.js';
import {
  escapeHtml,
  handleAddToCart,
  initLayoutChrome,
  renderProductCard,
} from './store.js';

async function initShop() {
  initLayoutChrome();
  const { user } = await initAuthNavbar();

  const grid = document.getElementById('shop-products-grid');
  const countLabel = document.getElementById('shop-result-count');
  const searchInput = document.getElementById('shop-search-input');
  const sortSelect = document.getElementById('shop-sort-select');
  const priceSelect = document.getElementById('shop-price-select');
  const inStockCheck = document.getElementById('shop-instock-check');
  const categoryTabs = document.getElementById('category-tabs');

  const params = new URLSearchParams(window.location.search);
  const state = {
    search: params.get('search') || '',
    category: params.get('category') || 'All',
    sort: params.get('sort') || '',
    priceRange: params.get('priceRange') || '',
    inStock: params.get('inStock') === 'true',
  };

  if (searchInput) searchInput.value = state.search;
  if (sortSelect) sortSelect.value = state.sort;
  if (priceSelect) priceSelect.value = state.priceRange;
  if (inStockCheck) inStockCheck.checked = state.inStock;

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.search) next.set('search', state.search);
    if (state.category && state.category !== 'All') next.set('category', state.category);
    if (state.sort) next.set('sort', state.sort);
    if (state.priceRange) next.set('priceRange', state.priceRange);
    if (state.inStock) next.set('inStock', 'true');
    const qs = next.toString();
    window.history.replaceState(null, '', qs ? `/shop?${qs}` : '/shop');
  }

  function renderCategoryTabs(categories) {
    if (!categoryTabs) return;
    const allNames = ['All', ...categories.map((c) => c.category)];
    categoryTabs.innerHTML = '';
    allNames.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-tab${state.category.toLowerCase() === cat.toLowerCase() ? ' is-active' : ''}`;
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        state.category = cat;
        syncUrl();
        loadProducts();
      });
      categoryTabs.appendChild(btn);
    });
  }

  let initializedTabs = false;

  async function loadProducts() {
    if (!grid) return;
    grid.innerHTML = `
      <div class="skeleton" aria-hidden="true"></div>
      <div class="skeleton" aria-hidden="true"></div>
      <div class="skeleton" aria-hidden="true"></div>
    `;

    try {
      const query = new URLSearchParams();
      if (state.search) query.set('search', state.search);
      if (state.category && state.category !== 'All') query.set('category', state.category);
      if (state.sort) query.set('sort', state.sort);
      if (state.inStock) query.set('inStock', 'true');

      if (state.priceRange === 'under5000') {
        query.set('maxPrice', '5000');
      } else if (state.priceRange === '5000to12000') {
        query.set('minPrice', '5000');
        query.set('maxPrice', '12000');
      } else if (state.priceRange === 'over12000') {
        query.set('minPrice', '12000');
      }

      const { products, categories } = await api.get(`/api/products?${query.toString()}`);

      if (!initializedTabs || categoryTabs.children.length === 0) {
        renderCategoryTabs(categories);
        initializedTabs = true;
      } else {
        Array.from(categoryTabs.children).forEach((btn) => {
          btn.classList.toggle(
            'is-active',
            btn.textContent.toLowerCase() === state.category.toLowerCase()
          );
        });
      }

      if (countLabel) {
        countLabel.textContent = `${products.length} product${products.length === 1 ? '' : 's'}`;
      }

      grid.innerHTML = '';
      if (products.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <h3 style="margin-top:0;">No matching products found</h3>
            <p style="color: var(--text-muted); margin-bottom: 1.25rem;">Try adjusting your price range, search terms, or category filter.</p>
            <button type="button" class="btn btn-secondary" id="reset-filters-btn">Reset All Filters</button>
          </div>
        `;
        const resetBtn = document.getElementById('reset-filters-btn');
        if (resetBtn) {
          resetBtn.addEventListener('click', () => {
            state.search = '';
            state.category = 'All';
            state.sort = '';
            state.priceRange = '';
            state.inStock = false;
            if (searchInput) searchInput.value = '';
            if (sortSelect) sortSelect.value = '';
            if (priceSelect) priceSelect.value = '';
            if (inStockCheck) inStockCheck.checked = false;
            syncUrl();
            loadProducts();
          });
        }
        return;
      }

      products.forEach((product) => {
        grid.appendChild(
          renderProductCard(product, {
            onAdd: (item) => handleAddToCart(item, 1, user),
          })
        );
      });
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-error" style="grid-column: 1 / -1;">${escapeHtml(err.message)}</div>`;
    }
  }

  let searchTimer = null;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = searchInput.value.trim();
        syncUrl();
        loadProducts();
      }, 220);
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      state.sort = sortSelect.value;
      syncUrl();
      loadProducts();
    });
  }

  if (priceSelect) {
    priceSelect.addEventListener('change', () => {
      state.priceRange = priceSelect.value;
      syncUrl();
      loadProducts();
    });
  }

  if (inStockCheck) {
    inStockCheck.addEventListener('change', () => {
      state.inStock = inStockCheck.checked;
      syncUrl();
      loadProducts();
    });
  }

  await loadProducts();
}

initShop();
