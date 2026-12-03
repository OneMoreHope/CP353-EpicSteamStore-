import { FALLBACK_IMAGE } from '../config.js';
import { apiFetch } from '../api.js';
import { state } from '../state.js';
import {
  escapeHtml,
  formatCurrency,
  getGameArtwork,
  getGameDescription,
  getGameGallery,
  getGameSpecs,
  getPublisherName,
  showToast
} from '../utils.js';
import {
  addToCart,
  openLibraryGame,
  switchView,
  updateDocumentTitle
} from '../appActions.js';

export async function openGameDetail(gameId, options = {}) {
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

export function renderDetail() {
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

  const afterEl = document.getElementById('detail-wallet-after');
  if (afterEl) {
    const after = Number(state.user?.walletBalance || 0) - Number(g.price || 0);
    if (owned) {
      afterEl.textContent = 'Already in your library';
      afterEl.className = 'font-code text-body-sm text-neon-volt';
    } else if (after < 0) {
      afterEl.textContent = `Wallet after purchase: ${formatCurrency(after)} — top up first`;
      afterEl.className = 'font-code text-body-sm text-accent-warning';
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
        <button aria-pressed="${idx === 0}" class="thumb-btn relative w-full aspect-video bg-near-black ${idx === 0 ? 'border-2 border-accent-discount' : 'border border-hairline hover:border-hairline-strong'} rounded overflow-hidden transition-all" data-select-thumb="${escapeHtml(src)}" type="button">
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

export function selectDetailThumb(btn, src) {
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
