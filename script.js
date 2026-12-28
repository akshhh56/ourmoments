// ============================================================
// OUR MOMENTS — Pari & Aksh (Full Sync + Games + Websites + 3D Meadow)
// ============================================================
const API_URL = '/api/db';
const OFFICIAL_DATE = new Date('2026-12-24T01:38:00+05:30');
const SUPABASE_URL = 'https://scdwaqulhoffpnraixaa.supabase.co';
const SUPABASE_PUB_KEY = 'sb_publishable_rk8tOV1sjGECR3fe_ed1_g_fUy3T1NH';

let currentUser = localStorage.getItem('pa_user') || null;
let giftTab = 'given';
let allMoments = [];
let allLetters = [];
let allGifts = [];
let allComments = [];
let allGameEntries = [];
let allWebsites = [];
let gameScores = { Aksh: 0, Pari: 0 };
let tttState = { board: ['','','','','','','','',''], turn: 'Aksh', winner: null };
let c4State = { board: Array.from({ length: 6 }, () => Array(7).fill(0)), turn: 'Aksh', winner: null };

let missBatchCount = 0;
let missSaveTimer = null;
let presenceTimer = null;
let activeSlide = { type: null, id: null };
let editorState = { type: 'moment', mode: 'add', id: null, photos: [] };
let skyMode = localStorage.getItem('pa_sky_mode') || 'auto';
let meadowController = null;
let rtChannel = null;

const lockScreen = document.getElementById('lock-screen');
const userScreen = document.getElementById('user-screen');
const appShell = document.getElementById('app');

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}

async function apiCall(action, method = 'GET', body = null, query = '') {
  const url = `${API_URL}?action=${action}${query ? '&' + query : ''}`;
  const options = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(url, options);
  return res.json();
}

function showToast(msg) {
  let t = document.getElementById('app-toast');
  if (!t) { t = document.createElement('div'); t.id = 'app-toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
}

// ---- SKY / THEME (Night >= 7 PM, Morning >= 6 AM, Golden 5–7 PM) ----
function getAutoMood() {
  const h = new Date().getHours();
  if (h >= 19 || h < 6) return 'night';
  if (h >= 17 && h < 19) return 'golden';
  return 'morning';
}
function applySkyTheme() {
  const effective = skyMode === 'auto' ? getAutoMood() : skyMode;
  document.documentElement.setAttribute('data-theme', effective);
  const iconMap = { morning: '☀️', golden: '🌅', night: '🌙' };
  document.getElementById('sky-icon').textContent = iconMap[effective] || '☀️';
  document.getElementById('sky-label').textContent = skyMode === 'auto' ? 'Auto' : skyMode.charAt(0).toUpperCase() + skyMode.slice(1);
  if (meadowController) meadowController.setMood(effective);
}
document.getElementById('sky-toggle-btn').addEventListener('click', () => {
  const order = ['auto', 'morning', 'golden', 'night'];
  skyMode = order[(order.indexOf(skyMode) + 1) % order.length];
  localStorage.setItem('pa_sky_mode', skyMode);
  applySkyTheme();
});

// ---- LIVE TIMER ----
function updateTimer() {
  const now = new Date();
  const diff = Math.max(0, now.getTime() - OFFICIAL_DATE.getTime());
  const secs = Math.floor(diff / 1000);
  const totalHours = Math.floor(diff / 3600000);
  document.getElementById('t-days').textContent = Math.floor(secs / 86400);
  document.getElementById('t-hours').textContent = Math.floor((secs % 86400) / 3600);
  document.getElementById('t-mins').textContent = Math.floor((secs % 3600) / 60);
  document.getElementById('t-secs').textContent = secs % 60;
  const nextMonth = new Date('2027-01-24T01:38:00+05:30');
  const daysLeft = Math.max(0, Math.ceil((nextMonth - now) / 86400000));
  document.getElementById('timer-detail').textContent = `${totalHours} hrs total · ${daysLeft}d to 1 month`;
}
setInterval(updateTimer, 1000);
updateTimer();

// ---- REALTIME MILLISECOND SYNC ----
function startRealtimeSync() {
  if (!window.supabase || rtChannel) return;
  try {
    const rt = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUB_KEY);
    rtChannel = rt.channel('ourmoments-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_status' }, () => loadAllData(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_boards' }, () => loadGamesData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_entries' }, () => loadGamesData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'websites' }, () => loadGamesData())
      .subscribe();
  } catch (e) { console.warn('Realtime fallback to polling', e); }
}

// ---- PRESENCE ----
function formatLastSeen(iso, isOnline) {
  if (isOnline && iso && (Date.now() - new Date(iso).getTime()) / 1000 < 75) return 'Online now';
  if (!iso) return 'Offline';
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Last seen just now';
  if (diffMin < 60) return `Last seen ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Last seen ${diffHr}h ago`;
  return `Last seen ${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}
function sendPresence(isOnline) {
  if (!currentUser) return;
  if (!isOnline && navigator.sendBeacon) {
    navigator.sendBeacon(`${API_URL}?action=presence`, new Blob([JSON.stringify({ user: currentUser, is_online: false })], { type: 'application/json' }));
    return;
  }
  apiCall('presence', 'POST', { user: currentUser, is_online: isOnline }).catch(() => {});
}
function startPresenceLoop() {
  clearInterval(presenceTimer);
  sendPresence(true);
  presenceTimer = setInterval(() => { if (!document.hidden) sendPresence(true); }, 25000);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sendPresence(false);
  else if (currentUser) { sendPresence(true); loadAllData(false); loadGamesData(); }
});
window.addEventListener('beforeunload', () => sendPresence(false));

// ---- AUTH & NAV ----
function showApp() {
  lockScreen.classList.remove('active');
  userScreen.classList.remove('active');
  appShell.classList.remove('hidden');
  document.getElementById('drawer-user-name').textContent = currentUser;
  updateGiftTabLabels();
  applySkyTheme();
  const cached = localStorage.getItem('pa_cache_' + currentUser);
  if (cached) { try { renderDashboard(JSON.parse(cached), false); } catch {} }
  loadAllData(true);
  loadGamesData();
  startPresenceLoop();
  startRealtimeSync();
  applyHashRoute();
}
function showUserScreen() { lockScreen.classList.remove('active'); appShell.classList.add('hidden'); userScreen.classList.add('active'); }

document.getElementById('unlock-btn').addEventListener('click', async () => {
  const entered = document.getElementById('passcode-input').value.trim();
  const errEl = document.getElementById('lock-error');
  errEl.textContent = '';
  try {
    const data = await apiCall('verify', 'POST', { passcode: entered });
    if (data.ok) { if (currentUser) showApp(); else showUserScreen(); }
    else errEl.textContent = 'Wrong code, try again ❤️';
  } catch { errEl.textContent = 'Could not connect to server.'; }
});
document.querySelectorAll('.user-choice-btn').forEach(btn => {
  btn.addEventListener('click', () => { currentUser = btn.dataset.user; localStorage.setItem('pa_user', currentUser); showApp(); });
});

const drawer = document.getElementById('drawer');
const backdrop = document.getElementById('drawer-backdrop');
function openDrawer() { drawer.classList.add('open'); backdrop.classList.remove('hidden'); }
function closeDrawer() { drawer.classList.remove('open'); backdrop.classList.add('hidden'); }
document.getElementById('menu-btn').addEventListener('click', openDrawer);
document.getElementById('drawer-close').addEventListener('click', closeDrawer);
backdrop.addEventListener('click', closeDrawer);
// ---- SHAREABLE HASH ROUTER (#view or #games/gameId) ----
function openGamePanel(gameId, updateHash = true) {
  const valid = ['tod', 'tot', 'quiz', 'ttal', 'ttt', 'c4', 'word', 'doodle'];
  if (!valid.includes(gameId)) gameId = 'tod';
  document.querySelectorAll('.game-pill').forEach(x => x.classList.toggle('active', x.dataset.game === gameId));
  document.querySelectorAll('.game-panel').forEach(x => x.classList.add('hidden'));
  const panel = document.getElementById(`game-panel-${gameId}`);
  if (panel) panel.classList.remove('hidden');
  if (updateHash) history.replaceState(null, '', `#games/${gameId}`);
}

function switchView(name, updateHash = true) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById(`view-${name}`);
  if (target) target.classList.add('active');
  document.querySelectorAll('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.view === name));
  closeDrawer();
  if (name === 'games' || name === 'websites') loadGamesData();
  if (updateHash) history.replaceState(null, '', name === 'home' ? '#home' : `#${name}`);
}

function applyHashRoute() {
  const raw = location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return;
  const [view, sub] = raw.split('/');
  const allowedViews = ['home', 'moments', 'letters', 'gifts', 'games', 'websites', 'settings'];
  if (allowedViews.includes(view)) {
    switchView(view, false);
    if (view === 'games' && sub) openGamePanel(sub, false);
  }
}

window.copyShareLink = function () {
  navigator.clipboard.writeText(location.href)
    .then(() => showToast('Link copied!'))
    .catch(() => showToast('Copy failed'));
};
window.addEventListener('hashchange', applyHashRoute);

document.querySelectorAll('[data-view]').forEach(el => el.addEventListener('click', () => switchView(el.dataset.view)));
document.getElementById('switch-user-btn').addEventListener('click', () => { closeDrawer(); showUserScreen(); });
document.getElementById('lock-app-btn').addEventListener('click', () => {
  sendPresence(false); closeDrawer(); appShell.classList.add('hidden');
  document.getElementById('passcode-input').value = ''; lockScreen.classList.add('active');
});

// ---- IMAGE COMPRESSION ----
function compressImage(file, maxWidth = 900, quality = 0.72) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, maxWidth / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * ratio); c.height = Math.round(img.height * ratio);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---- MOOD ----
const moodInput = document.getElementById('my-mood-input');
const moodCount = document.getElementById('mood-char-count');
moodInput.addEventListener('input', () => { moodCount.textContent = `${moodInput.value.length}/25`; });
document.querySelectorAll('.emoji-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    if ((moodInput.value + chip.textContent).length <= 25) {
      moodInput.value += chip.textContent; moodCount.textContent = `${moodInput.value.length}/25`;
    }
  });
});
document.getElementById('save-mood-btn').addEventListener('click', async () => {
  const mood = moodInput.value.trim().slice(0, 25);
  if (!mood) return;
  const suffix = currentUser === 'Aksh' ? 'aksh' : 'pari';
  document.getElementById('mood-' + suffix).textContent = mood;
  document.getElementById('bubble-' + suffix).textContent = mood;
  moodInput.value = ''; moodCount.textContent = '0/25';
  showToast('Mood updated!');
  await apiCall('save_mood', 'POST', { user: currentUser, mood });
});

// ---- DASHBOARD ----
async function loadAllData(checkMissModal = true) {
  try {
    const data = await apiCall('dashboard', 'GET', null, `user=${encodeURIComponent(currentUser)}`);
    localStorage.setItem('pa_cache_' + currentUser, JSON.stringify(data));
    renderDashboard(data, checkMissModal);
  } catch {}
}
function getItemPhotos(item) {
  if (Array.isArray(item.photos) && item.photos.length > 0) return item.photos;
  if (item.image_url) return [item.image_url];
  return [];
}
function renderDashboard(data, checkMissModal) {
  allMoments = data.moments || []; allLetters = data.letters || [];
  allGifts = data.gifts || []; allComments = data.comments || [];
  document.getElementById('stat-moments').textContent = `${allMoments.length} memories`;
  document.getElementById('stat-letters').textContent = `${allLetters.length} letters`;
  document.getElementById('stat-gifts').textContent = `${allGifts.length} gifts`;

  let akshOn = false, pariOn = false;
  (data.statuses || []).forEach(s => {
    const text = formatLastSeen(s.last_seen, s.is_online);
    const isNow = text === 'Online now';
    const suf = s.user_name === 'Aksh' ? 'aksh' : 'pari';
    if (s.user_name === 'Aksh') akshOn = isNow; else pariOn = isNow;
    document.getElementById('mood-' + suf).textContent = s.mood || 'Missing you ❤️';
    document.getElementById('bubble-' + suf).textContent = s.mood || 'Missing you ❤️';
    document.getElementById('seen-' + suf).textContent = text;
    document.getElementById('ring-' + suf).classList.toggle('online', isNow);
    document.getElementById('dot-' + suf).classList.toggle('online', isNow);
  });
  document.getElementById('both-here-heart').classList.toggle('active', akshOn && pariOn);

  const polaroids = [];
  allMoments.forEach(m => getItemPhotos(m).forEach(src => polaroids.push({ id: m.id, src, title: m.title })));
  document.getElementById('polaroid-strip').innerHTML = polaroids.length
    ? polaroids.map((p, i) => `<div class="polaroid-tile" style="--tilt:${i%2===0?'-2.5deg':'2.2deg'}" onclick="openSlide('moment',${p.id})"><img src="${p.src}" alt="${esc(p.title)}" loading="lazy" /><span>${esc(p.title)}</span></div>`).join('')
    : '<p class="hint" style="padding:8px;">Upload photos in Our Moments to fill your Polaroid roll.</p>';

  document.getElementById('moments-list').innerHTML = allMoments.map(m => {
    const photos = getItemPhotos(m);
    const cCount = allComments.filter(c => c.item_type === 'moment' && c.item_id === m.id).length;
    return `<div class="glass-card item-card" onclick="openSlide('moment',${m.id})">
      <div class="item-header"><div class="item-meta">${esc(m.moment_date)}${m.moment_time?' · '+esc(m.moment_time):''} · by ${esc(m.added_by)}${m.is_edited?'<span class="edited-tag">edited</span>':''}</div><span class="item-meta">${cCount?'💬 '+cCount:''}</span></div>
      <div class="item-title">${esc(m.title)}</div>
      ${m.description?`<p class="item-body">${esc(m.description)}</p>`:''}
      ${photos[0]?`<img src="${photos[0]}" alt="${esc(m.title)}" />`:''}
    </div>`;
  }).join('') || '<p class="hint">No moments yet.</p>';

  document.getElementById('letters-list').innerHTML = allLetters.map(l => `
    <div class="glass-card item-card">
      ${l.open_when_tag?`<span class="tag-pill">${esc(l.open_when_tag)}</span>`:''}
      <div class="item-meta">From ${esc(l.sender)} · ${esc(l.letter_date||'')}${l.is_edited?'<span class="edited-tag">edited</span>':''}</div>
      <div class="item-title">${esc(l.title)}</div>
      <p class="item-body letter-body">${esc(l.content)}</p>
    </div>`).join('') || '<p class="hint">No letters yet.</p>';

  renderGifts();
  if (activeSlide.type && activeSlide.id) renderComments();

  if (checkMissModal) {
    const unread = (data.unreadMiss || []).filter(e => e.receiver === currentUser && e.sender !== currentUser);
    if (unread.length > 0) {
      const total = unread.reduce((s, e) => s + e.tap_count, 0);
      document.getElementById('miss-modal-title').textContent = `${unread[0].sender} missed you!`;
      document.getElementById('miss-modal-text').textContent = `${unread[0].sender} tapped "I miss you" ${total} time${total>1?'s':''} while you were away.`;
      document.getElementById('miss-modal').classList.remove('hidden');
    }
  }
}

// ---- GIFTS ----
function updateGiftTabLabels() {
  const partner = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
  document.getElementById('tab-given').textContent = `What I gave ${partner}`;
  document.getElementById('tab-received').textContent = `What ${partner} gave me`;
}
document.getElementById('tab-given').addEventListener('click', () => { giftTab='given'; document.getElementById('tab-given').classList.add('active'); document.getElementById('tab-received').classList.remove('active'); renderGifts(); });
document.getElementById('tab-received').addEventListener('click', () => { giftTab='received'; document.getElementById('tab-received').classList.add('active'); document.getElementById('tab-given').classList.remove('active'); renderGifts(); });
function renderGifts() {
  const filtered = allGifts.filter(g => giftTab === 'given' ? g.given_by === currentUser : g.received_by === currentUser);
  document.getElementById('gifts-list').innerHTML = filtered.map(g => {
    const photos = getItemPhotos(g);
    const cCount = allComments.filter(c => c.item_type === 'gift' && c.item_id === g.id).length;
    return `<div class="glass-card item-card" onclick="openSlide('gift',${g.id})">
      <div class="item-header"><div class="item-meta">${esc(g.gift_date)}${g.occasion?' · '+esc(g.occasion):''}${g.is_edited?'<span class="edited-tag">edited</span>':''}</div><span class="item-meta">${cCount?'💬 '+cCount:''}</span></div>
      <div class="item-title">${esc(g.gift_name)}</div>
      ${g.notes?`<p class="item-body">${esc(g.notes)}</p>`:''}
      ${photos[0]?`<img src="${photos[0]}" alt="${esc(g.gift_name)}" />`:''}
    </div>`;
  }).join('') || '<p class="hint">No gifts logged here yet.</p>';
}

// ---- FULL-SCREEN SLIDE + COMMENTS ----
window.openSlide = function(type, id) {
  activeSlide = { type, id };
  const item = type === 'moment' ? allMoments.find(x => x.id === id) : allGifts.find(x => x.id === id);
  if (!item) return;
  document.getElementById('slide-type-pill').textContent = type === 'moment' ? 'Moment' : 'Gift';
  document.getElementById('slide-title').textContent = type === 'moment' ? item.title : item.gift_name;
  document.getElementById('slide-meta').textContent = type === 'moment'
    ? `${item.moment_date}${item.moment_time?' · '+item.moment_time:''} · by ${item.added_by}${item.is_edited?' (edited)':''}`
    : `${item.gift_date}${item.occasion?' · '+item.occasion:''} · from ${item.given_by}${item.is_edited?' (edited)':''}`;
  document.getElementById('slide-desc').textContent = type === 'moment' ? (item.description||'') : (item.notes||'');
  const photos = getItemPhotos(item);
  const car = document.getElementById('slide-carousel');
  if (photos.length) {
    car.classList.remove('hidden');
    document.getElementById('carousel-track').innerHTML = photos.map(src => `<div class="carousel-slide"><img src="${src}" alt="Photo" /></div>`).join('');
    document.getElementById('carousel-dots').innerHTML = photos.length > 1 ? photos.map((_, i) => `<span class="carousel-dot ${i===0?'active':''}"></span>`).join('') : '';
  } else car.classList.add('hidden');
  renderComments();
  document.getElementById('slide-modal').classList.remove('hidden');
};
document.getElementById('slide-close').addEventListener('click', () => { document.getElementById('slide-modal').classList.add('hidden'); activeSlide = { type:null, id:null }; });
function renderComments() {
  const list = allComments.filter(c => c.item_type === activeSlide.type && c.item_id === activeSlide.id);
  document.getElementById('comments-list').innerHTML = list.map(c => `<div class="comment-bubble author-${esc(c.author)}"><span class="comment-author">${esc(c.author)}</span><span>${esc(c.text)}</span></div>`).join('') || '<p class="hint" style="margin:0;">No comments yet!</p>';
}
document.getElementById('comment-form').addEventListener('submit', async e => {
  e.preventDefault();
  const inp = document.getElementById('comment-input');
  const text = inp.value.trim(); if (!text) return;
  inp.value = '';
  const c = { item_type: activeSlide.type, item_id: activeSlide.id, author: currentUser, text };
  allComments.push(c); renderComments();
  await apiCall('add_comment', 'POST', c);
  loadAllData(false);
});
document.getElementById('slide-edit-btn').addEventListener('click', () => openEditor(activeSlide.type, 'edit', activeSlide.id));
document.getElementById('slide-delete-btn').addEventListener('click', async () => {
  if (!confirm(`Delete this ${activeSlide.type}?`)) return;
  await apiCall(activeSlide.type === 'moment' ? 'delete_moment' : 'delete_gift', 'POST', { id: activeSlide.id });
  document.getElementById('slide-modal').classList.add('hidden');
  showToast('Deleted.'); loadAllData(false);
});

// ---- EDITOR MODAL ----
function openEditor(type, mode, id = null) {
  editorState = { type, mode, id, photos: [] };
  document.getElementById('editor-title').textContent = `${mode==='add'?'Add':'Edit'} ${type==='moment'?'Moment':'Gift'}`;
  if (mode === 'edit' && id) {
    const item = type === 'moment' ? allMoments.find(x => x.id === id) : allGifts.find(x => x.id === id);
    if (item) {
      document.getElementById('ed-title').value = type === 'moment' ? item.title : item.gift_name;
      document.getElementById('ed-extra').value = type === 'moment' ? (item.moment_time||'') : (item.occasion||'');
      document.getElementById('ed-date').value = type === 'moment' ? item.moment_date : item.gift_date;
      document.getElementById('ed-desc').value = type === 'moment' ? (item.description||'') : (item.notes||'');
      editorState.photos = [...getItemPhotos(item)];
    }
  } else {
    document.getElementById('editor-form').reset();
    document.getElementById('ed-date').value = new Date().toISOString().split('T')[0];
  }
  renderEditorPreviews();
  document.getElementById('editor-modal').classList.remove('hidden');
}
function renderEditorPreviews() {
  document.getElementById('ed-photo-previews').innerHTML = editorState.photos.map((src, i) => `<div class="preview-item"><img src="${src}" /><button type="button" class="preview-remove" onclick="removeEditorPhoto(${i})">✕</button></div>`).join('');
}
window.removeEditorPhoto = i => { editorState.photos.splice(i, 1); renderEditorPreviews(); };
document.getElementById('ed-photos-input').addEventListener('change', async e => {
  for (const f of Array.from(e.target.files || [])) editorState.photos.push(await compressImage(f));
  e.target.value = ''; renderEditorPreviews();
});
document.getElementById('open-add-moment').addEventListener('click', () => openEditor('moment', 'add'));
document.getElementById('open-add-gift').addEventListener('click', () => openEditor('gift', 'add'));
document.getElementById('editor-close').addEventListener('click', () => document.getElementById('editor-modal').classList.add('hidden'));
document.getElementById('editor-form').addEventListener('submit', async e => {
  e.preventDefault();
  const title = document.getElementById('ed-title').value.trim();
  const extra = document.getElementById('ed-extra').value.trim();
  const date = document.getElementById('ed-date').value;
  const desc = document.getElementById('ed-desc').value.trim();
  if (editorState.type === 'moment') {
    const p = { title, description: desc, moment_date: date, moment_time: extra, photos: editorState.photos, added_by: currentUser };
    await apiCall(editorState.mode === 'edit' ? 'edit_moment' : 'add_moment', 'POST', editorState.mode === 'edit' ? { id: editorState.id, ...p } : p);
  } else {
    const p = { gift_name: title, notes: desc, gift_date: date, occasion: extra, photos: editorState.photos, given_by: currentUser, received_by: currentUser === 'Aksh' ? 'Pari' : 'Aksh' };
    await apiCall(editorState.mode === 'edit' ? 'edit_gift' : 'add_gift', 'POST', editorState.mode === 'edit' ? { id: editorState.id, ...p } : p);
  }
  document.getElementById('editor-modal').classList.add('hidden');
  showToast('Saved!'); await loadAllData(false);
  if (editorState.mode === 'edit' && activeSlide.id === editorState.id) openSlide(editorState.type, editorState.id);
});

// ---- LETTERS & PASSCODE ----
document.getElementById('toggle-letter-form').addEventListener('click', () => document.getElementById('letter-form').classList.toggle('hidden'));
document.getElementById('letter-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_letter', 'POST', { sender: currentUser, title: document.getElementById('l-title').value.trim(), open_when_tag: document.getElementById('l-tag').value.trim() || null, content: document.getElementById('l-content').value.trim() });
  e.target.reset(); e.target.classList.add('hidden'); showToast('Letter sent!'); loadAllData(false);
});
document.getElementById('passcode-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('update_passcode', 'POST', { passcode: document.getElementById('new-passcode').value.trim() });
  document.getElementById('passcode-msg').textContent = 'Passcode updated!'; e.target.reset();
});

// ---- 999-TAP MISS YOU ----
function updateMissVisual(c) {
  const btn = document.getElementById('miss-btn');
  const scale = Math.min(1.55, 1 + (c / 999) * 0.55 + Math.min(0.18, c * 0.004));
  let bg = 'var(--accent-grad)';
  if (c >= 600) bg = 'linear-gradient(135deg,#f6b93b,#e55039)';
  else if (c >= 300) bg = 'linear-gradient(135deg,#a55eea,#eb3b5a)';
  else if (c >= 150) bg = 'linear-gradient(135deg,#b33939,#7d1928)';
  else if (c >= 50) bg = 'linear-gradient(135deg,#ff6b81,#e84393)';
  btn.style.background = bg; btn.style.transform = `scale(${scale.toFixed(3)})`;
}
document.getElementById('miss-modal-close').addEventListener('click', async () => { document.getElementById('miss-modal').classList.add('hidden'); await apiCall('mark_seen', 'POST', { user: currentUser }); });
document.getElementById('miss-btn').addEventListener('click', () => {
  if (missBatchCount >= 999) return;
  missBatchCount += 1; if (navigator.vibrate) navigator.vibrate(12);
  const badge = document.getElementById('miss-badge');
  badge.textContent = missBatchCount; badge.classList.remove('hidden');
  updateMissVisual(missBatchCount);
  const h = document.createElement('span'); h.className = 'float-heart';
  h.textContent = ['❤️','💗','✨','💕','💖'][Math.floor(Math.random()*5)];
  h.style.right = `${25 + Math.random()*65}px`;
  document.getElementById('hearts-layer').appendChild(h); setTimeout(() => h.remove(), 1050);
  clearTimeout(missSaveTimer);
  missSaveTimer = setTimeout(async () => {
    const n = missBatchCount, partner = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
    missBatchCount = 0; badge.classList.add('hidden');
    const btn = document.getElementById('miss-btn'); btn.style.transform = 'scale(1)'; btn.style.background = '';
    await apiCall('miss', 'POST', { sender: currentUser, count: n });
    showToast(`Sent ${n} heart${n>1?'s':''} to ${partner}!`);
  }, 650);
});

// ============================================================
// GAMES HUB & OUR WEBSITES
// ============================================================
document.querySelectorAll('.game-pill').forEach(p => {
  p.addEventListener('click', () => openGamePanel(p.dataset.game, true));
});

async function loadGamesData() {
  try {
    const data = await apiCall('games_data', 'GET');
    allGameEntries = data.entries || [];
    allWebsites = data.websites || [];
    (data.scores || []).forEach(s => { gameScores[s.user_name] = s.score || 0; });
    document.getElementById('game-scoreboard').textContent = `Aksh ${gameScores.Aksh} · Pari ${gameScores.Pari}`;
    document.getElementById('stat-websites').textContent = `${allWebsites.length} saved links`;
    (data.boards || []).forEach(b => {
      if (b.game_key === 'tictactoe') tttState = { board: b.board, turn: b.turn, winner: b.winner };
      if (b.game_key === 'connect4') c4State = { board: b.board, turn: b.turn, winner: b.winner };
    });
    renderGames(); renderWebsites();
  } catch {}
}

function renderGames() {
  // This or That
  document.getElementById('tot-list').innerHTML = allGameEntries.filter(e => e.game_type === 'tot').map(e => {
    const p = e.payload || {}; const ans = p.answers || {};
    const my = ans[currentUser], partner = ans[currentUser === 'Aksh' ? 'Pari' : 'Aksh'];
    return `<div class="glass-card"><div style="display:flex;gap:8px;margin-bottom:6px;">
      <button class="small-btn" style="flex:1;${my==='a'?'background:var(--accent-grad);color:#fff;':''}" onclick="voteTot(${e.id},'a')">${esc(p.a)}</button>
      <button class="small-btn" style="flex:1;${my==='b'?'background:var(--accent-grad);color:#fff;':''}" onclick="voteTot(${e.id},'b')">${esc(p.b)}</button>
    </div><small class="hint">${partner ? (my===partner ? '🎉 Match!' : 'Partner picked!') : 'Waiting for partner...'}</small></div>`;
  }).join('') || '<p class="hint">No rounds yet.</p>';

  // Quiz
  document.getElementById('quiz-list').innerHTML = allGameEntries.filter(e => e.game_type === 'quiz').map(e => {
    const p = e.payload || {};
    return `<div class="glass-card"><small class="item-meta">By ${esc(e.created_by)}</small><p style="font-weight:600;margin:4px 0;">${esc(p.q)}</p>
      ${(p.opts||[]).filter(Boolean).map((o, i) => `<button class="small-btn" style="margin:3px 4px 0 0;" onclick="answerQuiz(${i},${p.ans})">${esc(o)}</button>`).join('')}</div>`;
  }).join('') || '<p class="hint">No quiz questions yet.</p>';

  // Two Truths & a Lie
  document.getElementById('ttal-list').innerHTML = allGameEntries.filter(e => e.game_type === 'ttal').map(e => {
    const p = e.payload || {};
    return `<div class="glass-card"><small class="item-meta">By ${esc(e.created_by)} — tap the lie!</small>
      ${(p.stmts||[]).map((s, i) => `<button class="ghost-btn" style="text-align:left;" onclick="guessLie(${i},${p.lie})">${i+1}. ${esc(s)}</button>`).join('')}</div>`;
  }).join('') || '<p class="hint">None posted yet.</p>';

  // Secret Word
  const wEntry = allGameEntries.find(e => e.game_type === 'word');
  const wp = document.getElementById('word-play-area');
  if (wEntry) {
    const p = wEntry.payload || {};
    wp.innerHTML = `<p class="label">By ${esc(wEntry.created_by)} · ${p.solved?'Solved! 🎉':'Guess the 5-letter word'}</p>
      <div style="display:flex;gap:8px;margin-top:8px;"><input id="word-guess" type="text" maxlength="5" placeholder="5 letters" style="flex:1;padding:9px;border-radius:12px;border:1px solid var(--glass-border);background:var(--glass-strong);color:var(--text);" />
      <button class="small-btn" onclick="checkSecretWord('${esc(p.word)}')">Guess</button></div>`;
  } else wp.innerHTML = '<p class="hint">Set a secret 5-letter word above!</p>';

  // Doodles
  document.getElementById('doodle-list').innerHTML = allGameEntries.filter(e => e.game_type === 'doodle').map(e => {
    const p = e.payload || {};
    return `<div class="glass-card"><small class="item-meta">Drawn by ${esc(e.created_by)}</small>
      <img src="${p.img}" style="width:100%;border-radius:12px;background:#fff;margin:6px 0;" />
      <button class="small-btn" onclick="showToast('Answer: ${esc(p.ans)}')">Reveal Answer</button></div>`;
  }).join('');

  renderTTT(); renderC4();
}

// Truth or Dare
document.getElementById('tod-draw-truth').addEventListener('click', () => drawTod('truth'));
document.getElementById('tod-draw-dare').addEventListener('click', () => drawTod('dare'));
function drawTod(mode) {
  const pool = allGameEntries.filter(e => e.game_type === 'tod' && e.payload?.mode === mode);
  if (!pool.length) return showToast(`Add a ${mode} first!`);
  const pick = pool[Math.floor(Math.random() * pool.length)].payload;
  document.getElementById('tod-badge').textContent = `${mode.toUpperCase()} · ${pick.deck || 'Cute'}`;
  document.getElementById('tod-text').textContent = pick.text;
}
document.getElementById('tod-add-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_game_entry', 'POST', { game_type: 'tod', created_by: currentUser, payload: { mode: document.getElementById('tod-mode').value, deck: document.getElementById('tod-deck').value, text: document.getElementById('tod-new-text').value.trim() } });
  e.target.reset(); showToast('Added to deck!'); loadGamesData();
});

// This or That
document.getElementById('tot-add-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_game_entry', 'POST', { game_type: 'tot', created_by: currentUser, payload: { a: document.getElementById('tot-a').value.trim(), b: document.getElementById('tot-b').value.trim(), answers: {} } });
  e.target.reset(); loadGamesData();
});
window.voteTot = async (id, choice) => {
  const e = allGameEntries.find(x => x.id === id); if (!e) return;
  const p = { ...e.payload, answers: { ...(e.payload.answers || {}), [currentUser]: choice } };
  await apiCall('update_game_entry', 'POST', { id, payload: p });
  loadGamesData();
};

// Quiz & 2 Truths 1 Lie & Secret Word
document.getElementById('quiz-add-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_game_entry', 'POST', { game_type: 'quiz', created_by: currentUser, payload: { q: document.getElementById('qz-q').value.trim(), opts: [document.getElementById('qz-opt1').value.trim(), document.getElementById('qz-opt2').value.trim(), document.getElementById('qz-opt3').value.trim()], ans: parseInt(document.getElementById('qz-ans').value, 10) } });
  e.target.reset(); showToast('Quiz posted!'); loadGamesData();
});
window.answerQuiz = async (i, ans) => {
  if (i === ans) { showToast('Correct! +1 point 🎉'); await apiCall('bump_score', 'POST', { user: currentUser, delta: 1 }); loadGamesData(); }
  else showToast('Oops, wrong guess!');
};
document.getElementById('ttal-add-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_game_entry', 'POST', { game_type: 'ttal', created_by: currentUser, payload: { stmts: [document.getElementById('ttal-1').value.trim(), document.getElementById('ttal-2').value.trim(), document.getElementById('ttal-3').value.trim()], lie: parseInt(document.getElementById('ttal-lie').value, 10) } });
  e.target.reset(); loadGamesData();
});
window.guessLie = async (i, lie) => {
  if (i === lie) { showToast('You caught the lie! +1 🎉'); await apiCall('bump_score', 'POST', { user: currentUser, delta: 1 }); loadGamesData(); }
  else showToast('Nope, that one is true!');
};
document.getElementById('word-set-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_game_entry', 'POST', { game_type: 'word', created_by: currentUser, payload: { word: document.getElementById('word-secret').value.trim().toUpperCase(), solved: false } });
  e.target.reset(); showToast('Secret word set!'); loadGamesData();
});
window.checkSecretWord = async word => {
  const g = (document.getElementById('word-guess').value || '').trim().toUpperCase();
  if (g === word) { showToast('You guessed it! +2 🎉'); await apiCall('bump_score', 'POST', { user: currentUser, delta: 2 }); loadGamesData(); }
  else showToast(`Not "${g}" — try again!`);
};

// Doodle Canvas
const dCanvas = document.getElementById('doodle-canvas');
const dCtx = dCanvas.getContext('2d');
dCtx.lineWidth = 3; dCtx.lineCap = 'round'; dCtx.strokeStyle = '#8f2d47';
let drawing = false;
function dPos(e) { const r = dCanvas.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return { x: p.clientX - r.left, y: p.clientY - r.top }; }
dCanvas.addEventListener('pointerdown', e => { drawing = true; const p = dPos(e); dCtx.beginPath(); dCtx.moveTo(p.x, p.y); });
dCanvas.addEventListener('pointermove', e => { if (!drawing) return; const p = dPos(e); dCtx.lineTo(p.x, p.y); dCtx.stroke(); });
window.addEventListener('pointerup', () => { drawing = false; });
document.getElementById('doodle-clear').addEventListener('click', () => dCtx.clearRect(0, 0, dCanvas.width, dCanvas.height));
document.getElementById('doodle-send').addEventListener('click', async () => {
  const ans = document.getElementById('doodle-answer').value.trim(); if (!ans) return showToast('Add an answer first');
  await apiCall('add_game_entry', 'POST', { game_type: 'doodle', created_by: currentUser, payload: { img: dCanvas.toDataURL('image/png'), ans } });
  dCtx.clearRect(0, 0, dCanvas.width, dCanvas.height); document.getElementById('doodle-answer').value = ''; showToast('Doodle posted!'); loadGamesData();
});

// Tic-Tac-Toe
function renderTTT() {
  document.getElementById('ttt-status').textContent = tttState.winner ? `${tttState.winner} wins! 🎉` : `${tttState.turn}'s turn (${tttState.turn==='Aksh'?'❤️':'🌸'})`;
  document.getElementById('ttt-board').innerHTML = tttState.board.map((v, i) => `<button class="ttt-cell" onclick="playTTT(${i})">${v==='Aksh'?'❤️':v==='Pari'?'🌸':''}</button>`).join('');
}
window.playTTT = async i => {
  if (tttState.winner || tttState.board[i] || tttState.turn !== currentUser) return;
  tttState.board[i] = currentUser;
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const win = lines.some(([a,b,c]) => tttState.board[a] && tttState.board[a]===tttState.board[b] && tttState.board[a]===tttState.board[c]);
  tttState.winner = win ? currentUser : null;
  tttState.turn = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
  renderTTT();
  await apiCall('save_board', 'POST', { game_key: 'tictactoe', ...tttState });
  if (win) await apiCall('bump_score', 'POST', { user: currentUser, delta: 1 });
};
document.getElementById('ttt-reset').addEventListener('click', async () => {
  tttState = { board: ['','','','','','','','',''], turn: 'Aksh', winner: null };
  renderTTT(); await apiCall('save_board', 'POST', { game_key: 'tictactoe', ...tttState });
});

// Connect 4
function renderC4() {
  document.getElementById('c4-status').textContent = c4State.winner ? `${c4State.winner} wins! 🎉` : `${c4State.turn}'s turn (${c4State.turn==='Aksh'?'❤️':'🌸'})`;
  document.getElementById('c4-board').innerHTML = c4State.board.map((row, r) => row.map((v, c) => `<button class="c4-cell" onclick="playC4(${c})">${v==='Aksh'?'❤️':v==='Pari'?'🌸':''}</button>`).join('')).join('');
}
window.playC4 = async col => {
  if (c4State.winner || c4State.turn !== currentUser) return;
  for (let r = 5; r >= 0; r--) {
    if (!c4State.board[r][col]) {
      c4State.board[r][col] = currentUser;
      c4State.turn = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
      renderC4();
      await apiCall('save_board', 'POST', { game_key: 'connect4', ...c4State });
      return;
    }
  }
};
document.getElementById('c4-reset').addEventListener('click', async () => {
  c4State = { board: Array.from({ length: 6 }, () => Array(7).fill(0)), turn: 'Aksh', winner: null };
  renderC4(); await apiCall('save_board', 'POST', { game_key: 'connect4', ...c4State });
});

// Websites
document.getElementById('toggle-website-form').addEventListener('click', () => document.getElementById('website-form').classList.toggle('hidden'));
document.getElementById('website-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_website', 'POST', {
    icon: document.getElementById('w-icon').value.trim() || '🌐',
    title: document.getElementById('w-title').value.trim(),
    url: document.getElementById('w-url').value.trim(),
    description: document.getElementById('w-desc').value.trim(),
    added_by: currentUser
  });
  e.target.reset(); e.target.classList.add('hidden'); showToast('Website added!'); loadGamesData();
});
function renderWebsites() {
  document.getElementById('websites-list').innerHTML = allWebsites.map(w => `
    <div class="glass-card website-card">
      <div class="website-info">
        <span class="website-icon">${esc(w.icon||'🌐')}</span>
        <div><strong style="color:var(--accent);">${esc(w.title)}</strong>${w.description?`<p class="item-meta">${esc(w.description)}</p>`:''}</div>
      </div>
      <div style="display:flex;gap:6px;">
        <a class="small-btn" href="${esc(w.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Open</a>
        <button class="small-btn danger-btn" onclick="deleteWebsite(${w.id})">✕</button>
      </div>
    </div>`).join('') || '<p class="hint">No websites saved yet — add your apology site or portfolio links!</p>';
}
window.deleteWebsite = async id => {
  if (!confirm('Remove this website link?')) return;
  await apiCall('delete_website', 'POST', { id }); loadGamesData();
};

// ---- 3D MEADOW BACKGROUND ----
function initMeadow() {
  const container = document.getElementById('meadow-bg');
  if (!container || typeof THREE === 'undefined') return;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 420);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  const MOODS = {
    morning: { zenith: new THREE.Color('#4a90d9'), mid: new THREE.Color('#9fd3f7'), horizon: new THREE.Color('#f7fbff'), sunColor: new THREE.Color('#fffef0'), sunDir: new THREE.Vector3(0.25,0.36,-0.9).normalize(), fog: 0xdceef8, hemiSky: 0xeaf6ff, hemiGround: 0x456b2b, hemiInt: 1.15 },
    golden:  { zenith: new THREE.Color('#4d6fa6'), mid: new THREE.Color('#e8b2a2'), horizon: new THREE.Color('#ffebb8'), sunColor: new THREE.Color('#fff6d2'), sunDir: new THREE.Vector3(0.08,0.14,-1.0).normalize(), fog: 0xf7d5b2, hemiSky: 0xffe8c8, hemiGround: 0x3b5822, hemiInt: 1.05 },
    night:   { zenith: new THREE.Color('#131438'), mid: new THREE.Color('#472c5e'), horizon: new THREE.Color('#c87686'), sunColor: new THREE.Color('#ffe0cf'), sunDir: new THREE.Vector3(-0.08,0.06,-1.0).normalize(), fog: 0x4f3554, hemiSky: 0xb08ec4, hemiGround: 0x1a2a18, hemiInt: 0.8 }
  };
  let targetMood = MOODS[getAutoMood()];
  const fog = new THREE.FogExp2(targetMood.fog, 0.0085); scene.fog = fog;
  const hemi = new THREE.HemisphereLight(targetMood.hemiSky, targetMood.hemiGround, targetMood.hemiInt); scene.add(hemi);
  const skyUniforms = { uZenith:{value:targetMood.zenith.clone()}, uMid:{value:targetMood.mid.clone()}, uHorizon:{value:targetMood.horizon.clone()}, uSunColor:{value:targetMood.sunColor.clone()}, uSunDir:{value:targetMood.sunDir.clone()} };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(320,24,16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uZenith,uMid,uHorizon,uSunColor,uSunDir; varying vec3 vDir; void main(){ vec3 d=normalize(vDir); float h=clamp(d.y,0.0,1.0); vec3 c=mix(uHorizon,uMid,smoothstep(0.0,0.28,h)); c=mix(c,uZenith,smoothstep(0.22,0.85,h)); float sd=max(dot(d,normalize(uSunDir)),0.0); c+=uSunColor*(pow(sd,7.0)*0.6+smoothstep(0.992,0.9985,sd)*1.1); gl_FragColor=vec4(c,1.0); }'
  })));
  const tH = (x, z) => Math.sin(x*0.035)*Math.cos(z*0.03)*1.3 + Math.sin(x*0.07)*Math.sin(z*0.06)*0.45;
  const gGeo = new THREE.PlaneGeometry(240,240,64,64); gGeo.rotateX(-Math.PI/2);
  const gp = gGeo.attributes.position; for (let i=0;i<gp.count;i++) gp.setY(i, tH(gp.getX(i), gp.getZ(i)));
  gGeo.computeVertexNormals(); scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ color:0x3b6e26, roughness:0.95 })));
  const cols = [0xeb3b2d,0xff7b3b,0xff9ecc,0xffe14a,0xfffdf9,0x9d6ee3];
  const dummy = new THREE.Object3D(); const hGeo = new THREE.CircleGeometry(0.32, 7);
  cols.forEach((hex, idx) => {
    const m = new THREE.InstancedMesh(hGeo, new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide }), 380);
    for (let i=0;i<380;i++) {
      const r = 4 + Math.pow(Math.random(),0.78)*85, a = Math.random()*Math.PI*2;
      const x = Math.cos(a)*r, z = Math.sin(a)*r;
      dummy.position.set(x, tH(x,z)+0.5+Math.random()*0.6, z);
      dummy.rotation.set(-Math.PI*0.36, Math.random()*Math.PI*2, 0);
      const s = 0.7 + Math.random()*0.8 + (idx===3?0.3:0);
      dummy.scale.set(s,s,s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true; scene.add(m);
  });
  meadowController = { setMood(k) { if (MOODS[k]) targetMood = MOODS[k]; } };
  let t = 0;
  function animate() {
    requestAnimationFrame(animate); t += 0.0022; const k = 0.04;
    skyUniforms.uZenith.value.lerp(targetMood.zenith, k); skyUniforms.uMid.value.lerp(targetMood.mid, k);
    skyUniforms.uHorizon.value.lerp(targetMood.horizon, k); skyUniforms.uSunColor.value.lerp(targetMood.sunColor, k);
    skyUniforms.uSunDir.value.lerp(targetMood.sunDir, k).normalize();
    fog.color.lerp(new THREE.Color(targetMood.fog), k); hemi.color.lerp(new THREE.Color(targetMood.hemiSky), k);
    hemi.intensity += (targetMood.hemiInt - hemi.intensity) * k;
    const cx = Math.sin(t)*24, cz = Math.cos(t*1.4)*18;
    camera.position.set(cx, tH(cx,cz)+2.3, cz); camera.lookAt(Math.sin(t+0.3)*24, tH(cx,cz)+1.1, cz-14);
    renderer.render(scene, camera);
  }
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth/window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
  animate();
}

applySkyTheme();
meadowController = window.initFullMeadow ? window.initFullMeadow('meadow-bg') : null;
