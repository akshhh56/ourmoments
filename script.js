const START_DATE = new Date('2026-12-24T01:38:00+05:30').getTime();
const THEMES = [
  { id: '2027', label: '❄ 2027' },
  { id: 'morning', label: '☀ Morning' },
  { id: 'evening', label: '◐ Evening' },
  { id: 'night', label: '☾ Night' }
];
const VALID_THEMES = new Set(THEMES.map((t) => t.id));

let themeIdx = 0;
let currentUser = localStorage.getItem('om_user') || 'Aksh';
let dashboardState = {
  moments: [],
  letters: [],
  gifts: [],
  statuses: [],
  comments: [],
  unreadMiss: [],
  missTotals: { Aksh: 0, Pari: 0 },
  theme: '2027',
  bgPhoto: ''
};
let gamesState = { entries: [], scores: [], boards: [], websites: [] };

function applyBgPhoto(dataUrl) {
  const clean = typeof dataUrl === 'string' && dataUrl.startsWith('data:image/') ? dataUrl : '';
  const root = document.documentElement;
  const statusEl = document.getElementById('bg-sync-status');
  if (clean) {
    root.style.setProperty('--bg-photo', `url("${clean}")`);
    document.body.classList.add('has-bg-photo');
    localStorage.setItem('om_bg_photo', clean);
    if (statusEl) statusEl.textContent = 'Custom BG photo active (synced)';
  } else {
    root.style.setProperty('--bg-photo', 'none');
    document.body.classList.remove('has-bg-photo');
    localStorage.removeItem('om_bg_photo');
    if (statusEl) statusEl.textContent = 'No custom photo set';
  }
}

function applyTheme(themeIdOrIdx, syncRemote = false) {
  let nextIdx = themeIdx;
  if (typeof themeIdOrIdx === 'string' && VALID_THEMES.has(themeIdOrIdx)) {
    nextIdx = THEMES.findIndex((t) => t.id === themeIdOrIdx);
  } else if (typeof themeIdOrIdx === 'number') {
    nextIdx = (themeIdOrIdx + THEMES.length) % THEMES.length;
  }
  themeIdx = nextIdx;
  const t = THEMES[themeIdx];
  document.documentElement.setAttribute('data-theme', t.id);
  const btn = document.getElementById('theme-cycle-btn');
  if (btn) btn.textContent = t.label;
  localStorage.setItem('om_theme_idx', String(themeIdx));
  localStorage.setItem('om_theme', t.id);

  if (syncRemote && sessionStorage.getItem('om_unlocked') === '1') {
    fetch('/api/db?action=save_theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: t.id, updated_by: currentUser })
    }).catch(() => {});
  }
}

const savedTheme = localStorage.getItem('om_theme');
if (savedTheme && VALID_THEMES.has(savedTheme)) {
  applyTheme(savedTheme, false);
} else {
  applyTheme(parseInt(localStorage.getItem('om_theme_idx') || '0', 10), false);
}

const savedBg = localStorage.getItem('om_bg_photo');
if (savedBg) applyBgPhoto(savedBg);

document.getElementById('theme-cycle-btn')?.addEventListener('click', () => applyTheme(themeIdx + 1, true));
document.getElementById('drawer-theme-btn')?.addEventListener('click', () => applyTheme(themeIdx + 1, true));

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

// Drawer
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
  sendPresence(true);
  loadAllData();
});
document.getElementById('switch-pari')?.addEventListener('click', () => {
  currentUser = 'Pari';
  updateUserUI();
  toggleDrawer(false);
  sendPresence(true);
  loadAllData();
});
document.querySelectorAll('[data-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.jump)?.scrollIntoView({ behavior: 'smooth' });
    toggleDrawer(false);
  });
});

// Lock screen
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
      sendPresence(true);
      loadAllData();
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

// Live timer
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

// Scroll progress line
window.addEventListener('scroll', () => {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pct = Math.min(100, Math.max(12, (window.scrollY / max) * 100));
  const fill = document.getElementById('scroll-line-fill');
  if (fill) fill.style.height = pct + '%';
}, { passive: true });

// Hearts optimistic batching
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
    if (pendingCount > 0) flushTimer = setTimeout(flushHearts, 600);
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

// Image compression helper (also used for BG photo sync)
function filesToCompressedDataUrls(fileList, maxWidth = 1080, quality = 0.72) {
  const files = Array.from(fileList || []);
  return Promise.all(files.map((file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  })));
}

async function handleBgUpload(inputEl) {
  const [photo] = await filesToCompressedDataUrls(inputEl?.files, 1280, 0.72);
  if (!photo) return;
  applyBgPhoto(photo);
  try {
    const res = await fetch('/api/db?action=save_bg_photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bg_photo: photo, updated_by: currentUser })
    });
    const statusEl = document.getElementById('bg-sync-status');
    if (statusEl) statusEl.textContent = res.ok ? 'BG photo synced to Supabase ✓' : 'Saved locally (sync failed)';
  } catch {}
  if (inputEl) inputEl.value = '';
  toggleDrawer(false);
}

async function handleClearBgPhoto() {
  applyBgPhoto('');
  try {
    await fetch('/api/db?action=save_bg_photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bg_photo: '', updated_by: currentUser })
    });
  } catch {}
  toggleDrawer(false);
}

document.getElementById('bg-photo-input')?.addEventListener('change', (e) => handleBgUpload(e.target));
document.getElementById('bg-photo-input-inline')?.addEventListener('change', (e) => handleBgUpload(e.target));
document.getElementById('clear-bg-photo-btn')?.addEventListener('click', handleClearBgPhoto);
document.getElementById('clear-bg-photo-inline')?.addEventListener('click', handleClearBgPhoto);

// Presence & Mood
async function sendPresence(is_online) {
  try {
    await fetch('/api/db?action=presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: currentUser, is_online })
    });
  } catch {}
}

document.getElementById('save-mood-btn')?.addEventListener('click', async () => {
  const input = document.getElementById('mood-input');
  const mood = (input?.value || '').trim().slice(0, 25);
  try {
    await fetch('/api/db?action=save_mood', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: currentUser, mood })
    });
    if (input) input.value = '';
    loadAllData();
  } catch {}
});

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderCommentsFor(type, id) {
  const rows = (dashboardState.comments || []).filter((c) => c.item_type === type && String(c.item_id) === String(id));
  const lines = rows.map((c) => `<div class="comment-line"><strong>${escapeHtml(c.author)}:</strong> ${escapeHtml(c.text)}</div>`).join('');
  return `
    <div class="comment-box">
      ${lines}
      <div class="comment-row">
        <input type="text" class="field c-input" placeholder="Add a comment..." />
        <button type="button" class="btn-secondary c-send" data-type="${type}" data-id="${id}">Send</button>
      </div>
    </div>
  `;
}

function renderDashboard() {
  if (dashboardState.missTotals) {
    totals.Aksh = Number(dashboardState.missTotals.Aksh) || 0;
    totals.Pari = Number(dashboardState.missTotals.Pari) || 0;
    renderHeartCounts();
  }

  if (dashboardState.theme && VALID_THEMES.has(dashboardState.theme) && dashboardState.theme !== THEMES[themeIdx].id) {
    applyTheme(dashboardState.theme, false);
  }

  if (typeof dashboardState.bgPhoto === 'string') {
    if (dashboardState.bgPhoto) {
      applyBgPhoto(dashboardState.bgPhoto);
    } else if (!localStorage.getItem('om_bg_photo')) {
      applyBgPhoto('');
    }
  }

  const unreadTotal = (dashboardState.unreadMiss || []).reduce((sum, r) => sum + (Number(r.tap_count) || 1), 0);
  const banner = document.getElementById('unread-banner');
  if (banner) {
    banner.textContent = unreadTotal > 0
      ? `${unreadTotal} unread miss-you hearts waiting for ${currentUser}`
      : `Synced · Viewing as ${currentUser}`;
  }

  const statusGrid = document.getElementById('status-cards');
  const statusMap = new Map((dashboardState.statuses || []).map((s) => [s.user_name, s]));
  if (statusGrid) {
    statusGrid.innerHTML = ['Aksh', 'Pari'].map((name) => {
      const s = statusMap.get(name) || {};
      const dot = s.is_online ? 'Online' : 'Away';
      return `<div class="stat-card"><strong>${name} · ${dot}</strong><span>${escapeHtml(s.mood || 'No mood set')}</span></div>`;
    }).join('');
  }
  const pres = document.getElementById('presence-summary');
  if (pres) {
    const other = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
    const o = statusMap.get(other);
    pres.textContent = o ? `${other}: ${o.is_online ? 'Online' : 'Offline'}${o.mood ? ' · ' + o.mood : ''}` : `${other}: Offline`;
  }

  const mList = document.getElementById('moments-list');
  if (mList) {
    mList.innerHTML = (dashboardState.moments || []).map((m) => {
      const photos = Array.isArray(m.photos) && m.photos.length ? m.photos : (m.image_url ? [m.image_url] : []);
      const imgs = photos.map((src) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(m.title)}" loading="lazy" />`).join('');
      return `
        <div class="item-card">
          <div class="item-top">
            <div>
              <div class="item-title">${escapeHtml(m.title)}</div>
              <div class="item-meta">${escapeHtml(m.moment_date || '')} ${escapeHtml(m.moment_time || '')} · by ${escapeHtml(m.added_by || '')}</div>
            </div>
            <button type="button" class="btn-small" data-del-moment="${m.id}">Delete</button>
          </div>
          ${m.description ? `<div class="item-body">${escapeHtml(m.description)}</div>` : ''}
          ${imgs ? `<div class="photo-strip">${imgs}</div>` : ''}
          ${renderCommentsFor('moment', m.id)}
        </div>
      `;
    }).join('') || `<div class="item-meta">No moments yet.</div>`;
  }

  const lList = document.getElementById('letters-list');
  if (lList) {
    lList.innerHTML = (dashboardState.letters || []).map((l) => `
      <div class="item-card">
        <div class="item-top">
          <div>
            <div class="item-title">${escapeHtml(l.title)}</div>
            <div class="item-meta">${escapeHtml(l.open_when_tag || 'Letter')}${l.is_edited ? ' · edited' : ''}</div>
          </div>
          <button type="button" class="btn-small" data-del-letter="${l.id}">Delete</button>
        </div>
        <div class="item-body">${escapeHtml(l.content || '')}</div>
      </div>
    `).join('') || `<div class="item-meta">No letters yet.</div>`;
  }

  const gList = document.getElementById('gifts-list');
  if (gList) {
    gList.innerHTML = (dashboardState.gifts || []).map((g) => {
      const photos = Array.isArray(g.photos) && g.photos.length ? g.photos : (g.image_url ? [g.image_url] : []);
      const imgs = photos.map((src) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(g.gift_name)}" loading="lazy" />`).join('');
      return `
        <div class="item-card">
          <div class="item-top">
            <div>
              <div class="item-title">${escapeHtml(g.gift_name)}</div>
              <div class="item-meta">${escapeHtml(g.gift_date || '')} · ${escapeHtml(g.given_by || '')} → ${escapeHtml(g.received_by || '')}</div>
            </div>
            <button type="button" class="btn-small" data-del-gift="${g.id}">Delete</button>
          </div>
          ${g.notes ? `<div class="item-body">${escapeHtml(g.notes)}</div>` : ''}
          ${imgs ? `<div class="photo-strip">${imgs}</div>` : ''}
          ${renderCommentsFor('gift', g.id)}
        </div>
      `;
    }).join('') || `<div class="item-meta">No gifts yet.</div>`;
  }
}

function renderGames() {
  const scoresEl = document.getElementById('scores-list');
  if (scoresEl) {
    const map = new Map((gamesState.scores || []).map((s) => [s.user_name, s]));
    scoresEl.innerHTML = ['Aksh', 'Pari'].map((name) => {
      const s = map.get(name) || { score: 0, streak: 0 };
      return `<div class="stat-card"><strong>${name}: ${s.score || 0}</strong><span>Streak: ${s.streak || 0}d</span></div>`;
    }).join('');
  }

  const entriesEl = document.getElementById('games-entries-list');
  if (entriesEl) {
    entriesEl.innerHTML = (gamesState.entries || []).slice(0, 12).map((e) => `
      <div class="item-card">
        <div class="item-title">${escapeHtml(e.payload?.text || JSON.stringify(e.payload || {}))}</div>
        <div class="item-meta">by ${escapeHtml(e.created_by || '')}</div>
      </div>
    `).join('') || `<div class="item-meta">No game entries yet.</div>`;
  }

  const sitesEl = document.getElementById('websites-list');
  if (sitesEl) {
    sitesEl.innerHTML = (gamesState.websites || []).map((w) => `
      <div class="item-card">
        <div class="item-top">
          <div>
            <div class="item-title">${escapeHtml(w.icon || '🌐')} <a href="${escapeHtml(w.url)}" target="_blank" rel="noopener" style="color:var(--accent)">${escapeHtml(w.title)}</a></div>
            <div class="item-meta">${escapeHtml(w.description || w.url)}</div>
          </div>
          <button type="button" class="btn-small" data-del-site="${w.id}">Delete</button>
        </div>
      </div>
    `).join('') || `<div class="item-meta">No saved websites yet.</div>`;
  }
}

async function loadAllData() {
  try {
    const [dashRes, gamesRes] = await Promise.all([
      fetch(`/api/db?action=dashboard&user=${encodeURIComponent(currentUser)}`),
      fetch('/api/db?action=games_data')
    ]);
    if (dashRes.ok) {
      dashboardState = await dashRes.json();
      renderDashboard();
    }
    if (gamesRes.ok) {
      gamesState = await gamesRes.json();
      renderGames();
    }
  } catch {}
}

const toggleForm = (id) => document.getElementById(id)?.classList.toggle('hidden');
document.getElementById('toggle-moment-form')?.addEventListener('click', () => toggleForm('moment-form'));
document.getElementById('toggle-letter-form')?.addEventListener('click', () => toggleForm('letter-form'));
document.getElementById('toggle-gift-form')?.addEventListener('click', () => toggleForm('gift-form'));
document.getElementById('toggle-site-form')?.addEventListener('click', () => toggleForm('site-form'));

document.getElementById('moment-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const photos = await filesToCompressedDataUrls(document.getElementById('m-photos')?.files, 900, 0.72);
  await fetch('/api/db?action=add_moment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: document.getElementById('m-title').value.trim(),
      moment_date: document.getElementById('m-date').value,
      moment_time: document.getElementById('m-time').value || null,
      description: document.getElementById('m-desc').value.trim() || null,
      photos,
      added_by: currentUser
    })
  });
  e.target.reset();
  toggleForm('moment-form');
  loadAllData();
});

document.getElementById('letter-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetch('/api/db?action=add_letter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: document.getElementById('l-title').value.trim(),
      open_when_tag: document.getElementById('l-tag').value.trim() || null,
      content: document.getElementById('l-content').value.trim(),
      written_by: currentUser
    })
  });
  e.target.reset();
  toggleForm('letter-form');
  loadAllData();
});

document.getElementById('gift-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const recipient = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
  const photos = await filesToCompressedDataUrls(document.getElementById('g-photos')?.files, 900, 0.72);
  await fetch('/api/db?action=add_gift', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      gift_name: document.getElementById('g-name').value.trim(),
      occasion: document.getElementById('g-occasion').value.trim() || null,
      gift_date: document.getElementById('g-date').value,
      notes: document.getElementById('g-notes').value.trim() || null,
      given_by: currentUser,
      received_by: recipient,
      photos
    })
  });
  e.target.reset();
  toggleForm('gift-form');
  loadAllData();
});

document.getElementById('bump-score-btn')?.addEventListener('click', async () => {
  await fetch('/api/db?action=bump_score', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: currentUser, delta: 1 })
  });
  loadAllData();
});

document.getElementById('add-game-entry-btn')?.addEventListener('click', async () => {
  const input = document.getElementById('game-entry-input');
  const text = (input?.value || '').trim();
  if (!text) return;
  await fetch('/api/db?action=add_game_entry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ game_type: 'note', payload: { text }, created_by: currentUser })
  });
  if (input) input.value = '';
  loadAllData();
});

document.getElementById('site-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetch('/api/db?action=add_website', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: document.getElementById('w-title').value.trim(),
      url: document.getElementById('w-url').value.trim(),
      icon: document.getElementById('w-icon').value.trim() || '🌐',
      description: document.getElementById('w-desc').value.trim() || null,
      added_by: currentUser
    })
  });
  e.target.reset();
  toggleForm('site-form');
  loadAllData();
});

document.addEventListener('click', async (e) => {
  const t = e.target;
  if (!(t instanceof HTMLElement)) return;
  if (t.dataset.delMoment) {
    await fetch('/api/db?action=delete_moment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: t.dataset.delMoment }) });
    loadAllData();
  } else if (t.dataset.delLetter) {
    await fetch('/api/db?action=delete_letter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: t.dataset.delLetter }) });
    loadAllData();
  } else if (t.dataset.delGift) {
    await fetch('/api/db?action=delete_gift', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: t.dataset.delGift }) });
    loadAllData();
  } else if (t.dataset.delSite) {
    await fetch('/api/db?action=delete_website', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: t.dataset.delSite }) });
    loadAllData();
  } else if (t.classList.contains('c-send')) {
    const box = t.closest('.comment-box');
    const input = box?.querySelector('.c-input');
    const text = (input?.value || '').trim();
    if (!text) return;
    await fetch('/api/db?action=add_comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_type: t.dataset.type, item_id: t.dataset.id, author: currentUser, text })
    });
    if (input) input.value = '';
    loadAllData();
  }
});

updateUserUI();
loadAllData();
