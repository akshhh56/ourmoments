const START_DATE = new Date('2026-12-24T01:38:00+05:30').getTime();
const THEMES = [
  { id: '2027', label: '❄ 2027' },
  { id: 'morning', label: '☀ Morning' },
  { id: 'evening', label: '◐ Evening' },
  { id: 'night', label: '☾ Night' }
];
let themeIdx = 0;
let currentUser = localStorage.getItem('om_user') || 'Aksh';

// One-click theme cycle button
function applyTheme(idx) {
  themeIdx = (idx + THEMES.length) % THEMES.length;
  const t = THEMES[themeIdx];
  document.documentElement.setAttribute('data-theme', t.id);
  const btn = document.getElementById('theme-cycle-btn');
  if (btn) btn.textContent = t.label;
  localStorage.setItem('om_theme_idx', String(themeIdx));
}
applyTheme(parseInt(localStorage.getItem('om_theme_idx') || '0', 10));
document.getElementById('theme-cycle-btn')?.addEventListener('click', () => applyTheme(themeIdx + 1));
document.getElementById('drawer-theme-btn')?.addEventListener('click', () => applyTheme(themeIdx + 1));

// Snowflakes for 2027 theme
const snowLayer = document.getElementById('snow-layer');
if (snowLayer) {
  for (let i = 0; i < 24; i++) {
    const f = document.createElement('div');
    f.className = 'flake';
    const size = (Math.random() * 3 + 2).toFixed(1);
    f.style.cssText = `width:${size}px;height:${size}px;left:${(Math.random() * 100).toFixed(1)}%;animation-duration:${(Math.random() * 6 + 6).toFixed(1)}s;animation-delay:-${(Math.random() * 8).toFixed(1)}s;`;
    snowLayer.appendChild(f);
  }
}

// Drawer controls
const drawer = document.getElementById('drawer');
const backdrop = document.getElementById('drawer-backdrop');
const toggleDrawer = (open) => {
  drawer?.classList.toggle('open', open);
  backdrop?.classList.toggle('open', open);
};
document.getElementById('drawer-open-btn')?.addEventListener('click', () => toggleDrawer(true));
backdrop?.addEventListener('click', () => toggleDrawer(false));

function updateUserUI() {
  const akshBtn = document.getElementById('switch-aksh');
  const pariBtn = document.getElementById('switch-pari');
  if (akshBtn) akshBtn.textContent = currentUser === 'Aksh' ? 'Viewing as: Aksh ✓' : 'Switch to: Aksh';
  if (pariBtn) pariBtn.textContent = currentUser === 'Pari' ? 'Viewing as: Pari ✓' : 'Switch to: Pari';
  localStorage.setItem('om_user', currentUser);
  renderHeartCounts();
}
document.getElementById('switch-aksh')?.addEventListener('click', () => {
  currentUser = 'Aksh';
  updateUserUI();
  toggleDrawer(false);
  fetchHearts();
});
document.getElementById('switch-pari')?.addEventListener('click', () => {
  currentUser = 'Pari';
  updateUserUI();
  toggleDrawer(false);
  fetchHearts();
});
document.querySelectorAll('[data-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.jump)?.scrollIntoView({ behavior: 'smooth' });
    toggleDrawer(false);
  });
});

// SQL / SUPABASE PASSWORD LOCK (/api/db?action=verify)
const lockScreen = document.getElementById('lock-screen');
const pinInput = document.getElementById('pin-input');
const lockError = document.getElementById('lock-error');
const unlockBtn = document.getElementById('unlock-btn');

if (sessionStorage.getItem('om_unlocked') === '1') {
  lockScreen?.classList.add('hidden');
}

async function verifyPin() {
  const pin = (pinInput?.value || '').trim();
  if (!pin) return;
  if (unlockBtn) {
    unlockBtn.textContent = 'Checking...';
    unlockBtn.disabled = true;
  }
  if (lockError) lockError.textContent = '';

  try {
    const res = await fetch('/api/db?action=verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: pin })
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      sessionStorage.setItem('om_unlocked', '1');
      lockScreen?.classList.add('hidden');
      if (pinInput) pinInput.value = '';
      fetchHearts();
    } else if (lockError) {
      lockError.textContent = data.error || 'Incorrect passcode';
    }
  } catch {
    if (lockError) lockError.textContent = 'Could not reach database server';
  } finally {
    if (unlockBtn) {
      unlockBtn.textContent = 'Unlock';
      unlockBtn.disabled = false;
    }
  }
}
unlockBtn?.addEventListener('click', verifyPin);
pinInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') verifyPin(); });
document.getElementById('lock-now-btn')?.addEventListener('click', () => {
  sessionStorage.removeItem('om_unlocked');
  lockScreen?.classList.remove('hidden');
  toggleDrawer(false);
});

// LIVE TIMER
function tickTimer() {
  const diff = Math.max(0, Date.now() - START_DATE);
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('t-days', Math.floor(diff / 86400000));
  set('t-hours', Math.floor((diff / 3600000) % 24));
  set('t-mins', Math.floor((diff / 60000) % 60));
  set('t-secs', Math.floor((diff / 1000) % 60));
}
tickTimer();
setInterval(tickTimer, 1000);

// SLIM SCROLL LINE
window.addEventListener('scroll', () => {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pct = Math.min(100, Math.max(12, (window.scrollY / max) * 100));
  const fill = document.getElementById('scroll-line-fill');
  if (fill) fill.style.height = pct + '%';
}, { passive: true });

// FIXED "I MISS YOU" BUTTON (OPTIMISTIC BATCHING -> NEVER GETS STUCK ON 38 TAPS)
const totals = { Aksh: 0, Pari: 0 };
let pendingCount = 0;
let flushTimer = null;
let isFlushing = false;

const missBtn = document.getElementById('miss-you-btn');
const missCountEl = document.getElementById('miss-you-count');
const pendingStatus = document.getElementById('pending-status');

function renderHeartCounts() {
  const a = document.getElementById('aksh-hearts');
  const p = document.getElementById('pari-hearts');
  if (a) a.textContent = totals.Aksh;
  if (p) p.textContent = totals.Pari;
  if (missCountEl) missCountEl.textContent = totals[currentUser] + pendingCount;
}

async function fetchHearts() {
  try {
    const res = await fetch(`/api/db?action=dashboard&user=${encodeURIComponent(currentUser)}`);
    const data = await res.json();
    if (res.ok && data.missTotals) {
      totals.Aksh = Number(data.missTotals.Aksh) || 0;
      totals.Pari = Number(data.missTotals.Pari) || 0;
      renderHeartCounts();
    }
  } catch {}
}

async function flushHearts() {
  if (isFlushing || pendingCount <= 0) return;
  isFlushing = true;
  const batch = pendingCount;
  const sender = currentUser;
  if (pendingStatus) pendingStatus.textContent = `Sending ${batch} hearts...`;

  try {
    const res = await fetch('/api/db?action=miss', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender, count: batch })
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      pendingCount = Math.max(0, pendingCount - batch);
      const saved = Number(data.saved) || batch;
      totals[sender] = (Number(totals[sender]) || 0) + saved;
      if (pendingStatus) pendingStatus.textContent = `Sent ${saved} hearts ✓`;
      renderHeartCounts();
    } else if (pendingStatus) {
      pendingStatus.textContent = 'Retrying send...';
    }
  } catch {
    if (pendingStatus) pendingStatus.textContent = 'Offline — will retry';
  } finally {
    isFlushing = false;
    if (pendingCount > 0) {
      flushTimer = setTimeout(flushHearts, 600);
    }
  }
}

function spawnHeart(x, y) {
  const h = document.createElement('div');
  h.className = 'floating-heart';
  h.textContent = '❤️';
  h.style.left = (x + (Math.random() * 28 - 14)) + 'px';
  h.style.top = (y - 16) + 'px';
  document.body.appendChild(h);
  setTimeout(() => h.remove(), 920);
}

missBtn?.addEventListener('click', () => {
  pendingCount += 1;
  renderHeartCounts();

  missBtn.classList.remove('pop');
  void missBtn.offsetWidth;
  missBtn.classList.add('pop');

  const rect = missBtn.getBoundingClientRect();
  spawnHeart(rect.left + rect.width / 2, rect.top);

  clearTimeout(flushTimer);
  flushTimer = setTimeout(flushHearts, 600);
});

updateUserUI();
fetchHearts();
