const STORAGE_KEYS = {
  userId: 'rachapro_user_id',
  cartIds: 'rachapro_cart_ids'
};

const LEGACY_STORAGE_KEYS = {
  userId: 'vault_user_id',
  cartIds: 'vault_cart_ids',
  customDescriptions: 'vault_custom_descriptions'
};

function migrateLegacyStorage() {
  try {
    const legacyUid = localStorage.getItem(LEGACY_STORAGE_KEYS.userId);
    if (legacyUid !== null && localStorage.getItem(STORAGE_KEYS.userId) === null) {
      localStorage.setItem(STORAGE_KEYS.userId, legacyUid);
    }
    const legacySessionUid = sessionStorage.getItem(LEGACY_STORAGE_KEYS.userId);
    if (legacySessionUid !== null && sessionStorage.getItem(STORAGE_KEYS.userId) === null) {
      sessionStorage.setItem(STORAGE_KEYS.userId, legacySessionUid);
    }
    const legacyCart = localStorage.getItem(LEGACY_STORAGE_KEYS.cartIds);
    if (legacyCart !== null && localStorage.getItem(STORAGE_KEYS.cartIds) === null) {
      localStorage.setItem(STORAGE_KEYS.cartIds, legacyCart);
    }
    localStorage.removeItem(LEGACY_STORAGE_KEYS.userId);
    sessionStorage.removeItem(LEGACY_STORAGE_KEYS.userId);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.cartIds);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.customDescriptions);
  } catch {
    /* ignore storage access errors */
  }
}

migrateLegacyStorage();

function getInitialUserId() {
  const raw = localStorage.getItem(STORAGE_KEYS.userId) ?? sessionStorage.getItem(STORAGE_KEYS.userId);
  if (raw === 'guest') return null;
  const parsed = parseInt(raw || '1', 10);
  return isNaN(parsed) || parsed <= 0 ? 1 : parsed;
}

function loadCartIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.cartIds) || '[]');
    return Array.isArray(parsed) ? parsed.filter(id => Number.isInteger(id) && id > 0) : [];
  } catch {
    return [];
  }
}

export function persistUserId(userId, remember = true) {
  if (!userId) {
    localStorage.setItem(STORAGE_KEYS.userId, 'guest');
    sessionStorage.removeItem(STORAGE_KEYS.userId);
    return;
  }
  if (remember) {
    localStorage.setItem(STORAGE_KEYS.userId, String(userId));
    sessionStorage.removeItem(STORAGE_KEYS.userId);
  } else {
    sessionStorage.setItem(STORAGE_KEYS.userId, String(userId));
    localStorage.removeItem(STORAGE_KEYS.userId);
  }
}

export function saveCart() {
  localStorage.setItem(STORAGE_KEYS.cartIds, JSON.stringify(state.cartIds));
}

export const state = {
  resolvedBaseUrl: '',
  userId: getInitialUserId(),
  user: null,
  games: [],
  allGames: [],
  userGames: [],
  cartIds: loadCartIds(),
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

export function isPublisherUser() {
  return Boolean(state.user && String(state.user.role || '').toLowerCase() === 'publisher');
}
