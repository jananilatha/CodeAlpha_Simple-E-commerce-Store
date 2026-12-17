import { api } from './api.js';
import { initAuthNavbar } from './auth.js';
import {
  escapeHtml,
  handleAddToCart,
  initLayoutChrome,
  renderProductCard,
  showToast,
} from './store.js';

async function initHome() {
  initLayoutChrome();
  const { user } = await initAuthNavbar();

  const featuredGrid = document.getElementById('featured-products-grid');
  const categoryGrid = document.getElementById('featured-categories-grid');
  const homeFilterTabs = document.getElementById('home-filter-tabs');

  let activeCategory = 'All';

  async function loadFeatured(category = 'All') {
    if (!featuredGrid) return;
    featuredGrid.innerHTML = `
      <div class="skeleton" aria-hidden="true"></div>
      <div class="skeleton" aria-hidden="true"></div>
      <div class="skeleton" aria-hidden="true"></div>
    `;

    try {
      const qs = category && category !== 'All'
        ? `?category=${encodeURIComponent(category)}&sort=rating_desc`
        : '?sort=rating_desc';
      const { products } = await api.get(`/api/products${qs}`);

      featuredGrid.innerHTML = '';
      const slice = products.slice(0, 6);
      if (slice.length === 0) {
        featuredGrid.innerHTML = '<div class="empty-state">No products available in this category.</div>';
        return;
      }
      slice.forEach((product) => {
        featuredGrid.appendChild(
          renderProductCard(product, {
            onAdd: (item) => handleAddToCart(item, 1, user),
          })
        );
      });
    } catch (err) {
      featuredGrid.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  try {
    const { categories } = await api.get('/api/products?sort=rating_desc');

    if (categoryGrid && Array.isArray(categories)) {
      categoryGrid.innerHTML = '';
      categories.forEach((cat) => {
        const card = document.createElement('a');
        card.className = 'category-card';
        card.href = `/shop?category=${encodeURIComponent(cat.category)}`;
        card.innerHTML = `
          <div>
            <h3 class="category-card-title">${escapeHtml(cat.category)}</h3>
            <p class="category-card-meta tabular-nums">${cat.count} item${cat.count === 1 ? '' : 's'}</p>
          </div>
          <span style="margin-top: 1rem; font-size: 0.8125rem; font-weight: 600;">Explore &rarr;</span>
        `;
        categoryGrid.appendChild(card);
      });
    }

    if (homeFilterTabs && Array.isArray(categories)) {
      const tabs = ['All', ...categories.map((c) => c.category)];
      homeFilterTabs.innerHTML = '';
      tabs.forEach((cat) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `filter-tab${activeCategory === cat ? ' is-active' : ''}`;
        btn.textContent = cat;
        btn.addEventListener('click', () => {
          activeCategory = cat;
          Array.from(homeFilterTabs.children).forEach((b) => {
            b.classList.toggle('is-active', b.textContent === activeCategory);
          });
          loadFeatured(activeCategory);
        });
        homeFilterTabs.appendChild(btn);
      });
    }

    await loadFeatured('All');
  } catch (err) {
    if (featuredGrid) {
      featuredGrid.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  // Contact form connected to POST /api/contact
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    const submitBtn = contactForm.querySelector('button[type="submit"]');
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = contactForm.name.value.trim();
      const email = contactForm.email.value.trim();
      const message = contactForm.message.value.trim();

      if (name.length < 2 || !email.includes('@') || message.length < 8) {
        showToast('Please enter your name, valid email, and a short message.', true);
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      try {
        const res = await api.post('/api/contact', { name, email, message });
        showToast(res.message);
        contactForm.reset();
      } catch (err) {
        showToast(err.message || 'Could not send message.', true);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message';
      }
    });
  }

  // Newsletter form connected to POST /api/newsletter
  const newsletterForm = document.getElementById('newsletter-form');
  if (newsletterForm) {
    const submitBtn = newsletterForm.querySelector('button[type="submit"]');
    newsletterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailInput = newsletterForm.querySelector('input[type="email"]');
      const email = emailInput ? emailInput.value.trim() : '';
      if (!email || !email.includes('@')) {
        showToast('Please enter a valid email address.', true);
        return;
      }
      submitBtn.disabled = true;
      try {
        const res = await api.post('/api/newsletter', { email });
        showToast(res.message);
        newsletterForm.reset();
      } catch (err) {
        showToast(err.message || 'Subscription failed.', true);
      } finally {
        submitBtn.disabled = false;
      }
    });
  }
}

initHome();
