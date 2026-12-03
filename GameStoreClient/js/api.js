import { API_TIMEOUT_MS } from './config.js';
import { state } from './state.js';
import { escapeHtml } from './utils.js';

export async function detectApiBase() {
  const isServerOrigin =
    window.location.protocol.startsWith('http') &&
    ['5000', '5150', '7150'].includes(window.location.port);

  if (isServerOrigin) {
    state.resolvedBaseUrl = '';
    return state.resolvedBaseUrl;
  }

  for (const candidate of ['http://localhost:5150', 'https://localhost:7150', 'http://localhost:5000']) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${candidate}/gamestore/v1/games?limit=1`, { method: 'GET', signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        state.resolvedBaseUrl = candidate;
        return state.resolvedBaseUrl;
      }
    } catch {
      /* try next candidate */
    }
  }
  state.resolvedBaseUrl = 'http://localhost:5150';
  return state.resolvedBaseUrl;
}

function extractErrorMessage(payload, status) {
  if (typeof payload === 'string' && payload.trim()) {
    return payload;
  }
  if (payload && typeof payload === 'object') {
    if (payload.errors && typeof payload.errors === 'object') {
      const firstErr = Object.values(payload.errors).flat().find(Boolean);
      if (firstErr) return String(firstErr);
    }
    if (payload.detail) return String(payload.detail);
    if (payload.message) return String(payload.message);
    if (payload.title) return String(payload.title);
  }
  return `HTTP ${status}`;
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.userId) headers.set('X-User-Id', String(state.userId));

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const res = await fetch(`${state.resolvedBaseUrl}/gamestore/v1${path}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal
    });

    const ct = res.headers.get('content-type') || '';
    const isJson = ct.includes('application/json') || ct.includes('application/problem+json');
    const payload = isJson ? await res.json() : await res.text();

    if (!res.ok) {
      let msg = extractErrorMessage(payload, res.status);
      msg = String(msg).split(/\r?\n/)[0].trim();
      if (msg.length > 180) msg = msg.slice(0, 177) + '…';
      throw new Error(msg);
    }

    state.apiOnline = true;
    return payload;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out — GameStoreServer took too long to respond.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function setApiStatusBadge(online, errorMsg = '') {
  document.querySelectorAll('[data-api-status]').forEach(el => {
    if (online) {
      el.innerHTML = '<span class="w-2 h-2 bg-neon-volt rounded-full animate-pulse"></span> API: CONNECTED';
      el.classList.remove('text-accent-warning', 'text-accent-danger');
      el.classList.add('text-neon-volt');
    } else {
      const reason = errorMsg.length > 48 ? errorMsg.slice(0, 45) + '…' : errorMsg;
      el.title = errorMsg;
      el.innerHTML = `<span class="w-2 h-2 bg-red-500 rounded-full"></span> API OFFLINE${reason ? ' (' + escapeHtml(reason) + ')' : ''}`;
      el.classList.remove('text-neon-volt', 'text-accent-warning');
      el.classList.add('text-accent-danger');
    }
  });

  document.querySelectorAll('[data-mutation]').forEach(btn => {
    if (!online) btn.disabled = true;
    else if (btn.id !== 'cart-checkout-btn') btn.disabled = false;
  });
}

export async function loadUser(userId = state.userId) {
  if (!userId) {
    state.userId = null;
    state.user = null;
    return null;
  }
  state.userId = Number(userId);
  state.user = await apiFetch(`/users/${state.userId}`);
  return state.user;
}

export async function loadUserGames(userId = state.userId) {
  if (!userId) {
    state.userGames = [];
    return [];
  }
  const data = await apiFetch(`/users/${userId}/games`);
  state.userGames = Array.isArray(data) ? data : [];
  return state.userGames;
}

export async function loadGames(genre = state.activeGenre, search = state.searchQuery) {
  const params = new URLSearchParams();
  if (genre && genre.toLowerCase() !== 'all') params.set('genre', genre);
  if (search && search.trim()) params.set('search', search.trim());
  const qs = params.toString();
  const games = await apiFetch(`/games${qs ? '?' + qs : ''}`);
  state.games = Array.isArray(games) ? games : [];
  if (!qs) state.allGames = state.games;
  return state.games;
}
