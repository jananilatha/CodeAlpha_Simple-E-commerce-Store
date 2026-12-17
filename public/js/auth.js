import { api } from './api.js';
import { clearGuestCart, getGuestCart, refreshCartBadge, showToast } from './store.js';

let cachedAuth = { user: null, adminClaimAvailable: false, loaded: false };

export async function getCurrentUser(forceRefresh = false) {
  if (cachedAuth.loaded && !forceRefresh) {
    return cachedAuth;
  }
  try {
    const data = await api.get('/api/auth/me');
    cachedAuth = {
      user: data.user,
      adminClaimAvailable: Boolean(data.adminClaimAvailable),
      loaded: true,
    };
  } catch {
    cachedAuth = { user: null, adminClaimAvailable: false, loaded: true };
  }
  return cachedAuth;
}

export async function initAuthNavbar() {
  const { user, adminClaimAvailable } = await getCurrentUser();
  const authSlot = document.getElementById('nav-auth-slot');
  const mobileAuthSlot = document.getElementById('mobile-auth-slot');

  const renderSlot = (container, isMobile = false) => {
    if (!container) return;
    container.innerHTML = '';

    if (user) {
      if (isMobile) {
        const label = document.createElement('div');
        label.style.padding = '0.5rem 0.75rem';
        label.style.fontSize = '0.875rem';
        label.style.color = '#71717a';
        label.textContent = `Signed in as ${user.name}${user.role === 'admin' ? ' (Admin)' : ''}`;
        container.appendChild(label);

        const logoutBtn = document.createElement('button');
        logoutBtn.type = 'button';
        logoutBtn.textContent = 'Sign Out';
        logoutBtn.addEventListener('click', handleLogout);
        container.appendChild(logoutBtn);
      } else {
        const logoutBtn = document.createElement('button');
        logoutBtn.type = 'button';
        logoutBtn.className = 'icon-btn';
        logoutBtn.textContent = 'Sign Out';
        logoutBtn.title = `Signed in as ${user.name}`;
        logoutBtn.addEventListener('click', handleLogout);
        container.appendChild(logoutBtn);
      }
    } else {
      const loginLink = document.createElement('a');
      loginLink.href = '/login';
      loginLink.className = isMobile ? '' : 'icon-btn';
      loginLink.textContent = 'Sign In';
      container.appendChild(loginLink);
    }
  };

  renderSlot(authSlot, false);
  renderSlot(mobileAuthSlot, true);

  await refreshCartBadge(user);
  return { user, adminClaimAvailable };
}

export async function handleLogout() {
  try {
    await api.post('/api/auth/logout', {});
    cachedAuth = { user: null, adminClaimAvailable: false, loaded: true };
    showToast('Signed out successfully.');
    setTimeout(() => {
      window.location.href = '/';
    }, 350);
  } catch (err) {
    showToast(err.message || 'Could not sign out.', true);
  }
}

export async function syncGuestCartOnAuth() {
  const guestItems = getGuestCart();
  if (guestItems.length > 0) {
    try {
      await api.post('/api/cart/merge', {
        items: guestItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      });
      clearGuestCart();
    } catch {
      // Keep guest cart if merge fails
    }
  }
}

export function initLoginPage() {
  const form = document.getElementById('login-form');
  if (!form) return;

  const errorBox = document.getElementById('auth-error');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.add('sr-only');
    errorBox.textContent = '';

    const email = form.email.value.trim();
    const password = form.password.value;

    if (!email || !email.includes('@')) {
      errorBox.textContent = 'Please enter a valid email address.';
      errorBox.classList.remove('sr-only');
      return;
    }
    if (password.length < 6) {
      errorBox.textContent = 'Password must be at least 6 characters.';
      errorBox.classList.remove('sr-only');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const guestCart = getGuestCart().map((i) => ({ productId: i.productId, quantity: i.quantity }));
      await api.post('/api/auth/login', { email, password, guestCart });
      clearGuestCart();
      showToast('Welcome back!');

      const params = new URLSearchParams(window.location.search);
      const redirect = params.get('redirect');
      const safeRedirect = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';
      window.location.href = safeRedirect;
    } catch (err) {
      errorBox.textContent = err.message || 'Sign in failed.';
      errorBox.classList.remove('sr-only');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
}

export function initRegisterPage() {
  const form = document.getElementById('register-form');
  if (!form) return;

  const errorBox = document.getElementById('auth-error');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.add('sr-only');
    errorBox.textContent = '';

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const confirmPassword = form.confirmPassword.value;

    if (name.length < 2) {
      errorBox.textContent = 'Name must be at least 2 characters.';
      errorBox.classList.remove('sr-only');
      return;
    }
    if (!email || !email.includes('@')) {
      errorBox.textContent = 'Please enter a valid email address.';
      errorBox.classList.remove('sr-only');
      return;
    }
    if (password.length < 6) {
      errorBox.textContent = 'Password must be at least 6 characters.';
      errorBox.classList.remove('sr-only');
      return;
    }
    if (password !== confirmPassword) {
      errorBox.textContent = 'Passwords do not match.';
      errorBox.classList.remove('sr-only');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';

    try {
      const guestCart = getGuestCart().map((i) => ({ productId: i.productId, quantity: i.quantity }));
      await api.post('/api/auth/register', { name, email, password, guestCart });
      clearGuestCart();
      showToast('Account created!');

      const params = new URLSearchParams(window.location.search);
      const redirect = params.get('redirect');
      const safeRedirect = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';
      window.location.href = safeRedirect;
    } catch (err) {
      errorBox.textContent = err.message || 'Registration failed.';
      errorBox.classList.remove('sr-only');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
    }
  });
}
