import { state } from '../state.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatDateTime,
  getGameArtwork,
  isRefundable,
  showToast
} from '../utils.js';
import { openRefundModal } from '../components/modals.js';

export function renderLibrary() {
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
          <button type="button" data-open-library="${ug.gameId}" class="text-left w-full">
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
        showToast('Game Running', `${game.title} launched in RachaPRO Client mode.`);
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

  const skuEl = document.getElementById('lib-disk-sku');
  const userEl = document.getElementById('lib-disk-user');
  const walEl = document.getElementById('lib-disk-wallet');
  if (skuEl) skuEl.textContent = 'Digital Edition';
  if (userEl && state.user) userEl.textContent = state.user.username;
  if (walEl && state.user) walEl.textContent = formatCurrency(state.user.walletBalance);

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
