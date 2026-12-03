import { FALLBACK_IMAGE } from './config.js';
import { detectApiBase, loadGames, setApiStatusBadge } from './api.js';
import { state } from './state.js';
import { escapeHtml, formatCurrency, getGameArtwork, setInlineError, showToast } from './utils.js';
import {
  addToCart,
  applyGenreFilter,
  clearCart,
  clearStoreFilters,
  openLibraryGame,
  refreshAllData,
  registerAppHandlers,
  removeFromCart,
  setHeroIndex,
  switchView
} from './appActions.js';
import { closeAccountMenu, renderNavbar } from './components/navbar.js';
import { closeMegaMenus, handleMegaAction, openMegaMenu, renderMegaPanels } from './components/megaMenu.js';
import {
  closeAuthModal,
  closeDeleteGameModal,
  closeModal,
  closeRefundModal,
  closeRenameModal,
  closeTopUpModal,
  confirmDeleteGameAction,
  confirmRefundAction,
  focusablesIn,
  openAuthModal,
  openModalId,
  openRefundModal,
  openRefundModalByOrderId,
  openRenameModal,
  openTopUpModal,
  selectDemoPreset,
  signOutUser,
  submitLogin,
  submitRegister,
  submitRenameAccount,
  submitResetPassword,
  submitTopUp,
  switchAuthTab,
  switchDemoUser,
  updateRegPasswordStrength
} from './components/modals.js';
import {
  renderCatalogOffline,
  renderCatalogSkeleton,
  renderGenrePills,
  renderStore,
  syncGenreControls
} from './views/store.js';
import { openGameDetail, renderDetail, selectDetailThumb } from './views/detail.js';
import { checkoutCart, closeCheckoutModal, openCheckoutModal, renderCart } from './views/cart.js';
import { renderLibrary } from './views/library.js';
import {
  addCustomPublishGenre,
  addQueuedPublishFiles,
  cancelEditGame,
  clearQueuedPublishFiles,
  openDeleteGameModal,
  openDeleteImageModal,
  publishGame,
  renderPublisher,
  renderPublishGenrePicker,
  renderPublishQueue,
  replaceGameImageFile,
  setPrimaryGameImage,
  startEditGame,
  updatePublishPreview,
  uploadMoreImagesForGame
} from './views/publisher.js';

registerAppHandlers({
  renderNavbar,
  renderGenrePills,
  syncGenreControls,
  renderCatalogSkeleton,
  renderCatalogOffline,
  renderStore,
  renderDetail,
  renderCart,
  renderLibrary,
  renderPublisher,
  openAuthModal,
  closeMegaMenus,
  openGameDetail
});

async function retryConnection() {
  setApiStatusBadge(false, 'retrying');
  renderCatalogSkeleton();
  await detectApiBase();
  await refreshAllData();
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

function syncSearchClearBtn() {
  const navSearch = document.getElementById('nav-search-input');
  const clearBtn = document.getElementById('nav-search-clear-btn');
  if (clearBtn && navSearch) {
    clearBtn.classList.toggle('hidden', !navSearch.value.trim());
  }
}

function bindEvents() {
  const kbdBtn = document.getElementById('nav-search-kbd');
  if (kbdBtn) {
    const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
    kbdBtn.textContent = isMac ? '⌘K' : 'Ctrl+K';
  }

  document.addEventListener('error', e => {
    const target = e.target;
    if (target && target.tagName === 'IMG' && !target.dataset.fallbackApplied) {
      target.dataset.fallbackApplied = '1';
      target.src = FALLBACK_IMAGE;
    }
  }, true);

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
      handleMegaAction(megaActEl.getAttribute('data-mega-act'), megaActEl.getAttribute('data-mega-val') || '', {
        renderStore,
        openTopUpModal,
        openAuthModal
      });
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
      setPrimaryGameImage(Number(setPrimaryImgEl.getAttribute('data-set-primary-image')), refreshAllData);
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
  document.getElementById('delete-game-confirm-btn')?.addEventListener('click', () => {
    confirmDeleteGameAction(deletedId => {
      if (state.editingGameId === deletedId) cancelEditGame();
    });
  });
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

  const renderSuggest = raw => {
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

  const setSuggestActive = i => {
    const opts = suggestList ? [...suggestList.querySelectorAll('[data-suggest-index]')] : [];
    if (opts.length === 0) return;
    suggestActive = (i + opts.length) % opts.length;
    opts.forEach((el, idx) => el.setAttribute('aria-selected', String(idx === suggestActive)));
    navSearch?.setAttribute('aria-activedescendant', opts[suggestActive].id);
    opts[suggestActive].scrollIntoView({ block: 'nearest' });
  };

  const pickSuggest = i => {
    const g = suggestItems[i];
    if (!g) return;
    closeSuggest();
    navSearch?.blur();
    openGameDetail(g.id);
  };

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
  document.getElementById('editAddImagesInput')?.addEventListener('change', e => uploadMoreImagesForGame(e.target.files, refreshAllData));
  document.getElementById('editReplaceImageInput')?.addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (f && state.replacingImageId) replaceGameImageFile(state.replacingImageId, f, refreshAllData);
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

  // Backdrop click closes all modals (including rename-account-modal)
  ['topup-modal', 'rename-account-modal', 'refund-modal', 'checkout-modal', 'delete-game-modal', 'auth-modal'].forEach(id => {
    document.getElementById(id)?.addEventListener('mousedown', e => {
      if (e.target === e.currentTarget) closeModal(id);
    });
  });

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

document.addEventListener('DOMContentLoaded', async () => {
  bindEvents();
  renderCatalogSkeleton();
  await detectApiBase();
  await refreshAllData();
  await applyHashNavigation();
});
