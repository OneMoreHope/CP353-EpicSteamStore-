import { isPublisherUser, state } from '../state.js';
import { formatCurrency } from '../utils.js';

export function renderNavbar() {
  const walletEl = document.getElementById('nav-wallet-balance');
  const guestEl = document.getElementById('nav-guest-actions');
  const acctBtn = document.getElementById('nav-account-btn');
  const acctNameEl = document.getElementById('nav-account-name');
  const menuUserEl = document.getElementById('account-menu-username');
  const menuRoleEl = document.getElementById('account-menu-role');
  const mobNameEl = document.getElementById('mobile-account-name');
  const mobSignoutEl = document.getElementById('mobile-signout-btn');
  const cartCountEl = document.getElementById('nav-cart-count');
  const cartBtn = document.getElementById('nav-cart-btn');
  const hasCartItems = Boolean(state.userId && state.cartIds.length > 0);

  if (walletEl) walletEl.textContent = state.user ? formatCurrency(state.user.walletBalance) : 'Sign In';

  const signedIn = Boolean(state.user);
  if (guestEl) {
    guestEl.classList.toggle('hidden', signedIn);
    guestEl.classList.toggle('flex', !signedIn);
  }
  if (acctBtn) {
    acctBtn.classList.toggle('hidden', !signedIn);
    acctBtn.classList.toggle('flex', signedIn);
  }
  if (signedIn && state.user) {
    if (acctNameEl) acctNameEl.textContent = state.user.username;
    if (menuUserEl) menuUserEl.textContent = state.user.username;
    if (menuRoleEl) menuRoleEl.textContent = String(state.user.role || 'customer').toUpperCase();
    if (mobNameEl) mobNameEl.textContent = state.user.username;
  } else if (mobNameEl) {
    mobNameEl.textContent = 'Guest';
  }
  if (mobSignoutEl) mobSignoutEl.classList.toggle('hidden', !signedIn);

  const isPub = isPublisherUser();
  document.querySelectorAll('[data-nav-view="publisher"], [data-view="publisher"]').forEach(el => {
    el.classList.toggle('hidden', !isPub);
  });

  if (cartCountEl) cartCountEl.textContent = String(signedIn ? state.cartIds.length : 0);
  if (cartBtn) {
    cartBtn.classList.toggle('ch-btn-green', hasCartItems);
    cartBtn.classList.toggle('ch-btn-dark', !hasCartItems);
    const cartIcon = cartBtn.querySelector('.material-symbols-outlined');
    if (cartIcon) {
      cartIcon.classList.toggle('text-pure-white', hasCartItems);
      cartIcon.classList.toggle('text-neon-volt', !hasCartItems);
    }
  }
}

export function closeAccountMenu() {
  document.getElementById('nav-account-menu')?.classList.add('hidden');
  document.getElementById('nav-account-btn')?.setAttribute('aria-expanded', 'false');
}
