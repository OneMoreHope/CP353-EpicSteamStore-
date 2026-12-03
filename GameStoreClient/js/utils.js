import { FALLBACK_IMAGE, PUBLISHER_NAMES, REFUND_WINDOW_MS } from './config.js';
import { state } from './state.js';

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseGenres(raw) {
  if (Array.isArray(raw)) {
    return raw.map(x => String(x || '').trim()).filter(Boolean);
  }
  if (!raw) return [];
  const seen = new Set();
  const out = [];
  String(raw).split(',').forEach(part => {
    const clean = part.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  });
  return out;
}

export function getPublisherName(game) {
  return game?.publisherName || PUBLISHER_NAMES[game?.publisherId] || `Publisher #${game?.publisherId || '?'}`;
}

export function getOrderedGameImages(game) {
  const imgs = Array.isArray(game?.gameImages) ? game.gameImages : [];
  return [...imgs].sort((a, b) =>
    Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
    || (Number(a.sortOrder || 0) - Number(b.sortOrder || 0))
    || (Number(a.id || 0) - Number(b.id || 0))
  );
}

export function resolveImageUrl(img) {
  if (!img || !img.url) return FALLBACK_IMAGE;
  const raw = String(img.url);
  const sep = raw.includes('?') ? '&' : '?';
  const ver = img.createdAt ? encodeURIComponent(String(img.createdAt)) : String(img.id || 0);
  return `${state.resolvedBaseUrl}${raw}${sep}v=${ver}`;
}

export function getGameArtwork(game) {
  const ordered = getOrderedGameImages(game);
  return ordered.length > 0 ? resolveImageUrl(ordered[0]) : FALLBACK_IMAGE;
}

export function getGameGallery(game) {
  const ordered = getOrderedGameImages(game);
  return ordered.length > 0 ? ordered.map(resolveImageUrl) : [FALLBACK_IMAGE];
}

export function getGameDescription(game) {
  const dbDesc = String(game?.description || '').trim();
  if (dbDesc) return dbDesc;

  const t = String(game?.title || '').toLowerCase();
  if (t.includes('cyberpunk')) return 'Explore the megalopolis of Night City in a story-driven open-world RPG packed with cyberware, builds, and branching missions.';
  if (t.includes('witcher')) return 'Track monsters for coin across war-torn kingdoms in a massive dark-fantasy RPG with meaningful story consequences.';
  if (t.includes('monster')) return 'Hunt colossal beasts across dynamic ecosystems, forge masterwork gear from fallen foes, and master 14 weapon classes.';
  if (t.includes('resident')) return 'Survive relentless bioterror and scarce resources in a tense modern survival-horror campaign rebuilt from the ground up.';
  return `Instant PC digital release in ${game?.genre || 'PC'} category with cloud library access and 14-day self-service refund eligibility.`;
}

export function getGameSpecs(game) {
  const g = String(game?.genre || '').toLowerCase();
  if (g.includes('horror')) {
    return {
      min: ['Windows 10 64-bit', 'Core i5-8400 / Ryzen 3 3100', '16 GB RAM', 'GTX 1070 / RX 5600 XT'],
      rec: ['Windows 11 64-bit', 'Core i7-10700 / Ryzen 5 5600X', '16 GB Dual-Channel', 'RTX 3070 / RX 6800']
    };
  }
  if (g.includes('action')) {
    return {
      min: ['Windows 10 64-bit (DX12)', 'Core i5-10600 / Ryzen 5 3600', '16 GB RAM', 'RTX 2060 Super / RX 6600 XT'],
      rec: ['Windows 11 64-bit', 'Core i7-12700K / Ryzen 7 5800X3D', '32 GB DDR5 RAM', 'RTX 4070 / RX 7800 XT']
    };
  }
  if (g.includes('strategy') || g.includes('indie')) {
    return {
      min: ['Windows 10 64-bit', 'Core i3-10100 / Ryzen 3 3100', '8 GB RAM', 'GTX 1050 Ti / RX 570'],
      rec: ['Windows 11 64-bit', 'Core i5-12400 / Ryzen 5 5600', '16 GB RAM', 'RTX 3060 / RX 6600 XT']
    };
  }
  return {
    min: ['Windows 10 64-bit', 'Core i5-10400 / Ryzen 5 3600', '16 GB RAM', 'NVIDIA RTX 2060 / RX 6600'],
    rec: ['Windows 11 64-bit', 'Core i7-13700K / Ryzen 7 7800X3D', '32 GB DDR5 RAM', 'RTX 4070 Ti / Radeon RX 7900 XT']
  };
}

export function formatCurrency(val) {
  const num = Number(val || 0);
  const formatted = Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${num < 0 ? '-' : ''}${formatted} THB`;
}

export function formatDate(val) {
  if (!val) return '';
  const d = new Date(val);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(val) {
  if (!val) return '';
  const d = new Date(val);
  return isNaN(d.getTime()) ? '' : d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function isRefundable(order) {
  if (!order || order.status !== 1) return false;
  if (!order.purchasedAt) return true;
  return Date.now() - new Date(order.purchasedAt).getTime() <= REFUND_WINDOW_MS;
}

export function setInlineError(msgEl, inputs, message) {
  inputs.forEach(el => {
    if (!el) return;
    el.classList.toggle('border-accent-danger', Boolean(message));
    if (message) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  });
  if (!msgEl) return;
  if (message) {
    msgEl.textContent = message;
    msgEl.classList.remove('hidden');
  } else {
    msgEl.textContent = '';
    msgEl.classList.add('hidden');
  }
}

export function setBusy(btn, busy) {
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

export function showToast(title, desc, isError = false) {
  const toast = document.getElementById('status-toast');
  const titleEl = document.getElementById('toast-title');
  const descEl = document.getElementById('toast-desc');
  const iconEl = document.getElementById('toast-icon');
  if (!toast || !titleEl || !descEl) return;

  titleEl.textContent = title;
  descEl.textContent = desc;
  if (isError) {
    toast.classList.remove('border-l-accent-discount');
    toast.classList.add('border-l-accent-danger', 'bg-olive-dark');
    if (iconEl) {
      iconEl.textContent = 'error';
      iconEl.classList.remove('text-accent-discount');
      iconEl.classList.add('text-accent-danger');
    }
  } else {
    toast.classList.remove('border-l-accent-danger', 'bg-olive-dark');
    toast.classList.add('border-l-accent-discount');
    if (iconEl) {
      iconEl.textContent = 'bolt';
      iconEl.classList.remove('text-accent-danger');
      iconEl.classList.add('text-accent-discount');
    }
  }

  toast.classList.remove('-translate-y-4', 'opacity-0', 'pointer-events-none');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.add('-translate-y-4', 'opacity-0', 'pointer-events-none');
  }, 4000);
}
