import { FALLBACK_IMAGE } from '../config.js';
import { isPublisherUser, state } from '../state.js';
import { escapeHtml, formatCurrency, getGameArtwork, parseGenres } from '../utils.js';
import { applyGenreFilter, clearStoreFilters, openGameDetail, switchView } from '../appActions.js';

export function closeMegaMenus() {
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

export function openMegaMenu(key) {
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

export function renderMegaPanels() {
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

export async function handleMegaAction(act, val = '', handlers = {}) {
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
    handlers.renderStore?.();
    document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (act === 'under1000' || act === 'unowned' || act === 'affordable') {
    state.subFilterMode = act;
    handlers.renderStore?.();
    document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (act === 'sort-asc') {
    state.sortBy = 'price-asc';
    handlers.renderStore?.();
    document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (act === 'sort-desc') {
    state.sortBy = 'price-desc';
    handlers.renderStore?.();
    document.getElementById('catalog-offers-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (act === 'sort-title') {
    state.sortBy = 'title';
    handlers.renderStore?.();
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
  if (act === 'topup') { handlers.openTopUpModal?.(); return; }
  if (act === 'open-auth') { handlers.openAuthModal?.('login'); }
}
