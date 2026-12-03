import { MAX_TOPUP_AMOUNT } from '../config.js';
import { apiFetch } from '../api.js';
import { persistUserId, saveCart, state } from '../state.js';
import { formatCurrency, setBusy, setInlineError, showToast } from '../utils.js';
import { refreshAllData, switchView } from '../appActions.js';
import { closeMegaMenus } from './megaMenu.js';
import { closeAccountMenu } from './navbar.js';

let modalReturnFocus = null;

export function focusablesIn(el) {
  if (!el) return [];
  return [...el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter(n => !n.disabled && n.offsetParent !== null);
}

export function openModal(id, initialFocusSelector) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modalReturnFocus = document.activeElement;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  const target = (initialFocusSelector && modal.querySelector(initialFocusSelector)) || focusablesIn(modal)[0];
  if (target) target.focus();
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') modalReturnFocus.focus();
  modalReturnFocus = null;
}

export function openModalId() {
  return ['topup-modal', 'rename-account-modal', 'refund-modal', 'checkout-modal', 'delete-game-modal', 'auth-modal']
    .find(id => !document.getElementById(id)?.classList.contains('hidden'));
}

export function openTopUpModal() {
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

export function closeTopUpModal() {
  closeModal('topup-modal');
}

export async function submitTopUp() {
  const input = document.getElementById('topup-amount-input');
  const errEl = document.getElementById('topup-error-msg');
  const amount = parseFloat(input?.value || '0');
  if (isNaN(amount) || amount <= 0) {
    setInlineError(errEl, [input], 'Enter a top-up amount greater than 0.00 THB.');
    input?.focus();
    return;
  }
  if (amount > MAX_TOPUP_AMOUNT) {
    setInlineError(errEl, [input], `Top-up amount cannot exceed ${formatCurrency(MAX_TOPUP_AMOUNT)} per transaction.`);
    input?.focus();
    return;
  }
  setInlineError(errEl, [input], '');

  const btn = document.getElementById('topup-confirm-btn');
  setBusy(btn, true);
  try {
    const updated = await apiFetch(`/users/${state.userId}:topup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Number(amount.toFixed(2)))
    });
    state.user = updated;
    closeTopUpModal();
    await refreshAllData();
    showToast('Wallet Credited', `Added ${formatCurrency(amount)}. Balance: ${formatCurrency(updated.walletBalance)}`);
  } catch (err) {
    setInlineError(errEl, [input], err.message || 'Top-up failed.');
    showToast('Top-Up Failed', err.message, true);
  } finally {
    setBusy(btn, false);
  }
}

export function openRenameModal() {
  if (!state.userId || !state.user) {
    showToast('Sign In Required', 'Please sign in first to rename your account.', true);
    openAuthModal('login');
    return;
  }
  closeAccountMenu();
  const curEl = document.getElementById('rename-current-label');
  const input = document.getElementById('rename-new-username');
  const errEl = document.getElementById('rename-error-msg');
  if (curEl) curEl.textContent = `${state.user.username} (${state.user.role || 'customer'})`;
  if (input) input.value = state.user.username || '';
  setInlineError(errEl, [input], '');
  openModal('rename-account-modal', '#rename-new-username');
}

export function closeRenameModal() {
  closeModal('rename-account-modal');
}

export async function submitRenameAccount(e) {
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

export function openRefundModalByOrderId(orderId) {
  const orders = state.user?.orders || [];
  const order = orders.find(o => o.id === Number(orderId));
  if (!order) return;
  const allGames = state.allGames.length ? state.allGames : state.games;
  const gObj = allGames.find(item => item.id === order.gameId);
  const title = gObj ? gObj.title : `Game #${order.gameId}`;
  openRefundModal(order.id, title, Number(order.purchasedPrice));
}

export function openRefundModal(orderId, gameTitle, price) {
  state.refundTarget = { orderId, title: gameTitle, price };
  const orderEl = document.getElementById('modal-order-id');
  const titleEl = document.getElementById('modal-game-title');
  const priceEl = document.getElementById('modal-game-price');
  setInlineError(document.getElementById('refund-error-msg'), [], '');

  if (orderEl) orderEl.textContent = `Order #${orderId}`;
  if (titleEl) titleEl.textContent = gameTitle;
  if (priceEl) priceEl.textContent = formatCurrency(price);
  openModal('refund-modal', '#refund-confirm-btn');
}

export function closeRefundModal() {
  closeModal('refund-modal');
}

export async function confirmRefundAction() {
  if (!state.refundTarget) return;
  const { orderId, title, price } = state.refundTarget;
  const btn = document.getElementById('refund-confirm-btn');
  const errEl = document.getElementById('refund-error-msg');
  setInlineError(errEl, [], '');
  setBusy(btn, true);
  try {
    await apiFetch(`/orders/${orderId}:refund`, { method: 'POST' });
    closeRefundModal();
    await refreshAllData();
    showToast('Refund Authorized', `${title} removed from library. ${formatCurrency(price)} returned to wallet.`);
  } catch (err) {
    setInlineError(errEl, [], err.message || 'Refund failed.');
    showToast('Refund Failed', err.message, true);
  } finally {
    setBusy(btn, false);
  }
}

export function closeDeleteGameModal() {
  state.deleteTarget = null;
  setInlineError(document.getElementById('delete-error-msg'), [], '');
  closeModal('delete-game-modal');
}

export async function confirmDeleteGameAction(onDeletedGame) {
  if (!state.deleteTarget) return;
  const target = state.deleteTarget;
  const btn = document.getElementById('delete-game-confirm-btn');
  const errEl = document.getElementById('delete-error-msg');
  setInlineError(errEl, [], '');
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
      onDeletedGame?.(g.id);
      state.cartIds = state.cartIds.filter(id => id !== g.id);
      saveCart();
      await refreshAllData();
      showToast('Listing Removed', `${g.title} removed from catalog.`);
    }
  } catch (err) {
    setInlineError(errEl, [], err.message || 'Delete failed.');
    showToast('Delete Failed', err.message, true);
  } finally {
    setBusy(btn, false);
  }
}

export function switchAuthTab(tab = 'login') {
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
      leftTitle.textContent = 'Create your RachaPRO account';
      leftDesc.textContent = 'Register with just a username and password to access the storefront, library, and RachaPRO Wallet.';
    } else if (tab === 'reset') {
      leftTitle.textContent = 'Reset your password';
      leftDesc.textContent = 'Set a new password directly using your registered username.';
    } else {
      leftTitle.textContent = 'Sign in to your digital game library';
      leftDesc.textContent = 'Browse official PC releases, manage your library, and use your RachaPRO Wallet across all screens.';
    }
  }

  setInlineError(document.getElementById('login-error-msg'), [document.getElementById('login-username'), document.getElementById('login-password')], '');
  setInlineError(document.getElementById('reg-error-msg'), [document.getElementById('reg-username'), document.getElementById('reg-password'), document.getElementById('reg-confirm')], '');
  setInlineError(document.getElementById('reset-error-msg'), [document.getElementById('reset-username'), document.getElementById('reset-password'), document.getElementById('reset-confirm')], '');
}

export function openAuthModal(tab = 'login') {
  closeAccountMenu();
  closeMegaMenus();
  document.getElementById('mobile-nav-drawer')?.classList.add('hidden');
  document.getElementById('mobile-menu-btn')?.setAttribute('aria-expanded', 'false');
  switchAuthTab(tab);
  const focusSel = tab === 'register' ? '#reg-username' : (tab === 'reset' ? '#reset-username' : '#login-username');
  openModal('auth-modal', focusSel);
}

export function closeAuthModal() {
  closeModal('auth-modal');
}

export function selectDemoPreset(username, autofillInputs = false) {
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

export function updateRegPasswordStrength() {
  const pw = document.getElementById('reg-password')?.value || '';
  const bar = document.getElementById('reg-strength-bar');
  const lbl = document.getElementById('reg-strength-label');
  if (!bar || !lbl) return;

  if (pw.length === 0) {
    bar.style.width = '0%';
    bar.className = 'h-full w-0 bg-neon-volt transition-all duration-200';
    lbl.textContent = 'Minimum 4 characters (e.g. 1234)';
    lbl.className = 'font-code text-micro text-silver shrink-0';
  } else if (pw.length < 4) {
    bar.style.width = '25%';
    bar.className = 'h-full bg-accent-danger transition-all duration-200';
    lbl.textContent = 'Too short (minimum 4 characters)';
    lbl.className = 'font-code text-micro text-accent-danger shrink-0';
  } else if (pw.length < 8) {
    bar.style.width = '50%';
    bar.className = 'h-full bg-neon-volt transition-all duration-200';
    lbl.textContent = 'Ready to use';
    lbl.className = 'font-code text-micro text-neon-volt shrink-0';
  } else {
    const hasMix = /[a-zA-Z]/.test(pw) && /\d/.test(pw);
    bar.style.width = hasMix ? '100%' : '75%';
    bar.className = 'h-full bg-forest-green transition-all duration-200';
    lbl.textContent = hasMix ? 'Strong password' : 'Moderate strength';
    lbl.className = 'font-code text-micro text-neon-volt shrink-0';
  }
}

export async function submitLogin(e) {
  if (e) e.preventDefault();
  const uEl = document.getElementById('login-username');
  const pEl = document.getElementById('login-password');
  const remEl = document.getElementById('login-remember-check');
  const errEl = document.getElementById('login-error-msg');
  const btn = document.getElementById('login-submit-btn');

  const username = (uEl?.value || '').trim();
  const password = pEl?.value || '';
  if (!username || !password) {
    setInlineError(errEl, [!username ? uEl : null, !password ? pEl : null].filter(Boolean), 'Please enter both username and password.');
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

export async function submitRegister(e) {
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

  if (username.length < 2 || username.length > 100) {
    setInlineError(errEl, [uEl], 'Username must be between 2 and 100 characters.');
    uEl?.focus();
    return;
  }
  if (password.length < 4) {
    setInlineError(errEl, [pEl], 'Password must be at least 4 characters.');
    pEl?.focus();
    return;
  }
  if (password !== confirmPassword) {
    setInlineError(errEl, [pEl, cEl], 'Password and Confirm Password do not match.');
    cEl?.focus();
    return;
  }
  if (termsEl && !termsEl.checked) {
    setInlineError(errEl, [], 'Please accept the Terms of Service and Privacy Policy.');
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

export async function submitResetPassword(e) {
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
    setInlineError(errEl, [uEl], 'Please enter the username to reset.');
    uEl?.focus();
    return;
  }
  if (newPassword.length < 4) {
    setInlineError(errEl, [pEl], 'New password must be at least 4 characters.');
    pEl?.focus();
    return;
  }
  if (newPassword !== confirmPassword) {
    setInlineError(errEl, [pEl, cEl], 'New password and confirmation do not match.');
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
    showToast('Reset Failed', err.message, true);
  } finally {
    setBusy(btn, false);
  }
}

export async function signOutUser() {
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

export async function switchDemoUser(userId) {
  closeAccountMenu();
  persistUserId(Number(userId), true);
  state.userId = Number(userId);
  state.selectedLibGameId = null;
  state.runningGameId = null;
  await refreshAllData();
  showToast('Account Switched', `Active account: ${state.user?.username || 'User #' + userId}`);
}
