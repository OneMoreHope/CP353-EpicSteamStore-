(function () {
  'use strict';

  let resolvedBaseUrl = '';

  const FALLBACK_IMAGE = 'assets/error-illustration.png';

  const PUBLISHER_NAMES = {
    3: 'cd_projekt',
    4: 'capcom_dev'
  };

  const DEFAULT_GENRES = ['RPG', 'Action', 'Horror', 'Sci-Fi', 'Strategy', 'Sports', 'Indie'];

  function parseGenres(raw) {
    if (!raw) return [];
    const seen = new Set();
    const out = [];
    String(raw).split(',').forEach(part => {
      const clean = part.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    });
    return out;
  }

  function getPublisherName(g) {
    return g?.publisherName || PUBLISHER_NAMES[g?.publisherId] || `Publisher #${g?.publisherId || '?'}`;
  }

  function isPublisherUser() {
    return Boolean(state.user && String(state.user.role || '').toLowerCase() === 'publisher');
  }

  function getInitialUserId() {
    const raw = localStorage.getItem('vault_user_id') ?? sessionStorage.getItem('vault_user_id');
    if (raw === 'guest') return null;
    const parsed = parseInt(raw || '1', 10);
    return isNaN(parsed) || parsed <= 0 ? 1 : parsed;
  }

  function persistUserId(userId, remember = true) {
    if (!userId) {
      localStorage.setItem('vault_user_id', 'guest');
      sessionStorage.removeItem('vault_user_id');
      return;
    }
    if (remember) {
      localStorage.setItem('vault_user_id', String(userId));
      sessionStorage.removeItem('vault_user_id');
    } else {
      sessionStorage.setItem('vault_user_id', String(userId));
      localStorage.removeItem('vault_user_id');
    }
  }

  const state = {
    userId: getInitialUserId(),
    user: null,
    games: [],
    allGames: [],
    userGames: [],
    cartIds: JSON.parse(localStorage.getItem('vault_cart_ids') || '[]'),
    activeGenre: '',
    searchQuery: '',
    subFilterMode: 'all',
    sortBy: 'featured',
    activeView: 'store',
    heroIndex: 0,
    detailGame: null,
    lastDetailId: null,
    detailLoading: false,
    detailError: '',
    selectedLibGameId: null,
    runningGameId: null,
    editingGameId: null,
    publishSelectedGenres: ['RPG'],
    customGenres: [],
    queuedFiles: [],
    queuedPrimaryIndex: 0,
    replacingImageId: null,
    activeMegaMenu: null,
    selectedDemoName: 'gamer_john',
    deleteTarget: null,
    refundTarget: null,
    flashGameId: null,
    apiOnline: false
  };

  function getCustomDescriptions() {
    try { return JSON.parse(localStorage.getItem('vault_custom_descriptions') || '{}'); }
    catch { return {}; }
  }

  function saveCustomDescription(title, desc) {
    if (!title || !desc) return;
    const map = getCustomDescriptions();
    map[title.toLowerCase()] = desc;
    localStorage.setItem('vault_custom_descriptions', JSON.stringify(map));
  }

  function getOrderedGameImages(game) {
    const imgs = Array.isArray(game?.gameImages) ? game.gameImages : [];
    return [...imgs].sort((a, b) =>
      Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
      || (Number(a.sortOrder || 0) - Number(b.sortOrder || 0))
      || (Number(a.id || 0) - Number(b.id || 0))
    );
  }

  function resolveImageUrl(img) {
    if (!img || !img.url) return FALLBACK_IMAGE;
    const raw = String(img.url);
    const sep = raw.includes('?') ? '&' : '?';
    const ver = img.createdAt ? encodeURIComponent(String(img.createdAt)) : String(img.id || 0);
    return `${resolvedBaseUrl}${raw}${sep}v=${ver}`;
  }

  function getGameArtwork(game) {
    const ordered = getOrderedGameImages(game);
    return ordered.length > 0 ? resolveImageUrl(ordered[0]) : FALLBACK_IMAGE;
  }

  function getGameGallery(game) {
    const ordered = getOrderedGameImages(game);
    return ordered.length > 0 ? ordered.map(resolveImageUrl) : [FALLBACK_IMAGE];
  }

  function getGameDescription(game) {
    const t = String(game?.title || '').toLowerCase();
    const custom = getCustomDescriptions();
    if (custom[t]) return custom[t];
    if (t.includes('cyberpunk')) return 'Explore the megalopolis of Night City in a story-driven open-world RPG packed with cyberware, builds, and branching missions.';
    if (t.includes('witcher')) return 'Track monsters for coin across war-torn kingdoms in a massive dark-fantasy RPG with meaningful story consequences.';
    if (t.includes('monster')) return 'Hunt colossal beasts across dynamic ecosystems, forge masterwork gear from fallen foes, and master 14 weapon classes.';
    if (t.includes('resident')) return 'Survive relentless bioterror and scarce resources in a tense modern survival-horror campaign rebuilt from the ground up.';
    return `Instant PC digital release in ${game?.genre || 'PC'} category with cloud library access and 14-day self-service refund eligibility.`;
  }

  function getGameSpecs(game) {
    const g = String(game?.genre || '').toLowerCase();
    if (g.includes('horror')) {
      return {
        min: ['Windows 10 64-bit', 'Core i5-8400 / Ryzen 3 3100', '16 GB RAM', 'GTX 1070 / RX 5600 XT'],
        rec: ['Windows 11 64-bit', 'Core i7-10700 / Ryzen 5 5600X', '16 GB Dual-Channel', 'RTX 3070 / RX 6800']
      };
    }
    if (g.includes('action')) {
      return {
        min: ['Windows 10 64-bit (DX12)', 'Core i5-10600 / Ryzen 5 3600', '16 GB RAM', 'RTX 2060 Super / RX 6600 XT'],
        rec: ['Windows 11 64-bit', 'Core i7-12700K / Ryzen 7 5800X3D', '32 GB DDR5 RAM', 'RTX 4070 / RX 7800 XT']
      };
    }
    if (g.includes('strategy') || g.includes('indie')) {
      return {
        min: ['Windows 10 64-bit', 'Core i3-10100 / Ryzen 3 3100', '8 GB RAM', 'GTX 1050 Ti / RX 570'],
        rec: ['Windows 11 64-bit', 'Core i5-12400 / Ryzen 5 5600', '16 GB RAM', 'RTX 3060 / RX 6600 XT']
      };
    }
    return {
      min: ['Windows 10 64-bit', 'Core i5-10400 / Ryzen 5 3600', '16 GB RAM', 'NVIDIA RTX 2060 / RX 6600'],
      rec: ['Windows 11 64-bit', 'Core i7-13700K / Ryzen 7 7800X3D', '32 GB DDR5 RAM', 'RTX 4070 Ti / Radeon RX 7900 XT']
    };
  }

  function formatCurrency(val) {
    const num = Number(val || 0);
    const formatted = Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${num < 0 ? '-' : ''}${formatted} THB`;
  }

  function formatDate(val) {
    if (!val) return '';
    const d = new Date(val);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function formatDateTime(val) {
    if (!val) return '';
    const d = new Date(val);
    return isNaN(d.getTime()) ? '' : d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function setInlineError(msgEl, inputs, message) {
    inputs.forEach(el => {
      if (!el) return;
      el.classList.toggle('border-accent-danger', Boolean(message));
      if (message) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    });
    if (!msgEl) return;
    if (message) {
      msgEl.textContent = message;
      msgEl.classList.remove('hidden');
    } else {
      msgEl.textContent = '';
      msgEl.classList.add('hidden');
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function detectApiBase() {
    const isServerOrigin =
      window.location.protocol.startsWith('http') &&
      ['5000', '5150', '7150'].includes(window.location.port);

    if (isServerOrigin) {
      resolvedBaseUrl = '';
      return resolvedBaseUrl;
    }

    for (const candidate of ['http://localhost:5150', 'https://localhost:7150', 'http://localhost:5000']) {
      try {
        const res = await fetch(`${candidate}/gamestore/v1/games`, { method: 'GET' });
        if (res.ok) {
          resolvedBaseUrl = candidate;
          return resolvedBaseUrl;
        }
      } catch { /* next */ }
    }
    resolvedBaseUrl = 'http://localhost:5150';
    return resolvedBaseUrl;
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (state.userId) headers.set('X-User-Id', String(state.userId));
    const res = await fetch(`${resolvedBaseUrl}/gamestore/v1${path}`, { ...options, headers });
    const ct = res.headers.get('content-type') || '';
    const payload = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      let msg = typeof payload === 'string' && payload ? payload : (payload?.title || payload?.message || `HTTP ${res.status}`);
      // Server errors in Development return a full stack trace — keep only the first line for the UI
      msg = String(msg).split(/\r?\n/)[0].trim();
      if (msg.length > 160) msg = msg.slice(0, 157) + '…';
      throw new Error(msg);
    }
    state.apiOnline = true;
    return payload;
  }

  function showToast(title, desc, isError = false) {
    const toast = document.getElementById('status-toast');
    const titleEl = document.getElementById('toast-title');
    const descEl = document.getElementById('toast-desc');
    const iconEl = document.getElementById('toast-icon');
    if (!toast || !titleEl || !descEl) return;

    titleEl.textContent = title;
    descEl.textContent = desc;
    if (isError) {
      toast.classList.remove('border-l-accent-discount');
      toast.classList.add('border-l-accent-warning', 'bg-olive-dark');
      if (iconEl) {
        iconEl.textContent = 'error';
        iconEl.classList.remove('text-accent-discount');
        iconEl.classList.add('text-accent-warning');
      }
    } else {
      toast.classList.remove('border-l-accent-warning', 'bg-olive-dark');
      toast.classList.add('border-l-accent-discount');
      if (iconEl) {
        iconEl.textContent = 'bolt';
        iconEl.classList.remove('text-accent-warning');
        iconEl.classList.add('text-accent-discount');
      }
    }

    toast.classList.remove('-translate-y-4', 'opacity-0', 'pointer-events-none');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
      toast.classList.add('-translate-y-4', 'opacity-0', 'pointer-events-none');
    }, 4000);
  }

  function setApiStatusBadge(online, errorMsg = '') {
    document.querySelectorAll('[data-api-status]').forEach(el => {
      if (online) {
        el.innerHTML = '<span class="w-2 h-2 bg-neon-volt rounded-full animate-pulse"></span> API: CONNECTED';
        el.classList.remove('text-accent-warning');
        el.classList.add('text-neon-volt');
      } else {
        const reason = errorMsg.length > 48 ? errorMsg.slice(0, 45) + '…' : errorMsg;
        el.title = errorMsg;
        el.innerHTML = `<span class="w-2 h-2 bg-pale-yellow rounded-full"></span> API OFFLINE${reason ? ' (' + escapeHtml(reason) + ')' : ''}`;
        el.classList.remove('text-neon-volt');
        el.classList.add('text-accent-warning');
      }
    });
    // §4.14: when offline, every mutation button is disabled
    document.querySelectorAll('[data-mutation]').forEach(btn => {
      if (!online) btn.disabled = true;
      else if (btn.id !== 'cart-checkout-btn') btn.disabled = false;
    });
  }

  // §6: loading state — 8 skeleton cards, no spinner
  function renderCatalogSkeleton() {
    const gridEl = document.getElementById('games-grid');
    if (!gridEl) return;
    gridEl.innerHTML = Array.from({ length: 8 }, () => `
      <div class="ch-card overflow-hidden animate-pulse" aria-hidden="true">
        <div class="aspect-video bg-pure-black border-b border-deep-charcoal"></div>
        <div class="p-4 space-y-2.5">
          <div class="h-2.5 w-1/3 bg-pure-black rounded"></div>
          <div class="h-4 w-3/4 bg-pure-black rounded"></div>
          <div class="h-3 w-1/2 bg-pure-black rounded"></div>
        </div>
      </div>`).join('');
  }

  // §6: API offline — catalog error state with Secondary "Retry"
  function renderCatalogOffline() {
    const gridEl = document.getElementById('games-grid');
    if (!gridEl) return;
    gridEl.innerHTML = `
      <div class="col-span-full ch-card p-10 text-center space-y-3" role="alert">
        <span aria-hidden="true" class="material-symbols-outlined text-pale-yellow text-[36px]">cloud_off</span>
        <h3 class="font-basier font-semibold text-title-md text-pure-white">Cannot reach /gamestore/v1 — start GameStoreServer</h3>
        <p class="font-body-sm text-body-sm text-silver">Check that the API and PostgreSQL are running, then retry.</p>
        <button data-action="retry-connection" class="ch-btn-dark h-10 py-0 px-5 font-button text-body-sm" type="button">Retry</button>
      </div>`;
    const countEl = document.getElementById('store-games-count');
    if (countEl) countEl.textContent = '0 TITLES';
    const statTitlesEl = document.getElementById('store-stat-titles');
    if (statTitlesEl) statTitlesEl.textContent = '0';
    const statOwnedEl = document.getElementById('store-stat-owned');
    if (statOwnedEl) statOwnedEl.textContent = '0';
  }

  // §4.5: genre pills are built from the catalog, plus "All Categories"
  function renderGenrePills() {
    const container = document.getElementById('filter-container');
    const games = state.allGames.length ? state.allGames : state.games;
    if (!container || games.length === 0) return;
    const genres = [...new Set(games.flatMap(g => parseGenres(g.genre)))].sort((a, b) => a.localeCompare(b));
    const pill = (genre, label, icon) => {
      const active = (state.activeGenre || '').toLowerCase() === genre.toLowerCase();
      const cls = active
        ? 'bg-surface-elevated border-accent-discount text-accent-discount shadow-ch-inset'
        : 'bg-surface-card border-hairline hover:border-neon-volt text-ink-muted hover:text-neon-volt';
      return `<button aria-pressed="${active}" class="filter-btn ch-pill ${cls} border rounded-full px-3 sm:px-4 py-1 sm:py-1.5 font-button text-small sm:text-body-sm flex items-center gap-1.5 transition-colors shrink-0" data-category="${escapeHtml(genre)}" type="button">${icon ? `<span aria-hidden="true" class="material-symbols-outlined text-sm">${icon}</span>` : ''}${escapeHtml(label)}</button>`;
    };
    container.innerHTML = pill('', 'All Categories', 'tune') + genres.map(g => pill(g, g)).join('');
    container.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => applyGenreFilter(btn.getAttribute('data-category') || '', { toggle: true }));
    });
  }

  function syncGenreControls() {
    const active = (state.activeGenre || '').toLowerCase();
    document.querySelectorAll('.tag-filter-btn').forEach(b => {
      const on = (b.getAttribute('data-genre') || '').toLowerCase() === active && active !== '';
      b.classList.toggle('border-accent-discount', on);
      b.classList.toggle('text-accent-discount', on);
      b.classList.toggle('bg-surface-elevated', on);
      b.classList.toggle('shadow-ch-inset', on);
      b.classList.toggle('border-hairline', !on);
      b.classList.toggle('text-ink-muted', !on);
      b.classList.toggle('bg-surface-card', !on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('.sidebar-quick-filter').forEach(b => {
      const on = (b.getAttribute('data-genre') || '').toLowerCase() === active;
      b.classList.toggle('bg-hover-gray', on);
      b.classList.toggle('text-neon-volt', on);
      b.classList.toggle('font-semibold', on);
      b.classList.toggle('text-silver', !on);
      b.classList.remove('text-pure-white');
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function renderSidebarGenres() {
    const list = document.getElementById('sidebar-genre-list');
    const games = state.allGames.length ? state.allGames : state.games;
    if (!list || games.length === 0) return;
    const counts = new Map();
    games.forEach(g => {
      parseGenres(g.genre).forEach(tag => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });
    const genres = [...counts.keys()].sort((a, b) => a.localeCompare(b));
    const item = (genre, label, count) => `
      <button aria-pressed="false" class="sidebar-quick-filter w-full flex items-center justify-between px-2 py-1.5 rounded text-body-sm text-silver hover:bg-hover-gray hover:text-neon-volt active:text-pale-yellow transition-colors" data-genre="${escapeHtml(genre)}" type="button">
        <span class="truncate">${escapeHtml(label)}</span>
        <span class="font-code text-small text-silver shrink-0">${count}</span>
      </button>`;
    list.innerHTML = item('', 'All Releases', games.length) + genres.map(g => item(g, g, counts.get(g))).join('');
    syncGenreControls();
  }

  // Data Loading
  async function loadUser(userId = state.userId) {
    if (!userId) {
      state.userId = null;
      state.user = null;
      return null;
    }
    state.userId = Number(userId);
    state.user = await apiFetch(`/users/${state.userId}`);
    return state.user;
  }

  async function loadUserGames(userId = state.userId) {
    if (!userId) {
      state.userGames = [];
      return [];
    }
    const data = await apiFetch(`/users/${userId}/games`);
    state.userGames = Array.isArray(data) ? data : [];
    return state.userGames;
  }

  async function loadGames(genre = state.activeGenre, search = state.searchQuery) {
    const params = new URLSearchParams();
    if (genre && genre.toLowerCase() !== 'all') params.set('genre', genre);
    if (search && search.trim()) params.set('search', search.trim());
    const qs = params.toString();
    const games = await apiFetch(`/games${qs ? '?' + qs : ''}`);
    state.games = Array.isArray(games) ? games : [];
    if (!qs) state.allGames = state.games;
    return state.games;
  }

  async function refreshAllData() {
    try {
      await Promise.all([
        loadUser(state.userId),
        loadUserGames(state.userId),
        loadGames(state.activeGenre, state.searchQuery)
      ]);
      if (state.allGames.length === 0 && (state.activeGenre || state.searchQuery)) {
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
      renderCatalogOffline();
      showToast('Backend Unavailable', `Start GameStoreServer & PostgreSQL (${err.message})`, true);
    }
  }

  function saveCart() {
    localStorage.setItem('vault_cart_ids', JSON.stringify(state.cartIds));
  }

  function addToCart(gameId, goToCart = false) {
    if (!state.userId) {
      showToast('Sign In Required', 'Please sign in or create an account to purchase games.', true);
      openAuthModal('login');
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
    renderNavbar();
    if (goToCart) {
      switchView('cart');
    } else {
      renderActiveView();
      const game = (state.allGames.length ? state.allGames : state.games).find(g => g.id === id);
      showToast('Added to Cart', `${game ? game.title : 'Game #' + id} queued for checkout.`);
    }
  }

  function removeFromCart(gameId) {
    state.cartIds = state.cartIds.filter(id => id !== Number(gameId));
    saveCart();
    renderNavbar();
    renderActiveView();
  }

  function clearCart() {
    state.cartIds = [];
    saveCart();
    renderNavbar();
    renderActiveView();
  }

  // Rendering: Navbar & Account Session Pill
  function renderNavbar() {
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

  // Rendering: View 1 - Store Featured Catalog
  function renderStore() {
    const allGames = state.allGames.length ? state.allGames : state.games;
    const ownedIds = new Set(state.userGames.map(ug => ug.gameId));
    renderSidebarGenres();

    const statTitlesEl = document.getElementById('store-stat-titles');
    if (statTitlesEl) statTitlesEl.textContent = String(allGames.length);
    const statOwnedEl = document.getElementById('store-stat-owned');
    if (statOwnedEl) statOwnedEl.textContent = String(state.userGames.length);

    // Hero Showcase
    if (allGames.length > 0) {
      if (state.heroIndex >= allGames.length) state.heroIndex = 0;
      const hero = allGames[state.heroIndex];
      const heroImg = document.getElementById('hero-spotlight-img');
      const heroGenre = document.getElementById('hero-spotlight-genre');
      const heroTitle = document.getElementById('hero-spotlight-title');
      const heroDesc = document.getElementById('hero-spotlight-desc');
      const heroPrice = document.getElementById('hero-spotlight-price');
      const heroSku = document.getElementById('hero-spotlight-sku');
      const heroBuy = document.getElementById('hero-spotlight-buy-btn');
      const heroDetail = document.getElementById('hero-spotlight-detail-btn');
      const heroMiniThumbs = document.getElementById('hero-mini-thumbs');
      const cycleList = document.getElementById('hero-cycle-list');
      const cycleCount = document.getElementById('hero-cycle-count');
      const dotsEl = document.getElementById('hero-dots');

      const heroArt = getGameArtwork(hero);
      if (heroImg) {
        delete heroImg.dataset.fallbackApplied;
        heroImg.src = heroArt;
        heroImg.alt = `${hero.title} featured artwork`;
        heroImg.dataset.defaultSrc = heroArt;
        heroImg.style.cursor = 'pointer';
        heroImg.onclick = () => openGameDetail(hero.id);
      }
      if (heroGenre) heroGenre.textContent = hero.genre;
      if (heroTitle) {
        heroTitle.textContent = hero.title;
        heroTitle.style.cursor = 'pointer';
        heroTitle.onclick = () => openGameDetail(hero.id);
      }
      if (heroDesc) heroDesc.textContent = getGameDescription(hero);
      if (heroPrice) heroPrice.textContent = formatCurrency(hero.price);
      if (heroSku) heroSku.textContent = `${getPublisherName(hero)} • Digital Edition`;
      if (heroBuy) {
        const isOwned = ownedIds.has(hero.id);
        heroBuy.innerHTML = `<span aria-hidden="true" class="material-symbols-outlined text-[16px]">${isOwned ? 'play_arrow' : 'shopping_cart'}</span><span>${isOwned ? 'In Library' : 'Buy Now'}</span>`;
        heroBuy.onclick = () => isOwned ? openLibraryGame(hero.id) : addToCart(hero.id, true);
      }
      if (heroDetail) heroDetail.onclick = () => openGameDetail(hero.id);

      if (heroMiniThumbs) {
        const gallery = getGameGallery(hero);
        heroMiniThumbs.dataset.defaultSrc = heroArt;
        if (gallery.length >= 2) {
          const miniGallery = gallery.slice(0, 4);
          heroMiniThumbs.innerHTML = miniGallery.map((src, i) => `
            <button type="button" data-hero-preview="${escapeHtml(src)}" aria-label="Preview screenshot ${i + 1} for ${escapeHtml(hero.title)}" class="relative w-full aspect-video bg-pure-black border border-hairline hover:border-neon-volt rounded overflow-hidden cursor-pointer transition-colors focus:outline-none focus:border-neon-volt">
              <img class="absolute inset-0 w-full h-full object-cover object-center" loading="lazy" decoding="async" src="${escapeHtml(src)}" alt="" />
            </button>
          `).join('');
        } else {
          const dbCount = (hero.gameImages || []).length;
          heroMiniThumbs.innerHTML = `<div class="col-span-2 px-3 py-2 bg-pure-black border border-deep-charcoal rounded font-code text-small text-silver">${dbCount === 1 ? '1 primary cover image stored in database.' : 'No images uploaded — displaying fallback artwork.'}</div>`;
        }
      }

      const cycleItems = allGames;
      if (cycleCount) cycleCount.textContent = `${state.heroIndex + 1} / ${allGames.length}`;
      if (dotsEl) {
        dotsEl.innerHTML = cycleItems.length <= 10
          ? cycleItems.map((g, idx) =>
            `<button type="button" aria-label="Show ${escapeHtml(g.title)}" aria-current="${idx === state.heroIndex}" data-hero-index="${idx}" class="min-w-[28px] min-h-[24px] px-1 flex items-center justify-center cursor-pointer group"><span class="block w-5 h-2 rounded-sm transition-colors ${idx === state.heroIndex ? 'bg-neon-volt' : 'bg-charcoal-solid group-hover:bg-silver'}"></span></button>`
          ).join('')
          : '';
      }
      if (cycleList) {
        const windowSize = 4;
        const pageStart = cycleItems.length <= windowSize
          ? 0
          : Math.min(Math.floor(state.heroIndex / windowSize) * windowSize, cycleItems.length - windowSize);
        const visibleCycle = cycleItems
          .map((g, realIdx) => ({ g, realIdx }))
          .slice(pageStart, pageStart + windowSize);
        cycleList.innerHTML = visibleCycle.map(({ g, realIdx }) => {
          const active = realIdx === state.heroIndex;
          const owned = ownedIds.has(g.id);
          return `
            <button type="button" data-hero-index="${realIdx}" aria-pressed="${active}" class="text-left bg-near-black ${active ? 'ch-card-neon' : 'border border-hairline hover:border-neon-volt'} rounded-lg overflow-hidden cursor-pointer transition-colors flex flex-col justify-between group">
              <span class="relative aspect-video w-full bg-pure-black border-b border-deep-charcoal overflow-hidden block">
                <img class="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-150" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="" />
                ${owned ? '<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-forest-green border border-dark-forest text-pure-white ch-overline text-micro rounded">OWNED</span>' : ''}
              </span>
              <span class="p-2.5 space-y-1 block w-full">
                <span class="block font-inter text-body-sm font-semibold truncate ${active ? 'text-neon-volt' : 'text-pure-white group-hover:text-neon-volt'} transition-colors">${escapeHtml(g.title)}</span>
                <span class="flex items-center justify-between gap-2">
                  <span class="ch-overline text-micro text-silver truncate">${escapeHtml(g.genre)}</span>
                  <span class="font-code text-small font-bold text-pure-white shrink-0">${formatCurrency(g.price)}</span>
                </span>
              </span>
            </button>
          `;
        }).join('');
      }
    }

    // Filtered + Sorted Catalog Grid
    let games = [...state.games];
    if (state.subFilterMode === 'under1000') {
      games = games.filter(g => Number(g.price) < 1000);
    } else if (state.subFilterMode === 'unowned') {
      games = games.filter(g => !ownedIds.has(g.id));
    } else if (state.subFilterMode === 'affordable') {
      const bal = Number(state.user?.walletBalance || 0);
      games = games.filter(g => Number(g.price) <= bal);
    }
    if (state.sortBy === 'price-asc') games.sort((a, b) => Number(a.price) - Number(b.price));
    else if (state.sortBy === 'price-desc') games.sort((a, b) => Number(b.price) - Number(a.price));
    else if (state.sortBy === 'title') games.sort((a, b) => String(a.title).localeCompare(String(b.title)));
    const sortEl = document.getElementById('store-sort-select');
    if (sortEl && sortEl.value !== state.sortBy) sortEl.value = state.sortBy;

    renderMegaPanels();

    const countEl = document.getElementById('store-games-count');
    if (countEl) countEl.textContent = `${games.length} TITLE${games.length === 1 ? '' : 'S'}`;

    const gridEl = document.getElementById('games-grid');
    if (gridEl) {
      if (games.length === 0) {
        // §6: empty search state
        const q = (state.searchQuery || '').trim();
        const what = q ? `"${escapeHtml(q)}"` : (state.activeGenre ? `genre "${escapeHtml(state.activeGenre)}"` : 'these filters');
        gridEl.innerHTML = `
          <div class="col-span-full ch-card p-10 text-center space-y-3">
            <span aria-hidden="true" class="material-symbols-outlined text-silver text-[36px]">search_off</span>
            <h3 class="font-basier font-semibold text-title-md text-pure-white">No titles match ${what}</h3>
            <button data-action="clear-filters" class="ch-btn-ghost h-9 px-4 font-button text-body-sm" type="button">Clear filters</button>
          </div>
        `;
      } else {
        const inCart = new Set(state.cartIds);
        // §4.6 game card: artwork 16:9 → genre label → title → publisher → [action | price]
        gridEl.innerHTML = games.map(g => {
          const isOwned = ownedIds.has(g.id);
          const isInCart = inCart.has(g.id);
          const pub = getPublisherName(g);
          let footer;
          if (isOwned) {
            footer = `
              <button data-open-library="${g.id}" class="ch-btn-dark h-8 py-0 px-3 text-small whitespace-nowrap shrink-0" type="button">View in Library</button>
              <span class="px-2 py-0.5 bg-forest-green border border-dark-forest text-pure-white ch-overline text-micro rounded shrink-0">OWNED</span>`;
          } else if (isInCart) {
            footer = `
              <button data-nav-view="cart" class="ch-btn-ghost h-8 py-0 px-3 border-neon-volt text-neon-volt text-small whitespace-nowrap shrink-0" type="button">In Cart</button>
              <span class="font-code text-body-sm font-bold text-pure-white whitespace-nowrap">${formatCurrency(g.price)}</span>`;
          } else {
            footer = `
              <button data-mutation data-add-cart="${g.id}" class="ch-btn-green h-8 py-0 px-3 text-small whitespace-nowrap shrink-0" type="button">Add to Cart</button>
              <span class="font-code text-body-sm font-bold text-pure-white whitespace-nowrap">${formatCurrency(g.price)}</span>`;
          }
          return `
            <article class="ch-card ch-card-hover overflow-hidden flex flex-col justify-between group">
              <button type="button" class="w-full text-left cursor-pointer focus:outline-none" data-game-detail="${g.id}">
                <div class="relative w-full aspect-video overflow-hidden bg-pure-black border-b border-deep-charcoal">
                  <img class="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-150" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="${escapeHtml(g.title)}" />
                </div>
                <div class="p-4 space-y-1.5">
                  <div class="ch-overline text-small text-silver">${escapeHtml(g.genre)}</div>
                  <h3 class="font-inter font-semibold text-body-lg text-pure-white truncate group-hover:text-neon-volt transition-colors">${escapeHtml(g.title)}</h3>
                  <div class="font-caption text-body-sm text-silver truncate">${escapeHtml(pub)}</div>
                </div>
              </button>
              <div class="px-4 pb-4">
                <div class="flex flex-wrap items-center justify-between border-t border-deep-charcoal pt-3 gap-2">${footer}</div>
              </div>
            </article>
          `;
        }).join('');
      }
    }

    // Momentum List (Responsive Steam Horizontal Release Rows)
    const momentumEl = document.getElementById('momentum-list');
    if (momentumEl) {
      momentumEl.innerHTML = games.length === 0
        ? '<div class="p-6 text-center font-body-sm text-silver">No catalog entries match the active filter.</div>'
        : games.map((g, idx) => {
          const isOwned = ownedIds.has(g.id);
          const pub = getPublisherName(g);
          return `
            <button type="button" data-game-detail="${g.id}" class="w-full text-left px-3.5 sm:px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-pure-black hover:bg-near-black transition-colors cursor-pointer group">
              <span class="flex items-center gap-3 min-w-0 flex-1 basis-[210px]">
                <span aria-hidden="true" class="hidden sm:inline-block font-code text-body-sm text-silver w-6 shrink-0">${String(idx + 1).padStart(2, '0')}</span>
                <span class="relative w-20 sm:w-28 aspect-video bg-near-black border border-deep-charcoal rounded overflow-hidden shrink-0">
                  <img class="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-150" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="" />
                </span>
                <span class="min-w-0 flex-1 space-y-1">
                  <span class="block font-inter text-body-sm sm:text-body-md text-pure-white font-semibold truncate group-hover:text-neon-volt transition-colors">${escapeHtml(g.title)}</span>
                  <span class="flex items-center gap-2 min-w-0">
                    <span class="px-2 py-0.5 bg-near-black border border-hairline text-silver ch-overline text-micro rounded shrink-0">${escapeHtml(g.genre)}</span>
                    <span class="hidden sm:inline font-caption text-small text-silver truncate">${escapeHtml(pub)}</span>
                  </span>
                </span>
              </span>
              <span class="flex items-center gap-2.5 shrink-0 ml-auto">
                ${isOwned ? '<span class="px-2 py-0.5 bg-forest-green border border-dark-forest text-pure-white ch-overline text-micro rounded">OWNED</span>' : ''}
                <span class="font-code text-body-sm sm:text-body-md text-pure-white font-bold sm:min-w-[5.5rem] text-right">${formatCurrency(g.price)}</span>
              </span>
            </button>
          `;
        }).join('');
    }

    // Sidebar Discovery Highlight (prefers an unowned title)
    const dealCard = document.getElementById('sidebar-deal-card');
    if (dealCard && allGames.length > 0) {
      const unowned = allGames.filter(g => !ownedIds.has(g.id));
      const pool = unowned.length ? unowned : allGames;
      const bestDeal = [...pool].sort((a, b) => Number(a.price) - Number(b.price))[0];
      const bestOwned = ownedIds.has(bestDeal.id);
      dealCard.innerHTML = `
        <button type="button" class="w-full text-left cursor-pointer group space-y-2" data-game-detail="${bestDeal.id}">
          <span class="relative block w-full aspect-video rounded overflow-hidden bg-pure-black border border-hairline">
            <img class="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-150" loading="lazy" decoding="async" src="${getGameArtwork(bestDeal)}" alt="" />
          </span>
          <span class="flex items-start justify-between gap-2">
            <span class="font-inter font-semibold text-body-sm text-pure-white group-hover:text-neon-volt transition-colors truncate">${escapeHtml(bestDeal.title)}</span>
            <span class="px-1.5 py-0.5 border border-hairline text-silver ch-overline text-micro rounded shrink-0">${escapeHtml(bestDeal.genre)}</span>
          </span>
        </button>
        <div class="flex items-center justify-between pt-1">
          <span class="font-code text-body-md text-pure-white font-bold">${formatCurrency(bestDeal.price)}</span>
          ${bestOwned
            ? '<span class="px-2 py-0.5 bg-forest-green border border-dark-forest text-pure-white ch-overline text-micro rounded">OWNED</span>'
            : `<button data-mutation data-buy-now="${bestDeal.id}" class="ch-btn-green h-8 py-0 px-3 text-small" type="button">Buy Now</button>`}
        </div>
      `;
    }
  }

  // Rendering: View 2 - Game Detail (GET /gamestore/v1/games/{id})
  async function openGameDetail(gameId, options = {}) {
    state.lastDetailId = Number(gameId);
    state.detailLoading = true;
    state.detailError = '';
    switchView('detail', options.moveFocus === false ? { skipHash: options.skipHash } : { moveFocus: true, skipHash: options.skipHash });
    try {
      const game = await apiFetch(`/games/${gameId}`);
      state.detailGame = game;
      state.detailLoading = false;
      renderDetail();
      updateDocumentTitle('detail');
    } catch (err) {
      state.detailLoading = false;
      state.detailError = err.message || 'Unable to connect to catalog service.';
      renderDetail();
      showToast('Load Failed', state.detailError, true);
    }
  }

  function renderDetail() {
    const loadEl = document.getElementById('detail-loading');
    const errEl = document.getElementById('detail-error-card');
    const wrapEl = document.getElementById('detail-content-wrap');

    loadEl?.classList.toggle('hidden', !state.detailLoading);
    errEl?.classList.toggle('hidden', state.detailLoading || !state.detailError);
    wrapEl?.classList.toggle('hidden', state.detailLoading || Boolean(state.detailError) || !state.detailGame);

    if (state.detailError) {
      const errDesc = document.getElementById('detail-error-desc');
      if (errDesc) errDesc.textContent = `${state.detailError}. Ensure GameStoreServer & PostgreSQL are active.`;
      return;
    }

    const g = state.detailGame;
    if (!g || state.detailLoading) return;
    const owned = state.userGames.some(ug => ug.gameId === g.id);
    const pub = getPublisherName(g);
    const art = getGameArtwork(g);

    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('detail-bc-genre', g.genre);
    set('detail-bc-title', g.title);
    set('detail-bc-sku', 'Digital Edition');
    set('detail-capsule-title', g.title);
    set('detail-capsule-genre', g.genre);
    set('detail-meta-sku', 'Windows PC');
    set('detail-meta-genre', g.genre);
    set('detail-meta-publisher', pub);
    set('detail-meta-wallet', `${formatCurrency(state.user?.walletBalance || 0)} AVAILABLE`);
    set('detail-buy-heading', `Buy ${g.title}`);
    set('detail-final-price', formatCurrency(g.price));
    set('detail-title', g.title);
    set('detail-overline', `${g.genre} • ${pub}`);
    set('detail-blurb', getGameDescription(g));

    // §4.7: wallet-after-purchase preview (mono); warning colour when it would go negative
    const afterEl = document.getElementById('detail-wallet-after');
    if (afterEl) {
      const after = Number(state.user?.walletBalance || 0) - Number(g.price || 0);
      if (owned) {
        afterEl.textContent = 'Already in your library';
        afterEl.className = 'font-code text-body-sm text-neon-volt';
      } else if (after < 0) {
        afterEl.textContent = `Wallet after purchase: ${formatCurrency(after)} — top up first`;
        afterEl.className = 'font-code text-body-sm text-pale-yellow';
      } else {
        afterEl.textContent = `Wallet after purchase: ${formatCurrency(after)}`;
        afterEl.className = 'font-code text-body-sm text-neon-volt';
      }
    }

    const mainImg = document.getElementById('detail-main-img');
    const capImg = document.getElementById('detail-capsule-img');
    const gallery = getGameGallery(g);
    const detailSlides = gallery.slice(0, 5);
    if (mainImg) {
      delete mainImg.dataset.fallbackApplied;
      mainImg.src = detailSlides[0] || FALLBACK_IMAGE;
    }
    if (capImg) {
      delete capImg.dataset.fallbackApplied;
      capImg.src = art;
    }

    const strip = document.getElementById('detail-thumb-strip');
    if (strip) {
      if (detailSlides.length > 1) {
        strip.classList.remove('hidden');
        strip.innerHTML = detailSlides.map((src, idx) => `
          <button aria-pressed="${idx === 0}" class="thumb-btn relative w-full aspect-video bg-near-black ${idx === 0 ? 'border-2 border-accent-discount' : 'border border-hairline hover:border-hairline-strong'} rounded overflow-hidden transition-all focus:outline-none" data-select-thumb="${escapeHtml(src)}" type="button">
            <img class="absolute inset-0 w-full h-full object-cover object-center" loading="lazy" decoding="async" src="${escapeHtml(src)}" alt="Preview ${idx + 1}" />
          </button>
        `).join('');
      } else {
        strip.innerHTML = '';
        strip.classList.add('hidden');
      }
    }

    const specs = getGameSpecs(g);
    const minEl = document.getElementById('detail-specs-min');
    const recEl = document.getElementById('detail-specs-rec');
    const labels = ['OS:', 'CPU:', 'RAM:', 'GPU:'];
    if (minEl) {
      minEl.innerHTML = specs.min.map((val, i) => `<li><span class="text-pure-white font-semibold">${labels[i]}</span> ${escapeHtml(val)}</li>`).join('');
    }
    if (recEl) {
      recEl.innerHTML = specs.rec.map((val, i) => `<li><span class="text-silver">${labels[i]}</span> ${escapeHtml(val)}</li>`).join('');
    }

    const tagsEl = document.getElementById('detail-tags-list');
    if (tagsEl) {
      const featureTags = [g.genre, pub, 'Single-Player', 'Cloud Saves', 'Controller'];
      tagsEl.innerHTML = featureTags.map(tag =>
        `<span class="px-2.5 py-0.5 bg-pure-black border border-hairline text-silver ch-overline text-micro rounded-full">${escapeHtml(tag)}</span>`
      ).join('');
    }

    const addBtn = document.getElementById('detail-add-cart-btn');
    const buyBtn = document.getElementById('detail-buy-now-btn');
    if (addBtn) {
      const inCart = state.cartIds.includes(g.id);
      addBtn.disabled = owned || inCart || !state.apiOnline;
      addBtn.innerHTML = `<span aria-hidden="true" class="material-symbols-outlined text-[18px]">${inCart ? 'shopping_bag' : 'add_shopping_cart'}</span><span>${inCart ? 'In Cart' : 'Add to Cart'}</span>`;
      addBtn.onclick = () => addToCart(g.id, false);
    }
    if (buyBtn) {
      buyBtn.innerHTML = `<span aria-hidden="true" class="material-symbols-outlined text-[16px]">${owned ? 'play_arrow' : 'bolt'}</span><span>${owned ? 'View in Library' : 'Quick Buy'}</span>`;
      buyBtn.onclick = () => owned ? openLibraryGame(g.id) : addToCart(g.id, true);
    }
  }

  function selectDetailThumb(btn, src) {
    const mainImg = document.getElementById('detail-main-img');
    if (mainImg) {
      delete mainImg.dataset.fallbackApplied;
      mainImg.src = src;
    }
    document.querySelectorAll('#detail-thumb-strip .thumb-btn').forEach(b => {
      b.classList.remove('border-2', 'border-accent-discount');
      b.classList.add('border', 'border-hairline');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.remove('border', 'border-hairline');
    btn.classList.add('border-2', 'border-accent-discount');
    btn.setAttribute('aria-pressed', 'true');
  }


  // Rendering: View 3 - Shopping Cart & Checkout
  function renderCart() {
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

    const errIcon = document.getElementById('cart-error-icon');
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
    if (errIcon && insufficient) errIcon.textContent = 'warning';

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
            <button class="font-caption text-small text-silver hover:text-neon-volt active:text-pale-yellow transition-colors" data-remove-cart="${g.id}" type="button">Remove</button>
          </div>
        </article>
      `;
    }).join('');
  }

  // Cart banner: 'warning' for pre-checkout balance problems, 'danger' for API failures (§2.5)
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

  // §6: "Loading action" — button shows "Processing…", keeps its width, disabled
  function setBusy(btn, busy) {
    if (!btn) return;
    if (busy) {
      btn.dataset.origHtml = btn.innerHTML;
      btn.style.minWidth = btn.offsetWidth + 'px';
      btn.disabled = true;
      btn.innerHTML = '<span>Processing…</span>';
    } else {
      if (btn.dataset.origHtml !== undefined) btn.innerHTML = btn.dataset.origHtml;
      delete btn.dataset.origHtml;
      btn.style.minWidth = '';
      btn.disabled = false;
    }
  }

  function openCheckoutModal() {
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

  function closeCheckoutModal() {
    closeModal('checkout-modal');
  }

  async function checkoutCart() {
    if (state.cartIds.length === 0) return;
    closeCheckoutModal();
    const btn = document.getElementById('cart-checkout-btn');
    setBusy(btn, true);

    let checkoutError = '';
    const boughtIds = [];
    try {
      for (const gameId of [...state.cartIds]) {
        await apiFetch(`/users/${state.userId}:buy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gameId })
        });
        boughtIds.push(gameId);
      }

      state.cartIds = state.cartIds.filter(id => !boughtIds.includes(id));
      saveCart();
      if (boughtIds.length > 0) state.selectedLibGameId = boughtIds[boughtIds.length - 1];
      await refreshAllData();
      showToast('Purchase Completed', `Unlocked ${boughtIds.length} title(s) in your Library.`);
      switchView('library');
    } catch (err) {
      if (boughtIds.length > 0) {
        state.cartIds = state.cartIds.filter(id => !boughtIds.includes(id));
        saveCart();
        await refreshAllData();
      }
      checkoutError = err.message;
      showToast('Checkout Declined', err.message, true);
    } finally {
      setBusy(btn, false);
      renderCart();
      // API failures stay visible in the summary panel (danger), after the re-render
      if (checkoutError) setCartBanner('danger', checkoutError);
    }
  }

  // Rendering: View 4 - User Library
  function openLibraryGame(gameId) {
    state.selectedLibGameId = Number(gameId);
    switchView('library', { moveFocus: true });
  }

  function renderLibrary() {
    const sidebar = document.getElementById('library-sidebar-list');
    const countEl = document.getElementById('library-total-count');
    const emptyState = document.getElementById('library-empty-state');
    const activePane = document.getElementById('library-active-pane');
    const searchEl = document.getElementById('library-search');
    const sortEl = document.getElementById('library-sort');

    const userGames = [...(state.userGames || [])];
    const orders = state.user?.orders || [];
    const allGames = state.allGames.length ? state.allGames : state.games;

    if (countEl) countEl.textContent = `${userGames.length} OWNED`;
    const ownedHeader = document.getElementById('library-owned-header');
    if (ownedHeader) ownedHeader.textContent = `OWNED: ${userGames.length}`;

    const query = (searchEl?.value || '').toLowerCase().trim();
    let filtered = userGames.filter(ug => {
      const t = (ug.game?.title || '').toLowerCase();
      const g = (ug.game?.genre || '').toLowerCase();
      return t.includes(query) || g.includes(query);
    });

    if ((sortEl?.value || 'recent') === 'title') {
      filtered.sort((a, b) => (a.game?.title || '').localeCompare(b.game?.title || ''));
    } else {
      filtered.sort((a, b) => new Date(b.acquiredAt) - new Date(a.acquiredAt));
    }

    if (userGames.length > 0 && (!state.selectedLibGameId || !userGames.some(ug => ug.gameId === state.selectedLibGameId))) {
      state.selectedLibGameId = (filtered[0] || userGames[0]).gameId;
    }

    const valSummaryEl = document.getElementById('lib-summary-value');
    const refSummaryEl = document.getElementById('lib-summary-refundable');
    if (valSummaryEl) {
      const collectionSum = userGames.reduce((acc, ug) => acc + Number(ug.game?.price || 0), 0);
      valSummaryEl.textContent = formatCurrency(collectionSum);
    }
    if (refSummaryEl) {
      const refCount = userGames.filter(ug => {
        const ord = orders.find(o => o.gameId === ug.gameId && o.status === 1);
        return ord && isRefundable(ord);
      }).length;
      refSummaryEl.textContent = String(refCount);
    }

    if (sidebar) {
      if (filtered.length === 0) {
        sidebar.innerHTML = query
          ? `<div class="p-4 space-y-2 text-body-sm font-caption text-silver"><div>No owned games match "${escapeHtml(query)}".</div><button type="button" data-action="clear-library-search" class="ch-btn-ghost h-8 px-3 text-small">Reset search</button></div>`
          : '<div class="p-4 text-body-sm font-caption text-silver">No owned games yet.</div>';
      } else {
        sidebar.innerHTML = filtered.map(ug => {
          const g = ug.game || {};
          const selected = ug.gameId === state.selectedLibGameId;
          const acquired = formatDate(ug.acquiredAt);
          return `
            <button type="button" data-open-library="${ug.gameId}" aria-current="${selected}" class="w-full text-left ${selected ? 'bg-near-black border-l-2 border-neon-volt shadow-ch-inset pl-3' : 'border-l-2 border-transparent pl-3 hover:bg-near-black'} h-16 pr-3 flex items-center gap-3 cursor-pointer transition-colors">
              <div class="relative w-16 aspect-video bg-pure-black rounded overflow-hidden shrink-0 border border-hairline">
                <img class="absolute inset-0 w-full h-full object-cover object-center" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="" />
              </div>
              <div class="min-w-0">
                <p class="font-inter font-semibold text-body-sm text-pure-white truncate leading-tight">${escapeHtml(g.title)}</p>
                <p class="font-code text-small text-silver">${escapeHtml(acquired)}</p>
              </div>
            </button>
          `;
        }).join('');
      }
    }

    const shelfEl = document.getElementById('lib-shelf-grid');
    if (shelfEl) {
      shelfEl.innerHTML = filtered.map(ug => {
        const g = ug.game || {};
        const selected = ug.gameId === state.selectedLibGameId;
        const ord = orders.find(o => o.gameId === ug.gameId && o.status === 1);
        const refundable = ord && isRefundable(ord);
        const statusText = ord ? (refundable ? 'REFUNDABLE' : 'OWNED') : 'LICENSED';
        return `
          <article class="${selected ? 'ch-card-neon' : 'ch-card ch-card-hover'} overflow-hidden flex flex-col justify-between group">
            <button type="button" data-open-library="${ug.gameId}" class="text-left w-full focus:outline-none">
              <span class="block w-full aspect-video bg-pure-black border-b border-deep-charcoal overflow-hidden relative">
                <img class="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-150" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="" />
                <span class="absolute top-2 right-2 px-2 py-0.5 ${selected ? 'bg-forest-green border-dark-forest text-pure-white' : 'bg-pure-black border-hairline text-silver'} border ch-overline text-micro rounded">${selected ? 'ACTIVE' : statusText}</span>
              </span>
              <span class="p-3.5 pb-2 block w-full">
                <span class="block font-inter font-semibold text-body-md text-pure-white truncate group-hover:text-neon-volt transition-colors">${escapeHtml(g.title || 'Game')}</span>
                <span class="flex items-center justify-between text-small font-code text-silver mt-0.5">
                  <span>${escapeHtml(g.genre || 'PC')}</span>
                  <span>${escapeHtml(formatDate(ug.acquiredAt))}</span>
                </span>
              </span>
            </button>
            <div class="px-3.5 pb-3 pt-2 border-t border-deep-charcoal flex items-center justify-between gap-2 text-small font-code">
              <span class="text-pure-white font-semibold">${ord ? formatCurrency(ord.purchasedPrice) : formatCurrency(g.price || 0)}</span>
              <button type="button" data-game-detail="${ug.gameId}" class="text-silver hover:text-neon-volt active:text-pale-yellow transition-colors">Store Page →</button>
            </div>
          </article>
        `;
      }).join('');
    }

    if (!state.userId) {
      if (sidebar) sidebar.innerHTML = '<div class="p-4 text-body-sm font-caption text-silver">Sign in to access your Library.</div>';
      if (emptyState) {
        emptyState.innerHTML = `
          <span aria-hidden="true" class="material-symbols-outlined text-[42px] text-neon-volt">lock_person</span>
          <div class="font-basier font-semibold text-title-sm text-pure-white">Sign in to view your Library</div>
          <p class="font-body-sm text-body-sm text-silver max-w-md mx-auto">Sign in or create a RachaPRO account to unlock and play owned titles.</p>
          <button class="ch-btn-green inline-flex items-center font-button text-body-sm" data-open-auth="login" type="button">Sign In / Register</button>
        `;
        emptyState.classList.remove('hidden');
      }
      if (activePane) activePane.classList.add('hidden');
      return;
    }

    if (userGames.length === 0) {
      if (emptyState) {
        emptyState.innerHTML = `
          <span aria-hidden="true" class="material-symbols-outlined text-[42px] text-silver">inventory_2</span>
          <div class="font-basier font-semibold text-title-sm text-pure-white">Your library is empty</div>
          <p class="font-body-sm text-body-sm text-silver">Purchase any title from the RachaPRO Storefront to unlock instant download &amp; refunds.</p>
          <button class="ch-btn-green inline-flex items-center font-button text-body-sm" data-nav-view="store" type="button">Browse Store</button>
        `;
        emptyState.classList.remove('hidden');
      }
      if (activePane) activePane.classList.add('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');
    if (activePane) activePane.classList.remove('hidden');

    const selectedUg = userGames.find(ug => ug.gameId === state.selectedLibGameId) || userGames[0];
    const game = selectedUg.game || {};
    const activeOrder = orders.find(o => o.gameId === selectedUg.gameId && o.status === 1);

    const heroBg = document.getElementById('lib-hero-bg');
    const heroGenre = document.getElementById('lib-hero-genre');
    const heroTitle = document.getElementById('lib-hero-title');
    const acqEl = document.getElementById('lib-acquired-at');
    const orderEl = document.getElementById('lib-order-meta');
    const playBtn = document.getElementById('lib-play-btn');
    const refundBtn = document.getElementById('lib-refund-btn');

    if (heroBg) {
      delete heroBg.dataset.fallbackApplied;
      heroBg.src = getGameArtwork(game);
    }
    if (heroGenre) heroGenre.textContent = game.genre || 'GAME';
    if (heroTitle) heroTitle.textContent = game.title || 'Game';
    if (acqEl) acqEl.textContent = formatDate(selectedUg.acquiredAt) || 'N/A';
    if (orderEl) {
      orderEl.textContent = activeOrder
        ? `Order #${activeOrder.id} (${formatCurrency(activeOrder.purchasedPrice)})`
        : `Direct Grant (${formatCurrency(game.price)})`;
    }
    const sessionBadge = document.getElementById('lib-session-badge');
    const syncPlayUi = () => {
      const isRunning = state.runningGameId === selectedUg.gameId;
      if (sessionBadge) {
        sessionBadge.classList.toggle('hidden', !isRunning);
        sessionBadge.classList.toggle('flex', isRunning);
      }
      if (playBtn) {
        playBtn.classList.toggle('ch-btn-green', !isRunning);
        playBtn.classList.toggle('ch-btn-dark', isRunning);
        playBtn.classList.toggle('border-neon-volt', isRunning);
        playBtn.classList.toggle('text-neon-volt', isRunning);
        playBtn.innerHTML = isRunning
          ? '<span aria-hidden="true" class="material-symbols-outlined text-[20px]">stop</span><span>STOP SESSION</span>'
          : '<span aria-hidden="true" class="material-symbols-outlined text-pure-white text-[20px]">play_arrow</span><span>PLAY</span>';
      }
    };
    syncPlayUi();
    if (playBtn) {
      playBtn.onclick = () => {
        if (state.runningGameId === selectedUg.gameId) {
          state.runningGameId = null;
          syncPlayUi();
          showToast('Session Ended', `Closed ${game.title}. Cloud saves synced.`);
        } else {
          state.runningGameId = selectedUg.gameId;
          syncPlayUi();
          showToast('Game Running', `${game.title} launched in Steam Client mode.`);
        }
      };
    }

    if (refundBtn) {
      if (activeOrder && isRefundable(activeOrder)) {
        refundBtn.classList.remove('hidden');
        refundBtn.onclick = () => openRefundModal(activeOrder.id, game.title, activeOrder.purchasedPrice);
      } else {
        refundBtn.classList.add('hidden');
      }
    }

    // Disk / Entitlement Card
    const skuEl = document.getElementById('lib-disk-sku');
    const userEl = document.getElementById('lib-disk-user');
    const walEl = document.getElementById('lib-disk-wallet');
    if (skuEl) skuEl.textContent = 'Digital Edition';
    if (userEl && state.user) userEl.textContent = state.user.username;
    if (walEl && state.user) walEl.textContent = formatCurrency(state.user.walletBalance);

    // Order Ledger
    const ledgerEl = document.getElementById('lib-orders-ledger');
    if (ledgerEl) {
      const sortedOrders = [...orders].sort((a, b) => b.id - a.id);
      if (sortedOrders.length === 0) {
        ledgerEl.innerHTML = '<div class="py-3 text-body-sm text-silver">No orders recorded.</div>';
      } else {
        ledgerEl.innerHTML = sortedOrders.map(o => {
          const gObj = allGames.find(item => item.id === o.gameId);
          const title = gObj ? gObj.title : `Game #${o.gameId}`;
          const isActive = o.status === 1;
          const refundable = isActive && isRefundable(o);
          // §4.15 order status: ACTIVE (neon) / REFUNDED (muted, strikethrough price)
          const statusTag = isActive
            ? (refundable
              ? '<span class="px-2 py-0.5 border border-neon-volt bg-olive-dark text-neon-volt ch-overline text-micro rounded">ACTIVE</span>'
              : '<span class="px-2 py-0.5 border border-hairline bg-pure-black text-silver ch-overline text-micro rounded">REFUND EXPIRED</span>')
            : '<span class="px-2 py-0.5 border border-hairline bg-pure-black text-silver ch-overline text-micro rounded">REFUNDED</span>';
          return `
            <div class="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="font-inter font-semibold text-body-md text-pure-white">${escapeHtml(title)}</div>
                <div class="font-code text-small text-silver">Order #${o.id} • ${escapeHtml(formatDateTime(o.purchasedAt))}</div>
              </div>
              <div class="flex items-center gap-3">
                ${statusTag}
                <span class="font-code text-code font-bold ${isActive ? 'text-pure-white' : 'text-silver line-through'}">${formatCurrency(o.purchasedPrice)}</span>
                ${refundable
                  ? `<button data-mutation data-refund-order="${o.id}" class="ch-btn-ghost h-8 py-0 px-3 text-small flex items-center gap-1" type="button"><span aria-hidden="true" class="material-symbols-outlined text-[16px]">undo</span>Refund</button>`
                  : ''}
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  // Rendering: View 5 - Publisher Portal
  function renderPublisher() {
    renderPublishGenrePicker();
    const guardEl = document.getElementById('publisher-guard-card');
    const workEl = document.getElementById('publisher-workspace');
    const guardUserEl = document.getElementById('publisher-guard-user');
    const studioEl = document.getElementById('publisher-active-studio');

    const isPub = isPublisherUser();
    guardEl?.classList.toggle('hidden', isPub);
    workEl?.classList.toggle('hidden', !isPub);
    if (!isPub) {
      if (guardUserEl) guardUserEl.textContent = state.user ? `${state.user.username} (Customer)` : 'Guest';
      return;
    }

    if (studioEl && state.user) studioEl.textContent = `${state.user.username} (Studio #${state.user.id})`;

    const allGames = state.allGames.length ? state.allGames : state.games;
    const ownGames = allGames.filter(g => g.publisherId === state.userId);
    const baseList = ownGames;

    const filterTerm = (document.getElementById('catalogFilterInput')?.value || '').toLowerCase().trim();
    const filtered = baseList.filter(g =>
      !filterTerm ||
      String(g.title || '').toLowerCase().includes(filterTerm) ||
      String(g.genre || '').toLowerCase().includes(filterTerm) ||
      getPublisherName(g).toLowerCase().includes(filterTerm) ||
      String(g.id).includes(filterTerm)
    );

    const totalSum = ownGames.reduce((acc, g) => acc + Number(g.price || 0), 0);
    const valEl = document.getElementById('seller-catalog-value');
    const cntEl = document.getElementById('seller-sku-count');
    if (valEl) valEl.textContent = formatCurrency(totalSum);
    if (cntEl) cntEl.textContent = `${ownGames.length} SKU${ownGames.length === 1 ? '' : 's'}`;

    const tbody = document.getElementById('catalogTableBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(g => {
      const pub = getPublisherName(g);
      const isMine = g.publisherId === state.userId;
      const isNew = state.flashGameId === g.id;
      const isEditing = state.editingGameId === g.id;
      const imgCount = Array.isArray(g.gameImages) ? g.gameImages.length : 0;
      const actionsHtml = isMine
        ? `
          <button data-game-detail="${g.id}" class="ch-btn-dark h-7 sm:h-8 py-0 px-2 text-small" title="View Store Page" type="button">View</button>
          <button data-edit-game="${g.id}" class="ch-btn-dark h-7 sm:h-8 py-0 px-2 text-small hover:text-neon-volt" title="Edit Listing" type="button">Edit</button>
          <button data-mutation data-delete-game="${g.id}" class="ch-btn-dark h-7 sm:h-8 w-7 sm:w-8 p-0 flex items-center justify-center text-silver hover:text-pale-yellow" aria-label="Delete ${escapeHtml(g.title)}" title="Remove Listing" type="button"><span aria-hidden="true" class="material-symbols-outlined text-[15px]">delete</span></button>
        `
        : `
          <button data-game-detail="${g.id}" class="ch-btn-dark h-7 sm:h-8 py-0 px-2 text-small" title="View Store Page" type="button">View</button>
          <span class="px-2 py-1 rounded border border-deep-charcoal bg-pure-black font-code text-micro text-silver whitespace-nowrap">Read-only</span>
        `;
      return `
        <tr class="hover:bg-pure-black/70 transition-colors ${isEditing ? 'bg-olive-dark/60' : ''}">
          <td class="py-3 px-3 sm:px-4 font-code text-body-sm text-silver border-l-2 ${isNew || isEditing ? 'border-neon-volt' : 'border-transparent'} hidden sm:table-cell">#${g.id}</td>
          <td class="py-3 px-3">
            <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div class="relative w-11 sm:w-14 aspect-video rounded overflow-hidden bg-pure-black border border-hairline shrink-0">
                <img class="absolute inset-0 w-full h-full object-cover object-center" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="" />
              </div>
              <div class="min-w-0">
                <div class="font-inter font-semibold text-body-sm sm:text-body-md text-pure-white truncate">${escapeHtml(g.title)}</div>
                <div class="font-code text-micro ${imgCount === 0 ? 'text-pale-yellow' : 'text-silver'}">${imgCount === 0 ? '0 imgs (fallback)' : `${imgCount} DB img${imgCount === 1 ? '' : 's'}`}</div>
                <div class="md:hidden flex items-center gap-1.5 mt-0.5 text-small font-code text-silver">
                  <span class="px-1.5 py-0.5 border border-hairline bg-pure-black rounded text-micro">${escapeHtml(g.genre)}</span>
                  <span class="truncate">${escapeHtml(pub)}</span>
                </div>
              </div>
            </div>
          </td>
          <td class="py-3 px-3 hidden md:table-cell">
            <span class="px-2 py-0.5 border border-hairline bg-pure-black text-silver ch-overline text-micro rounded">${escapeHtml(g.genre)}</span>
          </td>
          <td class="py-3 px-2.5 hidden lg:table-cell whitespace-nowrap">
            <div class="font-code text-small ${isMine ? 'text-neon-volt' : 'text-silver'}">${escapeHtml(pub)}</div>
          </td>
          <td class="py-3 px-2.5 font-code text-body-sm text-pure-white font-bold whitespace-nowrap hidden sm:table-cell">${formatCurrency(g.price)}</td>
          <td class="py-3 px-2.5 sm:px-3 text-right">
            <div class="flex flex-col sm:flex-row sm:justify-end items-end sm:items-center gap-1.5">
              <span class="sm:hidden font-code text-small text-pure-white font-bold whitespace-nowrap">${formatCurrency(g.price)}</span>
              <div class="flex items-center gap-1">${actionsHtml}</div>
            </div>
          </td>
        </tr>
      `;
    }).join('') || `<tr><td colspan="6" class="py-8 text-center space-y-2 text-silver font-body-sm"><div>${ownOnly && ownGames.length === 0 ? 'Your studio has not published any games yet.' : 'No matching games found.'}</div>${filterTerm ? '<button type="button" data-action="clear-catalog-filter" class="ch-btn-ghost h-8 px-3 text-small">Reset filter</button>' : ''}</td></tr>`;

    if (state.editingGameId) {
      const editingGame = allGames.find(g => g.id === state.editingGameId && g.publisherId === state.userId);
      if (editingGame) {
        renderEditImagesManager(editingGame);
        updatePublishPreview();
      } else {
        cancelEditGame();
      }
    }
  }

  // =========================================================
  // STEAM-STYLE 3 MEGA DROPDOWN PANELS
  // =========================================================
  function closeMegaMenus() {
    state.activeMegaMenu = null;
    document.querySelectorAll('.mega-panel').forEach(p => p.classList.add('hidden'));
    document.querySelectorAll('[data-mega-trigger]').forEach(btn => {
      btn.setAttribute('aria-expanded', 'false');
      const key = btn.getAttribute('data-mega-trigger');
      const highlight = key === 'under1000' && state.subFilterMode === 'under1000';
      btn.classList.toggle('bg-hover-gray/70', false);
      btn.classList.toggle('text-neon-volt', highlight);
    });
  }

  function openMegaMenu(key) {
    if (state.activeMegaMenu === key) {
      closeMegaMenus();
      return;
    }
    state.activeMegaMenu = key;
    renderMegaPanels();
    document.querySelectorAll('.mega-panel').forEach(p => {
      p.classList.toggle('hidden', p.id !== `mega-panel-${key}`);
    });
    document.querySelectorAll('[data-mega-trigger]').forEach(btn => {
      const active = btn.getAttribute('data-mega-trigger') === key;
      btn.setAttribute('aria-expanded', String(active));
      btn.classList.toggle('bg-hover-gray/70', active);
    });
  }

  function renderMegaPanels() {
    const allGames = state.allGames.length ? state.allGames : state.games;
    const ownedIds = new Set(state.userGames.map(ug => ug.gameId));
    const sortedByPrice = [...allGames].sort((a, b) => Number(a.price) - Number(b.price));
    const under1000Games = sortedByPrice.filter(g => Number(g.price) < 1000);
    const walletBal = Number(state.user?.walletBalance || 0);

    const genreCounts = new Map();
    const genreCovers = new Map();
    allGames.forEach(g => {
      parseGenres(g.genre).forEach(tag => {
        genreCounts.set(tag, (genreCounts.get(tag) || 0) + 1);
        if (!genreCovers.has(tag)) genreCovers.set(tag, getGameArtwork(g));
      });
    });
    const genres = [...genreCounts.keys()].sort((a, b) => a.localeCompare(b));

    // 1. YOUR STORE MEGA PANEL
    const storePanel = document.getElementById('mega-panel-store');
    if (storePanel) {
      const topPick = allGames[state.heroIndex] || allGames[0];
      const budgetPick = under1000Games[0] || sortedByPrice[0];
      const topCover = topPick ? getGameArtwork(topPick) : FALLBACK_IMAGE;
      const budgetCover = budgetPick ? getGameArtwork(budgetPick) : FALLBACK_IMAGE;

      storePanel.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <div class="md:col-span-3 space-y-1">
            <div class="ch-overline text-micro text-neon-volt pb-1.5 border-b border-deep-charcoal">BROWSE RACHAPRO</div>
            <button type="button" data-mega-act="home" class="w-full text-left px-2.5 py-2 rounded hover:bg-hover-gray transition-colors group">
              <div class="font-inter font-semibold text-body-sm text-pure-white group-hover:text-neon-volt">Store Home</div>
              <div class="font-caption text-micro text-silver">Featured hero &amp; full game shelf</div>
            </button>
            <button type="button" data-mega-act="trending" class="w-full text-left px-2.5 py-2 rounded hover:bg-hover-gray transition-colors group">
              <div class="font-inter font-semibold text-body-sm text-pure-white group-hover:text-neon-volt">New &amp; Trending</div>
              <div class="font-caption text-micro text-silver">Latest releases stored in PostgreSQL</div>
            </button>
            <button type="button" data-mega-act="unowned" class="w-full text-left px-2.5 py-2 rounded hover:bg-hover-gray transition-colors group">
              <div class="font-inter font-semibold text-body-sm text-pure-white group-hover:text-neon-volt">Unowned Titles</div>
              <div class="font-caption text-micro text-silver">Show only games not yet in Library</div>
            </button>
            <button type="button" data-mega-act="sort-asc" class="w-full text-left px-2.5 py-2 rounded hover:bg-hover-gray transition-colors group">
              <div class="font-inter font-semibold text-body-sm text-pure-white group-hover:text-neon-volt">Lowest Price First</div>
              <div class="font-caption text-micro text-silver">Sort catalog from lowest to highest</div>
            </button>
          </div>

          <div class="md:col-span-5 grid grid-cols-1 gap-3">
            <button type="button" data-mega-act="all-prices" class="relative h-24 rounded-lg overflow-hidden border border-hairline hover:border-neon-volt text-left group transition-colors">
              <img src="${escapeHtml(topCover)}" alt="" class="absolute inset-0 w-full h-full object-cover object-center opacity-55 group-hover:scale-[1.03] transition-transform duration-200" />
              <div class="relative z-10 h-full px-4 flex items-center justify-between bg-pure-black/55">
                <div>
                  <span class="ch-overline text-micro text-neon-volt block">FEATURED SPOTLIGHT</span>
                  <span class="font-inter font-bold text-body-md text-pure-white">${escapeHtml(topPick ? topPick.title : 'Browse All Games')}</span>
                </div>
                <span class="px-3 py-1 bg-pure-black/90 border border-hairline rounded font-button text-small text-pure-white group-hover:border-neon-volt group-hover:text-neon-volt">All Games →</span>
              </div>
            </button>

            <button type="button" data-mega-act="under1000" class="relative h-24 rounded-lg overflow-hidden border border-hairline hover:border-neon-volt text-left group transition-colors">
              <img src="${escapeHtml(budgetCover)}" alt="" class="absolute inset-0 w-full h-full object-cover object-center opacity-55 group-hover:scale-[1.03] transition-transform duration-200" />
              <div class="relative z-10 h-full px-4 flex items-center justify-between bg-pure-black/55">
                <div>
                  <span class="ch-overline text-micro text-neon-volt block">DEALS &amp; BUDGET</span>
                  <span class="font-inter font-bold text-body-md text-pure-white">Titles Under 1,000 THB (${under1000Games.length})</span>
                </div>
                <span class="px-3 py-1 bg-forest-green border border-dark-forest rounded font-button text-small text-pure-white">Filter Deals →</span>
              </div>
            </button>
          </div>

          <div class="md:col-span-4 grid grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <div class="ch-overline text-micro text-silver pb-1 border-b border-deep-charcoal">GENRE SHORTCUTS</div>
              ${genres.slice(0, 5).map(g => `
                <button type="button" data-mega-act="filter-genre" data-mega-val="${escapeHtml(g)}" class="w-full text-left px-2 py-1 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt flex items-center justify-between transition-colors">
                  <span class="truncate">${escapeHtml(g)}</span>
                  <span class="font-code text-micro text-silver">${genreCounts.get(g)}</span>
                </button>
              `).join('')}
            </div>
            <div class="space-y-1.5">
              <div class="ch-overline text-micro text-silver pb-1 border-b border-deep-charcoal">YOUR ACCOUNT</div>
              <button type="button" data-mega-act="open-library" class="w-full text-left px-2 py-1 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt transition-colors">My Library (${state.userGames.length})</button>
              <button type="button" data-mega-act="open-cart" class="w-full text-left px-2 py-1 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt transition-colors">Shopping Cart (${state.userId ? state.cartIds.length : 0})</button>
              <button type="button" data-mega-act="topup" class="w-full text-left px-2 py-1 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt transition-colors">Top Up Wallet</button>
              <button type="button" data-mega-act="open-auth" class="w-full text-left px-2 py-1 rounded text-body-sm text-neon-volt hover:bg-hover-gray transition-colors">${state.user ? 'Switch Account' : 'Sign In / Register'}</button>
            </div>
          </div>
        </div>
      `;
    }

    // 2. UNDER $1,000 & PICKS MEGA PANEL
    const dealsPanel = document.getElementById('mega-panel-under1000');
    if (dealsPanel) {
      const showcasePicks = (under1000Games.length ? under1000Games : sortedByPrice).slice(0, 3);
      const affordableCount = sortedByPrice.filter(g => Number(g.price) <= walletBal).length;

      dealsPanel.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div class="lg:col-span-5 space-y-2">
            <div class="ch-overline text-micro text-neon-volt">BUDGET &amp; VALUE HIGHLIGHTS</div>
            <div class="space-y-1.5">
              ${showcasePicks.map(g => {
                const owned = ownedIds.has(g.id);
                return `
                  <button type="button" data-mega-act="open-detail" data-mega-val="${g.id}" class="w-full text-left p-2 rounded bg-pure-black border border-hairline hover:border-neon-volt flex items-center gap-3 group transition-colors">
                    <span class="relative w-24 aspect-video rounded overflow-hidden bg-near-black border border-deep-charcoal shrink-0">
                      <img src="${getGameArtwork(g)}" alt="" class="absolute inset-0 w-full h-full object-cover object-center" />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block font-inter font-semibold text-body-sm text-pure-white truncate group-hover:text-neon-volt">${escapeHtml(g.title)}</span>
                      <span class="flex items-center gap-2 mt-1">
                        ${owned
                          ? '<span class="px-1.5 py-0.5 bg-forest-green border border-dark-forest text-pure-white ch-overline text-micro rounded">OWNED</span>'
                          : `<span class="font-code text-small font-bold ${Number(g.price) < 1000 ? 'text-neon-volt' : 'text-pure-white'}">${formatCurrency(g.price)}</span>`}
                        <span class="ch-overline text-micro text-silver">${escapeHtml(g.genre)}</span>
                      </span>
                    </span>
                  </button>
                `;
              }).join('') || '<div class="p-4 bg-pure-black border border-deep-charcoal rounded text-small text-silver">No catalog games available.</div>'}
            </div>
          </div>

          <div class="lg:col-span-4 p-4 rounded-lg bg-pure-black border border-hairline flex flex-col justify-between gap-3">
            <div class="space-y-2">
              <div class="flex items-center gap-2 text-neon-volt">
                <span aria-hidden="true" class="material-symbols-outlined text-[22px]">sell</span>
                <span class="ch-overline text-small">UNDER 1,000 THB STOREFRONT</span>
              </div>
              <h3 class="font-inter font-bold text-feature-title text-pure-white">Curated Budget Catalog</h3>
              <p class="font-body-sm text-small text-silver">
                Currently <strong class="text-neon-volt">${under1000Games.length}</strong> title(s) under 1,000 THB and
                <strong class="text-pure-white">${affordableCount}</strong> within your wallet (${state.user ? formatCurrency(walletBal) : 'Guest'}).
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-mega-act="under1000" class="ch-btn-green h-9 py-0 px-3.5 font-button text-small">Explore Under 1,000 THB →</button>
              <button type="button" data-mega-act="all-prices" class="ch-btn-dark h-9 py-0 px-3 font-button text-small">All Prices</button>
            </div>
          </div>

          <div class="lg:col-span-3 space-y-1.5">
            <div class="ch-overline text-micro text-silver pb-1 border-b border-deep-charcoal">PRICE &amp; DISCOVERY</div>
            <button type="button" data-mega-act="under1000" class="w-full text-left px-2.5 py-1.5 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt transition-colors">All Titles Under 1,000 THB</button>
            <button type="button" data-mega-act="affordable" class="w-full text-left px-2.5 py-1.5 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt transition-colors">Affordable With My Wallet</button>
            <button type="button" data-mega-act="unowned" class="w-full text-left px-2.5 py-1.5 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt transition-colors">Games Not Yet Owned</button>
            <button type="button" data-mega-act="sort-asc" class="w-full text-left px-2.5 py-1.5 rounded text-body-sm text-pure-white hover:bg-hover-gray hover:text-neon-volt transition-colors">Sort: Price Low → High</button>
            <button type="button" data-mega-act="topup" class="w-full text-left px-2.5 py-1.5 rounded text-body-sm text-neon-volt hover:bg-hover-gray transition-colors">+ Top Up Wallet</button>
          </div>
        </div>
      `;
    }

    // 3. CATEGORIES MEGA PANEL
    const catPanel = document.getElementById('mega-panel-categories');
    if (catPanel) {
      const tileGenres = ['', ...genres].slice(0, 6);
      catPanel.innerHTML = `
        <div class="space-y-4">
          <div>
            <div class="ch-overline text-micro text-neon-volt mb-2.5">POPULAR GENRE CATEGORIES</div>
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              ${tileGenres.map(g => {
                const label = g || 'All Games';
                const cover = g ? (genreCovers.get(g) || FALLBACK_IMAGE) : (allGames[0] ? getGameArtwork(allGames[0]) : FALLBACK_IMAGE);
                const selected = (state.activeGenre || '').toLowerCase() === g.toLowerCase();
                return `
                  <button type="button" data-mega-act="filter-genre" data-mega-val="${escapeHtml(g)}" class="relative aspect-video rounded-lg overflow-hidden border ${selected ? 'border-neon-volt' : 'border-hairline hover:border-neon-volt'} group transition-colors">
                    <img src="${escapeHtml(cover)}" alt="" class="absolute inset-0 w-full h-full object-cover object-center opacity-70 group-hover:scale-[1.05] transition-transform duration-200" />
                    <span class="relative z-10 flex items-center justify-center w-full h-full bg-pure-black/50 px-2">
                      <span class="px-2.5 py-1 rounded bg-pure-black/90 border border-hairline text-pure-white ch-overline text-micro group-hover:text-neon-volt">${escapeHtml(label)}</span>
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-deep-charcoal">
            <span class="ch-overline text-micro text-silver mr-1">QUICK FILTERS:</span>
            <button type="button" data-mega-act="all-prices" class="px-2.5 py-1 rounded bg-pure-black border border-hairline text-small font-code text-pure-white hover:border-neon-volt hover:text-neon-volt">All Prices</button>
            <button type="button" data-mega-act="under1000" class="px-2.5 py-1 rounded bg-pure-black border border-hairline text-small font-code text-pure-white hover:border-neon-volt hover:text-neon-volt">Under 1,000 THB</button>
            <button type="button" data-mega-act="affordable" class="px-2.5 py-1 rounded bg-pure-black border border-hairline text-small font-code text-pure-white hover:border-neon-volt hover:text-neon-volt">Within Wallet</button>
            <button type="button" data-mega-act="unowned" class="px-2.5 py-1 rounded bg-pure-black border border-hairline text-small font-code text-pure-white hover:border-neon-volt hover:text-neon-volt">Unowned Only</button>
            <button type="button" data-mega-act="sort-asc" class="px-2.5 py-1 rounded bg-pure-black border border-hairline text-small font-code text-pure-white hover:border-neon-volt hover:text-neon-volt">Price Low → High</button>
            <button type="button" data-mega-act="sort-desc" class="px-2.5 py-1 rounded bg-pure-black border border-hairline text-small font-code text-pure-white hover:border-neon-volt hover:text-neon-volt">Price High → Low</button>
            <button type="button" data-mega-act="sort-title" class="px-2.5 py-1 rounded bg-pure-black border border-hairline text-small font-code text-pure-white hover:border-neon-volt hover:text-neon-volt">Title A → Z</button>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-deep-charcoal">
            <div class="space-y-1">
              <div class="ch-overline text-micro text-silver">ALL GENRES IN DB</div>
              ${genres.map(g => `
                <button type="button" data-mega-act="filter-genre" data-mega-val="${escapeHtml(g)}" class="w-full text-left text-body-sm text-pure-white hover:text-neon-volt flex items-center justify-between py-0.5">
                  <span>${escapeHtml(g)}</span>
                  <span class="font-code text-micro text-silver">(${genreCounts.get(g)})</span>
                </button>
              `).join('')}
            </div>
            <div class="space-y-1">
              <div class="ch-overline text-micro text-silver">STORE TOOLS</div>
              <button type="button" data-mega-act="home" class="block w-full text-left text-body-sm text-pure-white hover:text-neon-volt py-0.5">Featured Showcase</button>
              <button type="button" data-mega-act="trending" class="block w-full text-left text-body-sm text-pure-white hover:text-neon-volt py-0.5">New &amp; Trending List</button>
              ${isPublisherUser() ? `<button type="button" data-mega-act="open-publisher" class="block w-full text-left text-body-sm text-neon-volt hover:underline py-0.5">Publisher Console →</button>` : ''}
            </div>
          </div>
        </div>
      `;
    }
  }

  async function handleMegaAction(act, val = '') {
    closeMegaMenus();
    if (act === 'home') {
      await clearStoreFilters();
      return;
    }
    if (act === 'trending') {
      state.subFilterMode = 'all';
      await applyGenreFilter('');
      document.getElementById('stream-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'all-prices') {
      state.subFilterMode = 'all';
      renderStore();
      document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'under1000' || act === 'unowned' || act === 'affordable') {
      state.subFilterMode = act;
      renderStore();
      document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'sort-asc') {
      state.sortBy = 'price-asc';
      renderStore();
      document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'sort-desc') {
      state.sortBy = 'price-desc';
      renderStore();
      document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'sort-title') {
      state.sortBy = 'title';
      renderStore();
      document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'filter-genre') {
      await applyGenreFilter(val);
      document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'open-detail' && val) {
      openGameDetail(Number(val));
      return;
    }
    if (act === 'open-library') { switchView('library', { moveFocus: true }); return; }
    if (act === 'open-cart') { switchView('cart', { moveFocus: true }); return; }
    if (act === 'open-publisher') { switchView('publisher', { moveFocus: true }); return; }
    if (act === 'topup') { openTopUpModal(); return; }
    if (act === 'open-auth') { openAuthModal('login'); }
  }

  // =========================================================
  // PRIVACY-FIRST AUTHENTICATION (LOGIN / REGISTER / RESET)
  // =========================================================
  function closeAccountMenu() {
    document.getElementById('nav-account-menu')?.classList.add('hidden');
    document.getElementById('nav-account-btn')?.setAttribute('aria-expanded', 'false');
  }

  function switchAuthTab(tab = 'login') {
    const loginF = document.getElementById('authLoginForm');
    const regF = document.getElementById('authRegisterForm');
    const resetF = document.getElementById('authResetForm');
    const leftTitle = document.getElementById('auth-left-title');
    const leftDesc = document.getElementById('auth-left-desc');

    loginF?.classList.toggle('hidden', tab !== 'login');
    regF?.classList.toggle('hidden', tab !== 'register');
    resetF?.classList.toggle('hidden', tab !== 'reset');

    if (leftTitle && leftDesc) {
      if (tab === 'register') {
        leftTitle.textContent = 'สร้างบัญชีผู้ใช้งาน RachaPRO';
        leftDesc.textContent = 'สมัครสมาชิกด้วย Username และรหัสผ่านเพื่อใช้งานร้านค้า คลังเกม และ RachaPRO Wallet';
      } else if (tab === 'reset') {
        leftTitle.textContent = 'รีเซ็ตรหัสผ่าน';
        leftDesc.textContent = 'ตั้งรหัสผ่านใหม่ด้วย Username ของคุณได้โดยตรง';
      } else {
        leftTitle.textContent = 'เข้าสู่คลังเกมดิจิทัลของคุณ';
        leftDesc.textContent = 'เลือกซื้อเกม PC แท้ จัดการคลังเกมส่วนตัว และใช้งาน RachaPRO Wallet ได้ทันทีในบัญชีเดียว';
      }
    }

    setInlineError(document.getElementById('login-error-msg'), [document.getElementById('login-username'), document.getElementById('login-password')], '');
    setInlineError(document.getElementById('reg-error-msg'), [document.getElementById('reg-username'), document.getElementById('reg-password'), document.getElementById('reg-confirm')], '');
    setInlineError(document.getElementById('reset-error-msg'), [document.getElementById('reset-username'), document.getElementById('reset-password'), document.getElementById('reset-confirm')], '');
  }

  function openAuthModal(tab = 'login') {
    closeAccountMenu();
    closeMegaMenus();
    document.getElementById('mobile-nav-drawer')?.classList.add('hidden');
    document.getElementById('mobile-menu-btn')?.setAttribute('aria-expanded', 'false');
    switchAuthTab(tab);
    const focusSel = tab === 'register' ? '#reg-username' : (tab === 'reset' ? '#reset-username' : '#login-username');
    openModal('auth-modal', focusSel);
  }

  function closeAuthModal() {
    closeModal('auth-modal');
  }

  function selectDemoPreset(username, autofillInputs = false) {
    state.selectedDemoName = username || 'gamer_john';
    document.querySelectorAll('.auth-demo-preset').forEach(btn => {
      const on = btn.getAttribute('data-demo-name') === state.selectedDemoName;
      btn.classList.toggle('border-neon-volt', on);
      btn.classList.toggle('text-neon-volt', on);
    });
    if (autofillInputs) {
      const uEl = document.getElementById('login-username');
      const pEl = document.getElementById('login-password');
      if (uEl) uEl.value = state.selectedDemoName;
      if (pEl) pEl.value = '1234';
      setInlineError(document.getElementById('login-error-msg'), [uEl, pEl], '');
      showToast('Demo Autofilled', `Filled credentials for ${state.selectedDemoName} (password: 1234).`);
    }
  }

  function updateRegPasswordStrength() {
    const pw = document.getElementById('reg-password')?.value || '';
    const bar = document.getElementById('reg-strength-bar');
    const lbl = document.getElementById('reg-strength-label');
    if (!bar || !lbl) return;

    if (pw.length === 0) {
      bar.style.width = '0%';
      bar.className = 'h-full w-0 bg-neon-volt transition-all duration-200';
      lbl.textContent = 'ขั้นต่ำ 4 ตัว (เช่น 1234)';
      lbl.className = 'font-code text-micro text-silver shrink-0';
    } else if (pw.length < 4) {
      bar.style.width = '25%';
      bar.className = 'h-full bg-pale-yellow transition-all duration-200';
      lbl.textContent = 'สั้นเกินไป (ขั้นต่ำ 4 ตัวอักษร)';
      lbl.className = 'font-code text-micro text-pale-yellow shrink-0';
    } else if (pw.length < 8) {
      bar.style.width = '50%';
      bar.className = 'h-full bg-neon-volt transition-all duration-200';
      lbl.textContent = 'พร้อมใช้งาน';
      lbl.className = 'font-code text-micro text-neon-volt shrink-0';
    } else {
      const hasMix = /[a-zA-Z]/.test(pw) && /\d/.test(pw);
      bar.style.width = hasMix ? '100%' : '75%';
      bar.className = 'h-full bg-forest-green transition-all duration-200';
      lbl.textContent = hasMix ? 'ความปลอดภัยสูง' : 'ความปลอดภัยปานกลาง';
      lbl.className = 'font-code text-micro text-neon-volt shrink-0';
    }
  }

  async function submitLogin(e) {
    if (e) e.preventDefault();
    const uEl = document.getElementById('login-username');
    const pEl = document.getElementById('login-password');
    const remEl = document.getElementById('login-remember-check');
    const errEl = document.getElementById('login-error-msg');
    const btn = document.getElementById('login-submit-btn');

    const username = (uEl?.value || '').trim();
    const password = pEl?.value || '';
    if (!username || !password) {
      setInlineError(errEl, [!username ? uEl : null, !password ? pEl : null].filter(Boolean), 'กรุณากรอก Username และ Password');
      (!username ? uEl : pEl)?.focus();
      return;
    }
    setInlineError(errEl, [uEl, pEl], '');
    setBusy(btn, true);
    try {
      const user = await apiFetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      persistUserId(user.id, Boolean(remEl?.checked));
      state.userId = user.id;
      state.selectedLibGameId = null;
      state.runningGameId = null;
      if (pEl) pEl.value = '';
      closeAuthModal();
      await refreshAllData();
      showToast('Welcome Back', `Signed in as ${user.username}.`);
    } catch (err) {
      setInlineError(errEl, [uEl, pEl], err.message || 'Invalid username or password.');
      showToast('Sign In Failed', err.message, true);
    } finally {
      setBusy(btn, false);
    }
  }

  async function submitRegister(e) {
    if (e) e.preventDefault();
    const uEl = document.getElementById('reg-username');
    const pEl = document.getElementById('reg-password');
    const cEl = document.getElementById('reg-confirm');
    const termsEl = document.getElementById('reg-terms-check');
    const errEl = document.getElementById('reg-error-msg');
    const btn = document.getElementById('reg-submit-btn');

    const username = (uEl?.value || '').trim();
    const password = pEl?.value || '';
    const confirmPassword = cEl?.value || '';

    if (username.length < 2) {
      setInlineError(errEl, [uEl], 'Username ต้องมีอย่างน้อย 2 ตัวอักษร');
      uEl?.focus();
      return;
    }
    if (password.length < 4) {
      setInlineError(errEl, [pEl], 'Password ต้องมีอย่างน้อย 4 ตัวอักษร (เช่น 1234)');
      pEl?.focus();
      return;
    }
    if (password !== confirmPassword) {
      setInlineError(errEl, [pEl, cEl], 'Password และ Confirm Password ไม่ตรงกัน');
      cEl?.focus();
      return;
    }
    if (termsEl && !termsEl.checked) {
      setInlineError(errEl, [], 'กรุณาติ๊กยอมรับข้อกำหนดการใช้งานและนโยบายความเป็นส่วนตัว');
      termsEl.focus();
      return;
    }
    const role = document.getElementById('reg-role')?.value || 'customer';
    setInlineError(errEl, [uEl, pEl, cEl], '');
    setBusy(btn, true);
    try {
      const created = await apiFetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, confirmPassword, role })
      });
      persistUserId(created.id, true);
      state.userId = created.id;
      state.selectedLibGameId = null;
      state.runningGameId = null;
      if (uEl) uEl.value = '';
      if (pEl) pEl.value = '';
      if (cEl) cEl.value = '';
      updateRegPasswordStrength();
      closeAuthModal();
      await refreshAllData();
      if (created.role === 'publisher') {
        switchView('publisher');
        showToast('Publisher Studio Ready', `Welcome ${created.username}! You can now publish & manage your studio games.`);
      } else {
        showToast('Account Created', `Welcome ${created.username}! Starter balance: ${formatCurrency(created.walletBalance)}.`);
      }
    } catch (err) {
      setInlineError(errEl, [uEl], err.message || 'Registration failed.');
      showToast('Registration Failed', err.message, true);
    } finally {
      setBusy(btn, false);
    }
  }

  async function submitResetPassword(e) {
    if (e) e.preventDefault();
    const uEl = document.getElementById('reset-username');
    const pEl = document.getElementById('reset-password');
    const cEl = document.getElementById('reset-confirm');
    const errEl = document.getElementById('reset-error-msg');
    const btn = document.getElementById('reset-submit-btn');

    const username = (uEl?.value || '').trim();
    const newPassword = pEl?.value || '';
    const confirmPassword = cEl?.value || '';

    if (!username) {
      setInlineError(errEl, [uEl], 'กรุณากรอก Username ที่ต้องการเปลี่ยนรหัสผ่าน');
      uEl?.focus();
      return;
    }
    if (newPassword.length < 4) {
      setInlineError(errEl, [pEl], 'รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
      pEl?.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      setInlineError(errEl, [pEl, cEl], 'รหัสผ่านใหม่และการยืนยันไม่ตรงกัน');
      cEl?.focus();
      return;
    }

    setInlineError(errEl, [uEl, pEl, cEl], '');
    setBusy(btn, true);
    try {
      const res = await apiFetch('/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, newPassword, confirmPassword })
      });
      if (pEl) pEl.value = '';
      if (cEl) cEl.value = '';
      switchAuthTab('login');
      const loginU = document.getElementById('login-username');
      if (loginU) loginU.value = res.username || username;
      document.getElementById('login-password')?.focus();
      showToast('Password Updated', `Password changed for ${res.username}. Sign in with your new password.`);
    } catch (err) {
      setInlineError(errEl, [uEl], err.message || 'Unable to reset password.');
    } finally {
      setBusy(btn, false);
    }
  }

  async function signOutUser() {
    closeAccountMenu();
    persistUserId(null);
    state.userId = null;
    state.user = null;
    state.userGames = [];
    state.selectedLibGameId = null;
    state.runningGameId = null;
    await refreshAllData();
    showToast('Signed Out', 'You are now browsing as Guest.');
  }

  async function switchDemoUser(userId) {
    closeAccountMenu();
    persistUserId(Number(userId), true);
    state.userId = Number(userId);
    state.selectedLibGameId = null;
    state.runningGameId = null;
    await refreshAllData();
    showToast('Account Switched', `Active account: ${state.user?.username || 'User #' + userId}`);
  }

  function renderActiveView(viewName = state.activeView) {
    if (viewName === 'store') renderStore();
    else if (viewName === 'detail') renderDetail();
    else if (viewName === 'cart') renderCart();
    else if (viewName === 'library') renderLibrary();
    else if (viewName === 'publisher') renderPublisher();
  }

  function renderAll() {
    if (state.detailGame) {
      state.detailGame = (state.allGames.length ? state.allGames : state.games).find(g => g.id === state.detailGame.id) || state.detailGame;
    }
    renderNavbar();
    renderGenrePills();
    syncGenreControls();
    renderActiveView();
  }

  // §4.12 / §10 modal behaviour: focus moves into the dialog, Tab is trapped,
  // Esc / backdrop / × / Cancel close it, focus returns to the trigger.
  let modalReturnFocus = null;
  function focusablesIn(el) {
    return [...el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(n => !n.disabled && n.offsetParent !== null);
  }
  function openModal(id, initialFocusSelector) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modalReturnFocus = document.activeElement;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    const target = (initialFocusSelector && modal.querySelector(initialFocusSelector)) || focusablesIn(modal)[0];
    if (target) target.focus();
  }
  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') modalReturnFocus.focus();
    modalReturnFocus = null;
  }
  function openModalId() {
    return ['topup-modal', 'rename-account-modal', 'refund-modal', 'checkout-modal', 'delete-game-modal', 'auth-modal'].find(id => !document.getElementById(id)?.classList.contains('hidden'));
  }

  // Top-Up Modal (Endpoint 6)
  function openTopUpModal() {
    if (!state.userId) {
      showToast('Sign In Required', 'Please sign in first to top up your wallet.', true);
      openAuthModal('login');
      return;
    }
    const curEl = document.getElementById('topup-current-balance');
    const input = document.getElementById('topup-amount-input');
    const errEl = document.getElementById('topup-error-msg');
    if (curEl && state.user) curEl.textContent = formatCurrency(state.user.walletBalance);
    setInlineError(errEl, [input], '');
    openModal('topup-modal', '#topup-amount-input');
  }

  function closeTopUpModal() {
    closeModal('topup-modal');
  }

  function openRenameModal() {
    if (!state.userId || !state.user) {
      showToast('Sign In Required', 'Please sign in first to rename your account.', true);
      openAuthModal('login');
      return;
    }
    document.getElementById('nav-account-menu')?.classList.add('hidden');
    const curEl = document.getElementById('rename-current-label');
    const input = document.getElementById('rename-new-username');
    const errEl = document.getElementById('rename-error-msg');
    if (curEl) curEl.textContent = `${state.user.username} (${state.user.role || 'customer'})`;
    if (input) input.value = state.user.username || '';
    setInlineError(errEl, [input], '');
    openModal('rename-account-modal', '#rename-new-username');
  }

  function closeRenameModal() {
    closeModal('rename-account-modal');
  }

  async function submitRenameAccount(e) {
    if (e) e.preventDefault();
    if (!state.userId) return;
    const input = document.getElementById('rename-new-username');
    const errEl = document.getElementById('rename-error-msg');
    const btn = document.getElementById('rename-submit-btn');
    const newUsername = (input?.value || '').trim();
    if (newUsername.length < 2 || newUsername.length > 100) {
      setInlineError(errEl, [input], 'Username must be between 2 and 100 characters.');
      input?.focus();
      return;
    }
    setInlineError(errEl, [input], '');
    setBusy(btn, true);
    try {
      const updated = await apiFetch('/auth/username', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newUsername })
      });
      state.user = updated;
      closeRenameModal();
      await refreshAllData();
      showToast('Account Renamed', `Updated name to ${updated.username}.`);
    } catch (err) {
      setInlineError(errEl, [input], err.message || 'Could not rename account.');
      showToast('Rename Failed', err.message, true);
    } finally {
      setBusy(btn, false);
    }
  }

  async function submitTopUp() {
    const input = document.getElementById('topup-amount-input');
    const errEl = document.getElementById('topup-error-msg');
    const amount = parseFloat(input?.value || '0');
    if (isNaN(amount) || amount <= 0) {
      setInlineError(errEl, [input], 'Enter a top-up amount greater than 0.00 THB.');
      showToast('Invalid Amount', 'Enter a top-up amount greater than 0.', true);
      return;
    }
    setInlineError(errEl, [input], '');

    const btn = document.getElementById('topup-confirm-btn');
    setBusy(btn, true);
    try {
      const updated = await apiFetch(`/users/${state.userId}:topup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(amount)
      });
      state.user = updated;
      closeTopUpModal();
      await refreshAllData();
      showToast('Wallet Credited', `Added ${formatCurrency(amount)}. Balance: ${formatCurrency(updated.walletBalance)}`);
    } catch (err) {
      showToast('Top-Up Failed', err.message, true);
    } finally {
      setBusy(btn, false);
    }
  }

  // Refund policy: active orders can be refunded within 14 days (server enforces the same rule)
  const REFUND_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
  function isRefundable(order) {
    if (!order || order.status !== 1) return false;
    if (!order.purchasedAt) return true;
    return Date.now() - new Date(order.purchasedAt).getTime() <= REFUND_WINDOW_MS;
  }

  // Refund Modal (Endpoint 8)
  function openRefundModalByOrderId(orderId) {
    const orders = state.user?.orders || [];
    const order = orders.find(o => o.id === Number(orderId));
    if (!order) return;
    const allGames = state.allGames.length ? state.allGames : state.games;
    const gObj = allGames.find(item => item.id === order.gameId);
    const title = gObj ? gObj.title : `Game #${order.gameId}`;
    openRefundModal(order.id, title, Number(order.purchasedPrice));
  }

  function openRefundModal(orderId, gameTitle, price) {
    state.refundTarget = { orderId, title: gameTitle, price };
    const orderEl = document.getElementById('modal-order-id');
    const titleEl = document.getElementById('modal-game-title');
    const priceEl = document.getElementById('modal-game-price');

    if (orderEl) orderEl.textContent = `Order #${orderId}`;
    if (titleEl) titleEl.textContent = gameTitle;
    if (priceEl) priceEl.textContent = formatCurrency(price);
    openModal('refund-modal', '#refund-confirm-btn');
  }

  function closeRefundModal() {
    closeModal('refund-modal');
  }

  async function confirmRefundAction() {
    if (!state.refundTarget) return;
    const { orderId, title, price } = state.refundTarget;
    const btn = document.getElementById('refund-confirm-btn');
    setBusy(btn, true);
    try {
      await apiFetch(`/orders/${orderId}:refund`, { method: 'POST' });
      closeRefundModal();
      await refreshAllData();
      showToast('Refund Authorized', `${title} removed from library. ${formatCurrency(price)} returned to wallet.`);
    } catch (err) {
      showToast('Refund Failed', err.message, true);
    } finally {
      setBusy(btn, false);
    }
  }

  function getAllAvailableGenres() {
    const games = state.allGames.length ? state.allGames : state.games;
    const seen = new Set();
    const all = [];
    [...DEFAULT_GENRES, ...games.flatMap(g => parseGenres(g.genre)), ...state.customGenres, ...state.publishSelectedGenres].forEach(raw => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        all.push(clean);
      }
    });
    return all;
  }

  function renderPublishGenrePicker() {
    const box = document.getElementById('publish-genre-chips');
    const countEl = document.getElementById('publish-genre-count');
    if (!box) return;
    const selectedSet = new Set(state.publishSelectedGenres.map(g => g.toLowerCase()));
    const available = getAllAvailableGenres();
    box.innerHTML = available.map(g => {
      const on = selectedSet.has(g.toLowerCase());
      const cls = on
        ? 'bg-olive-dark border-neon-volt text-neon-volt'
        : 'bg-near-black border-hairline text-silver hover:border-neon-volt hover:text-pure-white';
      return `<button type="button" aria-pressed="${on}" data-pub-genre="${escapeHtml(g)}" class="pub-genre-chip px-2.5 py-1 rounded border font-code text-micro transition-colors cursor-pointer ${cls}">${on ? '✓ ' : '+ '}${escapeHtml(g)}</button>`;
    }).join('');
    box.querySelectorAll('.pub-genre-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-pub-genre') || '';
        const idx = state.publishSelectedGenres.findIndex(x => x.toLowerCase() === val.toLowerCase());
        if (idx >= 0) {
          state.publishSelectedGenres.splice(idx, 1);
        } else {
          state.publishSelectedGenres.push(val);
        }
        renderPublishGenrePicker();
        updatePublishPreview();
      });
    });
    if (countEl) {
      const n = state.publishSelectedGenres.length;
      countEl.textContent = n === 0 ? 'Select at least 1' : `${n} selected`;
      countEl.classList.toggle('text-pale-yellow', n === 0);
      countEl.classList.toggle('text-neon-volt', n > 0);
    }
  }

  function addCustomPublishGenre() {
    const input = document.getElementById('gameCustomGenreInput');
    const raw = (input?.value || '').trim().replace(/,/g, '');
    if (!raw) return;
    if (!state.customGenres.some(g => g.toLowerCase() === raw.toLowerCase())) {
      state.customGenres.push(raw);
    }
    if (!state.publishSelectedGenres.some(g => g.toLowerCase() === raw.toLowerCase())) {
      state.publishSelectedGenres.push(raw);
    }
    if (input) input.value = '';
    renderPublishGenrePicker();
    updatePublishPreview();
  }

  function updatePublishPreview() {
    const title = (document.getElementById('gameTitleInput')?.value || '').trim();
    const genre = state.publishSelectedGenres.join(' • ') || 'Select Genre';
    const priceVal = parseFloat(document.getElementById('gamePriceInput')?.value || '0');

    const prevTitle = document.getElementById('publish-preview-title');
    const prevGenre = document.getElementById('publish-preview-genre');
    const prevPrice = document.getElementById('publish-preview-price');
    const prevImg = document.getElementById('publish-preview-img');

    if (prevTitle) prevTitle.textContent = title || 'New Game Title';
    if (prevGenre) prevGenre.textContent = genre || 'RPG';
    if (prevPrice) prevPrice.textContent = !isNaN(priceVal) && priceVal > 0 ? formatCurrency(priceVal) : formatCurrency(0);
    if (prevImg) {
      delete prevImg.dataset.fallbackApplied;
      if (state.editingGameId) {
        const games = state.allGames.length ? state.allGames : state.games;
        const editingGame = games.find(g => g.id === state.editingGameId);
        prevImg.src = editingGame ? getGameArtwork(editingGame) : FALLBACK_IMAGE;
      } else {
        const coverItem = state.queuedFiles[state.queuedPrimaryIndex] || state.queuedFiles[0];
        prevImg.src = coverItem ? coverItem.previewUrl : FALLBACK_IMAGE;
      }
    }
  }

  function renderPublishQueue() {
    const grid = document.getElementById('publish-queued-grid');
    const clearBtn = document.getElementById('publish-clear-files-btn');
    const dropzone = document.getElementById('publish-dropzone');
    if (clearBtn) clearBtn.classList.toggle('hidden', state.queuedFiles.length === 0);
    if (dropzone && state.queuedFiles.length > 0) dropzone.classList.remove('border-accent-danger');
    if (!grid) return;

    if (state.queuedFiles.length === 0) {
      grid.innerHTML = '<div class="col-span-full flex items-center gap-3 p-2 rounded bg-near-black border border-deep-charcoal"><img src="assets/error-illustration.png" alt="Fallback preview" class="w-16 aspect-video object-cover rounded border border-hairline shrink-0" /><span class="font-code text-micro text-silver">No images selected yet (at least 1 required to publish).</span></div>';
      return;
    }

    grid.innerHTML = state.queuedFiles.map((item, idx) => {
      const isPrimary = idx === state.queuedPrimaryIndex;
      return `
        <div class="bg-near-black border ${isPrimary ? 'border-neon-volt' : 'border-hairline'} rounded overflow-hidden flex flex-col">
          <div class="relative w-full aspect-video bg-pure-black overflow-hidden">
            <img src="${escapeHtml(item.previewUrl)}" alt="${escapeHtml(item.file.name)}" class="absolute inset-0 w-full h-full object-cover object-center" />
            ${isPrimary ? '<span class="absolute top-1 left-1 px-1.5 py-0.5 bg-olive-dark border border-neon-volt text-neon-volt ch-overline text-micro rounded">COVER</span>' : ''}
            <button type="button" data-remove-queued="${idx}" aria-label="Remove ${escapeHtml(item.file.name)}" class="absolute top-1 right-1 w-6 h-6 rounded bg-pure-black/90 border border-hairline text-silver hover:text-pale-yellow flex items-center justify-center text-small font-code">×</button>
          </div>
          <div class="p-1.5 flex items-center justify-between gap-1">
            <span class="font-code text-micro text-silver truncate">${escapeHtml(item.file.name)}</span>
            ${isPrimary ? '' : `<button type="button" data-set-queued-primary="${idx}" class="text-micro font-code text-neon-volt hover:underline shrink-0">Cover</button>`}
          </div>
        </div>
      `;
    }).join('');
  }

  function clearQueuedPublishFiles() {
    state.queuedFiles.forEach(item => {
      try { URL.revokeObjectURL(item.previewUrl); } catch { /* ignore */ }
    });
    state.queuedFiles = [];
    state.queuedPrimaryIndex = 0;
    const input = document.getElementById('gameImagesInput');
    if (input) input.value = '';
    renderPublishQueue();
    updatePublishPreview();
  }

  function addQueuedPublishFiles(fileList) {
    const incoming = [...(fileList || [])];
    if (incoming.length === 0) return;
    const validExt = /\.(jpe?g|png|webp|gif)$/i;
    const rejected = [];
    for (const file of incoming) {
      const isImg = (file.type && file.type.startsWith('image/')) || validExt.test(file.name);
      if (!isImg || file.size <= 0 || file.size > 5 * 1024 * 1024) {
        rejected.push(file.name || 'file');
        continue;
      }
      state.queuedFiles.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    if (state.queuedPrimaryIndex >= state.queuedFiles.length) state.queuedPrimaryIndex = 0;
    if (rejected.length > 0) {
      showToast('Skipped Invalid File(s)', `${rejected.join(', ')} (only JPG/PNG/WebP/GIF up to 5 MB).`, true);
    }
    setInlineError(document.getElementById('publish-error-msg'), [], '');
    renderPublishQueue();
    updatePublishPreview();
  }

  function renderEditImagesManager(game) {
    const grid = document.getElementById('edit-db-images-grid');
    const countEl = document.getElementById('edit-db-images-count');
    const ordered = getOrderedGameImages(game);
    if (countEl) countEl.textContent = String(ordered.length);
    if (!grid) return;

    if (ordered.length === 0) {
      grid.innerHTML = `
        <div class="flex items-center gap-3 p-2.5 rounded bg-near-black border border-hairline">
          <img src="${FALLBACK_IMAGE}" alt="Empty fallback illustration" class="w-20 aspect-video object-cover rounded border border-hairline shrink-0" />
          <p class="font-code text-small text-pale-yellow">0 images in database — storefront currently displays fallback <code>error-illustration.png</code>. Click <strong>+ Upload Images</strong> above to add artwork.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${ordered.map(img => `
          <div class="bg-near-black border ${img.isPrimary ? 'border-neon-volt' : 'border-hairline'} rounded overflow-hidden flex flex-col">
            <div class="relative w-full aspect-video bg-pure-black overflow-hidden">
              <img src="${resolveImageUrl(img)}" alt="${escapeHtml(img.fileName)}" class="absolute inset-0 w-full h-full object-cover object-center" />
              ${img.isPrimary ? '<span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-olive-dark border border-neon-volt text-neon-volt ch-overline text-micro rounded">COVER</span>' : ''}
            </div>
            <div class="p-2 space-y-2">
              <div class="font-code text-micro text-silver truncate" title="${escapeHtml(img.fileName)}">#${img.id} • ${escapeHtml(img.fileName)}</div>
              <div class="grid grid-cols-3 gap-1">
                <button type="button" data-set-primary-image="${img.id}" ${img.isPrimary ? 'disabled' : ''} title="${img.isPrimary ? 'Active Cover Image' : 'Set as Cover Image'}" class="ch-btn-dark h-7 py-0 px-1.5 text-micro whitespace-nowrap inline-flex items-center justify-center ${img.isPrimary ? 'border-neon-volt text-neon-volt opacity-75 cursor-default' : 'hover:text-neon-volt'}">${img.isPrimary ? 'Active' : 'Cover'}</button>
                <button type="button" data-replace-image="${img.id}" class="ch-btn-dark h-7 py-0 px-1.5 text-micro whitespace-nowrap inline-flex items-center justify-center hover:text-neon-volt">Replace</button>
                <button type="button" data-delete-image="${img.id}" class="ch-btn-dark h-7 py-0 px-1.5 text-micro whitespace-nowrap inline-flex items-center justify-center text-silver hover:text-pale-yellow" aria-label="Delete ${escapeHtml(img.fileName)}">Delete</button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  async function uploadMoreImagesForGame(fileList) {
    if (!state.editingGameId) return;
    const files = [...(fileList || [])];
    if (files.length === 0) return;

    const fd = new FormData();
    files.forEach(f => fd.append('files', f));
    try {
      await apiFetch(`/games/${state.editingGameId}/images`, { method: 'POST', body: fd });
      await refreshAllData();
      showToast('Images Uploaded', `Inserted ${files.length} image(s) into PostgreSQL.`);
    } catch (err) {
      showToast('Upload Failed', err.message, true);
    } finally {
      const addInput = document.getElementById('editAddImagesInput');
      if (addInput) addInput.value = '';
    }
  }

  async function replaceGameImageFile(imageId, file) {
    if (!state.editingGameId || !imageId || !file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      await apiFetch(`/games/${state.editingGameId}/images/${imageId}`, { method: 'PUT', body: fd });
      await refreshAllData();
      showToast('Image Updated', `Replaced image #${imageId} in PostgreSQL.`);
    } catch (err) {
      showToast('Replace Failed', err.message, true);
    } finally {
      state.replacingImageId = null;
      const repInput = document.getElementById('editReplaceImageInput');
      if (repInput) repInput.value = '';
    }
  }

  async function setPrimaryGameImage(imageId) {
    if (!state.editingGameId || !imageId) return;
    try {
      await apiFetch(`/games/${state.editingGameId}/images/${imageId}/primary`, { method: 'PUT' });
      await refreshAllData();
      showToast('Cover Updated', 'Primary store artwork updated in database.');
    } catch (err) {
      showToast('Update Failed', err.message, true);
    }
  }

  function startEditGame(gameId) {
    const games = state.allGames.length ? state.allGames : state.games;
    const game = games.find(g => g.id === Number(gameId));
    if (!game) return;
    if (!isPublisherUser() || game.publisherId !== state.userId) {
      showToast('Access Denied', 'You can only edit games published by your own studio.', true);
      return;
    }
    state.editingGameId = game.id;

    const titleEl = document.getElementById('gameTitleInput');
    const priceEl = document.getElementById('gamePriceInput');
    const descEl = document.getElementById('gameDescriptionInput');
    const bannerEl = document.getElementById('publish-edit-banner');
    const labelEl = document.getElementById('publish-edit-label');
    const headingEl = document.getElementById('publish-form-heading');
    const submitLabel = document.querySelector('#sellerSubmitBtn span:first-child');
    const uploadSec = document.getElementById('publish-upload-section');
    const editSec = document.getElementById('edit-images-section');

    if (titleEl) titleEl.value = game.title || '';
    const parsedGenres = parseGenres(game.genre);
    state.publishSelectedGenres = parsedGenres.length ? parsedGenres : ['RPG'];
    renderPublishGenrePicker();
    if (priceEl) priceEl.value = Number(game.price || 0).toFixed(2);
    if (descEl) descEl.value = getCustomDescriptions()[String(game.title || '').toLowerCase()] || '';
    if (labelEl) labelEl.textContent = `Editing Catalog ID #${game.id} — ${game.title}`;
    if (bannerEl) {
      bannerEl.classList.remove('hidden');
      bannerEl.classList.add('flex');
    }
    if (uploadSec) uploadSec.classList.add('hidden');
    if (editSec) editSec.classList.remove('hidden');
    if (headingEl) headingEl.textContent = `Edit "${game.title}"`;
    if (submitLabel) submitLabel.textContent = 'Save Changes';

    setInlineError(document.getElementById('publish-error-msg'), [titleEl, priceEl], '');
    renderEditImagesManager(game);
    updatePublishPreview();
    renderPublisher();
    titleEl?.focus();
  }

  function cancelEditGame() {
    state.editingGameId = null;
    state.replacingImageId = null;
    const titleEl = document.getElementById('gameTitleInput');
    const priceEl = document.getElementById('gamePriceInput');
    const descEl = document.getElementById('gameDescriptionInput');
    const bannerEl = document.getElementById('publish-edit-banner');
    const headingEl = document.getElementById('publish-form-heading');
    const submitLabel = document.querySelector('#sellerSubmitBtn span:first-child');
    const uploadSec = document.getElementById('publish-upload-section');
    const editSec = document.getElementById('edit-images-section');

    if (titleEl) titleEl.value = '';
    if (priceEl) priceEl.value = '';
    if (descEl) descEl.value = '';
    const customGenreEl = document.getElementById('gameCustomGenreInput');
    if (customGenreEl) customGenreEl.value = '';
    state.publishSelectedGenres = ['RPG'];
    renderPublishGenrePicker();
    if (bannerEl) {
      bannerEl.classList.add('hidden');
      bannerEl.classList.remove('flex');
    }
    if (uploadSec) uploadSec.classList.remove('hidden');
    if (editSec) editSec.classList.add('hidden');
    if (headingEl) headingEl.textContent = 'Publish New Game';
    if (submitLabel) submitLabel.textContent = 'Publish to Storefront';
    clearQueuedPublishFiles();
    updatePublishPreview();
    renderPublisher();
  }

  function openDeleteGameModal(gameId) {
    const games = state.allGames.length ? state.allGames : state.games;
    const game = games.find(g => g.id === Number(gameId));
    if (!game) return;
    state.deleteTarget = { kind: 'game', game };
    const titleHeading = document.getElementById('delete-modal-title');
    const msgEl = document.getElementById('delete-modal-message');
    const confirmLbl = document.getElementById('delete-modal-confirm-label');
    if (titleHeading) titleHeading.textContent = 'Remove Catalog Listing';
    if (msgEl) {
      msgEl.innerHTML = `Permanently remove <strong class="text-pure-white">${escapeHtml(game.title)}</strong> and all its images from the catalog? Titles with existing customer orders are protected and cannot be deleted.`;
    }
    if (confirmLbl) confirmLbl.textContent = 'Delete Listing';
    openModal('delete-game-modal', '#delete-game-confirm-btn');
  }

  function openDeleteImageModal(gameId, imageId) {
    const games = state.allGames.length ? state.allGames : state.games;
    const game = games.find(g => g.id === Number(gameId));
    const img = (game?.gameImages || []).find(i => i.id === Number(imageId));
    if (!game || !img) return;
    state.deleteTarget = { kind: 'image', gameId: game.id, imageId: img.id, fileName: img.fileName };
    const titleHeading = document.getElementById('delete-modal-title');
    const msgEl = document.getElementById('delete-modal-message');
    const confirmLbl = document.getElementById('delete-modal-confirm-label');
    if (titleHeading) titleHeading.textContent = 'Delete Image from Database';
    if (msgEl) {
      msgEl.innerHTML = `Permanently delete <strong class="text-pure-white">${escapeHtml(img.fileName)}</strong> from PostgreSQL? If this game has 0 images left, <code>error-illustration.png</code> will be shown.`;
    }
    if (confirmLbl) confirmLbl.textContent = 'Delete Image';
    openModal('delete-game-modal', '#delete-game-confirm-btn');
  }

  function closeDeleteGameModal() {
    state.deleteTarget = null;
    closeModal('delete-game-modal');
  }

  async function confirmDeleteGameAction() {
    if (!state.deleteTarget) return;
    const target = state.deleteTarget;
    const btn = document.getElementById('delete-game-confirm-btn');
    setBusy(btn, true);
    try {
      if (target.kind === 'image') {
        await apiFetch(`/games/${target.gameId}/images/${target.imageId}`, { method: 'DELETE' });
        closeDeleteGameModal();
        await refreshAllData();
        showToast('Image Deleted', `${target.fileName} removed from PostgreSQL.`);
      } else {
        const g = target.game;
        await apiFetch(`/games/${g.id}`, { method: 'DELETE' });
        closeDeleteGameModal();
        if (state.editingGameId === g.id) cancelEditGame();
        state.cartIds = state.cartIds.filter(id => id !== g.id);
        saveCart();
        await refreshAllData();
        showToast('Listing Removed', `${g.title} removed from catalog.`);
      }
    } catch (err) {
      closeDeleteGameModal();
      showToast('Delete Failed', err.message, true);
    } finally {
      setBusy(btn, false);
    }
  }

  // Publish or Update Game (Endpoints 3 & 3b)
  async function publishGame(e) {
    if (e) e.preventDefault();
    const titleEl = document.getElementById('gameTitleInput');
    const priceEl = document.getElementById('gamePriceInput');
    const descEl = document.getElementById('gameDescriptionInput');
    const dropzoneEl = document.getElementById('publish-dropzone');
    const submitBtn = document.getElementById('sellerSubmitBtn');
    const noteEl = document.getElementById('publishNotification');
    const errEl = document.getElementById('publish-error-msg');

    if (!isPublisherUser()) {
      showToast('Publisher Required', 'Sign in with a Publisher account to publish or edit games.', true);
      return;
    }

    const title = (titleEl?.value || '').trim();
    const genre = state.publishSelectedGenres.join(', ');
    const price = parseFloat(priceEl?.value || '0');
    const publisherId = Number(state.userId);
    const isEditing = Boolean(state.editingGameId);

    const titleBad = !title;
    const genreBad = state.publishSelectedGenres.length === 0;
    const priceBad = isNaN(price) || price <= 0;
    const filesBad = !isEditing && state.queuedFiles.length === 0;

    setInlineError(errEl, titleBad ? [titleEl] : [], titleBad ? 'Game title is required.' : '');
    if (!titleBad) {
      if (genreBad) setInlineError(errEl, [], 'Select or add at least 1 genre.');
      else if (priceBad) setInlineError(errEl, [priceEl], 'Price must be greater than 0.00 THB.');
      else if (filesBad) setInlineError(errEl, [], 'Upload at least 1 game image before publishing.');
    } else if (priceBad) {
      priceEl?.classList.add('border-accent-danger');
      priceEl?.setAttribute('aria-invalid', 'true');
    } else {
      priceEl?.classList.remove('border-accent-danger');
      priceEl?.removeAttribute('aria-invalid');
    }
    if (dropzoneEl) dropzoneEl.classList.toggle('border-accent-danger', filesBad);

    if (titleBad || genreBad || priceBad || filesBad) {
      const msg = titleBad
        ? 'Game title is required.'
        : (genreBad ? 'Please select or add at least 1 genre.' : (priceBad ? 'Price must be greater than 0.' : 'Please upload at least 1 game image.'));
      showToast('Validation Error', msg, true);
      if (titleBad) titleEl?.focus();
      else if (genreBad) document.getElementById('gameCustomGenreInput')?.focus();
      else if (priceBad) priceEl?.focus();
      else document.getElementById('publish-select-files-label')?.focus();
      return;
    }
    setInlineError(errEl, [titleEl, priceEl], '');

    setBusy(submitBtn, true);

    try {
      let saved;
      if (isEditing) {
        saved = await apiFetch(`/games/${state.editingGameId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, genre, price })
        });
      } else {
        const fd = new FormData();
        fd.append('title', title);
        fd.append('genre', genre);
        fd.append('price', String(price));
        fd.append('publisherId', String(publisherId));
        fd.append('primaryIndex', String(state.queuedPrimaryIndex || 0));
        state.queuedFiles.forEach(item => fd.append('files', item.file));
        saved = await apiFetch('/games', { method: 'POST', body: fd });
      }

      const rawDesc = (descEl?.value || '').trim();
      if (rawDesc) saveCustomDescription(saved.title, rawDesc);

      cancelEditGame();
      if (noteEl) {
        noteEl.classList.remove('hidden');
        setTimeout(() => noteEl.classList.add('hidden'), 3500);
      }

      state.allGames = await apiFetch('/games');
      await loadGames(state.activeGenre, state.searchQuery);
      state.flashGameId = saved.id;
      renderAll();
      setTimeout(() => { state.flashGameId = null; renderPublisher(); }, 2000);
      showToast(isEditing ? 'Listing Updated' : 'Game Published', `${saved.title} (${saved.genre}) saved at ${formatCurrency(saved.price)}.`);
    } catch (err) {
      showToast('Save Failed', err.message, true);
    } finally {
      setBusy(submitBtn, false);
      if (!state.editingGameId) {
        const submitLabel = submitBtn?.querySelector('span:first-child');
        if (submitLabel) submitLabel.textContent = 'Publish to Storefront';
      }
    }
  }

  // View Switching & Filters
  function updateDocumentTitle(viewName) {
    const titles = {
      store: 'RachaPRO // Digital Game Store',
      detail: state.detailGame ? `${state.detailGame.title} // RachaPRO` : 'Game Detail // RachaPRO',
      cart: 'Shopping Cart // RachaPRO',
      library: 'My Library // RachaPRO',
      publisher: 'Publisher Console // RachaPRO'
    };
    document.title = titles[viewName] || titles.store;
  }

  function switchView(viewName, options = {}) {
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

  async function applyGenreFilter(genre, { toggle = false } = {}) {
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
    syncGenreControls();

    try {
      await loadGames(state.activeGenre, state.searchQuery);
      renderStore();
    } catch (err) {
      showToast('Filter Failed', err.message, true);
    }
  }

  function syncSearchClearBtn() {
    const navSearch = document.getElementById('nav-search-input');
    const clearBtn = document.getElementById('nav-search-clear-btn');
    if (clearBtn && navSearch) {
      clearBtn.classList.toggle('hidden', !navSearch.value.trim());
    }
  }

  function clearStoreFilters() {
    state.activeGenre = '';
    state.searchQuery = '';
    state.subFilterMode = 'all';
    state.sortBy = 'featured';
    const navSearch = document.getElementById('nav-search-input');
    if (navSearch) navSearch.value = '';
    syncSearchClearBtn();
    closeMegaMenus();
    applyGenreFilter('');
  }

  function setHeroIndex(idx) {
    const allGames = state.allGames.length ? state.allGames : state.games;
    if (allGames.length === 0) return;
    state.heroIndex = ((idx % allGames.length) + allGames.length) % allGames.length;
    renderStore();
  }

  async function applyHashNavigation() {
    const hash = window.location.hash.replace('#', '');
    if (hash.startsWith('detail-')) {
      const id = Number(hash.slice('detail-'.length));
      if (!isNaN(id) && id > 0) {
        await openGameDetail(id, { skipHash: true, moveFocus: false });
        return;
      }
    }
    if (['store', 'library', 'cart', 'publisher'].includes(hash)) {
      switchView(hash, { skipHash: true });
    } else if (!hash) {
      switchView('store', { skipHash: true });
    }
  }

  function bindEvents() {
    // Adaptive shortcut badge (⌘K on Apple devices, Ctrl+K elsewhere)
    const kbdBtn = document.getElementById('nav-search-kbd');
    if (kbdBtn) {
      const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
      kbdBtn.textContent = isMac ? '⌘K' : 'Ctrl+K';
    }

    // Global image error fallback (capture phase since img error doesn't bubble)
    document.addEventListener('error', e => {
      const target = e.target;
      if (target && target.tagName === 'IMG' && !target.dataset.fallbackApplied) {
        target.dataset.fallbackApplied = '1';
        target.src = FALLBACK_IMAGE;
      }
    }, true);

    // Unified delegated click handler (CSP-friendly, zero inline onclick)
    document.addEventListener('click', e => {
      const navEl = e.target.closest('[data-nav-view]');
      if (navEl) {
        if (navEl.tagName === 'A') e.preventDefault();
        switchView(navEl.getAttribute('data-nav-view'), { moveFocus: true });
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const action = actionEl.getAttribute('data-action');
        if (action === 'clear-filters') clearStoreFilters();
        else if (action === 'clear-library-search') {
          const el = document.getElementById('library-search');
          if (el) { el.value = ''; el.dispatchEvent(new Event('input')); el.focus(); }
        } else if (action === 'clear-catalog-filter') {
          const el = document.getElementById('catalogFilterInput');
          if (el) { el.value = ''; el.dispatchEvent(new Event('input')); el.focus(); }
        } else if (action === 'retry-detail' && state.lastDetailId) {
          openGameDetail(state.lastDetailId);
        } else if (action === 'close-topup') closeTopUpModal();
        else if (action === 'close-refund') closeRefundModal();
        else if (action === 'close-checkout') closeCheckoutModal();
        else if (action === 'close-delete-game') closeDeleteGameModal();
        else if (action === 'close-auth') closeAuthModal();
        else if (action === 'close-rename-account') closeRenameModal();
        else if (action === 'retry-connection') retryConnection();
        return;
      }

      const openAuthEl = e.target.closest('[data-open-auth]');
      if (openAuthEl) {
        openAuthModal(openAuthEl.getAttribute('data-open-auth') || 'login');
        return;
      }

      const demoSwitchEl = e.target.closest('[data-demo-user]');
      if (demoSwitchEl) {
        switchDemoUser(Number(demoSwitchEl.getAttribute('data-demo-user')));
        return;
      }

      const megaTrigEl = e.target.closest('[data-mega-trigger]');
      if (megaTrigEl) {
        openMegaMenu(megaTrigEl.getAttribute('data-mega-trigger'));
        return;
      }

      const megaActEl = e.target.closest('[data-mega-act]');
      if (megaActEl) {
        handleMegaAction(megaActEl.getAttribute('data-mega-act'), megaActEl.getAttribute('data-mega-val') || '');
        return;
      }

      const editGameEl = e.target.closest('[data-edit-game]');
      if (editGameEl) {
        startEditGame(Number(editGameEl.getAttribute('data-edit-game')));
        return;
      }

      const deleteGameEl = e.target.closest('[data-delete-game]');
      if (deleteGameEl) {
        openDeleteGameModal(Number(deleteGameEl.getAttribute('data-delete-game')));
        return;
      }

      const removeQueuedEl = e.target.closest('[data-remove-queued]');
      if (removeQueuedEl) {
        const idx = Number(removeQueuedEl.getAttribute('data-remove-queued'));
        const removed = state.queuedFiles.splice(idx, 1)[0];
        if (removed) {
          try { URL.revokeObjectURL(removed.previewUrl); } catch { /* ignore */ }
        }
        if (state.queuedPrimaryIndex >= state.queuedFiles.length) state.queuedPrimaryIndex = 0;
        else if (idx < state.queuedPrimaryIndex) state.queuedPrimaryIndex--;
        renderPublishQueue();
        updatePublishPreview();
        return;
      }

      const setQueuedPrimaryEl = e.target.closest('[data-set-queued-primary]');
      if (setQueuedPrimaryEl) {
        state.queuedPrimaryIndex = Number(setQueuedPrimaryEl.getAttribute('data-set-queued-primary')) || 0;
        renderPublishQueue();
        updatePublishPreview();
        return;
      }

      const setPrimaryImgEl = e.target.closest('[data-set-primary-image]');
      if (setPrimaryImgEl) {
        setPrimaryGameImage(Number(setPrimaryImgEl.getAttribute('data-set-primary-image')));
        return;
      }

      const replaceImgEl = e.target.closest('[data-replace-image]');
      if (replaceImgEl) {
        state.replacingImageId = Number(replaceImgEl.getAttribute('data-replace-image'));
        document.getElementById('editReplaceImageInput')?.click();
        return;
      }

      const deleteImgEl = e.target.closest('[data-delete-image]');
      if (deleteImgEl && state.editingGameId) {
        openDeleteImageModal(state.editingGameId, Number(deleteImgEl.getAttribute('data-delete-image')));
        return;
      }

      const heroIdxEl = e.target.closest('[data-hero-index]');
      if (heroIdxEl) {
        setHeroIndex(Number(heroIdxEl.getAttribute('data-hero-index')));
        return;
      }

      const addCartEl = e.target.closest('[data-add-cart]');
      if (addCartEl) {
        addToCart(Number(addCartEl.getAttribute('data-add-cart')), false);
        return;
      }

      const buyNowEl = e.target.closest('[data-buy-now]');
      if (buyNowEl) {
        addToCart(Number(buyNowEl.getAttribute('data-buy-now')), true);
        return;
      }

      const openLibEl = e.target.closest('[data-open-library]');
      if (openLibEl) {
        openLibraryGame(Number(openLibEl.getAttribute('data-open-library')));
        return;
      }

      const removeCartEl = e.target.closest('[data-remove-cart]');
      if (removeCartEl) {
        removeFromCart(Number(removeCartEl.getAttribute('data-remove-cart')));
        return;
      }

      const refundOrderEl = e.target.closest('[data-refund-order]');
      if (refundOrderEl) {
        openRefundModalByOrderId(Number(refundOrderEl.getAttribute('data-refund-order')));
        return;
      }

      const thumbEl = e.target.closest('[data-select-thumb]');
      if (thumbEl) {
        selectDetailThumb(thumbEl, thumbEl.getAttribute('data-select-thumb'));
        return;
      }

      const detailEl = e.target.closest('[data-game-detail]');
      if (detailEl) {
        openGameDetail(Number(detailEl.getAttribute('data-game-detail')));
      }
    });

    document.getElementById('nav-cart-btn')?.addEventListener('click', () => switchView('cart', { moveFocus: true }));
    document.getElementById('nav-topup-btn')?.addEventListener('click', openTopUpModal);
    document.getElementById('cart-topup-btn')?.addEventListener('click', openTopUpModal);
    document.getElementById('open-rename-account-btn')?.addEventListener('click', openRenameModal);
    document.getElementById('publisher-rename-btn')?.addEventListener('click', openRenameModal);
    document.getElementById('renameAccountForm')?.addEventListener('submit', submitRenameAccount);
    document.getElementById('topup-confirm-btn')?.addEventListener('click', submitTopUp);
    document.getElementById('refund-confirm-btn')?.addEventListener('click', confirmRefundAction);
    document.getElementById('checkout-confirm-btn')?.addEventListener('click', checkoutCart);
    document.getElementById('delete-game-confirm-btn')?.addEventListener('click', confirmDeleteGameAction);
    document.getElementById('publish-cancel-edit-btn')?.addEventListener('click', cancelEditGame);
    document.getElementById('cart-clear-btn')?.addEventListener('click', clearCart);
    document.getElementById('cart-checkout-btn')?.addEventListener('click', openCheckoutModal);

    document.querySelectorAll('.topup-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById('topup-amount-input');
        if (input) input.value = btn.getAttribute('data-amount') || '500.00';
        setInlineError(document.getElementById('topup-error-msg'), [input], '');
      });
    });

    document.getElementById('nav-account-btn')?.addEventListener('click', e => {
      e.stopPropagation();
      const menu = document.getElementById('nav-account-menu');
      const open = menu?.classList.toggle('hidden') === false;
      document.getElementById('nav-account-btn')?.setAttribute('aria-expanded', String(open));
      closeMegaMenus();
    });
    document.getElementById('nav-signin-btn')?.addEventListener('click', () => openAuthModal('login'));
    document.getElementById('nav-register-btn')?.addEventListener('click', () => openAuthModal('register'));
    document.getElementById('nav-signout-btn')?.addEventListener('click', signOutUser);
    document.getElementById('mobile-signout-btn')?.addEventListener('click', () => {
      document.getElementById('mobile-nav-drawer')?.classList.add('hidden');
      signOutUser();
    });

    // Auth Modal Forms & Controls
    document.getElementById('authLoginForm')?.addEventListener('submit', submitLogin);
    document.getElementById('authRegisterForm')?.addEventListener('submit', submitRegister);
    document.getElementById('authResetForm')?.addEventListener('submit', submitResetPassword);
    document.getElementById('auth-goto-register-btn')?.addEventListener('click', () => switchAuthTab('register'));
    document.getElementById('auth-goto-login-btn')?.addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('auth-goto-reset-btn')?.addEventListener('click', () => switchAuthTab('reset'));
    document.getElementById('auth-reset-back-btn')?.addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('auth-demo-fill-btn')?.addEventListener('click', () => selectDemoPreset(state.selectedDemoName, true));
    document.querySelectorAll('.auth-demo-preset').forEach(btn => {
      btn.addEventListener('click', () => selectDemoPreset(btn.getAttribute('data-demo-name') || 'gamer_john', true));
    });
    document.getElementById('reg-password')?.addEventListener('input', updateRegPasswordStrength);
    document.querySelectorAll('.reg-role-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-reg-role') || 'customer';
        const roleInput = document.getElementById('reg-role');
        if (roleInput) roleInput.value = chosen;
        document.querySelectorAll('.reg-role-btn').forEach(b => {
          const active = b.getAttribute('data-reg-role') === chosen;
          b.setAttribute('aria-pressed', String(active));
          b.classList.toggle('border-neon-volt', active);
          b.classList.toggle('text-neon-volt', active);
        });
      });
    });
    document.getElementById('auth-privacy-toggle')?.addEventListener('click', () => {
      document.getElementById('auth-privacy-box')?.classList.toggle('hidden');
    });
    document.querySelectorAll('.toggle-eye-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.getAttribute('data-eye-target') || '');
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        const ic = btn.querySelector('.material-symbols-outlined');
        if (ic) ic.textContent = show ? 'visibility_off' : 'visibility';
      });
    });

    // Click outside closes open Steam Mega Dropdowns or Account Menu cleanly
    document.addEventListener('click', e => {
      if (state.activeMegaMenu && !e.target.closest('#store-subnav-bar')) {
        closeMegaMenus();
      }
      if (!e.target.closest('#nav-account-wrap')) {
        closeAccountMenu();
      }
    });

    document.querySelectorAll('#filter-container .filter-btn').forEach(btn => {
      btn.addEventListener('click', () => applyGenreFilter(btn.getAttribute('data-category') || '', { toggle: true }));
    });

    document.getElementById('sidebar-genre-list')?.addEventListener('click', e => {
      const btn = e.target.closest('.sidebar-quick-filter');
      if (btn) applyGenreFilter(btn.getAttribute('data-genre') || '', { toggle: true });
    });

    document.querySelectorAll('.tag-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => applyGenreFilter(btn.getAttribute('data-genre') || '', { toggle: true }));
    });

    let searchTimer = null;
    const navSearch = document.getElementById('nav-search-input');
    const navSearchClear = document.getElementById('nav-search-clear-btn');

    const runUnifiedSearch = async (val, forceStoreView = false) => {
      state.searchQuery = val;
      if (forceStoreView && state.activeView !== 'store') {
        switchView('store');
      }
      try {
        await loadGames(state.activeGenre, state.searchQuery);
        renderStore();
      } catch (err) {
        showToast('Search Failed', err.message, true);
      }
    };

    // Steam-style live suggestion dropdown (client-side match on the loaded catalog, max 5 rows)
    const suggestBox = document.getElementById('nav-search-suggest');
    const suggestList = document.getElementById('nav-search-suggest-list');
    const suggestEmpty = document.getElementById('nav-search-suggest-empty');
    const suggestAllBtn = document.getElementById('nav-search-suggest-all');
    const suggestAllLabel = document.getElementById('nav-search-suggest-all-label');
    let suggestItems = [];
    let suggestActive = -1;

    const isSuggestOpen = () => Boolean(suggestBox && !suggestBox.classList.contains('hidden'));

    const closeSuggest = () => {
      if (!suggestBox) return;
      suggestBox.classList.add('hidden');
      if (suggestList) suggestList.innerHTML = '';
      suggestItems = [];
      suggestActive = -1;
      navSearch?.setAttribute('aria-expanded', 'false');
      navSearch?.removeAttribute('aria-activedescendant');
    };

    const highlightMatch = (title, q) => {
      const text = String(title || '');
      const idx = text.toLowerCase().indexOf(q.toLowerCase());
      if (!q || idx < 0) return escapeHtml(text);
      return escapeHtml(text.slice(0, idx))
        + `<mark class="bg-transparent text-neon-volt">${escapeHtml(text.slice(idx, idx + q.length))}</mark>`
        + escapeHtml(text.slice(idx + q.length));
    };

    const renderSuggest = (raw) => {
      if (!suggestBox || !suggestList) return;
      const q = String(raw || '').trim();
      if (!q) { closeSuggest(); return; }

      const ql = q.toLowerCase();
      const pool = state.allGames.length ? state.allGames : state.games;
      suggestItems = pool
        .filter(g => String(g.title || '').toLowerCase().includes(ql))
        .sort((a, b) => {
          const aStart = String(a.title).toLowerCase().startsWith(ql) ? 0 : 1;
          const bStart = String(b.title).toLowerCase().startsWith(ql) ? 0 : 1;
          return aStart - bStart || String(a.title).localeCompare(String(b.title));
        })
        .slice(0, 5);
      suggestActive = -1;
      navSearch?.removeAttribute('aria-activedescendant');

      const ownedIds = new Set(state.userGames.map(ug => ug.gameId));
      suggestList.innerHTML = suggestItems.map((g, i) => `
        <li role="option" id="nav-suggest-opt-${i}" aria-selected="false" data-suggest-index="${i}" class="flex items-center gap-3 p-1.5 rounded bg-pure-black border border-transparent hover:bg-hover-gray aria-selected:bg-hover-gray aria-selected:border-neon-volt cursor-pointer transition-colors">
          <span class="relative w-24 sm:w-28 aspect-video rounded overflow-hidden bg-near-black border border-deep-charcoal shrink-0">
            <img class="absolute inset-0 w-full h-full object-cover object-center" loading="lazy" decoding="async" src="${getGameArtwork(g)}" alt="" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-inter font-semibold text-body-sm text-pure-white truncate">${highlightMatch(g.title, q)}</span>
            <span class="flex items-center gap-2 mt-1">
              ${ownedIds.has(g.id)
                ? '<span class="px-1.5 py-0.5 bg-forest-green border border-dark-forest text-pure-white ch-overline text-micro rounded">OWNED</span>'
                : `<span class="font-code text-small font-bold text-pure-white">${formatCurrency(g.price)}</span>`}
              <span class="ch-overline text-micro text-silver truncate">${escapeHtml(g.genre)}</span>
            </span>
          </span>
        </li>
      `).join('');

      suggestList.classList.toggle('hidden', suggestItems.length === 0);
      if (suggestEmpty) {
        suggestEmpty.textContent = suggestItems.length ? '' : `No titles match "${q}"`;
        suggestEmpty.classList.toggle('hidden', suggestItems.length > 0);
      }
      if (suggestAllLabel) suggestAllLabel.textContent = `See all results for "${q}"`;

      suggestBox.classList.remove('hidden');
      navSearch?.setAttribute('aria-expanded', 'true');
    };

    const setSuggestActive = (i) => {
      const opts = suggestList ? [...suggestList.querySelectorAll('[data-suggest-index]')] : [];
      if (opts.length === 0) return;
      suggestActive = (i + opts.length) % opts.length;
      opts.forEach((el, idx) => el.setAttribute('aria-selected', String(idx === suggestActive)));
      navSearch?.setAttribute('aria-activedescendant', opts[suggestActive].id);
      opts[suggestActive].scrollIntoView({ block: 'nearest' });
    };

    const pickSuggest = (i) => {
      const g = suggestItems[i];
      if (!g) return;
      closeSuggest();
      navSearch?.blur();
      openGameDetail(g.id);
    };

    // Keep focus in the input while clicking inside the dropdown so blur doesn't close it first
    suggestBox?.addEventListener('mousedown', e => e.preventDefault());
    suggestList?.addEventListener('click', e => {
      const opt = e.target.closest('[data-suggest-index]');
      if (opt) pickSuggest(Number(opt.getAttribute('data-suggest-index')));
    });
    suggestList?.addEventListener('mousemove', e => {
      const opt = e.target.closest('[data-suggest-index]');
      if (opt && Number(opt.getAttribute('data-suggest-index')) !== suggestActive) {
        setSuggestActive(Number(opt.getAttribute('data-suggest-index')));
      }
    });
    suggestAllBtn?.addEventListener('click', () => {
      closeSuggest();
      clearTimeout(searchTimer);
      runUnifiedSearch(navSearch?.value || '', true);
      document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    navSearch?.addEventListener('focus', () => {
      if ((navSearch.value || '').trim()) renderSuggest(navSearch.value);
    });
    navSearch?.addEventListener('blur', closeSuggest);

    navSearch?.addEventListener('input', e => {
      const val = e.target.value;
      syncSearchClearBtn();
      renderSuggest(val);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        if (state.activeView === 'store' || val.trim().length > 0) {
          runUnifiedSearch(val, val.trim().length > 0);
        }
      }, 200);
    });

    navSearch?.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!isSuggestOpen()) renderSuggest(navSearch.value);
        if (!suggestItems.length) return;
        e.preventDefault();
        setSuggestActive(e.key === 'ArrowDown' ? suggestActive + 1 : (suggestActive < 0 ? suggestItems.length - 1 : suggestActive - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (isSuggestOpen() && suggestActive >= 0) {
          pickSuggest(suggestActive);
          return;
        }
        closeSuggest();
        clearTimeout(searchTimer);
        runUnifiedSearch(navSearch.value, true);
      } else if (e.key === 'Escape' && isSuggestOpen()) {
        // First Esc only closes the dropdown; a second Esc lets the native search field clear itself
        e.preventDefault();
        e.stopPropagation();
        closeSuggest();
      }
    });

    navSearchClear?.addEventListener('click', () => {
      if (!navSearch) return;
      navSearch.value = '';
      syncSearchClearBtn();
      closeSuggest();
      clearTimeout(searchTimer);
      runUnifiedSearch('', false);
      navSearch.focus();
    });

    document.getElementById('nav-search-kbd')?.addEventListener('click', () => navSearch?.focus());

    document.getElementById('topup-amount-input')?.addEventListener('input', () => {
      setInlineError(document.getElementById('topup-error-msg'), [document.getElementById('topup-amount-input')], '');
    });
    ['gameTitleInput', 'gamePriceInput'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', () => {
        setInlineError(document.getElementById('publish-error-msg'), [document.getElementById('gameTitleInput'), document.getElementById('gamePriceInput')], '');
      });
    });

    document.getElementById('store-sort-select')?.addEventListener('change', e => {
      state.sortBy = e.target.value;
      renderStore();
    });

    document.getElementById('hero-prev-btn')?.addEventListener('click', () => setHeroIndex(state.heroIndex - 1));
    document.getElementById('hero-next-btn')?.addEventListener('click', () => setHeroIndex(state.heroIndex + 1));

    const heroMiniThumbs = document.getElementById('hero-mini-thumbs');
    if (heroMiniThumbs) {
      const previewHeroImg = src => {
        const heroImg = document.getElementById('hero-spotlight-img');
        if (!heroImg || !src) return;
        delete heroImg.dataset.fallbackApplied;
        heroImg.src = src;
      };
      const restoreHeroImg = () => {
        const defaultSrc = heroMiniThumbs.dataset.defaultSrc;
        if (defaultSrc) previewHeroImg(defaultSrc);
      };
      heroMiniThumbs.addEventListener('mouseover', e => {
        const btn = e.target.closest('[data-hero-preview]');
        if (btn) previewHeroImg(btn.getAttribute('data-hero-preview'));
      });
      heroMiniThumbs.addEventListener('focusin', e => {
        const btn = e.target.closest('[data-hero-preview]');
        if (btn) previewHeroImg(btn.getAttribute('data-hero-preview'));
      });
      heroMiniThumbs.addEventListener('mouseleave', restoreHeroImg);
      heroMiniThumbs.addEventListener('focusout', e => {
        if (!heroMiniThumbs.contains(e.relatedTarget)) restoreHeroImg();
      });
      heroMiniThumbs.addEventListener('click', e => {
        const btn = e.target.closest('[data-hero-preview]');
        if (!btn) return;
        const src = btn.getAttribute('data-hero-preview');
        if (!src) return;
        heroMiniThumbs.dataset.defaultSrc = src;
        previewHeroImg(src);
        heroMiniThumbs.querySelectorAll('[data-hero-preview]').forEach(el => {
          const active = el === btn;
          el.classList.toggle('border-neon-volt', active);
          el.classList.toggle('border-hairline', !active);
        });
      });
    }

    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileDrawer = document.getElementById('mobile-nav-drawer');
    mobileMenuBtn?.addEventListener('click', () => {
      if (!mobileDrawer) return;
      const open = mobileDrawer.classList.toggle('hidden') === false;
      mobileMenuBtn.setAttribute('aria-expanded', String(open));
    });

    const wireClearableSearch = (inputId, clearBtnId, onChange) => {
      const inputEl = document.getElementById(inputId);
      const clearEl = document.getElementById(clearBtnId);
      const syncClear = () => clearEl?.classList.toggle('hidden', !(inputEl?.value || '').trim());
      inputEl?.addEventListener('input', () => { syncClear(); onChange(); });
      clearEl?.addEventListener('click', () => {
        if (!inputEl) return;
        inputEl.value = '';
        syncClear();
        onChange();
        inputEl.focus();
      });
      syncClear();
    };

    wireClearableSearch('library-search', 'library-search-clear-btn', renderLibrary);
    document.getElementById('library-sort')?.addEventListener('change', renderLibrary);

    document.getElementById('gamePublishForm')?.addEventListener('submit', publishGame);
    document.getElementById('gameImagesInput')?.addEventListener('change', e => addQueuedPublishFiles(e.target.files));
    const dropzone = document.getElementById('publish-dropzone');
    dropzone?.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('border-neon-volt'); });
    dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('border-neon-volt'));
    dropzone?.addEventListener('drop', e => {
      e.preventDefault();
      dropzone.classList.remove('border-neon-volt');
      if (e.dataTransfer?.files?.length) addQueuedPublishFiles(e.dataTransfer.files);
    });
    document.getElementById('publish-clear-files-btn')?.addEventListener('click', clearQueuedPublishFiles);
    document.getElementById('editAddImagesInput')?.addEventListener('change', e => uploadMoreImagesForGame(e.target.files));
    document.getElementById('editReplaceImageInput')?.addEventListener('change', e => {
      const f = e.target.files?.[0];
      if (f && state.replacingImageId) replaceGameImageFile(state.replacingImageId, f);
    });
    document.getElementById('addCustomGenreBtn')?.addEventListener('click', addCustomPublishGenre);
    document.getElementById('gameCustomGenreInput')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); addCustomPublishGenre(); }
    });
    ['gameTitleInput', 'gamePriceInput'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', updatePublishPreview);
      document.getElementById(id)?.addEventListener('change', updatePublishPreview);
    });
    renderPublishGenrePicker();
    renderPublishQueue();
    updatePublishPreview();
    wireClearableSearch('catalogFilterInput', 'catalog-filter-clear-btn', renderPublisher);

    window.addEventListener('hashchange', applyHashNavigation);

    // §4.12: backdrop click closes modals
    ['topup-modal', 'refund-modal', 'checkout-modal', 'delete-game-modal', 'auth-modal'].forEach(id => {
      document.getElementById(id)?.addEventListener('mousedown', e => {
        if (e.target === e.currentTarget) closeModal(id);
      });
    });

    // §8 keyboard: Ctrl/⌘+K focuses unified search, Esc closes modals/menus/drawer, Tab stays inside an open modal
    document.addEventListener('keydown', e => {
      const openId = openModalId();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        closeMegaMenus();
        closeAccountMenu();
        if (state.activeView !== 'store') switchView('store');
        navSearch?.focus();
        navSearch?.select();
        return;
      }
      if (!openId) {
        if (e.key === 'Escape') {
          if (state.activeMegaMenu) {
            closeMegaMenus();
            return;
          }
          closeAccountMenu();
          if (mobileDrawer && !mobileDrawer.classList.contains('hidden')) {
            mobileDrawer.classList.add('hidden');
            mobileMenuBtn?.setAttribute('aria-expanded', 'false');
            mobileMenuBtn?.focus();
          }
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal(openId);
      } else if (e.key === 'Tab') {
        const items = focusablesIn(document.getElementById(openId));
        if (items.length === 0) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    document.getElementById('topup-amount-input')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); submitTopUp(); }
    });
  }

  window.RachaPROApp = {
    switchView,
    addToCart,
    removeFromCart,
    openGameDetail,
    selectDetailThumb,
    openLibraryGame,
    openTopUpModal,
    closeTopUpModal,
    openRefundModal,
    openRefundModalByOrderId,
    closeRefundModal,
    confirmRefundAction,
    clearStoreFilters,
    setHeroIndex,
    retryConnection
  };

  async function retryConnection() {
    setApiStatusBadge(false, 'retrying');
    renderCatalogSkeleton();
    await detectApiBase();
    await refreshAllData();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    bindEvents();
    renderCatalogSkeleton();
    await detectApiBase();
    await refreshAllData();
    await applyHashNavigation();
  });
})();
