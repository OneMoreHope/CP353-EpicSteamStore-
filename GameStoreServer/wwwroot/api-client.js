(function () {
  'use strict';

  let resolvedBaseUrl = '';

  const GAME_ARTWORKS = {
    'cyberpunk': 'https://lh3.googleusercontent.com/aida-public/AB6AXuDLgKq-KjGhQgIvtb8jczkmwZHd_mjRkXXGx8Ao0-hz4vqI07xDO7arZmac46E1qX3w-bcdZE_CaSWccHYKUCc2QD54SPhBGJV2X_FkUuwhPxDtFId_j_bUElIQLbfkTgAq4y1VlcEuX_wNGf6iEXxNzv3Q1BbAr-wyIxfnGpodwWZM9WUi5-2ldGkU3hRrIK4GagMbw9Ae4KikIJE4pi8cFbLmgCl-99OCVIInGkD9',
    'witcher': 'https://lh3.googleusercontent.com/aida-public/AB6AXuBOXc6J0dGoy8buHHo0bcuFrqy0hwgU-9iNtDaHoKnQ-fHPOelnCViVmWSRzqXxdggaPFNgth4Q7ATUmBghJuOHubI7ifindithH7PtcoLAzKLrwvGfUaHhRpPfHwg006OHy-BdjP6Rb-myxKBgvHGXLrTSXDAEe5yzDvmrA3fOTN4lUNBXGoGdnvQ0EdZXvFPvG97Ik7edGjgBYCWXl2P0QARjef02YPqD2JHiwbCC',
    'monster': 'https://lh3.googleusercontent.com/aida-public/AB6AXuDD1p0PhPFMcjnnnQosuh-_1QUjsgTW_wKvAqSC9-A7wFBDtgAU99KSAzjv7bl3hHyI79s2VgHTpskq8s7-epYSyXiF4vFCeeC6N3MXFas1oxpIc6Igl2JXveDrFKDe_cQSNn4PhG2OkOyjMeEpmCd5TKIOrDAfci3zlrZWX3JDf9ZJ1LzRfG-HjOcWGAA-QRQLgwGnkGexRAns0HgE0pkI-0dJoopUUbmfjMX0UO-U',
    'resident': 'https://lh3.googleusercontent.com/aida-public/AB6AXuCoveWlQlPbbw2IIk3fJusn-awOzkmmHD2eC8xaWDSfg2kM2Qh4CW40Z4ck6pS4hJaItTkAZzKojJnhYwZkamWpsq6Z1Ro6QRBRUimPjLCsQYu8omrI6nFZ-3exeivIbvnsizzWAr5zgg3jy0pdIb-5msKfLDh5-eOXyLyUlPb5UqOnmb98ygDu0rTwMefAWuSndxuinJaK-xpSnG8usxfIaxrJT_mQ0cgLxd1x50_n',
    'rpg': 'https://lh3.googleusercontent.com/aida-public/AB6AXuClIlvvHtkKIWcYtkMtbcy_qrdKmW-9Yh_iBWwZPDRCaAvbxl1Gg35Pc9M_bbFeKQk2UfeOjKtjoFuSVXlC5mhKuVPt7Tp_IugKhSSylJxirjsgRgKe_Q8K40BcUdKF_3XgeIC5uk6yGa4LUDVIK6xE_i27nQc44xJ2iGoAm4-j6diVdgcsjQVsgyTCO0eN9XIUw1cIdVHsUZR7rZqUpvLt0atsUwbLp5J1dtA8BYYi',
    'action': 'https://lh3.googleusercontent.com/aida-public/AB6AXuA3nVfwsYN56GYjbn_T6K8_tUsULr-CjR0F57I76y21rI-QhYCkt9U7_b4bba8_rX6VFOPrJBRr33rBgVUJYhVzlZx8JFR_a11OKVOFzI1S09Kn0H2TCeex095JrZFXea0MbW60_RuIOcqsDMvELAh-RboLUctch5yzuHqPI9thgvL6WKi4tfNgsDDvzamIfwNJ36WKndEqsZ4bf8HCOieqy8NvI5VdOiMCxPq3rkuN',
    'horror': 'https://lh3.googleusercontent.com/aida-public/AB6AXuDUDYToUchFrFC6zblCDWu_Vsf5lCXi1Io0KLq--IrkMTEK1aVBLxv--fR5p53TY6ySYc0CoM0ipYuaMMf-TNdPuQ8XKUPdPrVF5pM7i0GGqUGW9t9NteczMV1IAV1L_zKDMGiTP9b-Uuy-5xcHhmIqHWMCo97rl_p9VXeDPe0m7EWbMiBTOpFEuVzrQ0C4FMs4PW5K0GBJ7Ts-U8XF__lbLRaZfnJDMrozZyg8Y0S5',
    'sci-fi': 'https://lh3.googleusercontent.com/aida-public/AB6AXuAH2Vjgozvn9shbirPxFoceup_40y32azgzZTl_zkFkQQmsfLr7AOMwIKXtxjC2wDKn8MRSzNwbfmAhnccBnzQCFu21CYgKwitCPUkOczErWsEHVfKYxi1GcESvVGwlGLL3IluvIXjD68fKVJlTJMRUEYXbYMke_II3fAQRLMG5x1X1yxjqKA6TBgv6l99AgHVILSBFgThdPdkunzwixHyNc3vw-iOm_qQF7s_18lJI',
    'strategy': 'https://lh3.googleusercontent.com/aida-public/AB6AXuD_SKzNkjqOAKkE5umYZ5fAGe7uSJpr58lYrlHmHuEJ-DPXswiEUmLt55PZsZ71SbFqID21CPynRLrSK874tXAdIJPzZnOW-zG-ZOru9JA-zKDn0d-dUwUdd0sFwVb-87zKOlwPqhRZlsLEhtQJui0gp9FtDFxiG6HkmwaCvk8oENQlwRIVDgg0cx8uIOrwJDhtkXvhoPGjqAtkqSD6E5wig0RCx0Ww2plUwnEsOWuD',
    'sports': 'https://lh3.googleusercontent.com/aida-public/AB6AXuCVNm8Uk7nWq2a_jFKzSSePaTlL_Zjvb4REzSg_1HY4RUiwXd9W7OUuTpuYKcSqsTrzpzAarRgzmZ0cwGBSyxYVgAiS9jU432pJiGO0B68P0gWCOgLsNx09iAIauGSaFws34Qr3eQeaMs8BrHM91TK9sZcUpdT0H5R7PjSg8XP4kAfN3XJUkg_HLxTSRLmhCb8pS7Kyv8-Wk9QvbvY32eOsOaRUW4-d5PMRAIgQkiyo',
    'default': 'https://lh3.googleusercontent.com/aida-public/AB6AXuClYRhG1aHr_fN3Mdk86meYC1eBuCwk6WkiBJ2Ogv07smEdgC-0pdcJ3rB8MwFGwsehc9mpafchfwFk2XfC73vdy5Mcb6zBUgo-w3f4t6a2wuEbEZLxCKvEgNKwabFInq5M0YuaxmUs-dckaSOuC7GOjcFoogZTIG9WiBC5tncy_gcpp3XZ706GpepupgPTMihi1Nj6Mi0000VKQTuy1avZYk-q0mszUl2ng--f1X6g'
  };

  const GALLERY_STRIPS = [
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCeSM7RGhmwYt03-N3u4433Syh5_xjWXyf0-9X1i4abHj6HLD2-YKKLR2x8MS7pGURuU9-guv3PUoVH6Af--JHn1l0Kcn4jvkyaJ_wnN6APJUfr3LnU960kHwgg-gP-eo3bzLFsp94yUzo1MCF4wOQrPYfk1uCY-ZDRGzUh-DNB7o3x7tSSSE20wfqrbLahMS52ddgnLJOqLT6SwpNSMvqq7ALnzMMVtahWmepjR6Tx',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBupbsJAu-jZVchM-DHXvZCViCyCW86CgJDW4Iw52auL_X3DTaEZ2vhMd8kxMCP7x9KOEOGuHPWoW-dKWY_5i7_pxFsYEsQQj6WBN3bfGwA6Hb5nheJ-5LWzuui9rSsSCFKJcdiYI3uLbZd32l4fYsa9F6Yk_3REv8yfyk1enI8AA5Sqn9WFlo2RivJsiZe-xPrTXaU-qncrfOXIXXp74gsxtLrJNrOznrBQ47dCnt0',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDUDYToUchFrFC6zblCDWu_Vsf5lCXi1Io0KLq--IrkMTEK1aVBLxv--fR5p53TY6ySYc0CoM0ipYuaMMf-TNdPuQ8XKUPdPrVF5pM7i0GGqUGW9t9NteczMV1IAV1L_zKDMGiTP9b-Uuy-5xcHhmIqHWMCo97rl_p9VXeDPe0m7EWbMiBTOpFEuVzrQ0C4FMs4PW5K0GBJ7Ts-U8XF__lbLRaZfnJDMrozZyg8Y0S5',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuA40KgXi6v6Xmzus8EuuySKzqq8XERbqcjLA5YH0QCwA82VAi2p_xTkGN12EmWRTr0Lt0jLFapMHHc4N6XD3-hF9JBuBW6jFWsVJQco2Fq16Z8KP2Zk--kBnQqO3yKu-yAvN64BIRzEuuchtJpHpNuVMeX-JQyttI-IUqPoqtvecb3X47jL2vovcXzepqx8Zpj6l2KeAr4jgM106LO07gxIXLxKo3lwru0grpqHniKL',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuASIN5_akm16dIp_ovmL2YuzZOa9U-nRNyM56QGsO-EoaBGco3ZzrLehC_rZ_QtuhB02tMrZ4j5IwbGSHAqeY9lz3urMdBjFqfPrm_FzrzDkaynK7HTfHx245_Cmg5bLkKYZrhCTwcZvtuTBCnK7ho9w-cyzcN8OCzN4hl4UC-XFZOeYlfpyagj7NvbIhzrIqHIVwjAx63ICkydpPAK5gcvUH8Tz2en5ganwy9l0k98'
  ];

  const PUBLISHER_NAMES = {
    3: 'cd_projekt',
    4: 'capcom_dev'
  };

  const state = {
    userId: parseInt(localStorage.getItem('vault_user_id') || '1', 10),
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
    selectedLibGameId: null,
    refundTarget: null,
    flashGameId: null,
    apiOnline: false
  };

  function getCustomCovers() {
    try { return JSON.parse(localStorage.getItem('vault_custom_covers') || '{}'); }
    catch { return {}; }
  }

  function saveCustomCover(title, url) {
    if (!title || !url) return;
    const covers = getCustomCovers();
    covers[title.toLowerCase()] = url;
    localStorage.setItem('vault_custom_covers', JSON.stringify(covers));
  }

  function getGameArtwork(game) {
    if (!game) return GAME_ARTWORKS.default;
    const customCovers = getCustomCovers();
    const titleLower = String(game.title || '').toLowerCase();
    if (customCovers[titleLower]) return customCovers[titleLower];
    for (const key of Object.keys(GAME_ARTWORKS)) {
      if (titleLower.includes(key)) return GAME_ARTWORKS[key];
    }
    const genreLower = String(game.genre || '').toLowerCase();
    for (const key of Object.keys(GAME_ARTWORKS)) {
      if (genreLower.includes(key)) return GAME_ARTWORKS[key];
    }
    return GAME_ARTWORKS.default;
  }

  function formatCurrency(val) {
    const num = Number(val || 0);
    return (num < 0 ? '-$' : '$') + Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    const res = await fetch(`${resolvedBaseUrl}/gamestore/v1${path}`, options);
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
      toast.classList.add('border-l-accent-danger');
      if (iconEl) {
        iconEl.textContent = 'error';
        iconEl.classList.remove('text-accent-discount');
        iconEl.classList.add('text-accent-danger');
      }
    } else {
      toast.classList.remove('border-l-accent-danger');
      toast.classList.add('border-l-accent-discount');
      if (iconEl) {
        iconEl.textContent = 'bolt';
        iconEl.classList.remove('text-accent-danger');
        iconEl.classList.add('text-accent-discount');
      }
    }

    toast.classList.remove('translate-y-24', 'opacity-0', 'pointer-events-none');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
      toast.classList.add('translate-y-24', 'opacity-0', 'pointer-events-none');
    }, 4000);
  }

  function setApiStatusBadge(online, errorMsg = '') {
    document.querySelectorAll('[data-api-status]').forEach(el => {
      if (online) {
        el.innerHTML = '<span class="w-2 h-2 bg-accent-positive rounded-full animate-pulse"></span> API: CONNECTED';
        el.classList.remove('text-accent-danger');
        el.classList.add('text-accent-positive');
      } else {
        const reason = errorMsg.length > 48 ? errorMsg.slice(0, 45) + '…' : errorMsg;
        el.title = errorMsg;
        el.innerHTML = `<span class="w-2 h-2 bg-accent-danger rounded-full"></span> API OFFLINE${reason ? ' (' + escapeHtml(reason) + ')' : ''}`;
        el.classList.remove('text-accent-positive');
        el.classList.add('text-accent-danger');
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
      <div class="bg-surface-card border border-hairline rounded-lg overflow-hidden animate-pulse" aria-hidden="true">
        <div class="aspect-video bg-surface-elevated border-b border-hairline"></div>
        <div class="p-3 space-y-2">
          <div class="h-2.5 w-1/3 bg-surface-elevated rounded"></div>
          <div class="h-4 w-3/4 bg-surface-elevated rounded"></div>
          <div class="h-3 w-1/2 bg-surface-elevated rounded"></div>
        </div>
      </div>`).join('');
  }

  // §6: API offline — catalog error state with Secondary "Retry"
  function renderCatalogOffline() {
    const gridEl = document.getElementById('games-grid');
    if (!gridEl) return;
    gridEl.innerHTML = `
      <div class="col-span-full bg-surface-card border border-hairline rounded-lg p-8 text-center space-y-3" role="alert">
        <span aria-hidden="true" class="material-symbols-outlined text-accent-danger text-[36px]">cloud_off</span>
        <h4 class="font-title-md text-title-md text-ink">Cannot reach /gamestore/v1 — start GameStoreServer</h4>
        <p class="font-body-sm text-body-sm text-ink-muted">Check that the API and PostgreSQL are running, then retry.</p>
        <button onclick="VaultApp.retryConnection()" class="h-10 px-4 bg-surface-card hover:bg-surface-elevated border border-hairline hover:border-hairline-strong text-ink font-button text-button rounded-lg active:translate-y-px" type="button">Retry</button>
      </div>`;
    const countEl = document.getElementById('store-games-count');
    if (countEl) countEl.textContent = '0 TITLES';
  }

  // §4.5: genre pills are built from the catalog, plus "All Categories"
  function renderGenrePills() {
    const container = document.getElementById('filter-container');
    const games = state.allGames.length ? state.allGames : state.games;
    if (!container || games.length === 0) return;
    const genres = [...new Set(games.map(g => g.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const pill = (genre, label, icon) => {
      const active = (state.activeGenre || '').toLowerCase() === genre.toLowerCase();
      const cls = active
        ? 'bg-surface-elevated border-accent-discount text-accent-discount'
        : 'bg-surface-card border-hairline hover:border-hairline-strong text-ink-muted hover:text-ink';
      return `<button aria-pressed="${active}" class="filter-btn ${cls} border rounded-lg px-3 py-1.5 font-button text-button flex items-center gap-1.5 transition-colors shrink-0" data-category="${escapeHtml(genre)}" type="button">${icon ? `<span aria-hidden="true" class="material-symbols-outlined text-sm">${icon}</span>` : ''}${escapeHtml(label)}</button>`;
    };
    container.innerHTML = pill('', 'All Categories', 'tune') + genres.map(g => pill(g, g)).join('');
    container.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => applyGenreFilter(btn.getAttribute('data-category') || ''));
    });
  }

  function syncGenreControls() {
    const active = (state.activeGenre || '').toLowerCase();
    document.querySelectorAll('.tag-filter-btn').forEach(b => {
      const on = (b.getAttribute('data-genre') || '').toLowerCase() === active && active !== '';
      b.classList.toggle('border-accent-discount', on);
      b.classList.toggle('text-accent-discount', on);
      b.classList.toggle('bg-surface-elevated', on);
      b.classList.toggle('border-hairline', !on);
      b.classList.toggle('text-ink-muted', !on);
      b.classList.toggle('bg-surface-card', !on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  // Data Loading
  async function loadUser(userId = state.userId) {
    state.userId = Number(userId);
    localStorage.setItem('vault_user_id', String(state.userId));
    state.user = await apiFetch(`/users/${state.userId}`);
    return state.user;
  }

  async function loadUserGames(userId = state.userId) {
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
      // Remove any already-owned games from cart
      const ownedSet = new Set(state.userGames.map(ug => ug.gameId));
      const allIds = new Set((state.allGames.length ? state.allGames : state.games).map(g => g.id));
      state.cartIds = state.cartIds.filter(id => allIds.has(id) && !ownedSet.has(id));
      saveCart();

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
    renderCart();
    renderStore();
    if (state.detailGame) renderDetail();
    if (goToCart) {
      switchView('cart');
    } else {
      const game = (state.allGames.length ? state.allGames : state.games).find(g => g.id === id);
      showToast('Added to Cart', `${game ? game.title : 'Game #' + id} queued for checkout.`);
    }
  }

  function removeFromCart(gameId) {
    state.cartIds = state.cartIds.filter(id => id !== Number(gameId));
    saveCart();
    renderNavbar();
    renderCart();
    renderStore();
  }

  function clearCart() {
    state.cartIds = [];
    saveCart();
    renderNavbar();
    renderCart();
    renderStore();
  }

  // Rendering: Navbar
  function renderNavbar() {
    const walletEl = document.getElementById('nav-wallet-balance');
    const switcher = document.getElementById('user-switcher');
    const cartCountEl = document.getElementById('nav-cart-count');

    if (state.user && walletEl) walletEl.textContent = formatCurrency(state.user.walletBalance);
    if (switcher) switcher.value = String(state.userId);
    if (cartCountEl) cartCountEl.textContent = String(state.cartIds.length);
  }

  // Rendering: View 1 - Store Featured Catalog
  function renderStore() {
    const allGames = state.allGames.length ? state.allGames : state.games;
    const ownedIds = new Set(state.userGames.map(ug => ug.gameId));

    // Hero Showcase
    if (allGames.length > 0) {
      if (state.heroIndex >= allGames.length) state.heroIndex = 0;
      const hero = allGames[state.heroIndex];
      const heroImg = document.getElementById('hero-spotlight-img');
      const heroGenre = document.getElementById('hero-spotlight-genre');
      const heroTitle = document.getElementById('hero-spotlight-title');
      const heroPrice = document.getElementById('hero-spotlight-price');
      const heroSku = document.getElementById('hero-spotlight-sku');
      const heroBuy = document.getElementById('hero-spotlight-buy-btn');
      const heroDetail = document.getElementById('hero-spotlight-detail-btn');
      const cycleList = document.getElementById('hero-cycle-list');
      const cycleCount = document.getElementById('hero-cycle-count');
      const dotsEl = document.getElementById('hero-dots');

      if (heroImg) heroImg.src = getGameArtwork(hero);
      if (heroGenre) heroGenre.textContent = hero.genre;
      if (heroTitle) heroTitle.textContent = hero.title;
      if (heroPrice) heroPrice.textContent = formatCurrency(hero.price);
      if (heroSku) heroSku.textContent = `SKU #${hero.id} • ${PUBLISHER_NAMES[hero.publisherId] || 'PUB #' + hero.publisherId}`;
      if (heroBuy) {
        const isOwned = ownedIds.has(hero.id);
        heroBuy.innerHTML = `<span class="material-symbols-outlined text-[18px]">${isOwned ? 'play_arrow' : 'shopping_cart'}</span><span>${isOwned ? 'In Library' : 'Buy Now'}</span>`;
        heroBuy.onclick = () => isOwned ? openLibraryGame(hero.id) : addToCart(hero.id, true);
      }
      if (heroDetail) heroDetail.onclick = () => openGameDetail(hero.id);

      // The cycle covers every game in the catalog (the ‹ › buttons and counter already do),
      // so the list and dots must too — otherwise newly published games are counted but never shown.
      const cycleItems = allGames;
      if (cycleCount) cycleCount.textContent = `EXPLORE CYCLE (${state.heroIndex + 1}/${allGames.length})`;
      if (dotsEl) {
        // One dot per game while that stays compact; beyond 10 the counter alone shows position
        dotsEl.innerHTML = cycleItems.length <= 10
          ? cycleItems.map((g, idx) =>
            `<button type="button" aria-label="Show ${escapeHtml(g.title)}" onclick="VaultApp.setHeroIndex(${idx})" class="w-2 h-2 transition-colors ${idx === state.heroIndex ? 'bg-accent-discount' : 'bg-hairline-strong hover:bg-ink-muted'}"></button>`
          ).join('')
          : '';
      }
      if (cycleList) {
        cycleList.innerHTML = cycleItems.map((g, idx) => {
          const active = idx === state.heroIndex;
          return `
            <div onclick="VaultApp.setHeroIndex(${idx})" onkeydown="if(event.key==='Enter'){VaultApp.setHeroIndex(${idx})}" role="button" tabindex="0" aria-pressed="${active}" class="flex items-center space-x-3 p-2 ${active ? 'bg-surface-elevated border border-accent-discount' : 'bg-surface-card hover:bg-surface-elevated border border-hairline hover:border-hairline-strong'} rounded-lg cursor-pointer transition-colors">
              <div class="w-16 h-10 bg-surface-elevated rounded overflow-hidden shrink-0">
                <img class="w-full h-full object-cover" src="${getGameArtwork(g)}" alt="" />
              </div>
              <div class="flex-1 min-w-0">
                <div class="font-title-sm text-title-sm text-ink truncate">${escapeHtml(g.title)}</div>
                <div class="font-caption-uppercase text-caption-uppercase text-ink-muted truncate">${escapeHtml(g.genre)}</div>
              </div>
              <span class="font-code text-code font-bold text-ink">${formatCurrency(g.price)}</span>
            </div>
          `;
        }).join('');

        // Keep the selected game visible inside the scrollable list (without scrolling the page)
        const activeEl = cycleList.children[state.heroIndex];
        if (activeEl) {
          const top = activeEl.offsetTop;
          const bottom = top + activeEl.offsetHeight;
          if (top < cycleList.scrollTop) cycleList.scrollTop = top;
          else if (bottom > cycleList.scrollTop + cycleList.clientHeight) cycleList.scrollTop = bottom - cycleList.clientHeight;
        }
      }
    }

    // Filtered + Sorted Catalog Grid
    let games = [...state.games];
    if (state.subFilterMode === 'under1000') {
      games = games.filter(g => Number(g.price) < 1000);
    }
    if (state.sortBy === 'price-asc') games.sort((a, b) => Number(a.price) - Number(b.price));
    else if (state.sortBy === 'price-desc') games.sort((a, b) => Number(b.price) - Number(a.price));
    else if (state.sortBy === 'title') games.sort((a, b) => String(a.title).localeCompare(String(b.title)));

    const countEl = document.getElementById('store-games-count');
    if (countEl) countEl.textContent = `${games.length} TITLE${games.length === 1 ? '' : 'S'}`;

    const gridEl = document.getElementById('games-grid');
    if (gridEl) {
      if (games.length === 0) {
        // §6: empty search state
        const q = (state.searchQuery || '').trim();
        const what = q ? `"${escapeHtml(q)}"` : (state.activeGenre ? `genre "${escapeHtml(state.activeGenre)}"` : 'these filters');
        gridEl.innerHTML = `
          <div class="col-span-full bg-surface-card border border-hairline rounded-lg p-8 text-center space-y-2">
            <span aria-hidden="true" class="material-symbols-outlined text-ink-muted text-[36px]">search_off</span>
            <h4 class="font-title-md text-title-md text-ink">No titles match ${what}</h4>
            <button onclick="VaultApp.clearStoreFilters()" class="px-2.5 py-1.5 text-ink-muted hover:text-ink font-button text-button transition-colors" type="button">Clear filters</button>
          </div>
        `;
      } else {
        const inCart = new Set(state.cartIds);
        // §4.6 game card: artwork 16:9 → genre label → title → publisher → [action | price]
        gridEl.innerHTML = games.map(g => {
          const isOwned = ownedIds.has(g.id);
          const isInCart = inCart.has(g.id);
          const pub = PUBLISHER_NAMES[g.publisherId] || `Publisher #${g.publisherId}`;
          let footer;
          if (isOwned) {
            footer = `
              <button onclick="VaultApp.openLibraryGame(${g.id})" class="h-8 px-2.5 bg-surface-card hover:bg-surface-elevated border border-hairline hover:border-hairline-strong text-ink font-button text-[12px] rounded-lg transition-colors active:translate-y-px" type="button">View in Library</button>
              <span class="px-1.5 py-0.5 border border-accent-positive/40 text-accent-positive font-caption-uppercase text-caption-uppercase rounded">OWNED</span>`;
          } else if (isInCart) {
            footer = `
              <button onclick="VaultApp.switchView('cart')" class="h-8 px-2.5 bg-transparent border border-accent-discount text-accent-discount font-button text-[12px] rounded-lg transition-colors active:translate-y-px" type="button">In Cart</button>
              <span class="font-code text-code font-bold text-ink">${formatCurrency(g.price)}</span>`;
          } else {
            footer = `
              <button data-mutation onclick="VaultApp.addToCart(${g.id}, false)" class="h-8 px-2.5 bg-accent-discount hover:bg-primary-active disabled:bg-primary-disabled disabled:text-ink-subtle text-surface-canvas font-button text-[12px] font-bold rounded-lg transition-colors active:translate-y-px" type="button">Add to Cart</button>
              <span class="font-code text-code font-bold text-ink">${formatCurrency(g.price)}</span>`;
          }
          return `
            <article class="bg-surface-card border border-hairline hover:border-hairline-strong rounded-lg overflow-hidden flex flex-col justify-between group transition-colors">
              <div class="cursor-pointer" onclick="VaultApp.openGameDetail(${g.id})">
                <div class="relative aspect-video overflow-hidden bg-surface-elevated border-b border-hairline">
                  <img class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150" src="${getGameArtwork(g)}" alt="${escapeHtml(g.title)}" />
                </div>
                <div class="p-3 space-y-1">
                  <div class="font-caption-uppercase text-caption-uppercase text-ink-muted">${escapeHtml(g.genre)}</div>
                  <h4 class="font-title-sm text-title-sm text-ink truncate">${escapeHtml(g.title)}</h4>
                  <div class="font-caption text-caption text-ink-muted truncate">${escapeHtml(pub)}</div>
                </div>
              </div>
              <div class="px-3 pb-3">
                <div class="flex items-center justify-between border-t border-hairline pt-2.5 gap-2">${footer}</div>
              </div>
            </article>
          `;
        }).join('');
      }
    }

    // Momentum List
    const momentumEl = document.getElementById('momentum-list');
    if (momentumEl) {
      momentumEl.innerHTML = games.map((g, idx) => {
        const isOwned = ownedIds.has(g.id);
        return `
          <div onclick="VaultApp.openGameDetail(${g.id})" class="h-12 px-4 flex items-center justify-between bg-surface-canvas hover:bg-surface-elevated transition-colors cursor-pointer group">
            <div class="flex items-center space-x-3 min-w-0">
              <span aria-hidden="true" class="font-code text-code text-ink-subtle w-5">${String(idx + 1).padStart(2, '0')}</span>
              <div class="w-10 h-7 bg-surface-elevated rounded overflow-hidden shrink-0">
                <img class="w-full h-full object-cover" src="${getGameArtwork(g)}" alt="" />
              </div>
              <span class="font-body-sm text-body-sm text-ink font-semibold truncate">${escapeHtml(g.title)}</span>
              <span class="hidden md:inline-block font-caption-uppercase text-caption-uppercase text-ink-muted">${escapeHtml(g.genre)}</span>
            </div>
            <div class="flex items-center space-x-3 shrink-0 pl-3">
              ${isOwned ? '<span class="hidden sm:inline-block px-1.5 py-0.5 border border-accent-positive/40 text-accent-positive font-caption-uppercase text-caption-uppercase rounded">OWNED</span>' : ''}
              <span class="font-code text-code text-ink font-bold w-20 text-right">${formatCurrency(g.price)}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    // Sidebar Deal Highlight
    const dealCard = document.getElementById('sidebar-deal-card');
    if (dealCard && allGames.length > 0) {
      const sortedByPrice = [...allGames].sort((a, b) => Number(a.price) - Number(b.price));
      const bestDeal = sortedByPrice[0];
      dealCard.innerHTML = `
        <div class="flex items-start justify-between cursor-pointer" onclick="VaultApp.openGameDetail(${bestDeal.id})">
          <div>
            <span class="font-caption-uppercase text-caption-uppercase text-ink-muted">BEST ENTRY VALUE</span>
            <h5 class="font-title-sm text-title-sm text-ink">${escapeHtml(bestDeal.title)}</h5>
          </div>
          <span class="px-1.5 py-0.5 border border-hairline text-ink-muted font-caption-uppercase text-caption-uppercase rounded">${escapeHtml(bestDeal.genre)}</span>
        </div>
        <div class="flex items-center justify-between pt-2">
          <span class="font-code text-title-sm text-ink font-bold">${formatCurrency(bestDeal.price)}</span>
          ${ownedIds.has(bestDeal.id)
            ? '<span class="px-1.5 py-0.5 border border-accent-positive/40 text-accent-positive font-caption-uppercase text-caption-uppercase rounded">OWNED</span>'
            : `<button data-mutation onclick="VaultApp.addToCart(${bestDeal.id}, true)" class="h-8 px-3 bg-accent-discount hover:bg-primary-active text-surface-canvas font-button text-[12px] font-bold rounded-lg active:translate-y-px" type="button">Buy Now</button>`}
        </div>
      `;
    }

    // Sidebar Recent Orders
    const recentEl = document.getElementById('sidebar-recent-orders');
    if (recentEl && state.user) {
      const orders = [...(state.user.orders || [])].sort((a, b) => b.id - a.id).slice(0, 4);
      if (orders.length === 0) {
        recentEl.innerHTML = '<div class="font-caption text-caption text-ink-muted">No orders yet for this account.</div>';
      } else {
        recentEl.innerHTML = orders.map(o => {
          const g = allGames.find(item => item.id === o.gameId);
          const refunded = o.status === 2;
          return `
            <div class="flex items-center justify-between p-2 bg-surface-canvas border border-hairline rounded">
              <div class="min-w-0 pr-2">
                <div class="font-body-sm text-ink font-medium truncate">${escapeHtml(g ? g.title : 'Game #' + o.gameId)}</div>
                <div class="font-code text-[11px] text-ink-muted">Order #${o.id} • <span class="${refunded ? 'text-ink-muted' : 'text-accent-discount'}">${refunded ? 'REFUNDED' : 'ACTIVE'}</span></div>
              </div>
              <span class="font-code text-code font-bold ${refunded ? 'text-ink-muted line-through' : 'text-ink'}">${formatCurrency(o.purchasedPrice)}</span>
            </div>
          `;
        }).join('');
      }
    }
  }

  // Rendering: View 2 - Game Detail (GET /gamestore/v1/games/{id})
  async function openGameDetail(gameId) {
    try {
      const game = await apiFetch(`/games/${gameId}`);
      state.detailGame = game;
      renderDetail();
      switchView('detail');
    } catch (err) {
      showToast('Load Failed', err.message, true);
    }
  }

  function renderDetail() {
    const g = state.detailGame;
    if (!g) return;
    const owned = state.userGames.some(ug => ug.gameId === g.id);
    const pub = PUBLISHER_NAMES[g.publisherId] || `Publisher #${g.publisherId}`;
    const art = getGameArtwork(g);

    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('detail-bc-genre', g.genre);
    set('detail-bc-title', g.title);
    set('detail-bc-sku', `SKU #${g.id}`);
    set('detail-capsule-title', g.title);
    set('detail-capsule-genre', g.genre);
    set('detail-meta-sku', `#${g.id}`);
    set('detail-meta-genre', g.genre);
    set('detail-meta-publisher', pub);
    set('detail-meta-wallet', `${formatCurrency(state.user?.walletBalance || 0)} AVAILABLE`);
    set('detail-buy-heading', `Buy ${g.title}`);
    set('detail-final-price', formatCurrency(g.price));
    set('detail-title', g.title);
    set('detail-overline', `${g.genre} • ${pub}`);

    // §4.7: wallet-after-purchase preview (mono); warning colour when it would go negative
    const afterEl = document.getElementById('detail-wallet-after');
    if (afterEl) {
      const after = Number(state.user?.walletBalance || 0) - Number(g.price || 0);
      if (owned) {
        afterEl.textContent = 'Already in your library';
        afterEl.className = 'font-code text-code text-accent-positive';
      } else if (after < 0) {
        afterEl.textContent = `Wallet after purchase: ${formatCurrency(after)} — top up first`;
        afterEl.className = 'font-code text-code text-accent-warning';
      } else {
        afterEl.textContent = `Wallet after purchase: ${formatCurrency(after)}`;
        afterEl.className = 'font-code text-code text-accent-discount';
      }
    }

    const mainImg = document.getElementById('detail-main-img');
    const capImg = document.getElementById('detail-capsule-img');
    if (mainImg) mainImg.src = art;
    if (capImg) capImg.src = art;

    const strip = document.getElementById('detail-thumb-strip');
    if (strip) {
      const thumbs = [art, ...GALLERY_STRIPS.slice(0, 4)];
      strip.innerHTML = thumbs.map((src, idx) => `
        <button class="thumb-btn relative aspect-video bg-surface-card ${idx === 0 ? 'border-2 border-accent-discount' : 'border border-hairline hover:border-hairline-strong'} rounded overflow-hidden p-0.5 transition-all focus:outline-none" onclick="VaultApp.selectDetailThumb(this, '${src}')" type="button">
          <img class="w-full h-full object-cover" src="${src}" alt="Preview ${idx + 1}" />
        </button>
      `).join('');
    }

    const tagsEl = document.getElementById('detail-tags-list');
    if (tagsEl) {
      tagsEl.innerHTML = [g.genre, pub].map(tag =>
        `<span class="px-1.5 py-0.5 border border-hairline text-ink-muted font-caption-uppercase text-caption-uppercase rounded">${escapeHtml(tag)}</span>`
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
      buyBtn.innerHTML = `<span class="material-symbols-outlined text-[18px]">${owned ? 'play_arrow' : 'bolt'}</span><span>${owned ? 'View in Library' : 'Buy Now'}</span>`;
      buyBtn.onclick = () => owned ? openLibraryGame(g.id) : addToCart(g.id, true);
    }
  }

  function selectDetailThumb(btn, src) {
    const mainImg = document.getElementById('detail-main-img');
    if (mainImg) mainImg.src = src;
    document.querySelectorAll('#detail-thumb-strip .thumb-btn').forEach(b => {
      b.classList.remove('border-2', 'border-accent-discount');
      b.classList.add('border', 'border-hairline');
    });
    btn.classList.remove('border', 'border-hairline');
    btn.classList.add('border-2', 'border-accent-discount');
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
    if (heading) heading.textContent = `Your Shopping Cart (${items.length} item${items.length === 1 ? '' : 's'})`;
    if (termUser && state.user) termUser.textContent = `${state.user.username.toUpperCase()} (ID #${state.user.id})`;

    const total = items.reduce((sum, g) => sum + Number(g.price || 0), 0);
    const balance = Number(state.user?.walletBalance || 0);
    const remaining = balance - total;

    const curEl = document.getElementById('cart-current-wallet');
    const errIcon = document.getElementById('cart-error-icon');
    const insufficient = items.length > 0 && remaining < 0;

    if (subEl) subEl.textContent = formatCurrency(total);
    if (totEl) totEl.textContent = formatCurrency(total);
    if (curEl) curEl.textContent = formatCurrency(balance);
    if (availEl) availEl.textContent = `${formatCurrency(balance)} available`;
    if (remEl) {
      // §4.8: neon if >= 0, warning colour if insufficient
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
      // §4.8 / §11: disabled when the cart is empty or the balance is insufficient
      buyBtn.disabled = items.length === 0 || insufficient || !state.apiOnline;
    }

    if (!container) return;
    if (items.length === 0) {
      container.innerHTML = `
        <div class="p-8 text-center space-y-3">
          <span aria-hidden="true" class="material-symbols-outlined text-[40px] text-ink-muted">shopping_bag</span>
          <div class="font-title-sm text-title-sm text-ink">Your cart is empty</div>
          <p class="font-body-sm text-body-sm text-ink-muted">Select a game from the VAULT Storefront to check out.</p>
          <button onclick="VaultApp.switchView('store')" class="h-10 px-4 bg-surface-card hover:bg-surface-elevated border border-hairline hover:border-hairline-strong text-ink font-button text-button rounded-lg active:translate-y-px" type="button">Browse Store</button>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(g => {
      const pub = PUBLISHER_NAMES[g.publisherId] || `Publisher #${g.publisherId}`;
      return `
        <article class="p-4 sm:p-5 flex gap-4 items-center justify-between hover:bg-surface-elevated transition-colors duration-150">
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-16 h-16 flex-shrink-0 bg-surface-elevated rounded overflow-hidden border border-hairline cursor-pointer" onclick="VaultApp.openGameDetail(${g.id})">
              <img class="w-full h-full object-cover" src="${getGameArtwork(g)}" alt="${escapeHtml(g.title)}" />
            </div>
            <div class="flex flex-col gap-1 min-w-0">
              <h3 class="font-title-sm text-title-sm text-ink truncate">${escapeHtml(g.title)}</h3>
              <div class="flex items-center gap-2 flex-wrap font-caption text-caption text-ink-muted">
                <span class="px-1.5 py-0.5 border border-hairline font-caption-uppercase text-caption-uppercase rounded">${escapeHtml(g.genre)}</span>
                <span>${escapeHtml(pub)}</span>
                <span class="font-code">SKU #${g.id}</span>
              </div>
            </div>
          </div>
          <div class="flex flex-col items-end gap-1 shrink-0">
            <span class="font-code text-code text-ink font-bold">${formatCurrency(g.price)}</span>
            <button class="font-caption text-caption text-ink-muted hover:text-accent-danger transition-colors" onclick="VaultApp.removeFromCart(${g.id})" type="button">Remove</button>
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

  async function checkoutCart() {
    if (state.cartIds.length === 0) return;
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
    renderLibrary();
    switchView('library');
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

    if (sidebar) {
      if (filtered.length === 0) {
        sidebar.innerHTML = '<div class="p-4 text-caption font-caption text-ink-muted">No matching owned games.</div>';
      } else {
        sidebar.innerHTML = filtered.map(ug => {
          const g = ug.game || {};
          const selected = ug.gameId === state.selectedLibGameId;
          const acquired = ug.acquiredAt ? new Date(ug.acquiredAt).toLocaleDateString() : '';
          return `
            <div onclick="VaultApp.openLibraryGame(${ug.gameId})" onkeydown="if(event.key==='Enter'){VaultApp.openLibraryGame(${ug.gameId})}" role="button" tabindex="0" aria-current="${selected}" class="${selected ? 'bg-surface-elevated border-l-2 border-accent-discount pl-2.5' : 'border-l-2 border-transparent pl-2.5 hover:bg-surface-elevated'} h-14 pr-3 flex items-center gap-3 cursor-pointer transition-colors">
              <div class="w-10 h-10 bg-surface-elevated rounded overflow-hidden shrink-0 border border-hairline">
                <img class="w-full h-full object-cover" src="${getGameArtwork(g)}" alt="" />
              </div>
              <div class="min-w-0">
                <p class="font-title-sm text-title-sm text-ink truncate leading-tight">${escapeHtml(g.title)}</p>
                <p class="font-code text-[12px] text-ink-muted">${escapeHtml(acquired)}</p>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    if (userGames.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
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

    if (heroBg) heroBg.style.backgroundImage = `url('${getGameArtwork(game)}')`;
    if (heroGenre) heroGenre.textContent = game.genre || 'GAME';
    if (heroTitle) heroTitle.textContent = game.title || 'Game';
    if (acqEl) acqEl.textContent = selectedUg.acquiredAt ? new Date(selectedUg.acquiredAt).toLocaleDateString() : 'N/A';
    if (orderEl) {
      orderEl.textContent = activeOrder
        ? `Order #${activeOrder.id} (${formatCurrency(activeOrder.purchasedPrice)})`
        : `Direct Grant (${formatCurrency(game.price)})`;
    }
    if (playBtn) playBtn.onclick = () => showToast('Launching Runtime', `Starting ${game.title}...`);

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
    if (skuEl) skuEl.textContent = `#${selectedUg.gameId}`;
    if (userEl && state.user) userEl.textContent = state.user.username;
    if (walEl && state.user) walEl.textContent = formatCurrency(state.user.walletBalance);

    // Order Ledger
    const ledgerEl = document.getElementById('lib-orders-ledger');
    if (ledgerEl) {
      const sortedOrders = [...orders].sort((a, b) => b.id - a.id);
      if (sortedOrders.length === 0) {
        ledgerEl.innerHTML = '<div class="py-3 text-caption text-ink-muted">No orders recorded.</div>';
      } else {
        ledgerEl.innerHTML = sortedOrders.map(o => {
          const gObj = allGames.find(item => item.id === o.gameId);
          const title = gObj ? gObj.title : `Game #${o.gameId}`;
          const isActive = o.status === 1;
          const refundable = isActive && isRefundable(o);
          // §4.15 order status: ACTIVE (neon) / REFUNDED (muted, strikethrough price)
          const statusTag = isActive
            ? (refundable
              ? '<span class="px-1.5 py-0.5 border border-accent-discount/50 text-accent-discount font-caption-uppercase text-caption-uppercase rounded">ACTIVE</span>'
              : '<span class="px-1.5 py-0.5 border border-hairline text-ink-muted font-caption-uppercase text-caption-uppercase rounded">REFUND EXPIRED</span>')
            : '<span class="px-1.5 py-0.5 border border-hairline text-ink-muted font-caption-uppercase text-caption-uppercase rounded">REFUNDED</span>';
          return `
            <div class="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="font-title-sm text-title-sm text-ink">${escapeHtml(title)}</div>
                <div class="font-code text-[12px] text-ink-muted">Order #${o.id} • ${o.purchasedAt ? new Date(o.purchasedAt).toLocaleString() : ''}</div>
              </div>
              <div class="flex items-center gap-3">
                ${statusTag}
                <span class="font-code text-code font-bold ${isActive ? 'text-ink' : 'text-ink-muted line-through'}">${formatCurrency(o.purchasedPrice)}</span>
                ${refundable
                  ? `<button data-mutation onclick="VaultApp.openRefundModalByOrderId(${o.id})" class="h-8 px-3 bg-accent-danger/10 hover:bg-accent-danger/20 border border-accent-danger text-accent-danger font-button text-[12px] font-semibold rounded-lg flex items-center gap-1 transition-colors active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed" type="button"><span aria-hidden="true" class="material-symbols-outlined text-[16px]">undo</span>Refund</button>`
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
    const games = state.allGames.length ? state.allGames : state.games;
    const filterTerm = (document.getElementById('catalogFilterInput')?.value || '').toLowerCase().trim();
    const filtered = games.filter(g =>
      !filterTerm ||
      String(g.title || '').toLowerCase().includes(filterTerm) ||
      String(g.genre || '').toLowerCase().includes(filterTerm) ||
      String(g.id).includes(filterTerm)
    );

    const totalSum = games.reduce((acc, g) => acc + Number(g.price || 0), 0);
    const valEl = document.getElementById('seller-catalog-value');
    const cntEl = document.getElementById('seller-sku-count');
    if (valEl) valEl.textContent = formatCurrency(totalSum);
    if (cntEl) cntEl.textContent = `${games.length} SKUs`;

    const tbody = document.getElementById('catalogTableBody');
    if (!tbody) return;
    // §4.11 live catalog table: ID, title, genre tag, publisher, price; new row flashes a neon left bar ~2s
    tbody.innerHTML = filtered.map(g => {
      const pub = PUBLISHER_NAMES[g.publisherId] || `Publisher #${g.publisherId}`;
      const isNew = state.flashGameId === g.id;
      return `
        <tr class="hover:bg-surface-elevated transition-colors">
          <td class="py-3 px-4 font-code text-code text-ink-muted border-l-2 ${isNew ? 'border-accent-discount' : 'border-transparent'}">#${g.id}</td>
          <td class="py-3 px-3">
            <div class="flex items-center gap-3">
              <div class="w-14 h-9 rounded overflow-hidden bg-surface-elevated border border-hairline shrink-0">
                <img class="w-full h-full object-cover" src="${getGameArtwork(g)}" alt="" />
              </div>
              <div class="font-title-sm text-title-sm text-ink truncate min-w-0">${escapeHtml(g.title)}</div>
            </div>
          </td>
          <td class="py-3 px-3">
            <span class="px-1.5 py-0.5 border border-hairline text-ink-muted font-caption-uppercase text-caption-uppercase rounded">${escapeHtml(g.genre)}</span>
          </td>
          <td class="py-3 px-3">
            <div class="font-code text-[12px] text-ink">${escapeHtml(pub)}</div>
            <span class="font-caption-uppercase text-[10px] tracking-[1.5px] font-bold text-accent-blue">PUBLISHER #${g.publisherId}</span>
          </td>
          <td class="py-3 px-3 font-code text-code text-ink font-bold">${formatCurrency(g.price)}</td>
          <td class="py-3 px-4 text-right">
            <button onclick="VaultApp.openGameDetail(${g.id})" class="h-8 px-2.5 bg-surface-card hover:bg-surface-elevated border border-hairline hover:border-hairline-strong text-ink font-button text-[12px] rounded-lg transition-colors active:translate-y-px" type="button">Inspect</button>
          </td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="6" class="py-6 text-center text-ink-muted font-body-sm">No matching games found.</td></tr>';
  }

  function renderAll() {
    renderNavbar();
    renderGenrePills();
    syncGenreControls();
    renderStore();
    if (state.detailGame) renderDetail();
    renderCart();
    renderLibrary();
    renderPublisher();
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
    const target = (initialFocusSelector && modal.querySelector(initialFocusSelector)) || focusablesIn(modal)[0];
    if (target) target.focus();
  }
  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') modalReturnFocus.focus();
    modalReturnFocus = null;
  }
  function openModalId() {
    return ['topup-modal', 'refund-modal'].find(id => !document.getElementById(id)?.classList.contains('hidden'));
  }

  // Top-Up Modal (Endpoint 6)
  function openTopUpModal() {
    const curEl = document.getElementById('topup-current-balance');
    if (curEl && state.user) curEl.textContent = formatCurrency(state.user.walletBalance);
    openModal('topup-modal', '#topup-amount-input');
  }

  function closeTopUpModal() {
    closeModal('topup-modal');
  }

  async function submitTopUp() {
    const input = document.getElementById('topup-amount-input');
    const amount = parseFloat(input?.value || '0');
    if (isNaN(amount) || amount <= 0) {
      if (input) input.classList.add('border-accent-danger');
      showToast('Invalid Amount', 'Enter a top-up amount greater than 0.', true);
      return;
    }
    if (input) input.classList.remove('border-accent-danger');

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

  // Publish New Game (Endpoint 3)
  async function publishGame(e) {
    if (e) e.preventDefault();
    const titleEl = document.getElementById('gameTitleInput');
    const genreEl = document.getElementById('gameGenreSelect');
    const priceEl = document.getElementById('gamePriceInput');
    const pubEl = document.getElementById('gamePublisherSelect');
    const coverEl = document.getElementById('gameArtworkUrl');
    const submitBtn = document.getElementById('sellerSubmitBtn');
    const noteEl = document.getElementById('publishNotification');

    const title = (titleEl?.value || '').trim();
    const genre = (genreEl?.value || 'RPG').trim();
    const price = parseFloat(priceEl?.value || '0');
    const publisherId = parseInt(pubEl?.value || '3', 10);

    // §4.11 client-side validation: title required, price > 0 (§4.9 error = danger border)
    const titleBad = !title;
    const priceBad = isNaN(price) || price <= 0;
    titleEl?.classList.toggle('border-accent-danger', titleBad);
    priceEl?.classList.toggle('border-accent-danger', priceBad);
    if (titleBad || priceBad) {
      showToast('Validation Error', titleBad ? 'Game title is required.' : 'Price must be greater than 0.', true);
      return;
    }

    setBusy(submitBtn, true);

    try {
      const created = await apiFetch('/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, genre, price, publisherId })
      });
      if (coverEl?.value?.trim()) saveCustomCover(created.title, coverEl.value.trim());

      if (titleEl) titleEl.value = '';
      if (priceEl) priceEl.value = '';
      if (noteEl) {
        noteEl.classList.remove('hidden');
        setTimeout(() => noteEl.classList.add('hidden'), 3500);
      }

      state.allGames = await apiFetch('/games');
      await loadGames(state.activeGenre, state.searchQuery);
      state.flashGameId = created.id;
      renderAll();
      setTimeout(() => { state.flashGameId = null; renderPublisher(); }, 2000);
      showToast('Game Published', `${created.title} (${created.genre}) listed at ${formatCurrency(created.price)}.`);
    } catch (err) {
      showToast('Publish Failed', err.message, true);
    } finally {
      setBusy(submitBtn, false);
    }
  }

  // View Switching & Filters
  function switchView(viewName) {
    state.activeView = viewName;
    ['store', 'detail', 'cart', 'library', 'publisher'].forEach(v => {
      const el = document.getElementById(`view-${v}`);
      if (el) el.classList.toggle('hidden', v !== viewName);
    });

    document.querySelectorAll('header nav .nav-tab').forEach(tab => {
      const active = tab.getAttribute('data-view') === viewName || (viewName === 'detail' && tab.getAttribute('data-view') === 'store');
      if (active) {
        tab.classList.add('text-accent-discount', 'border-b-2', 'border-accent-discount');
        tab.classList.remove('text-ink-muted');
      } else {
        tab.classList.remove('text-accent-discount', 'border-b-2', 'border-accent-discount');
        tab.classList.add('text-ink-muted');
      }
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function applyGenreFilter(genre) {
    state.activeGenre = genre;
    document.querySelectorAll('#filter-container .filter-btn').forEach(b => {
      const match = (b.getAttribute('data-category') || '').toLowerCase() === genre.toLowerCase();
      b.setAttribute('aria-pressed', String(match));
      if (match) {
        b.classList.add('bg-surface-elevated', 'border-accent-discount', 'text-accent-discount');
        b.classList.remove('bg-surface-card', 'border-hairline', 'text-ink-muted', 'hover:border-hairline-strong', 'hover:text-ink');
      } else {
        b.classList.remove('bg-surface-elevated', 'border-accent-discount', 'text-accent-discount');
        b.classList.add('bg-surface-card', 'border-hairline', 'text-ink-muted', 'hover:border-hairline-strong', 'hover:text-ink');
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

  function clearStoreFilters() {
    state.activeGenre = '';
    state.searchQuery = '';
    state.subFilterMode = 'all';
    const searchEl = document.getElementById('game-search-input');
    const navSearch = document.getElementById('nav-search-input');
    if (searchEl) searchEl.value = '';
    if (navSearch) navSearch.value = '';
    applyGenreFilter('');
  }

  function setHeroIndex(idx) {
    const allGames = state.allGames.length ? state.allGames : state.games;
    if (allGames.length === 0) return;
    state.heroIndex = ((idx % allGames.length) + allGames.length) % allGames.length;
    renderStore();
  }

  function bindEvents() {
    document.querySelectorAll('header nav .nav-tab').forEach(tab => {
      tab.addEventListener('click', e => {
        e.preventDefault();
        switchView(tab.getAttribute('data-view'));
      });
    });

    document.getElementById('nav-cart-btn')?.addEventListener('click', () => switchView('cart'));
    document.getElementById('nav-topup-btn')?.addEventListener('click', openTopUpModal);
    document.getElementById('cart-topup-btn')?.addEventListener('click', openTopUpModal);
    document.getElementById('topup-confirm-btn')?.addEventListener('click', submitTopUp);
    document.getElementById('cart-clear-btn')?.addEventListener('click', clearCart);
    document.getElementById('cart-checkout-btn')?.addEventListener('click', checkoutCart);

    document.querySelectorAll('.topup-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById('topup-amount-input');
        if (input) input.value = btn.getAttribute('data-amount') || '500.00';
      });
    });

    document.getElementById('user-switcher')?.addEventListener('change', async e => {
      state.userId = Number(e.target.value);
      state.selectedLibGameId = null;
      await refreshAllData();
      showToast('Account Switched', `Active user: ${state.user?.username || 'User #' + state.userId}`);
    });

    document.querySelectorAll('#filter-container .filter-btn').forEach(btn => {
      btn.addEventListener('click', () => applyGenreFilter(btn.getAttribute('data-category') || ''));
    });

    document.querySelectorAll('.sidebar-quick-filter, .tag-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => applyGenreFilter(btn.getAttribute('data-genre') || ''));
    });

    document.querySelectorAll('.sub-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.subFilterMode = btn.getAttribute('data-mode') || 'all';
        document.querySelectorAll('.sub-filter-btn').forEach(b => {
          b.classList.toggle('text-accent-discount', b === btn);
          b.classList.toggle('text-ink-muted', b !== btn);
        });
        renderStore();
      });
    });

    let searchTimer = null;
    const storeSearch = document.getElementById('game-search-input');
    const navSearch = document.getElementById('nav-search-input');

    storeSearch?.addEventListener('input', e => {
      state.searchQuery = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async () => {
        try {
          await loadGames(state.activeGenre, state.searchQuery);
          renderStore();
        } catch (err) {
          showToast('Search Failed', err.message, true);
        }
      }, 200);
    });

    navSearch?.addEventListener('keydown', async e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        state.searchQuery = navSearch.value;
        if (storeSearch) storeSearch.value = navSearch.value;
        switchView('store');
        try {
          await loadGames(state.activeGenre, state.searchQuery);
          renderStore();
        } catch (err) {
          showToast('Search Failed', err.message, true);
        }
      }
    });

    document.getElementById('nav-search-kbd')?.addEventListener('click', () => navSearch?.focus());

    document.getElementById('store-sort-select')?.addEventListener('change', e => {
      state.sortBy = e.target.value;
      renderStore();
    });

    document.getElementById('hero-prev-btn')?.addEventListener('click', () => setHeroIndex(state.heroIndex - 1));
    document.getElementById('hero-next-btn')?.addEventListener('click', () => setHeroIndex(state.heroIndex + 1));

    document.getElementById('library-search')?.addEventListener('input', renderLibrary);
    document.getElementById('library-sort')?.addEventListener('change', renderLibrary);

    document.getElementById('gamePublishForm')?.addEventListener('submit', publishGame);
    document.getElementById('catalogFilterInput')?.addEventListener('input', renderPublisher);

    // §4.12: backdrop click closes the modal
    ['topup-modal', 'refund-modal'].forEach(id => {
      document.getElementById(id)?.addEventListener('mousedown', e => {
        if (e.target === e.currentTarget) closeModal(id);
      });
    });

    // §8 keyboard: Ctrl/⌘+K focuses search, Esc closes modals, Tab stays inside an open modal
    document.addEventListener('keydown', e => {
      const openId = openModalId();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const target = (navSearch && navSearch.offsetParent !== null) ? navSearch : storeSearch;
        if (state.activeView !== 'store' && target === storeSearch) switchView('store');
        target?.focus();
        return;
      }
      if (!openId) return;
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

  window.VaultApp = {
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
    const initial = window.location.hash.replace('#', '');
    if (['store', 'library', 'cart', 'publisher'].includes(initial)) {
      switchView(initial);
    }
    renderCatalogSkeleton();
    await detectApiBase();
    await refreshAllData();
  });
})();
