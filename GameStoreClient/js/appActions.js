import { loadGames, loadUser, loadUserGames, setApiStatusBadge } from './api.js';
import { saveCart, state } from './state.js';
import { showToast } from './utils.js';

const renderers = {
  renderNavbar: () => {},
  renderGenrePills: () => {},
  syncGenreControls: () => {},
  renderCatalogSkeleton: () => {},
  renderCatalogOffline: () => {},
  renderStore: () => {},
  renderDetail: () => {},
  renderCart: () => {},
  renderLibrary: () => {},
  renderPublisher: () => {},
  openAuthModal: () => {},
  closeMegaMenus: () => {},
  openGameDetail: async () => {}
};

export function registerAppHandlers(handlers) {
  Object.assign(renderers, handlers);
}

function renderActiveView(viewName = state.activeView) {
  if (viewName === 'store') renderers.renderStore();
  else if (viewName === 'detail') renderers.renderDetail();
  else if (viewName === 'cart') renderers.renderCart();
  else if (viewName === 'library') renderers.renderLibrary();
  else if (viewName === 'publisher') renderers.renderPublisher();
}

export function renderAll() {
  if (state.detailGame) {
    const pool = state.allGames.length ? state.allGames : state.games;
    state.detailGame = pool.find(g => g.id === state.detailGame.id) || state.detailGame;
  }
  renderers.renderNavbar();
  renderers.renderGenrePills();
  renderers.syncGenreControls();
  renderActiveView();
}

export async function refreshAllData() {
  try {
    await Promise.all([
      loadUser(state.userId),
      loadUserGames(state.userId),
      loadGames(state.activeGenre, state.searchQuery)
    ]);

    if (state.allGames.length === 0 && (state.activeGenre || state.searchQuery)) {
      const { apiFetch } = await import('./api.js');
      state.allGames = await apiFetch('/games');
    }

    if (state.userId) {
      const ownedSet = new Set(state.userGames.map(ug => ug.gameId));
      const allIds = new Set((state.allGames.length ? state.allGames : state.games).map(g => g.id));
      state.cartIds = state.cartIds.filter(id => allIds.has(id) && !ownedSet.has(id));
      saveCart();
    }

    setApiStatusBadge(true);
    renderAll();
  } catch (err) {
    state.apiOnline = false;
    setApiStatusBadge(false, err.message);
    renderers.renderCatalogOffline();
    showToast('Backend Unavailable', `Start GameStoreServer & PostgreSQL (${err.message})`, true);
  }
}

export function updateDocumentTitle(viewName) {
  const titles = {
    store: 'RachaPRO // Digital Game Store',
    detail: state.detailGame ? `${state.detailGame.title} // RachaPRO` : 'Game Detail // RachaPRO',
    cart: 'Shopping Cart // RachaPRO',
    library: 'My Library // RachaPRO',
    publisher: 'Publisher Console // RachaPRO'
  };
  document.title = titles[viewName] || titles.store;
}

export function switchView(viewName, options = {}) {
  state.activeView = viewName;
  ['store', 'detail', 'cart', 'library', 'publisher'].forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (!el) return;
    const active = v === viewName;
    el.classList.toggle('hidden', !active);
    el.classList.toggle('flex', active);
  });

  document.querySelectorAll('header nav .nav-tab').forEach(tab => {
    const active = tab.getAttribute('data-view') === viewName || (viewName === 'detail' && tab.getAttribute('data-view') === 'store');
    const isDrawer = Boolean(tab.closest('#mobile-nav-drawer'));
    tab.setAttribute('aria-current', active ? 'page' : 'false');
    if (isDrawer) {
      tab.classList.toggle('text-accent-discount', active);
      tab.classList.toggle('border-accent-discount', active);
      tab.classList.toggle('text-pure-white', !active);
      tab.classList.toggle('border-hairline', !active);
    } else if (active) {
      tab.classList.add('text-accent-discount', 'border-b-2', 'border-accent-discount');
      tab.classList.remove('text-pure-white');
    } else {
      tab.classList.remove('text-accent-discount', 'border-b-2', 'border-accent-discount');
      tab.classList.add('text-pure-white');
    }
  });

  const drawer = document.getElementById('mobile-nav-drawer');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (drawer && !drawer.classList.contains('hidden')) {
    drawer.classList.add('hidden');
    menuBtn?.setAttribute('aria-expanded', 'false');
  }

  renderActiveView(viewName);
  updateDocumentTitle(viewName);

  if (!options.skipHash) {
    const targetHash = viewName === 'detail' && state.detailGame
      ? `#detail-${state.detailGame.id}`
      : `#${viewName}`;
    if (window.location.hash !== targetHash) {
      history.pushState(null, '', targetHash);
    }
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });

  if (options.moveFocus) {
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }
}

export function addToCart(gameId, goToCart = false) {
  if (!state.userId) {
    showToast('Sign In Required', 'Please sign in or create an account to purchase games.', true);
    renderers.openAuthModal('login');
    return;
  }
  const id = Number(gameId);
  const ownedSet = new Set(state.userGames.map(ug => ug.gameId));
  if (ownedSet.has(id)) {
    showToast('Already Owned', 'This title is already in your Library.');
    if (goToCart) switchView('library');
    return;
  }
  if (!state.cartIds.includes(id)) {
    state.cartIds.push(id);
    saveCart();
  }
  renderers.renderNavbar();
  if (goToCart) {
    switchView('cart');
  } else {
    renderActiveView();
    const game = (state.allGames.length ? state.allGames : state.games).find(g => g.id === id);
    showToast('Added to Cart', `${game ? game.title : 'Game #' + id} queued for checkout.`);
  }
}

export function removeFromCart(gameId) {
  state.cartIds = state.cartIds.filter(id => id !== Number(gameId));
  saveCart();
  renderers.renderNavbar();
  renderActiveView();
}

export function clearCart() {
  state.cartIds = [];
  saveCart();
  renderers.renderNavbar();
  renderActiveView();
}

export function openLibraryGame(gameId) {
  state.selectedLibGameId = Number(gameId);
  switchView('library', { moveFocus: true });
}

export function openGameDetail(gameId, options = {}) {
  return renderers.openGameDetail(gameId, options);
}

export async function applyGenreFilter(genre, { toggle = false } = {}) {
  if (toggle && genre && (state.activeGenre || '').toLowerCase() === genre.toLowerCase()) {
    genre = '';
  }
  state.activeGenre = genre;
  document.querySelectorAll('#filter-container .filter-btn').forEach(b => {
    const match = (b.getAttribute('data-category') || '').toLowerCase() === genre.toLowerCase();
    b.setAttribute('aria-pressed', String(match));
    if (match) {
      b.classList.add('bg-surface-elevated', 'border-accent-discount', 'text-accent-discount', 'shadow-ch-inset');
      b.classList.remove('bg-surface-card', 'border-hairline', 'text-ink-muted', 'hover:border-neon-volt', 'hover:text-neon-volt');
    } else {
      b.classList.remove('bg-surface-elevated', 'border-accent-discount', 'text-accent-discount', 'shadow-ch-inset');
      b.classList.add('bg-surface-card', 'border-hairline', 'text-ink-muted', 'hover:border-neon-volt', 'hover:text-neon-volt');
    }
  });
  renderers.syncGenreControls();

  try {
    await loadGames(state.activeGenre, state.searchQuery);
    renderers.renderStore();
  } catch (err) {
    showToast('Filter Failed', err.message, true);
  }
}

export function clearStoreFilters() {
  state.activeGenre = '';
  state.searchQuery = '';
  state.subFilterMode = 'all';
  state.sortBy = 'featured';
  const navSearch = document.getElementById('nav-search-input');
  if (navSearch) navSearch.value = '';
  document.getElementById('nav-search-clear-btn')?.classList.add('hidden');
  renderers.closeMegaMenus();
  return applyGenreFilter('');
}

export function setHeroIndex(idx) {
  const allGames = state.allGames.length ? state.allGames : state.games;
  if (allGames.length === 0) return;
  state.heroIndex = ((idx % allGames.length) + allGames.length) % allGames.length;
  renderers.renderStore();
}
