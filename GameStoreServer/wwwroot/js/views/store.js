import { state } from '../state.js';
import {
  escapeHtml,
  formatCurrency,
  getGameArtwork,
  getGameDescription,
  getGameGallery,
  getPublisherName,
  parseGenres
} from '../utils.js';
import {
  addToCart,
  applyGenreFilter,
  openGameDetail,
  openLibraryGame
} from '../appActions.js';
import { renderMegaPanels } from '../components/megaMenu.js';

export function renderCatalogSkeleton() {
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

export function renderCatalogOffline() {
  const gridEl = document.getElementById('games-grid');
  if (!gridEl) return;
  gridEl.innerHTML = `
    <div class="col-span-full ch-card p-10 text-center space-y-3" role="alert">
      <span aria-hidden="true" class="material-symbols-outlined text-accent-danger text-[36px]">cloud_off</span>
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

export function renderGenrePills() {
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

export function syncGenreControls() {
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

export function renderStore() {
  const allGames = state.allGames.length ? state.allGames : state.games;
  const ownedIds = new Set(state.userGames.map(ug => ug.gameId));
  renderSidebarGenres();

  const statTitlesEl = document.getElementById('store-stat-titles');
  if (statTitlesEl) statTitlesEl.textContent = String(allGames.length);
  const statOwnedEl = document.getElementById('store-stat-owned');
  if (statOwnedEl) statOwnedEl.textContent = String(state.userGames.length);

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
          <button type="button" data-hero-preview="${escapeHtml(src)}" aria-label="Preview screenshot ${i + 1} for ${escapeHtml(hero.title)}" class="relative w-full aspect-video bg-pure-black border border-hairline hover:border-neon-volt rounded overflow-hidden cursor-pointer transition-colors">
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
            <button type="button" class="w-full text-left cursor-pointer" data-game-detail="${g.id}">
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
