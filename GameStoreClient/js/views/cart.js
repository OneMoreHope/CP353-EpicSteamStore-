import { apiFetch } from '../api.js';
import { saveCart, state } from '../state.js';
import { escapeHtml, formatCurrency, getGameArtwork, getPublisherName, setBusy, showToast } from '../utils.js';
import { refreshAllData, switchView } from '../appActions.js';
import { closeModal, openModal } from '../components/modals.js';

function setCartBanner(kind, message) {
  const errBox = document.getElementById('cart-error-banner');
  const errTxt = document.getElementById('cart-error-text');
  const errIcon = document.getElementById('cart-error-icon');
  if (!errBox || !errTxt) return;
  const danger = kind === 'danger';
  errBox.classList.remove('hidden');
  errBox.classList.toggle('border-accent-danger', danger);
  errBox.classList.toggle('text-accent-danger', danger);
  errBox.classList.toggle('border-accent-warning', !danger);
  errBox.classList.toggle('text-accent-warning', !danger);
  if (errIcon) errIcon.textContent = danger ? 'error' : 'warning';
  errTxt.textContent = message;
}

export function renderCart() {
  const allGames = state.allGames.length ? state.allGames : state.games;
  const items = state.cartIds
    .map(id => allGames.find(g => g.id === id))
    .filter(Boolean);

  const badge = document.getElementById('cart-badge-count');
  const heading = document.getElementById('cart-heading-count');
  const termUser = document.getElementById('cart-terminal-user');
  const container = document.getElementById('cart-items-container');
  const subEl = document.getElementById('cart-subtotal');
  const totEl = document.getElementById('cart-total');
  const remEl = document.getElementById('cart-remaining-balance');
  const availEl = document.getElementById('cart-wallet-available');
  const errBox = document.getElementById('cart-error-banner');
  const errTxt = document.getElementById('cart-error-text');
  const buyBtn = document.getElementById('cart-checkout-btn');

  if (badge) badge.textContent = `${items.length} ITEM${items.length === 1 ? '' : 'S'}`;
  if (heading) heading.textContent = `${items.length} Item${items.length === 1 ? '' : 's'} Selected`;
  if (termUser) termUser.textContent = state.user ? `Account: ${state.user.username}` : 'Guest Session';

  if (!state.userId) {
    if (subEl) subEl.textContent = formatCurrency(0);
    if (totEl) totEl.textContent = formatCurrency(0);
    if (availEl) availEl.textContent = formatCurrency(0);
    if (remEl) remEl.textContent = formatCurrency(0);
    if (buyBtn) buyBtn.disabled = true;
    if (container) {
      container.innerHTML = `
        <div class="p-10 text-center space-y-3">
          <span aria-hidden="true" class="material-symbols-outlined text-[40px] text-neon-volt">lock_person</span>
          <div class="font-basier font-semibold text-title-sm text-pure-white">Sign in to use your Shopping Cart</div>
          <p class="font-body-sm text-body-sm text-silver">Sign in with your RachaPRO account or create a new account.</p>
          <button data-open-auth="login" class="ch-btn-green inline-flex items-center font-button text-body-sm" type="button">Sign In / Register</button>
        </div>
      `;
    }
    return;
  }

  const total = items.reduce((sum, g) => sum + Number(g.price || 0), 0);
  const balance = Number(state.user?.walletBalance || 0);
  const remaining = balance - total;
  const insufficient = items.length > 0 && remaining < 0;

  if (subEl) subEl.textContent = formatCurrency(total);
  if (totEl) totEl.textContent = formatCurrency(total);
  if (availEl) availEl.textContent = `${formatCurrency(balance)} available`;
  if (remEl) {
    remEl.textContent = formatCurrency(remaining);
    remEl.classList.toggle('text-accent-warning', remaining < 0);
    remEl.classList.toggle('text-accent-discount', remaining >= 0);
  }

  if (errBox && errTxt) {
    if (insufficient) {
      setCartBanner('warning', `Insufficient balance — top up first (short ${formatCurrency(Math.abs(remaining))}).`);
    } else {
      errBox.classList.add('hidden');
    }
  }

  if (buyBtn) {
    buyBtn.disabled = items.length === 0 || insufficient || !state.apiOnline;
    const buyLabel = buyBtn.querySelector('span:last-child');
    if (buyLabel) {
      buyLabel.textContent = items.length > 0
        ? `Purchase (${items.length}) • ${formatCurrency(total)}`
        : 'Purchase for My Account';
    }
  }

  if (!container) return;
  if (items.length === 0) {
    container.innerHTML = `
      <div class="p-10 text-center space-y-3">
        <span aria-hidden="true" class="material-symbols-outlined text-[40px] text-silver">shopping_bag</span>
        <div class="font-basier font-semibold text-title-sm text-pure-white">Your cart is empty</div>
        <p class="font-body-sm text-body-sm text-silver">Select a game from the RachaPRO Storefront to check out.</p>
        <button data-nav-view="store" class="ch-btn-green inline-flex items-center font-button text-body-sm" type="button">Browse Store</button>
      </div>
    `;
    return;
  }

  container.innerHTML = items.map(g => {
    const pub = getPublisherName(g);
    return `
      <article class="p-4 sm:p-5 flex gap-3.5 sm:gap-4 items-center justify-between hover:bg-pure-black/60 transition-colors duration-150">
        <div class="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <button type="button" aria-label="View ${escapeHtml(g.title)}" class="relative w-24 sm:w-32 aspect-video flex-shrink-0 bg-pure-black rounded overflow-hidden border border-hairline cursor-pointer" data-game-detail="${g.id}">
            <img class="absolute inset-0 w-full h-full object-cover object-center" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="${escapeHtml(g.title)}" />
          </button>
          <div class="flex flex-col gap-1.5 min-w-0">
            <h3 class="font-inter font-semibold text-body-md text-pure-white truncate">${escapeHtml(g.title)}</h3>
            <div class="flex items-center gap-2 flex-wrap font-caption text-small text-silver">
              <span class="px-2 py-0.5 bg-pure-black border border-hairline ch-overline text-micro rounded">${escapeHtml(g.genre)}</span>
              <span>${escapeHtml(pub)}</span>
              <span class="font-code">Digital Edition</span>
            </div>
          </div>
        </div>
        <div class="flex flex-col items-end gap-1.5 shrink-0">
          <span class="font-code text-code text-pure-white font-bold">${formatCurrency(g.price)}</span>
          <button class="font-caption text-small text-silver hover:text-accent-danger active:text-pale-yellow transition-colors" data-remove-cart="${g.id}" type="button">Remove</button>
        </div>
      </article>
    `;
  }).join('');
}

export function openCheckoutModal() {
  const allGames = state.allGames.length ? state.allGames : state.games;
  const items = state.cartIds.map(id => allGames.find(g => g.id === id)).filter(Boolean);
  if (items.length === 0) return;
  if (items.length === 1) {
    checkoutCart();
    return;
  }
  const listEl = document.getElementById('checkout-modal-list');
  const totEl = document.getElementById('checkout-modal-total');
  const afterEl = document.getElementById('checkout-modal-after');
  const total = items.reduce((sum, g) => sum + Number(g.price || 0), 0);
  const remaining = Number(state.user?.walletBalance || 0) - total;

  if (listEl) {
    listEl.innerHTML = items.map(g => `
      <li class="py-1.5 flex items-center justify-between gap-2">
        <span class="truncate">${escapeHtml(g.title)}</span>
        <span class="font-code font-bold text-neon-volt shrink-0">${formatCurrency(g.price)}</span>
      </li>
    `).join('');
  }
  if (totEl) totEl.textContent = formatCurrency(total);
  if (afterEl) afterEl.textContent = formatCurrency(remaining);
  openModal('checkout-modal', '#checkout-confirm-btn');
}

export function closeCheckoutModal() {
  closeModal('checkout-modal');
}

export async function checkoutCart() {
  if (state.cartIds.length === 0) return;
  closeCheckoutModal();
  const btn = document.getElementById('cart-checkout-btn');
  setBusy(btn, true);

  let checkoutError = '';
  try {
    const gameIds = [...state.cartIds];
    const result = await apiFetch(`/users/${state.userId}:checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameIds })
    });

    const boughtCount = Array.isArray(result?.orders) ? result.orders.length : gameIds.length;
    if (gameIds.length > 0) state.selectedLibGameId = gameIds[gameIds.length - 1];
    state.cartIds = [];
    saveCart();
    await refreshAllData();
    showToast('Purchase Completed', `Unlocked ${boughtCount} title(s) in your Library.`);
    switchView('library');
  } catch (err) {
    checkoutError = err.message;
    showToast('Checkout Declined', err.message, true);
  } finally {
    setBusy(btn, false);
    renderCart();
    if (checkoutError) setCartBanner('danger', checkoutError);
  }
}
