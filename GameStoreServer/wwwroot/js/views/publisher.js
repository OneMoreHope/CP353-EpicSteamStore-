import { DEFAULT_GENRES, FALLBACK_IMAGE, MAX_GAME_PRICE, MAX_IMAGE_BYTES } from '../config.js';
import { apiFetch, loadGames } from '../api.js';
import { isPublisherUser, state } from '../state.js';
import {
  escapeHtml,
  formatCurrency,
  getGameArtwork,
  getOrderedGameImages,
  getPublisherName,
  parseGenres,
  resolveImageUrl,
  setBusy,
  setInlineError,
  showToast
} from '../utils.js';
import { renderAll } from '../appActions.js';
import { openModal } from '../components/modals.js';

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

export function renderPublishGenrePicker() {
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
      if (idx >= 0) state.publishSelectedGenres.splice(idx, 1);
      else state.publishSelectedGenres.push(val);
      renderPublishGenrePicker();
      updatePublishPreview();
    });
  });
  if (countEl) {
    const n = state.publishSelectedGenres.length;
    countEl.textContent = n === 0 ? 'Select at least 1' : `${n} selected`;
    countEl.classList.toggle('text-accent-danger', n === 0);
    countEl.classList.toggle('text-neon-volt', n > 0);
  }
}

export function addCustomPublishGenre() {
  const input = document.getElementById('gameCustomGenreInput');
  const raw = (input?.value || '').trim().replace(/,/g, '').slice(0, 50);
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

export function updatePublishPreview() {
  const title = (document.getElementById('gameTitleInput')?.value || '').trim();
  const genre = state.publishSelectedGenres.join(' • ') || 'Select Genre';
  const priceVal = parseFloat(document.getElementById('gamePriceInput')?.value || '0');

  const prevTitle = document.getElementById('publish-preview-title');
  const prevGenre = document.getElementById('publish-preview-genre');
  const prevPrice = document.getElementById('publish-preview-price');
  const prevImg = document.getElementById('publish-preview-img');

  if (prevTitle) prevTitle.textContent = title || 'New Game Title';
  if (prevGenre) prevGenre.textContent = genre || 'RPG';
  if (prevPrice) prevPrice.textContent = !isNaN(priceVal) && priceVal >= 0 ? formatCurrency(priceVal) : formatCurrency(0);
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

export function renderPublishQueue() {
  const grid = document.getElementById('publish-queued-grid');
  const clearBtn = document.getElementById('publish-clear-files-btn');
  const dropzone = document.getElementById('publish-dropzone');
  if (clearBtn) clearBtn.classList.toggle('hidden', state.queuedFiles.length === 0);
  if (dropzone && state.queuedFiles.length > 0) dropzone.classList.remove('border-accent-danger');
  if (!grid) return;

  if (state.queuedFiles.length === 0) {
    grid.innerHTML = `<div class="col-span-full flex items-center gap-3 p-2 rounded bg-near-black border border-deep-charcoal"><img src="${FALLBACK_IMAGE}" alt="Fallback preview" class="w-16 aspect-video object-cover rounded border border-hairline shrink-0" /><span class="font-code text-micro text-silver">No images selected yet (at least 1 required to publish).</span></div>`;
    return;
  }

  grid.innerHTML = state.queuedFiles.map((item, idx) => {
    const isPrimary = idx === state.queuedPrimaryIndex;
    return `
      <div class="bg-near-black border ${isPrimary ? 'border-neon-volt' : 'border-hairline'} rounded overflow-hidden flex flex-col">
        <div class="relative w-full aspect-video bg-pure-black overflow-hidden">
          <img src="${escapeHtml(item.previewUrl)}" alt="${escapeHtml(item.file.name)}" class="absolute inset-0 w-full h-full object-cover object-center" />
          ${isPrimary ? '<span class="absolute top-1 left-1 px-1.5 py-0.5 bg-olive-dark border border-neon-volt text-neon-volt ch-overline text-micro rounded">COVER</span>' : ''}
          <button type="button" data-remove-queued="${idx}" aria-label="Remove ${escapeHtml(item.file.name)}" class="absolute top-1 right-1 w-6 h-6 rounded bg-pure-black/90 border border-hairline text-silver hover:text-accent-danger flex items-center justify-center text-small font-code">×</button>
        </div>
        <div class="p-1.5 flex items-center justify-between gap-1">
          <span class="font-code text-micro text-silver truncate">${escapeHtml(item.file.name)}</span>
          ${isPrimary ? '' : `<button type="button" data-set-queued-primary="${idx}" class="text-micro font-code text-neon-volt hover:underline shrink-0">Cover</button>`}
        </div>
      </div>
    `;
  }).join('');
}

export function clearQueuedPublishFiles() {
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

export function addQueuedPublishFiles(fileList) {
  const incoming = [...(fileList || [])];
  if (incoming.length === 0) return;
  const validExt = /\.(jpe?g|png|webp|gif)$/i;
  const rejected = [];
  for (const file of incoming) {
    const isImg = validExt.test(file.name) && (!file.type || file.type.startsWith('image/'));
    if (!isImg || file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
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
        <p class="font-code text-small text-accent-warning">0 images in database — storefront currently displays fallback artwork. Click <strong>+ Upload Images</strong> above to add artwork.</p>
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
              <button type="button" data-delete-image="${img.id}" class="ch-btn-dark h-7 py-0 px-1.5 text-micro whitespace-nowrap inline-flex items-center justify-center text-silver hover:text-accent-danger" aria-label="Delete ${escapeHtml(img.fileName)}">Delete</button>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

export async function uploadMoreImagesForGame(fileList, refreshAll) {
  if (!state.editingGameId) return;
  const files = [...(fileList || [])];
  if (files.length === 0) return;

  const fd = new FormData();
  files.forEach(f => fd.append('files', f));
  try {
    await apiFetch(`/games/${state.editingGameId}/images`, { method: 'POST', body: fd });
    await refreshAll();
    showToast('Images Uploaded', `Inserted ${files.length} image(s) into PostgreSQL.`);
  } catch (err) {
    showToast('Upload Failed', err.message, true);
  } finally {
    const addInput = document.getElementById('editAddImagesInput');
    if (addInput) addInput.value = '';
  }
}

export async function replaceGameImageFile(imageId, file, refreshAll) {
  if (!state.editingGameId || !imageId || !file) return;
  const fd = new FormData();
  fd.append('file', file);
  try {
    await apiFetch(`/games/${state.editingGameId}/images/${imageId}`, { method: 'PUT', body: fd });
    await refreshAll();
    showToast('Image Updated', `Replaced image #${imageId} in PostgreSQL.`);
  } catch (err) {
    showToast('Replace Failed', err.message, true);
  } finally {
    state.replacingImageId = null;
    const repInput = document.getElementById('editReplaceImageInput');
    if (repInput) repInput.value = '';
  }
}

export async function setPrimaryGameImage(imageId, refreshAll) {
  if (!state.editingGameId || !imageId) return;
  try {
    await apiFetch(`/games/${state.editingGameId}/images/${imageId}/primary`, { method: 'PUT' });
    await refreshAll();
    showToast('Cover Updated', 'Primary store artwork updated in database.');
  } catch (err) {
    showToast('Update Failed', err.message, true);
  }
}

export function startEditGame(gameId) {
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
  if (descEl) descEl.value = game.description || '';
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

export function cancelEditGame() {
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

export function openDeleteGameModal(gameId) {
  const games = state.allGames.length ? state.allGames : state.games;
  const game = games.find(g => g.id === Number(gameId));
  if (!game) return;
  state.deleteTarget = { kind: 'game', game };
  const titleHeading = document.getElementById('delete-modal-title');
  const msgEl = document.getElementById('delete-modal-message');
  const confirmLbl = document.getElementById('delete-modal-confirm-label');
  setInlineError(document.getElementById('delete-error-msg'), [], '');
  if (titleHeading) titleHeading.textContent = 'Remove Catalog Listing';
  if (msgEl) {
    msgEl.innerHTML = `Permanently remove <strong class="text-pure-white">${escapeHtml(game.title)}</strong> and all its images from the catalog? Titles with existing customer orders are protected and cannot be deleted.`;
  }
  if (confirmLbl) confirmLbl.textContent = 'Delete Listing';
  openModal('delete-game-modal', '#delete-game-confirm-btn');
}

export function openDeleteImageModal(gameId, imageId) {
  const games = state.allGames.length ? state.allGames : state.games;
  const game = games.find(g => g.id === Number(gameId));
  const img = (game?.gameImages || []).find(i => i.id === Number(imageId));
  if (!game || !img) return;
  state.deleteTarget = { kind: 'image', gameId: game.id, imageId: img.id, fileName: img.fileName };
  const titleHeading = document.getElementById('delete-modal-title');
  const msgEl = document.getElementById('delete-modal-message');
  const confirmLbl = document.getElementById('delete-modal-confirm-label');
  setInlineError(document.getElementById('delete-error-msg'), [], '');
  if (titleHeading) titleHeading.textContent = 'Delete Image from Database';
  if (msgEl) {
    msgEl.innerHTML = `Permanently delete <strong class="text-pure-white">${escapeHtml(img.fileName)}</strong> from PostgreSQL? If this game has 0 images left, fallback artwork will be shown.`;
  }
  if (confirmLbl) confirmLbl.textContent = 'Delete Image';
  openModal('delete-game-modal', '#delete-game-confirm-btn');
}

export async function publishGame(e) {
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
  const description = (descEl?.value || '').trim();
  const rawPrice = priceEl?.value ?? '';
  const price = rawPrice === '' ? NaN : parseFloat(rawPrice);
  const isEditing = Boolean(state.editingGameId);

  const titleBad = !title;
  const genreBad = state.publishSelectedGenres.length === 0;
  const priceBad = isNaN(price) || price < 0 || price > MAX_GAME_PRICE;
  const filesBad = !isEditing && state.queuedFiles.length === 0;

  setInlineError(errEl, titleBad ? [titleEl] : [], titleBad ? 'Game title is required.' : '');
  if (!titleBad) {
    if (genreBad) setInlineError(errEl, [], 'Select or add at least 1 genre.');
    else if (priceBad) setInlineError(errEl, [priceEl], `Price must be between 0.00 and ${formatCurrency(MAX_GAME_PRICE)}.`);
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
      : (genreBad ? 'Please select or add at least 1 genre.' : (priceBad ? `Price must be between 0.00 and ${formatCurrency(MAX_GAME_PRICE)}.` : 'Please upload at least 1 game image.'));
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
        body: JSON.stringify({ title, description, genre, price: Number(price.toFixed(2)) })
      });
    } else {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('description', description);
      fd.append('genre', genre);
      fd.append('price', String(Number(price.toFixed(2))));
      fd.append('primaryIndex', String(state.queuedPrimaryIndex || 0));
      state.queuedFiles.forEach(item => fd.append('files', item.file));
      saved = await apiFetch('/games', { method: 'POST', body: fd });
    }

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
    setInlineError(errEl, [], err.message || 'Unable to save game.');
    showToast('Save Failed', err.message, true);
  } finally {
    setBusy(submitBtn, false);
    if (!state.editingGameId) {
      const submitLabel = submitBtn?.querySelector('span:first-child');
      if (submitLabel) submitLabel.textContent = 'Publish to Storefront';
    }
  }
}

export function renderPublisher() {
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

  const filterTerm = (document.getElementById('catalogFilterInput')?.value || '').toLowerCase().trim();
  const filtered = ownGames.filter(g =>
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
        <button data-mutation data-delete-game="${g.id}" class="ch-btn-dark h-7 sm:h-8 w-7 sm:w-8 p-0 flex items-center justify-center text-silver hover:text-accent-danger" aria-label="Delete ${escapeHtml(g.title)}" title="Remove Listing" type="button"><span aria-hidden="true" class="material-symbols-outlined text-[15px]">delete</span></button>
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
              <div class="font-code text-micro ${imgCount === 0 ? 'text-accent-warning' : 'text-silver'}">${imgCount === 0 ? '0 imgs (fallback)' : `${imgCount} DB img${imgCount === 1 ? '' : 's'}`}</div>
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
  }).join('') || `<tr><td colspan="6" class="py-8 text-center space-y-2 text-silver font-body-sm"><div>${ownGames.length === 0 ? 'Your studio has not published any games yet.' : 'No matching games found.'}</div>${filterTerm ? '<button type="button" data-action="clear-catalog-filter" class="ch-btn-ghost h-8 px-3 text-small">Reset filter</button>' : ''}</td></tr>`;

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
