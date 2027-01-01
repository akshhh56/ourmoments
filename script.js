/* Our Moments — 3D Live Orbital Frontend
 * Works seamlessly on both Vercel (ourmoments-fayx.vercel.app)
 * AND static GitHub Pages (akshhh56.github.io) via API_BASE routing.
 */
const API_BASE = window.location.hostname.endsWith('github.io')
  ? 'https://ourmoments-fayx.vercel.app'
  : '';
const API_URL = `${API_BASE}/api/db`;
const START_DATE = new Date('2026-12-24T01:38:00+05:30').getTime();

const THEMES = [
  { id: '2027', label: '❄ 2027' },
  { id: 'morning', label: '☀ Morning' },
  { id: 'evening', label: '◐ Evening' },
  { id: 'night', label: '☾ Night' }
];

const GAMES = [
  { id: 'tod', icon: '💬', title: 'Truth or Dare', desc: 'Prompts for us' },
  { id: 'tot', icon: '⚖️', title: 'This or That', desc: 'Pick your favorite' },
  { id: 'lie', icon: '🎭', title: '2 Truths & a Lie', desc: 'Catch the lie' },
  { id: 'quiz', icon: '💫', title: 'Quiz Battle', desc: 'Test how well we know us' },
  { id: 'ttt', icon: '❌', title: 'Tic-Tac-Toe', desc: 'Quick 3×3 round' },
  { id: 'c4', icon: '🔴', title: 'Connect 4', desc: 'Four in a row' },
  { id: 'word', icon: '🔑', title: 'Secret Word', desc: '4-letter secret' }
];

const state = {
  user: localStorage.getItem('om_user') || 'Aksh',
  themeIdx: parseInt(localStorage.getItem('om_theme_idx') || '0', 10) || 0,
  bgPhoto: localStorage.getItem('om_bg_photo') || '',
  missTotals: { Aksh: 52, Pari: 41 },
  pendingMiss: 0,
  moods: { Aksh: 'Missing you ❤️', Pari: 'Happy ✨' },
  scores: { Aksh: 0, Pari: 0 },
  moments: [
    { id: 1, title: 'After party date', moment_date: '2026-12-30', added_by: 'Aksh', description: 'Every minute felt calm and unforgettable.', photos: [] },
    { id: 2, title: 'Christmas date', moment_date: '2026-12-25', added_by: 'Aksh', description: 'Our first Christmas together.', photos: [] }
  ],
  letters: [
    { id: 1, author: 'Aksh', open_when_tag: 'Open when you miss me', content: 'Same sky, same moon, same countdown — always here with you.' },
    { id: 2, author: 'Pari', open_when_tag: 'Jan 1, 2027', content: 'Thank you for turning December into my favorite chapter.' }
  ],
  gifts: [
    { id: 1, gift_name: 'Our Moments Website', given_by: 'Aksh', gift_date: '2026-12-24', notes: 'A quiet corner just for us.' }
  ],
  websites: [
    { id: 1, title: 'Sorry bachuuu', url: 'https://ourmoments-fayx.vercel.app', description: 'For making her happy again, because I hurted her 😔😔' }
  ],
  gameIdx: 0,
  activeSlide: 0
};

let flushTimer = null;
let isFlushing = false;
let snowRaf = null;
let flakes = [];

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}

async function api(action, method = 'GET', body = null, query = '') {
  const url = `${API_URL}?action=${encodeURIComponent(action)}${query}${method === 'GET' ? `&_=${Date.now()}` : ''}`;
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Server error');
  return data;
}

/* ---------- 3D ORBIT STAGE ("one thing going up, one rising down") ---------- */
const slides = Array.from(document.querySelectorAll('.orbit-slide'));
const TOTAL_SLIDES = slides.length;

function updateOrbitFromScroll() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  const floatIdx = progress * (TOTAL_SLIDES - 1);
  state.activeSlide = Math.round(floatIdx);

  slides.forEach((slide, i) => {
    const delta = i - floatIdx; // < 0 goes UP & BACK, > 0 rises FROM BELOW & BACK
    const abs = Math.abs(delta);
    if (abs > 1.85) {
      slide.style.opacity = '0';
      slide.style.transform = `translate3d(0, ${delta < 0 ? -95 : 95}%, -360px) scale(0.75)`;
      slide.classList.remove('active', 'neighbor');
      return;
    }
    const yPct = delta * 58;
    const zPx = -abs * 230;
    const rotX = -delta * 16;
    const scale = 1 - Math.min(0.24, abs * 0.14);
    const opacity = abs < 0.25 ? 1 : Math.max(0.14, 1 - abs * 0.72);

    slide.style.transform = `translate3d(0, ${yPct.toFixed(1)}%, ${zPx.toFixed(0)}px) rotateX(${rotX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
    slide.style.opacity = opacity.toFixed(3);
    slide.style.zIndex = String(Math.round(30 - abs * 10));
    slide.classList.toggle('active', abs < 0.45);
    slide.classList.toggle('neighbor', abs >= 0.45 && abs <= 1.35);
  });

  const pct = Math.min(100, Math.max(10, progress * 100));
  document.getElementById('scroll-line-fill').style.height = pct + '%';
  document.getElementById('slide-counter').textContent = `${state.activeSlide + 1} / ${TOTAL_SLIDES}`;
}

function jumpToSlide(idx) {
  const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, idx));
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const top = (clamped / (TOTAL_SLIDES - 1)) * maxScroll;
  window.scrollTo({ top, behavior: 'smooth' });
}

window.addEventListener('scroll', () => requestAnimationFrame(updateOrbitFromScroll), { passive: true });
document.getElementById('prev-slide-btn').addEventListener('click', () => jumpToSlide(state.activeSlide - 1));
document.getElementById('next-slide-btn').addEventListener('click', () => jumpToSlide(state.activeSlide + 1));
document.getElementById('go-games-btn').addEventListener('click', () => jumpToSlide(3));

/* ---------- THEME & SYNCED BACKGROUND PHOTO ---------- */
function applyTheme(idx) {
  state.themeIdx = (idx + THEMES.length) % THEMES.length;
  const t = THEMES[state.themeIdx];
  document.documentElement.setAttribute('data-theme', t.id);
  document.getElementById('theme-cycle-btn').textContent = t.label;
  localStorage.setItem('om_theme_idx', String(state.themeIdx));
  syncSnow();
}

function applyBgPhoto(url) {
  state.bgPhoto = url || '';
  const el = document.getElementById('bg-photo');
  if (state.bgPhoto) {
    el.style.backgroundImage = `url("${state.bgPhoto}")`;
    localStorage.setItem('om_bg_photo', state.bgPhoto);
  } else {
    el.style.backgroundImage = '';
    localStorage.removeItem('om_bg_photo');
  }
}

/* ---------- 2027 SNOW CANVAS ---------- */
const snowCanvas = document.getElementById('snow-canvas');
const snowCtx = snowCanvas.getContext('2d');
function resizeSnow() {
  snowCanvas.width = window.innerWidth;
  snowCanvas.height = window.innerHeight;
  flakes = Array.from({ length: 42 }, () => ({
    x: Math.random() * snowCanvas.width,
    y: Math.random() * snowCanvas.height,
    r: Math.random() * 2.2 + 0.9,
    vy: Math.random() * 0.9 + 0.35,
    vx: (Math.random() - 0.5) * 0.35,
    a: Math.random() * 0.6 + 0.25
  }));
}
function drawSnow() {
  if (THEMES[state.themeIdx].id !== '2027') { snowRaf = null; return; }
  snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
  for (const f of flakes) {
    f.y += f.vy; f.x += f.vx;
    if (f.y > snowCanvas.height + 6) { f.y = -6; f.x = Math.random() * snowCanvas.width; }
    if (f.x < -6) f.x = snowCanvas.width + 6;
    if (f.x > snowCanvas.width + 6) f.x = -6;
    snowCtx.beginPath();
    snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    snowCtx.fillStyle = `rgba(255,250,252,${f.a})`;
    snowCtx.fill();
  }
  snowRaf = requestAnimationFrame(drawSnow);
}
function syncSnow() {
  if (THEMES[state.themeIdx].id === '2027') {
    if (!flakes.length) resizeSnow();
    if (!snowRaf) snowRaf = requestAnimationFrame(drawSnow);
  } else if (snowRaf) {
    cancelAnimationFrame(snowRaf);
    snowRaf = null;
    snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
  }
}
window.addEventListener('resize', resizeSnow);

/* ---------- TIMER ---------- */
function tickTimer() {
  const diff = Math.max(0, Date.now() - START_DATE);
  document.getElementById('t-days').textContent = Math.floor(diff / 86400000);
  document.getElementById('t-hours').textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2, '0');
  document.getElementById('t-mins').textContent = String(Math.floor((diff / 60000) % 60)).padStart(2, '0');
  document.getElementById('t-secs').textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
}

/* ---------- RENDER FUNCTIONS ---------- */
function renderUser() {
  document.getElementById('drawer-profile-name').textContent = state.user;
  document.getElementById('overlay-user').textContent = state.user;
  document.getElementById('switch-aksh').classList.toggle('active', state.user === 'Aksh');
  document.getElementById('switch-pari').classList.toggle('active', state.user === 'Pari');
  document.getElementById('mood-aksh').textContent = state.moods.Aksh || 'No mood';
  document.getElementById('mood-pari').textContent = state.moods.Pari || 'No mood';
  document.getElementById('score-pill').textContent = `Aksh ${state.scores.Aksh || 0} · Pari ${state.scores.Pari || 0}`;
  renderMissCounts();
}

function renderMissCounts() {
  const a = state.missTotals.Aksh + (state.user === 'Aksh' ? state.pendingMiss : 0);
  const p = state.missTotals.Pari + (state.user === 'Pari' ? state.pendingMiss : 0);
  const tot = Math.max(1, a + p);
  document.getElementById('aksh-hearts').textContent = a;
  document.getElementById('pari-hearts').textContent = p;
  document.getElementById('ratio-a').style.width = ((a / tot) * 100).toFixed(1) + '%';
  document.getElementById('ratio-b').style.width = ((p / tot) * 100).toFixed(1) + '%';
  document.getElementById('miss-you-count').textContent = state.user === 'Aksh' ? a : p;
}

function openDetail(eyebrow, title, bodyText, photos, extraHtml) {
  document.getElementById('detail-eyebrow').textContent = eyebrow || 'Details';
  document.getElementById('detail-title').textContent = title || '';
  const bodyEl = document.getElementById('detail-body');
  let html = `<div>${esc(bodyText || '')}</div>`;
  if (Array.isArray(photos) && photos.length) {
    html += `<div class="detail-photos">${photos.map(src => `<img src="${src}" alt="Photo" />`).join('')}</div>`;
  }
  bodyEl.innerHTML = html;
  document.getElementById('detail-actions').innerHTML = extraHtml || '<button type="button" class="ghost-btn" id="detail-close-inline">Close</button>';
  const closeBtn = document.getElementById('detail-close-inline');
  if (closeBtn) closeBtn.addEventListener('click', () => document.getElementById('detail-modal').classList.remove('open'));
  document.getElementById('detail-modal').classList.add('open');
}

function renderMoments() {
  const box = document.getElementById('moments-list');
  box.innerHTML = state.moments.map((m, i) => `
    <div class="item-card openable" data-open-moment="${i}">
      <div class="item-eyebrow">${esc(m.moment_date)} &middot; by ${esc(m.added_by || 'Aksh')}</div>
      <div class="item-title">${esc(m.title)}</div>
      <div class="item-body">${esc(m.description || '')}</div>
      ${(Array.isArray(m.photos) && m.photos.length) ? `<div class="photo-strip">${m.photos.map(src => `<img src="${src}" alt="Moment" />`).join('')}</div>` : ''}
    </div>
  `).join('') || '<p class="slide-sub">No moments yet.</p>';
  box.querySelectorAll('[data-open-moment]').forEach(el => {
    el.addEventListener('click', () => {
      const m = state.moments[Number(el.dataset.openMoment)];
      if (m) openDetail(`${m.moment_date || ''} · by ${m.added_by || 'Aksh'}`, m.title, m.description, m.photos);
    });
  });
}

function renderLetters() {
  const box = document.getElementById('letters-list');
  box.innerHTML = state.letters.map((l, i) => `
    <div class="item-card openable" data-open-letter="${i}">
      <div class="item-eyebrow">${esc(l.author || 'Aksh')} &middot; ${esc(l.open_when_tag || l.title || 'Note')}</div>
      <div class="item-quote">&ldquo;${esc(l.content)}&rdquo;</div>
    </div>
  `).join('') || '<p class="slide-sub">No letters yet.</p>';
  box.querySelectorAll('[data-open-letter]').forEach(el => {
    el.addEventListener('click', () => {
      const l = state.letters[Number(el.dataset.openLetter)];
      if (l) openDetail(`From ${l.author || 'Aksh'} · ${l.open_when_tag || 'Letter'}`, l.title || 'Love Letter', l.content);
    });
  });
}

function renderGifts() {
  const box = document.getElementById('gifts-list');
  box.innerHTML = state.gifts.map((g, i) => `
    <div class="item-card openable" data-open-gift="${i}">
      <div class="item-eyebrow">${esc(g.gift_date || '')} &middot; from ${esc(g.given_by || 'Aksh')}</div>
      <div class="item-title">🎁 ${esc(g.gift_name)}</div>
      <div class="item-body">${esc(g.notes || '')}</div>
    </div>
  `).join('') || '<p class="slide-sub">No gifts yet.</p>';
  box.querySelectorAll('[data-open-gift]').forEach(el => {
    el.addEventListener('click', () => {
      const g = state.gifts[Number(el.dataset.openGift)];
      if (g) openDetail(`${g.gift_date || ''} · from ${g.given_by || 'Aksh'}`, g.gift_name, g.notes || 'Special keepsake', g.photos);
    });
  });
}

function renderSites() {
  const box = document.getElementById('sites-list');
  box.innerHTML = state.websites.map((w, i) => `
    <div class="item-card openable" data-open-site="${i}">
      <div class="item-title" style="color:var(--rose);">🌐 ${esc(w.title)}</div>
      <div class="item-body">${esc(w.description || '')}</div>
    </div>
  `).join('') || '<p class="slide-sub">No websites yet.</p>';
  box.querySelectorAll('[data-open-site]').forEach(el => {
    el.addEventListener('click', () => {
      const w = state.websites[Number(el.dataset.openSite)];
      if (!w) return;
      const safeUrl = /^https?:\/\//i.test(w.url || '') ? w.url : 'https://' + (w.url || '');
      openDetail('Website', w.title, w.description || '', [], `<a class="cream-btn" style="text-decoration:none;" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">Open Website</a>`);
    });
  });
}

function renderGameCarousel() {
  const g = GAMES[state.gameIdx];
  document.getElementById('g-icon').textContent = g.icon;
  document.getElementById('g-title').textContent = g.title;
  document.getElementById('g-desc').textContent = g.desc;
  document.getElementById('game-dots').innerHTML = GAMES.map((item, i) =>
    `<button type="button" class="car-dot ${i === state.gameIdx ? 'active' : ''}" data-gdot="${i}" aria-label="${esc(item.title)}"></button>`
  ).join('');
  document.querySelectorAll('[data-gdot]').forEach(dot => {
    dot.addEventListener('click', () => { state.gameIdx = Number(dot.dataset.gdot); renderGameCarousel(); });
  });
}

(function bindGameSwipe() {
  const spot = document.getElementById('game-spotlight');
  if (!spot) return;
  let startX = 0;
  spot.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
  spot.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) < 35) return;
    state.gameIdx = (state.gameIdx + (dx < 0 ? 1 : -1) + GAMES.length) % GAMES.length;
    renderGameCarousel();
  }, { passive: true });
})();

/* ---------- SUPABASE SYNC ---------- */
async function loadDashboard() {
  try {
    const data = await api('dashboard', 'GET', null, `&user=${encodeURIComponent(state.user)}`);
    if (Array.isArray(data.moments) && data.moments.length) state.moments = data.moments;
    if (Array.isArray(data.letters) && data.letters.length) state.letters = data.letters;
    if (Array.isArray(data.gifts) && data.gifts.length) state.gifts = data.gifts;
    if (Array.isArray(data.statuses)) {
      data.statuses.forEach(s => { if (s.user_name && s.mood) state.moods[s.user_name] = s.mood; });
    }
    if (data.missTotals) state.missTotals = data.missTotals;
    if (data.bgPhoto) applyBgPhoto(data.bgPhoto);
    if (data.theme) {
      const idx = THEMES.findIndex(t => t.id === data.theme);
      if (idx >= 0) applyTheme(idx);
    }
    renderUser(); renderMoments(); renderLetters(); renderGifts();
  } catch (e) {
    // Offline or local preview mode keeps default demo data
  }
  try {
    const g = await api('games_data', 'GET');
    if (Array.isArray(g.scores)) g.scores.forEach(s => { state.scores[s.user_name] = Number(s.score) || 0; });
    if (Array.isArray(g.websites) && g.websites.length) state.websites = g.websites;
    renderUser(); renderSites();
  } catch (e) {}
}

/* ---------- BATCHED "I MISS YOU" ---------- */
async function flushMiss() {
  if (isFlushing || state.pendingMiss <= 0) return;
  isFlushing = true;
  const batch = state.pendingMiss;
  document.getElementById('pending-status').textContent = `Sending ${batch} hearts...`;
  try {
    await api('miss', 'POST', { sender: state.user, count: batch });
    state.missTotals[state.user] += batch;
    state.pendingMiss = Math.max(0, state.pendingMiss - batch);
    document.getElementById('pending-status').textContent = `Sent ${batch} hearts ✓`;
    renderMissCounts();
  } catch (e) {
    document.getElementById('pending-status').textContent = 'Saved';
  } finally {
    isFlushing = false;
  }
}

document.getElementById('miss-you-btn').addEventListener('click', () => {
  state.pendingMiss += 1;
  renderMissCounts();
  const btn = document.getElementById('miss-you-btn');
  btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
  const r = btn.getBoundingClientRect();
  const h = document.createElement('div');
  h.className = 'floating-heart';
  h.textContent = '❤️';
  h.style.left = (r.left + r.width / 2 + (Math.random() * 26 - 13)) + 'px';
  h.style.top = (r.top - 10) + 'px';
  document.body.appendChild(h);
  setTimeout(() => h.remove(), 920);
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flushMiss, 600);
});

/* ---------- DRAWER & CONTROLS ---------- */
const drawer = document.getElementById('drawer');
const backdrop = document.getElementById('drawer-backdrop');
const toggleDrawer = (open) => { drawer.classList.toggle('open', open); backdrop.classList.toggle('open', open); };
document.getElementById('drawer-open-btn').addEventListener('click', () => toggleDrawer(true));
document.getElementById('drawer-close-btn').addEventListener('click', () => toggleDrawer(false));
backdrop.addEventListener('click', () => toggleDrawer(false));

document.getElementById('switch-aksh').addEventListener('click', () => {
  state.user = 'Aksh'; localStorage.setItem('om_user', 'Aksh'); renderUser(); toggleDrawer(false);
});
document.getElementById('switch-pari').addEventListener('click', () => {
  state.user = 'Pari'; localStorage.setItem('om_user', 'Pari'); renderUser(); toggleDrawer(false);
});
document.querySelectorAll('[data-slide]').forEach(btn => {
  btn.addEventListener('click', () => { jumpToSlide(Number(btn.dataset.slide)); toggleDrawer(false); });
});
document.getElementById('theme-cycle-btn').addEventListener('click', () => {
  applyTheme(state.themeIdx + 1);
  api('save_theme', 'POST', { theme: THEMES[state.themeIdx].id }).catch(() => {});
});
document.getElementById('drawer-theme-btn').addEventListener('click', () => {
  applyTheme(state.themeIdx + 1);
  api('save_theme', 'POST', { theme: THEMES[state.themeIdx].id }).catch(() => {});
});

/* ---------- COMPRESS & SYNC BG PHOTO ---------- */
function compressImage(file, maxW = 960, maxKB = 180) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const maxH = Math.round(maxW * 1.4);
        let scale = Math.min(1, maxW / img.width, maxH / img.height);
        let w = Math.max(1, Math.round(img.width * scale));
        let h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        const ctx = c.getContext('2d');
        const targetLen = maxKB * 1024;
        let dataUrl = '';

        for (let pass = 0; pass < 2; pass++) {
          c.width = w;
          c.height = h;
          ctx.fillStyle = '#0c0b0e';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          for (let q = 0.78; q >= 0.28; q -= 0.1) {
            dataUrl = c.toDataURL('image/jpeg', q);
            if (dataUrl.length <= targetLen) return resolve(dataUrl);
          }
          w = Math.max(320, Math.round(w * 0.75));
          h = Math.max(320, Math.round(h * 0.75));
        }
        resolve(dataUrl);
      };
      img.onerror = () => resolve(ev.target.result);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById('upload-bg-btn').addEventListener('click', () => document.getElementById('bg-file-input').click());
document.getElementById('bg-file-input').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  toast('Compressing & syncing...');
  const dataUrl = await compressImage(f, 960, 180);
  applyBgPhoto(dataUrl);
  try {
    await api('save_bg_photo', 'POST', { photo: dataUrl });
    toast('Background synced for both!');
  } catch (err) {
    toast('Sync failed: ' + (err.message || 'Check server'));
  }
  e.target.value = '';
  toggleDrawer(false);
});


/* ---------- SQL PIN LOCK ---------- */
const lockScreen = document.getElementById('lock-screen');
if (sessionStorage.getItem('om_unlocked') === '1') {
  lockScreen.classList.add('hidden');
}
document.getElementById('lock-now-btn').addEventListener('click', () => {
  sessionStorage.removeItem('om_unlocked');
  lockScreen.classList.remove('hidden');
  toggleDrawer(false);
});
async function checkPin() {
  const pin = document.getElementById('pin-input').value.trim();
  const err = document.getElementById('lock-error');
  if (!pin) return;
  err.textContent = '';
  try {
    const res = await fetch(`${API_URL}?action=verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: pin })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      sessionStorage.setItem('om_unlocked', '1');
      lockScreen.classList.add('hidden');
      document.getElementById('pin-input').value = '';
      loadDashboard();
    } else if (res.status === 401 || data.ok === false) {
      err.textContent = 'Incorrect passcode';
    } else {
      err.textContent = data.error || `Server error (${res.status})`;
    }
  } catch (e) {
    err.textContent = 'Network error — try again';
  }
}
document.getElementById('unlock-btn').addEventListener('click', checkPin);
document.getElementById('pin-input').addEventListener('keydown', e => { if (e.key === 'Enter') checkPin(); });

/* ---------- MODALS ---------- */
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => {
  document.getElementById(b.dataset.close).classList.remove('open');
}));
document.getElementById('open-mood-btn').addEventListener('click', () => document.getElementById('mood-modal').classList.add('open'));
document.getElementById('mood-form').addEventListener('submit', e => {
  e.preventDefault();
  const mood = document.getElementById('mood-input').value.trim().slice(0, 25);
  state.moods[state.user] = mood; renderUser();
  api('save_mood', 'POST', { user: state.user, mood }).catch(() => {});
  document.getElementById('mood-modal').classList.remove('open');
  toast('Mood saved');
});
document.getElementById('open-moment-btn').addEventListener('click', () => document.getElementById('moment-modal').classList.add('open'));
document.getElementById('moment-form').addEventListener('submit', async e => {
  e.preventDefault();
  const files = Array.from(document.getElementById('m-photos').files || []).slice(0, 4);
  const photos = [];
  for (const f of files) photos.push(await compressImage(f, 900, 220));
  const payload = {
    title: document.getElementById('m-title').value.trim(),
    moment_date: document.getElementById('m-date').value,
    description: document.getElementById('m-desc').value.trim(),
    photos, added_by: state.user
  };
  state.moments.unshift(payload); renderMoments();
  api('add_moment', 'POST', payload).catch(() => {});
  e.target.reset(); document.getElementById('moment-modal').classList.remove('open');
  toast('Moment saved');
});
document.getElementById('open-letter-btn').addEventListener('click', () => document.getElementById('letter-modal').classList.add('open'));
document.getElementById('letter-form').addEventListener('submit', e => {
  e.preventDefault();
  const payload = {
    title: document.getElementById('lt-title').value.trim(),
    open_when_tag: document.getElementById('lt-tag').value.trim(),
    content: document.getElementById('lt-body').value.trim(),
    author: state.user
  };
  state.letters.unshift(payload); renderLetters();
  api('add_letter', 'POST', payload).catch(() => {});
  e.target.reset(); document.getElementById('letter-modal').classList.remove('open');
  toast('Letter saved');
});
document.getElementById('open-gift-btn').addEventListener('click', () => document.getElementById('gift-modal').classList.add('open'));
document.getElementById('gift-form').addEventListener('submit', e => {
  e.preventDefault();
  const payload = {
    gift_name: document.getElementById('gf-name').value.trim(),
    gift_date: document.getElementById('gf-date').value,
    notes: document.getElementById('gf-note').value.trim(),
    given_by: state.user, received_by: state.user === 'Aksh' ? 'Pari' : 'Aksh'
  };
  state.gifts.unshift(payload); renderGifts();
  api('add_gift', 'POST', payload).catch(() => {});
  e.target.reset(); document.getElementById('gift-modal').classList.remove('open');
  toast('Gift saved');
});
document.getElementById('open-site-btn').addEventListener('click', () => document.getElementById('site-modal').classList.add('open'));
document.getElementById('site-form').addEventListener('submit', e => {
  e.preventDefault();
  const payload = {
    title: document.getElementById('sf-title').value.trim(),
    url: document.getElementById('sf-url').value.trim(),
    description: document.getElementById('sf-desc').value.trim(),
    added_by: state.user
  };
  state.websites.unshift(payload); renderSites();
  api('add_website', 'POST', payload).catch(() => {});
  e.target.reset(); document.getElementById('site-modal').classList.remove('open');
  toast('Website saved');
});

/* ---------- GAMES LAUNCH & FULLSCREEN OVERLAY (ONLINE SYNCED) ---------- */
let gamePollTimer = null;
let openGameId = null;

state.gameEntries = Array.isArray(state.gameEntries) ? state.gameEntries : [
  { id: 'd_tod1', game_type: 'tod', created_by: 'Aksh', payload: { type: 'Truth', text: 'What was your very first thought when we met on Dec 8?' } },
  { id: 'd_tod2', game_type: 'tod', created_by: 'Pari', payload: { type: 'Dare', text: 'Send one voice note saying your favorite thing about us.' } },
  { id: 'd_tot1', game_type: 'tot', created_by: 'Aksh', payload: { a: 'Chai', b: 'Coffee', answers: { Aksh: 'b', Pari: 'b' } } },
  { id: 'd_tot2', game_type: 'tot', created_by: 'Aksh', payload: { a: 'Babyy', b: 'Jaanuu', answers: { Aksh: 'b', Pari: 'b' } } },
  { id: 'd_lie1', game_type: 'lie', created_by: 'Aksh', payload: { lie: 1, stmts: ['She is baddie', 'She is gotchu', 'She is batakh'] } },
  { id: 'd_quiz1', game_type: 'quiz', created_by: 'Aksh', payload: { q: 'When did we become official?', opts: ['Dec 8', 'Dec 16', 'Dec 24', 'Jan 1'], ans: 2 } },
  { id: 'd_word1', game_type: 'word', created_by: 'Pari', payload: { word: 'YOUR', hint: '4-letter word', solved: false } }
];
state.boards = state.boards || {
  ttt: { board: Array(9).fill(''), turn: 'X', winner: null },
  c4: { board: Array.from({ length: 6 }, () => Array(7).fill(0)), turn: 1, winner: null }
};

function stopGamePoll() {
  if (gamePollTimer) { clearInterval(gamePollTimer); gamePollTimer = null; }
}

async function syncGamesData(silent) {
  try {
    const g = await api('games_data', 'GET');
    if (Array.isArray(g.scores)) g.scores.forEach(s => { state.scores[s.user_name] = Number(s.score) || 0; });
    if (Array.isArray(g.entries) && g.entries.length) state.gameEntries = g.entries;
    if (Array.isArray(g.boards)) {
      g.boards.forEach(row => {
        if (row.game_key === 'ttt' && Array.isArray(row.board)) {
          state.boards.ttt = { board: row.board, turn: row.turn || 'X', winner: row.winner || null };
        }
        if (row.game_key === 'c4' && Array.isArray(row.board)) {
          state.boards.c4 = { board: row.board, turn: Number(row.turn) || 1, winner: row.winner || null };
        }
      });
    }
    if (Array.isArray(g.websites) && g.websites.length) state.websites = g.websites;
    renderUser();
    renderSites();
    if (!silent && openGameId) renderActiveGame(openGameId, true);
  } catch (e) {}
}

function entriesOf(type) {
  return state.gameEntries.filter(e => e.game_type === type);
}

async function addEntry(game_type, payload) {
  const temp = { id: 'tmp_' + Date.now(), game_type, payload, created_by: state.user };
  state.gameEntries.unshift(temp);
  renderActiveGame(openGameId);
  try {
    const res = await api('add_game_entry', 'POST', { game_type, payload, created_by: state.user });
    if (res.entry) {
      state.gameEntries = state.gameEntries.map(x => x.id === temp.id ? res.entry : x);
    }
    toast('Saved!');
  } catch (e) {
    toast('Added locally');
  }
}

async function updateEntry(id, payload) {
  const item = state.gameEntries.find(x => String(x.id) === String(id));
  if (item) item.payload = payload;
  renderActiveGame(openGameId);
  if (!String(id).startsWith('tmp_') && !String(id).startsWith('d_')) {
    api('update_game_entry', 'POST', { id, payload }).catch(() => {});
  }
}

async function removeEntry(id) {
  state.gameEntries = state.gameEntries.filter(x => String(x.id) !== String(id));
  renderActiveGame(openGameId);
  if (!String(id).startsWith('tmp_') && !String(id).startsWith('d_')) {
    api('delete_game_entry', 'POST', { id }).catch(() => {});
  }
}

function bumpUserScore(who) {
  state.scores[who] = (state.scores[who] || 0) + 1;
  renderUser();
  api('bump_score', 'POST', { user: who, delta: 1 }).catch(() => {});
}

document.getElementById('play-game-btn').addEventListener('click', () => {
  document.getElementById('launch-title').textContent = GAMES[state.gameIdx].title;
  document.getElementById('launch-modal').classList.add('open');
});

document.getElementById('launch-confirm-btn').addEventListener('click', () => {
  document.getElementById('launch-modal').classList.remove('open');
  const ov = document.getElementById('game-overlay');
  ov.classList.add('open');
  document.body.style.overflow = 'hidden';
  if (document.getElementById('launch-fs-switch').checked && ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
  openGameId = GAMES[state.gameIdx].id;
  document.getElementById('overlay-title').textContent = GAMES[state.gameIdx].title;
  renderActiveGame(openGameId);
  syncGamesData(false);
  stopGamePoll();
  gamePollTimer = setInterval(() => syncGamesData(false), 3000);
});

document.getElementById('overlay-close-btn').addEventListener('click', () => {
  stopGamePoll();
  openGameId = null;
  document.getElementById('game-overlay').classList.remove('open');
  document.body.style.overflow = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
});

function renderActiveGame(id) {
  const body = document.getElementById('overlay-body');
  if (!body) return;
  if (id === 'tod') renderTOD(body);
  else if (id === 'tot') renderTOT(body);
  else if (id === 'lie') renderLie(body);
  else if (id === 'quiz') renderQuiz(body);
  else if (id === 'ttt') renderTTT(body);
  else if (id === 'c4') renderC4(body);
  else if (id === 'word') renderWord(body);
}

function renderTOD(body) {
  const list = entriesOf('tod');
  body.innerHTML = `
    <div class="game-add-box">
      <form id="tod-add-form">
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <select id="tod-type" class="input" style="width:110px;margin:0;"><option value="Truth">Truth</option><option value="Dare">Dare</option></select>
          <input id="tod-text" class="input" style="margin:0;" placeholder="Add a truth or dare..." required />
        </div>
        <button type="submit" class="cream-btn full-btn">Add Prompt</button>
      </form>
    </div>
    ${list.map(e => `
      <div class="item-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="item-eyebrow">${esc(e.payload.type || 'Truth')} &middot; by ${esc(e.created_by || 'Aksh')}</span>
          <button type="button" class="mini-del" data-del-e="${esc(e.id)}">Delete</button>
        </div>
        <div class="item-body" style="font-size:0.95rem;">${esc(e.payload.text || '')}</div>
      </div>
    `).join('') || '<p class="slide-sub" style="text-align:center;">No prompts yet.</p>'}
  `;
  body.querySelector('#tod-add-form').addEventListener('submit', ev => {
    ev.preventDefault();
    addEntry('tod', { type: body.querySelector('#tod-type').value, text: body.querySelector('#tod-text').value.trim() });
  });
  body.querySelectorAll('[data-del-e]').forEach(b => b.addEventListener('click', () => removeEntry(b.dataset.delE)));
}

function renderTOT(body) {
  const list = entriesOf('tot');
  const who = state.user;
  body.innerHTML = `
    <div class="game-add-box">
      <form id="tot-add-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <input id="tot-a" class="input" style="margin:0;" placeholder="Option A" required />
          <input id="tot-b" class="input" style="margin:0;" placeholder="Option B" required />
        </div>
        <button type="submit" class="cream-btn full-btn">Add Poll</button>
      </form>
    </div>
    ${list.map(e => {
      const p = e.payload || {};
      const ans = p.answers || {};
      return `
        <div class="item-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="item-eyebrow">by ${esc(e.created_by || 'Aksh')}</span>
            <button type="button" class="mini-del" data-del-e="${esc(e.id)}">Delete</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="opt-btn ${ans[who] === 'a' ? 'picked' : ''}" style="margin:0;text-align:center;" data-tot-id="${esc(e.id)}" data-opt="a">${esc(p.a)}</button>
            <button type="button" class="opt-btn ${ans[who] === 'b' ? 'picked' : ''}" style="margin:0;text-align:center;" data-tot-id="${esc(e.id)}" data-opt="b">${esc(p.b)}</button>
          </div>
          <div class="slide-sub" style="margin-top:8px;">
            Aksh: ${esc(ans.Aksh === 'a' ? p.a : ans.Aksh === 'b' ? p.b : '—')} &middot;
            Pari: ${esc(ans.Pari === 'a' ? p.a : ans.Pari === 'b' ? p.b : '—')}
          </div>
        </div>
      `;
    }).join('') || '<p class="slide-sub" style="text-align:center;">No polls yet.</p>'}
  `;
  body.querySelector('#tot-add-form').addEventListener('submit', ev => {
    ev.preventDefault();
    addEntry('tot', { a: body.querySelector('#tot-a').value.trim(), b: body.querySelector('#tot-b').value.trim(), answers: {} });
  });
  body.querySelectorAll('[data-tot-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const e = state.gameEntries.find(x => String(x.id) === String(btn.dataset.totId));
      if (!e) return;
      const answers = Object.assign({}, e.payload.answers || {});
      answers[state.user] = btn.dataset.opt;
      updateEntry(e.id, Object.assign({}, e.payload, { answers }));
    });
  });
  body.querySelectorAll('[data-del-e]').forEach(b => b.addEventListener('click', () => removeEntry(b.dataset.delE)));
}

function renderLie(body) {
  const list = entriesOf('lie');
  body.innerHTML = `
    <div class="game-add-box">
      <form id="lie-add-form">
        <input id="lie-s0" class="input" placeholder="Statement 1" required />
        <input id="lie-s1" class="input" placeholder="Statement 2" required />
        <input id="lie-s2" class="input" placeholder="Statement 3" required />
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
          <span class="slide-sub" style="margin:0;">Which is the lie?</span>
          <select id="lie-idx" class="input" style="margin:0;width:130px;"><option value="0">Statement 1</option><option value="1">Statement 2</option><option value="2">Statement 3</option></select>
        </div>
        <button type="submit" class="cream-btn full-btn">Add Round</button>
      </form>
    </div>
    ${list.map(e => {
      const p = e.payload || {};
      const stmts = Array.isArray(p.stmts) ? p.stmts : [];
      return `
        <div class="item-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="item-eyebrow">by ${esc(e.created_by || 'Aksh')} &middot; Tap the lie</span>
            <button type="button" class="mini-del" data-del-e="${esc(e.id)}">Delete</button>
          </div>
          ${stmts.map((s, i) => `<button type="button" class="opt-btn ${p.guessed != null ? (i === Number(p.lie) ? 'right' : (i === Number(p.guessed) ? 'wrong' : '')) : ''}" data-lie-id="${esc(e.id)}" data-idx="${i}">${esc(s)}</button>`).join('')}
        </div>
      `;
    }).join('') || '<p class="slide-sub" style="text-align:center;">No rounds yet.</p>'}
  `;
  body.querySelector('#lie-add-form').addEventListener('submit', ev => {
    ev.preventDefault();
    addEntry('lie', {
      stmts: [body.querySelector('#lie-s0').value.trim(), body.querySelector('#lie-s1').value.trim(), body.querySelector('#lie-s2').value.trim()],
      lie: Number(body.querySelector('#lie-idx').value)
    });
  });
  body.querySelectorAll('[data-lie-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const e = state.gameEntries.find(x => String(x.id) === String(btn.dataset.lieId));
      if (!e || e.payload.guessed != null) return;
      const idx = Number(btn.dataset.idx);
      const isRight = idx === Number(e.payload.lie);
      if (isRight) { bumpUserScore(state.user); toast('Correct! +1 point'); }
      else toast('Not the lie!');
      updateEntry(e.id, Object.assign({}, e.payload, { guessed: idx }));
    });
  });
  body.querySelectorAll('[data-del-e]').forEach(b => b.addEventListener('click', () => removeEntry(b.dataset.delE)));
}

function renderQuiz(body) {
  const list = entriesOf('quiz');
  body.innerHTML = `
    <div class="game-add-box">
      <form id="quiz-add-form">
        <input id="qz-q" class="input" placeholder="Write a quiz question..." required />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <input id="qz-o0" class="input" placeholder="Option 1" required />
          <input id="qz-o1" class="input" placeholder="Option 2" required />
          <input id="qz-o2" class="input" placeholder="Option 3" required />
          <input id="qz-o3" class="input" placeholder="Option 4" required />
        </div>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
          <span class="slide-sub" style="margin:0;">Correct answer:</span>
          <select id="qz-ans" class="input" style="margin:0;width:120px;"><option value="0">Option 1</option><option value="1">Option 2</option><option value="2">Option 3</option><option value="3">Option 4</option></select>
        </div>
        <button type="submit" class="cream-btn full-btn">Add Quiz</button>
      </form>
    </div>
    ${list.map(e => {
      const p = e.payload || {};
      const opts = Array.isArray(p.opts) ? p.opts : [];
      return `
        <div class="item-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="item-eyebrow">by ${esc(e.created_by || 'Aksh')}</span>
            <button type="button" class="mini-del" data-del-e="${esc(e.id)}">Delete</button>
          </div>
          <div class="item-title" style="margin:4px 0 6px;">${esc(p.q || '')}</div>
          ${opts.map((o, i) => `<button type="button" class="opt-btn ${p.picked != null ? (i === Number(p.ans) ? 'right' : (i === Number(p.picked) ? 'wrong' : '')) : ''}" data-qz-id="${esc(e.id)}" data-idx="${i}">${esc(o)}</button>`).join('')}
        </div>
      `;
    }).join('') || '<p class="slide-sub" style="text-align:center;">No quizzes yet — add one above!</p>'}
  `;
  body.querySelector('#quiz-add-form').addEventListener('submit', ev => {
    ev.preventDefault();
    addEntry('quiz', {
      q: body.querySelector('#qz-q').value.trim(),
      opts: [body.querySelector('#qz-o0').value.trim(), body.querySelector('#qz-o1').value.trim(), body.querySelector('#qz-o2').value.trim(), body.querySelector('#qz-o3').value.trim()],
      ans: Number(body.querySelector('#qz-ans').value)
    });
  });
  body.querySelectorAll('[data-qz-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const e = state.gameEntries.find(x => String(x.id) === String(btn.dataset.qzId));
      if (!e || e.payload.picked != null) return;
      const idx = Number(btn.dataset.idx);
      const isRight = idx === Number(e.payload.ans);
      if (isRight) { bumpUserScore(state.user); toast('Right answer! +1'); }
      else toast('Wrong answer');
      updateEntry(e.id, Object.assign({}, e.payload, { picked: idx }));
    });
  });
  body.querySelectorAll('[data-del-e]').forEach(b => b.addEventListener('click', () => removeEntry(b.dataset.delE)));
}

function renderTTT(body) {
  const st = state.boards.ttt;
  const b = st.board;
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const msg = st.winner ? (st.winner === 'Draw' ? 'Draw!' : `${st.winner} wins!`) : `Turn: ${st.turn === 'X' ? 'Aksh (X)' : 'Pari (O)'}`;
  body.innerHTML = `
    <p style="text-align:center;color:var(--muted);">${msg}</p>
    <div class="ttt-board">${b.map((v, i) => `<button type="button" class="ttt-cell" data-i="${i}">${esc(v)}</button>`).join('')}</div>
    <div style="text-align:center;"><button type="button" class="ghost-btn" id="ttt-reset">New Game</button></div>
  `;
  body.querySelectorAll('.ttt-cell').forEach(el => el.addEventListener('click', () => {
    const i = Number(el.dataset.i);
    if (st.winner || b[i]) return;
    b[i] = st.turn;
    let winner = null;
    if (wins.some(w => w.every(k => b[k] === st.turn))) {
      winner = st.turn === 'X' ? 'Aksh' : 'Pari';
      bumpUserScore(winner);
    } else if (b.every(Boolean)) {
      winner = 'Draw';
    } else {
      st.turn = st.turn === 'X' ? 'O' : 'X';
    }
    st.winner = winner;
    renderTTT(body);
    api('save_board', 'POST', { game_key: 'ttt', board: st.board, turn: st.turn, winner: st.winner }).catch(() => {});
  }));
  body.querySelector('#ttt-reset').addEventListener('click', () => {
    state.boards.ttt = { board: Array(9).fill(''), turn: 'X', winner: null };
    renderTTT(body);
    api('save_board', 'POST', { game_key: 'ttt', board: state.boards.ttt.board, turn: 'X', winner: null }).catch(() => {});
  });
}

function renderC4(body) {
  const st = state.boards.c4;
  const b = st.board;
  function hasWin(p) {
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
      if (c + 3 < 7 && [0,1,2,3].every(k => b[r][c+k] === p)) return true;
      if (r + 3 < 6 && [0,1,2,3].every(k => b[r+k][c] === p)) return true;
      if (r + 3 < 6 && c + 3 < 7 && [0,1,2,3].every(k => b[r+k][c+k] === p)) return true;
      if (r + 3 < 6 && c - 3 >= 0 && [0,1,2,3].every(k => b[r+k][c-k] === p)) return true;
    }
    return false;
  }
  let html = '';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    html += `<button type="button" class="c4-cell ${b[r][c] === 1 ? 'p1' : b[r][c] === 2 ? 'p2' : ''}" data-c="${c}" aria-label="Column ${c + 1}"></button>`;
  }
  const msg = st.winner ? `${st.winner} wins!` : `Turn: ${st.turn === 1 ? 'Aksh (Red)' : 'Pari (Yellow)'}`;
  body.innerHTML = `
    <p style="text-align:center;color:var(--muted);">${msg}</p>
    <div class="c4-legend">
      <span><span class="chip-dot p1"></span>Aksh</span>
      <span><span class="chip-dot p2"></span>Pari</span>
    </div>
    <div class="c4-grid">${html}</div>
    <div style="text-align:center;"><button type="button" class="ghost-btn" id="c4-reset">New Game</button></div>
  `;
  body.querySelectorAll('.c4-cell').forEach(el => el.addEventListener('click', () => {
    if (st.winner) return;
    const c = Number(el.dataset.c);
    for (let r = 5; r >= 0; r--) {
      if (!b[r][c]) {
        b[r][c] = st.turn;
        let winner = null;
        if (hasWin(st.turn)) {
          winner = st.turn === 1 ? 'Aksh' : 'Pari';
          bumpUserScore(winner);
        } else {
          st.turn = st.turn === 1 ? 2 : 1;
        }
        st.winner = winner;
        renderC4(body);
        api('save_board', 'POST', { game_key: 'c4', board: st.board, turn: String(st.turn), winner: st.winner }).catch(() => {});
        return;
      }
    }
  }));
  body.querySelector('#c4-reset').addEventListener('click', () => {
    state.boards.c4 = { board: Array.from({ length: 6 }, () => Array(7).fill(0)), turn: 1, winner: null };
    renderC4(body);
    api('save_board', 'POST', { game_key: 'c4', board: state.boards.c4.board, turn: '1', winner: null }).catch(() => {});
  });
}

function renderWord(body) {
  const list = entriesOf('word');
  body.innerHTML = `
    <div class="game-add-box">
      <form id="word-add-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <input id="wd-word" class="input" style="margin:0;text-transform:uppercase;" maxlength="10" placeholder="Secret word" required />
          <input id="wd-hint" class="input" style="margin:0;" placeholder="Short hint" />
        </div>
        <button type="submit" class="cream-btn full-btn">Add Word</button>
      </form>
    </div>
    ${list.map(e => {
      const p = e.payload || {};
      const w = String(p.word || 'LOVE').toUpperCase();
      return `
        <div class="item-card" style="text-align:center;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="item-eyebrow">by ${esc(e.created_by || 'Pari')} &middot; ${esc(p.hint || w.length + ' letters')}</span>
            <button type="button" class="mini-del" data-del-e="${esc(e.id)}">Delete</button>
          </div>
          <div class="word-tiles">${w.split('').map(ch => `<div class="word-tile">${p.solved ? esc(ch) : '_'}</div>`).join('')}</div>
          ${p.solved
            ? `<div style="color:#4ade80;font-weight:600;">Solved: ${esc(w)}</div>`
            : `<form data-wguess="${esc(e.id)}" style="display:flex;gap:8px;max-width:260px;margin:0 auto;"><input class="input" style="margin:0;" maxlength="${w.length}" placeholder="Guess..." required /><button type="submit" class="cream-btn">Go</button></form>`}
        </div>
      `;
    }).join('') || '<p class="slide-sub" style="text-align:center;">No secret words yet.</p>'}
  `;
  body.querySelector('#word-add-form').addEventListener('submit', ev => {
    ev.preventDefault();
    const w = body.querySelector('#wd-word').value.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (!w) return;
    addEntry('word', { word: w, hint: body.querySelector('#wd-hint').value.trim() || `${w.length} letters`, solved: false });
  });
  body.querySelectorAll('[data-wguess]').forEach(form => {
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const e = state.gameEntries.find(x => String(x.id) === String(form.dataset.wguess));
      if (!e) return;
      const g = form.querySelector('input').value.trim().toUpperCase();
      if (g === String(e.payload.word || '').toUpperCase()) {
        bumpUserScore(state.user);
        toast('Solved! +1 point');
        updateEntry(e.id, Object.assign({}, e.payload, { solved: true }));
      } else {
        toast('Try again!');
      }
    });
  });
  body.querySelectorAll('[data-del-e]').forEach(b => b.addEventListener('click', () => removeEntry(b.dataset.delE)));
}

/* ---------- INIT ---------- */
applyTheme(state.themeIdx);
if (state.bgPhoto) applyBgPhoto(state.bgPhoto);
tickTimer();
setInterval(tickTimer, 1000);
renderUser();
renderMoments();
renderLetters();
renderGifts();
renderSites();
renderGameCarousel();
updateOrbitFromScroll();
loadDashboard();

/* ---------- INSTAGRAM-STYLE ADAPTIVE COLOR FROM BG PHOTO ---------- */
function applyAdaptiveColors(imgSrc) {
  if (!imgSrc) {
    document.documentElement.style.removeProperty('--rose');
    document.documentElement.style.removeProperty('--accent');
    return;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = 24; c.height = 24;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 24, 24);
      const data = ctx.getImageData(0, 0, 24, 24).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
      if (!n) return;
      r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
      // Lift brightness gently so it always reads crisply over dark/light surfaces
      const avg = (r + g + b) / 3;
      const lift = avg < 110 ? 1.45 : 1.05;
      const nr = Math.min(245, Math.round(r * lift + 24));
      const ng = Math.min(245, Math.round(g * lift + 18));
      const nb = Math.min(245, Math.round(b * lift + 28));
      document.documentElement.style.setProperty('--rose', `rgb(${nr}, ${ng}, ${nb})`);
      document.documentElement.style.setProperty('--accent', `rgb(${Math.min(252, nr + 22)}, ${Math.min(252, ng + 22)}, ${Math.min(252, nb + 22)})`);
    } catch (e) {}
  };
  img.src = imgSrc;
}

const _origApplyBg = applyBgPhoto;
applyBgPhoto = function(url) {
  _origApplyBg(url);
  applyAdaptiveColors(url);
};
if (state.bgPhoto) applyAdaptiveColors(state.bgPhoto);

/* Smooth swap animation for games carousel */
const _origRenderGames = renderGameCarousel;
renderGameCarousel = function() {
  _origRenderGames();
  const spot = document.getElementById('game-spotlight');
  if (spot) {
    spot.classList.remove('swap');
    void spot.offsetWidth;
    spot.classList.add('swap');
  }
};

/* ---------- FULLSCREEN PHOTO LIGHTBOX ---------- */
let _lbTimer = null;
function openLightbox(src) {
  const lb = document.getElementById('photo-lightbox');
  const img = document.getElementById('lightbox-img');
  if (!lb || !img || !src) return;
  clearTimeout(_lbTimer);
  img.src = src;
  requestAnimationFrame(() => lb.classList.add('open'));
}
function closeLightbox() {
  const lb = document.getElementById('photo-lightbox');
  const img = document.getElementById('lightbox-img');
  if (!lb) return;
  lb.classList.remove('open');
  clearTimeout(_lbTimer);
  _lbTimer = setTimeout(() => { if (img && !lb.classList.contains('open')) img.removeAttribute('src'); }, 280);
}
document.getElementById('lightbox-close-btn').addEventListener('click', closeLightbox);
document.getElementById('photo-lightbox').addEventListener('click', e => {
  if (e.target.id === 'photo-lightbox') closeLightbox();
});

/* ---------- 3-SECOND HOLD TO DELETE ---------- */
function attachHoldDelete(btn, onConfirm) {
  if (!btn) return;
  let timer = null;
  let holding = false;
  function start(ev) {
    ev.preventDefault();
    if (holding) return;
    holding = true;
    btn.classList.add('holding');
    timer = setTimeout(() => {
      holding = false;
      btn.classList.remove('holding');
      onConfirm();
    }, 3000);
  }
  function cancel() {
    if (!holding) return;
    holding = false;
    clearTimeout(timer);
    btn.classList.remove('holding');
  }
  btn.addEventListener('mousedown', start);
  btn.addEventListener('mouseup', cancel);
  btn.addEventListener('mouseleave', cancel);
  btn.addEventListener('touchstart', start, { passive: false });
  btn.addEventListener('touchend', cancel);
  btn.addEventListener('touchcancel', cancel);
}

/* Override detail reader to support fullscreen photos + 3s hold-to-delete */
function openItemWithHoldDelete(kind, item, idx) {
  const titleEl = document.getElementById('detail-title');
  const eyeEl = document.getElementById('detail-eyebrow');
  const bodyEl = document.getElementById('detail-body');
  const actEl = document.getElementById('detail-actions');
  const modal = document.getElementById('detail-modal');

  let photos = [];
  let eye = 'Details', title = '', bodyText = '', extraBtn = '';
  if (kind === 'moment') {
    eye = `${item.moment_date || ''} · by ${item.added_by || 'Aksh'}`;
    title = item.title || 'Moment';
    bodyText = item.description || '';
    photos = Array.isArray(item.photos) ? item.photos : [];
  } else if (kind === 'letter') {
    eye = `From ${item.author || 'Aksh'} · ${item.open_when_tag || 'Letter'}`;
    title = item.title || 'Love Letter';
    bodyText = item.content || '';
  } else if (kind === 'gift') {
    eye = `${item.gift_date || ''} · from ${item.given_by || 'Aksh'}`;
    title = item.gift_name || 'Gift';
    bodyText = item.notes || 'Special keepsake';
    photos = Array.isArray(item.photos) ? item.photos : [];
  } else if (kind === 'website') {
    eye = 'Website';
    title = item.title || 'Website';
    bodyText = item.description || '';
    const safeUrl = /^https?:\/\//i.test(item.url || '') ? item.url : 'https://' + (item.url || '');
    extraBtn = `<a class="cream-btn" style="text-decoration:none;" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">Open</a>`;
  }

  eyeEl.textContent = eye;
  titleEl.textContent = title;
  let html = `<div>${esc(bodyText)}</div>`;
  if (photos.length) {
    html += `<div class="detail-photos">${photos.map(src => `<img class="zoomable-photo" src="${src}" alt="Photo" />`).join('')}</div>`;
  }
  bodyEl.innerHTML = html;
  bodyEl.querySelectorAll('.zoomable-photo').forEach(img => {
    img.addEventListener('click', () => openLightbox(img.src));
  });

  actEl.innerHTML = `${extraBtn}<button type="button" class="hold-del-btn" id="detail-hold-del"><span class="hold-fill"></span><span class="hold-txt">Hold 3s to Delete</span></button>`;
  attachHoldDelete(document.getElementById('detail-hold-del'), () => {
    if (kind === 'moment') {
      state.moments.splice(idx, 1);
      renderMoments();
      if (item.id != null) api('delete_moment', 'POST', { id: item.id }).catch(() => {});
    } else if (kind === 'letter') {
      state.letters.splice(idx, 1);
      renderLetters();
      if (item.id != null) api('delete_letter', 'POST', { id: item.id }).catch(() => {});
    } else if (kind === 'gift') {
      state.gifts.splice(idx, 1);
      renderGifts();
      if (item.id != null) api('delete_gift', 'POST', { id: item.id }).catch(() => {});
    } else if (kind === 'website') {
      state.websites.splice(idx, 1);
      renderSites();
      if (item.id != null) api('delete_website', 'POST', { id: item.id }).catch(() => {});
    }
    modal.classList.remove('open');
    toast('Deleted');
  });

  modal.classList.add('open');
}

/* Re-bind list renders with photo lightbox + 3s hold-to-delete */
renderMoments = function() {
  const box = document.getElementById('moments-list');
  box.innerHTML = state.moments.map((m, i) => `
    <div class="item-card openable" data-open-moment="${i}">
      <div class="item-eyebrow">${esc(m.moment_date)} &middot; by ${esc(m.added_by || 'Aksh')}</div>
      <div class="item-title">${esc(m.title)}</div>
      <div class="item-body">${esc(m.description || '')}</div>
      ${(Array.isArray(m.photos) && m.photos.length) ? `<div class="photo-strip">${m.photos.map(src => `<img class="zoomable-photo" src="${src}" alt="Moment" />`).join('')}</div>` : ''}
    </div>
  `).join('') || '<p class="slide-sub">No moments yet.</p>';
  box.querySelectorAll('.zoomable-photo').forEach(img => {
    img.addEventListener('click', ev => { ev.stopPropagation(); openLightbox(img.src); });
  });
  box.querySelectorAll('[data-open-moment]').forEach(el => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.openMoment);
      if (state.moments[idx]) openItemWithHoldDelete('moment', state.moments[idx], idx);
    });
  });
};

renderLetters = function() {
  const box = document.getElementById('letters-list');
  box.innerHTML = state.letters.map((l, i) => `
    <div class="item-card openable" data-open-letter="${i}">
      <div class="item-eyebrow">${esc(l.author || 'Aksh')} &middot; ${esc(l.open_when_tag || l.title || 'Note')}</div>
      <div class="item-quote">&ldquo;${esc(l.content)}&rdquo;</div>
    </div>
  `).join('') || '<p class="slide-sub">No letters yet.</p>';
  box.querySelectorAll('[data-open-letter]').forEach(el => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.openLetter);
      if (state.letters[idx]) openItemWithHoldDelete('letter', state.letters[idx], idx);
    });
  });
};

renderGifts = function() {
  const box = document.getElementById('gifts-list');
  box.innerHTML = state.gifts.map((g, i) => `
    <div class="item-card openable" data-open-gift="${i}">
      <div class="item-eyebrow">${esc(g.gift_date || '')} &middot; from ${esc(g.given_by || 'Aksh')}</div>
      <div class="item-title">🎁 ${esc(g.gift_name)}</div>
      <div class="item-body">${esc(g.notes || '')}</div>
    </div>
  `).join('') || '<p class="slide-sub">No gifts yet.</p>';
  box.querySelectorAll('[data-open-gift]').forEach(el => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.openGift);
      if (state.gifts[idx]) openItemWithHoldDelete('gift', state.gifts[idx], idx);
    });
  });
};

renderSites = function() {
  const box = document.getElementById('sites-list');
  box.innerHTML = state.websites.map((w, i) => `
    <div class="item-card openable" data-open-site="${i}">
      <div class="item-title" style="color:var(--rose);">🌐 ${esc(w.title)}</div>
      <div class="item-body">${esc(w.description || '')}</div>
    </div>
  `).join('') || '<p class="slide-sub">No websites yet.</p>';
  box.querySelectorAll('[data-open-site]').forEach(el => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.openSite);
      if (state.websites[idx]) openItemWithHoldDelete('website', state.websites[idx], idx);
    });
  });
};

/* Re-render with updated handlers & auto-refresh shared bg/theme every 12s */
renderMoments();
renderLetters();
renderGifts();
renderSites();
async function syncBgOnly() {
  try {
    const res = await fetch(`${API_URL}?action=get_bg&_=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const d = await res.json();
    if (d.bgPhoto && d.bgPhoto !== state.bgPhoto) {
      applyBgPhoto(d.bgPhoto);
    }
    if (d.theme) {
      const idx = THEMES.findIndex(t => t.id === d.theme);
      if (idx >= 0 && idx !== state.themeIdx) applyTheme(idx);
    }
  } catch (e) {}
}
if (window._bgSyncTimer) clearInterval(window._bgSyncTimer);
window._bgSyncTimer = setInterval(() => {
  if (document.visibilityState === 'visible' && sessionStorage.getItem('om_unlocked') === '1') {
    syncBgOnly();
  }
}, 6000);
window.addEventListener('focus', () => {
  if (sessionStorage.getItem('om_unlocked') === '1') syncBgOnly();
});
