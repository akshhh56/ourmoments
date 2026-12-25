// ============================================================
// OUR MOMENTS — Pari & Aksh
// 3D Meadow Background + Presence + Multi-Photo Polaroids + Comments
// ============================================================
const API_URL = '/api/db';
const OFFICIAL_DATE = new Date('2026-12-24T01:38:00+05:30');

let currentUser = localStorage.getItem('pa_user') || null;
let giftTab = 'given';
let allMoments = [];
let allLetters = [];
let allGifts = [];
let allComments = [];
let missBatchCount = 0;
let missSaveTimer = null;
let presenceTimer = null;

// Slide & Editor state
let activeSlide = { type: null, id: null };
let editorState = { type: 'moment', mode: 'add', id: null, photos: [] };

// Sky mood state ('auto' | 'morning' | 'golden' | 'night')
let skyMode = localStorage.getItem('pa_sky_mode') || 'auto';
let meadowController = null;

const lockScreen = document.getElementById('lock-screen');
const userScreen = document.getElementById('user-screen');
const appShell = document.getElementById('app');

async function apiCall(action, method = 'GET', body = null, query = '') {
  const url = `${API_URL}?action=${action}${query ? '&' + query : ''}`;
  const options = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(url, options);
  return res.json();
}

function showToast(msg) {
  let t = document.getElementById('app-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'app-toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add('hidden'), 2400);
}

// ============================================================
// TIME-OF-DAY THEME (Night >= 7 PM, Morning >= 6 AM, Golden 5–7 PM)
// ============================================================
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

// ============================================================
// LIVE TIMER (Since Dec 24, 2026 · 01:38 AM)
// ============================================================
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

// ============================================================
// SNAPCHAT-STYLE PRESENCE (HEARTBEAT + LAST SEEN)
// ============================================================
function formatLastSeen(iso, isOnline) {
  if (isOnline && iso) {
    const ageSec = (Date.now() - new Date(iso).getTime()) / 1000;
    if (ageSec < 75) return 'Online now';
  }
  if (!iso) return 'Offline';
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Last seen just now';
  if (diffMin < 60) return `Last seen ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Last seen ${diffHr}h ago`;
  const d = new Date(iso);
  return `Last seen ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}

function sendPresence(isOnline) {
  if (!currentUser) return;
  if (!isOnline && navigator.sendBeacon) {
    const blob = new Blob([JSON.stringify({ user: currentUser, is_online: false })], { type: 'application/json' });
    navigator.sendBeacon(`${API_URL}?action=presence`, blob);
    return;
  }
  apiCall('presence', 'POST', { user: currentUser, is_online: isOnline }).catch(() => {});
}

function startPresenceLoop() {
  clearInterval(presenceTimer);
  sendPresence(true);
  presenceTimer = setInterval(() => {
    if (!document.hidden) {
      sendPresence(true);
      loadAllData(false);
    }
  }, 25000);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) sendPresence(false);
  else if (currentUser) { sendPresence(true); loadAllData(false); }
});
window.addEventListener('beforeunload', () => sendPresence(false));

// ============================================================
// IMAGE COMPRESSION (GALLERY / FILE UPLOAD ONLY)
// ============================================================
function compressImage(file, maxWidth = 900, quality = 0.72) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================
// AUTH & NAVIGATION
// ============================================================
function showApp() {
  lockScreen.classList.remove('active');
  userScreen.classList.remove('active');
  appShell.classList.remove('hidden');
  document.getElementById('drawer-user-name').textContent = currentUser;
  updateGiftTabLabels();
  applySkyTheme();

  const cached = localStorage.getItem('pa_cache_' + currentUser);
  if (cached) {
    try { renderDashboard(JSON.parse(cached), false); } catch {}
  }
  loadAllData(true);
  startPresenceLoop();
}

function showUserScreen() {
  lockScreen.classList.remove('active');
  appShell.classList.add('hidden');
  userScreen.classList.add('active');
}

document.getElementById('unlock-btn').addEventListener('click', async () => {
  const entered = document.getElementById('passcode-input').value.trim();
  const errEl = document.getElementById('lock-error');
  errEl.textContent = '';
  try {
    const data = await apiCall('verify', 'POST', { passcode: entered });
    if (data.ok) {
      if (currentUser) showApp();
      else showUserScreen();
    } else {
      errEl.textContent = 'Wrong code, try again ❤️';
    }
  } catch {
    errEl.textContent = 'Could not connect to server.';
  }
});

document.querySelectorAll('.user-choice-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentUser = btn.dataset.user;
    localStorage.setItem('pa_user', currentUser);
    showApp();
  });
});

const drawer = document.getElementById('drawer');
const backdrop = document.getElementById('drawer-backdrop');
function openDrawer() { drawer.classList.add('open'); backdrop.classList.remove('hidden'); }
function closeDrawer() { drawer.classList.remove('open'); backdrop.classList.add('hidden'); }
document.getElementById('menu-btn').addEventListener('click', openDrawer);
document.getElementById('drawer-close').addEventListener('click', closeDrawer);
backdrop.addEventListener('click', closeDrawer);

function switchView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${name}`).classList.add('active');
  document.querySelectorAll('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.view === name));
  closeDrawer();
}
document.querySelectorAll('[data-view]').forEach(el => {
  el.addEventListener('click', () => switchView(el.dataset.view));
});
document.getElementById('switch-user-btn').addEventListener('click', () => { closeDrawer(); showUserScreen(); });
document.getElementById('lock-app-btn').addEventListener('click', () => {
  sendPresence(false);
  closeDrawer();
  appShell.classList.add('hidden');
  document.getElementById('passcode-input').value = '';
  lockScreen.classList.add('active');
});

// ============================================================
// MOOD TRACKER (25 CHARS + EMOJI CHIPS)
// ============================================================
const moodInput = document.getElementById('my-mood-input');
const moodCount = document.getElementById('mood-char-count');
moodInput.addEventListener('input', () => { moodCount.textContent = `${moodInput.value.length}/25`; });
document.querySelectorAll('.emoji-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    if ((moodInput.value + chip.textContent).length <= 25) {
      moodInput.value += chip.textContent;
      moodCount.textContent = `${moodInput.value.length}/25`;
    }
  });
});
document.getElementById('save-mood-btn').addEventListener('click', async () => {
  const mood = moodInput.value.trim().slice(0, 25);
  if (!mood) return;
  if (currentUser === 'Aksh') {
    document.getElementById('mood-aksh').textContent = mood;
    document.getElementById('bubble-aksh').textContent = mood;
  } else {
    document.getElementById('mood-pari').textContent = mood;
    document.getElementById('bubble-pari').textContent = mood;
  }
  moodInput.value = '';
  moodCount.textContent = '0/25';
  showToast('Mood updated!');
  await apiCall('save_mood', 'POST', { user: currentUser, mood });
});

// ============================================================
// LOAD & RENDER DASHBOARD
// ============================================================
async function loadAllData(checkMissModal = true) {
  try {
    const data = await apiCall('dashboard', 'GET', null, `user=${encodeURIComponent(currentUser)}`);
    localStorage.setItem('pa_cache_' + currentUser, JSON.stringify(data));
    renderDashboard(data, checkMissModal);
  } catch (err) {
    console.warn('Dashboard refresh error:', err);
  }
}

function getItemPhotos(item) {
  if (Array.isArray(item.photos) && item.photos.length > 0) return item.photos;
  if (item.image_url) return [item.image_url];
  return [];
}

function renderDashboard(data, checkMissModal) {
  allMoments = data.moments || [];
  allLetters = data.letters || [];
  allGifts = data.gifts || [];
  allComments = data.comments || [];

  document.getElementById('stat-moments').textContent = `${allMoments.length} memories`;
  document.getElementById('stat-letters').textContent = `${allLetters.length} letters`;
  document.getElementById('stat-gifts').textContent = `${allGifts.length} gifts`;

  // Presence & Moods
  let akshOnline = false, pariOnline = false;
  (data.statuses || []).forEach(s => {
    const text = formatLastSeen(s.last_seen, s.is_online);
    const isNow = text === 'Online now';
    if (s.user_name === 'Aksh') {
      akshOnline = isNow;
      document.getElementById('mood-aksh').textContent = s.mood || 'Missing you ❤️';
      document.getElementById('bubble-aksh').textContent = s.mood || 'Missing you ❤️';
      document.getElementById('seen-aksh').textContent = text;
      document.getElementById('ring-aksh').classList.toggle('online', isNow);
      document.getElementById('dot-aksh').classList.toggle('online', isNow);
    }
    if (s.user_name === 'Pari') {
      pariOnline = isNow;
      document.getElementById('mood-pari').textContent = s.mood || 'Happy ✨';
      document.getElementById('bubble-pari').textContent = s.mood || 'Happy ✨';
      document.getElementById('seen-pari').textContent = text;
      document.getElementById('ring-pari').classList.toggle('online', isNow);
      document.getElementById('dot-pari').classList.toggle('online', isNow);
    }
  });
  document.getElementById('both-here-heart').classList.toggle('active', akshOnline && pariOnline);

  // Polaroid Strip on Home (all photos from Our Moments)
  const polaroidItems = [];
  allMoments.forEach(m => {
    getItemPhotos(m).forEach(src => {
      polaroidItems.push({ id: m.id, src, title: m.title });
    });
  });
  document.getElementById('polaroid-strip').innerHTML = polaroidItems.length
    ? polaroidItems.map((p, idx) => `
        <div class="polaroid-tile" style="--tilt:${idx % 2 === 0 ? '-2.5deg' : '2.2deg'}" onclick="openSlide('moment', ${p.id})">
          <img src="${p.src}" alt="${p.title}" loading="lazy" />
          <span>${p.title}</span>
        </div>
      `).join('')
    : '<p class="hint" style="padding:8px;">Upload photos in Our Moments to fill your Polaroid roll.</p>';

  // Moments List
  document.getElementById('moments-list').innerHTML = allMoments.map(m => {
    const photos = getItemPhotos(m);
    const cCount = allComments.filter(c => c.item_type === 'moment' && c.item_id === m.id).length;
    return `
      <div class="glass-card item-card" onclick="openSlide('moment', ${m.id})">
        <div class="item-header">
          <div class="item-meta">${m.moment_date}${m.moment_time ? ' · ' + m.moment_time : ''} · by ${m.added_by}${m.is_edited ? '<span class="edited-tag">edited</span>' : ''}</div>
          <span class="item-meta">${cCount ? '💬 ' + cCount : ''}</span>
        </div>
        <div class="item-title">${m.title}</div>
        ${m.description ? `<p class="item-body">${m.description}</p>` : ''}
        ${photos[0] ? `<img src="${photos[0]}" alt="${m.title}" />` : ''}
      </div>
    `;
  }).join('') || '<p class="hint">No moments yet.</p>';

  // Letters List
  document.getElementById('letters-list').innerHTML = allLetters.map(l => `
    <div class="glass-card item-card">
      ${l.open_when_tag ? `<span class="tag-pill">${l.open_when_tag}</span>` : ''}
      <div class="item-meta">From ${l.sender} · ${l.letter_date || ''}${l.is_edited ? '<span class="edited-tag">edited</span>' : ''}</div>
      <div class="item-title">${l.title}</div>
      <p class="item-body letter-body">${l.content}</p>
    </div>
  `).join('') || '<p class="hint">No letters yet.</p>';

  renderGifts();

  // If a slide modal is open, keep comments refreshed
  if (activeSlide.type && activeSlide.id) renderComments();

  // Unread "Miss You" Notification
  if (checkMissModal) {
    const unread = (data.unreadMiss || []).filter(e => e.receiver === currentUser && e.sender !== currentUser);
    if (unread.length > 0) {
      const total = unread.reduce((sum, e) => sum + e.tap_count, 0);
      const sender = unread[0].sender;
      document.getElementById('miss-modal-title').textContent = `${sender} missed you!`;
      document.getElementById('miss-modal-text').textContent = `${sender} tapped "I miss you" ${total} time${total > 1 ? 's' : ''} while you were away.`;
      document.getElementById('miss-modal').classList.remove('hidden');
    }
  }
}

// ============================================================
// GIFTS TABS & LIST
// ============================================================
function updateGiftTabLabels() {
  const partner = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
  document.getElementById('tab-given').textContent = `What I gave ${partner}`;
  document.getElementById('tab-received').textContent = `What ${partner} gave me`;
}
document.getElementById('tab-given').addEventListener('click', () => {
  giftTab = 'given';
  document.getElementById('tab-given').classList.add('active');
  document.getElementById('tab-received').classList.remove('active');
  renderGifts();
});
document.getElementById('tab-received').addEventListener('click', () => {
  giftTab = 'received';
  document.getElementById('tab-received').classList.add('active');
  document.getElementById('tab-given').classList.remove('active');
  renderGifts();
});

function renderGifts() {
  const filtered = allGifts.filter(g => giftTab === 'given' ? g.given_by === currentUser : g.received_by === currentUser);
  document.getElementById('gifts-list').innerHTML = filtered.map(g => {
    const photos = getItemPhotos(g);
    const cCount = allComments.filter(c => c.item_type === 'gift' && c.item_id === g.id).length;
    return `
      <div class="glass-card item-card" onclick="openSlide('gift', ${g.id})">
        <div class="item-header">
          <div class="item-meta">${g.gift_date}${g.occasion ? ' · ' + g.occasion : ''}${g.is_edited ? '<span class="edited-tag">edited</span>' : ''}</div>
          <span class="item-meta">${cCount ? '💬 ' + cCount : ''}</span>
        </div>
        <div class="item-title">${g.gift_name}</div>
        ${g.notes ? `<p class="item-body">${g.notes}</p>` : ''}
        ${photos[0] ? `<img src="${photos[0]}" alt="${g.gift_name}" />` : ''}
      </div>
    `;
  }).join('') || '<p class="hint">No gifts logged here yet.</p>';
}

// ============================================================
// FULL-SCREEN INTERACTIVE SLIDE VIEWER + COMMENTS
// ============================================================
window.openSlide = function(type, id) {
  activeSlide = { type, id };
  const item = type === 'moment' ? allMoments.find(x => x.id === id) : allGifts.find(x => x.id === id);
  if (!item) return;

  document.getElementById('slide-type-pill').textContent = type === 'moment' ? 'Moment' : 'Gift';
  document.getElementById('slide-title').textContent = type === 'moment' ? item.title : item.gift_name;
  document.getElementById('slide-meta').textContent = type === 'moment'
    ? `${item.moment_date}${item.moment_time ? ' · ' + item.moment_time : ''} · by ${item.added_by}${item.is_edited ? ' (edited)' : ''}`
    : `${item.gift_date}${item.occasion ? ' · ' + item.occasion : ''} · from ${item.given_by}${item.is_edited ? ' (edited)' : ''}`;
  document.getElementById('slide-desc').textContent = type === 'moment' ? (item.description || '') : (item.notes || '');

  const photos = getItemPhotos(item);
  const carousel = document.getElementById('slide-carousel');
  if (photos.length > 0) {
    carousel.classList.remove('hidden');
    document.getElementById('carousel-track').innerHTML = photos.map(src => `
      <div class="carousel-slide"><img src="${src}" alt="Memory photo" /></div>
    `).join('');
    document.getElementById('carousel-dots').innerHTML = photos.length > 1
      ? photos.map((_, i) => `<span class="carousel-dot ${i === 0 ? 'active' : ''}"></span>`).join('')
      : '';
  } else {
    carousel.classList.add('hidden');
  }

  renderComments();
  document.getElementById('slide-modal').classList.remove('hidden');
};

document.getElementById('slide-close').addEventListener('click', () => {
  document.getElementById('slide-modal').classList.add('hidden');
  activeSlide = { type: null, id: null };
});

function renderComments() {
  const list = allComments.filter(c => c.item_type === activeSlide.type && c.item_id === activeSlide.id);
  document.getElementById('comments-list').innerHTML = list.map(c => `
    <div class="comment-bubble author-${c.author}">
      <span class="comment-author">${c.author}</span>
      <span>${c.text}</span>
    </div>
  `).join('') || '<p class="hint" style="margin:0;">No comments yet — say something sweet!</p>';
}

document.getElementById('comment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('comment-input');
  const text = input.value.trim();
  if (!text || !activeSlide.type || !activeSlide.id) return;
  input.value = '';

  const optimistic = { item_type: activeSlide.type, item_id: activeSlide.id, author: currentUser, text };
  allComments.push(optimistic);
  renderComments();

  await apiCall('add_comment', 'POST', optimistic);
  loadAllData(false);
});

document.getElementById('slide-edit-btn').addEventListener('click', () => {
  if (!activeSlide.type) return;
  openEditor(activeSlide.type, 'edit', activeSlide.id);
});

document.getElementById('slide-delete-btn').addEventListener('click', async () => {
  if (!activeSlide.type) return;
  if (!confirm(`Delete this ${activeSlide.type}?`)) return;
  const action = activeSlide.type === 'moment' ? 'delete_moment' : 'delete_gift';
  await apiCall(action, 'POST', { id: activeSlide.id });
  document.getElementById('slide-modal').classList.add('hidden');
  showToast('Deleted.');
  loadAllData(false);
});

// ============================================================
// ADD / EDIT MODAL (MULTI-PHOTO GALLERY UPLOAD)
// ============================================================
function openEditor(type, mode, id = null) {
  editorState = { type, mode, id, photos: [] };
  document.getElementById('editor-title').textContent = `${mode === 'add' ? 'Add' : 'Edit'} ${type === 'moment' ? 'Moment' : 'Gift'}`;
  document.getElementById('ed-extra').placeholder = type === 'moment' ? 'Time (e.g. Morning)' : 'Occasion (e.g. First Date)';

  if (mode === 'edit' && id) {
    const item = type === 'moment' ? allMoments.find(x => x.id === id) : allGifts.find(x => x.id === id);
    if (item) {
      document.getElementById('ed-title').value = type === 'moment' ? item.title : item.gift_name;
      document.getElementById('ed-extra').value = type === 'moment' ? (item.moment_time || '') : (item.occasion || '');
      document.getElementById('ed-date').value = type === 'moment' ? item.moment_date : item.gift_date;
      document.getElementById('ed-desc').value = type === 'moment' ? (item.description || '') : (item.notes || '');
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
  document.getElementById('ed-photo-previews').innerHTML = editorState.photos.map((src, i) => `
    <div class="preview-item">
      <img src="${src}" alt="Preview" />
      <button type="button" class="preview-remove" onclick="removeEditorPhoto(${i})">✕</button>
    </div>
  `).join('');
}

window.removeEditorPhoto = function(idx) {
  editorState.photos.splice(idx, 1);
  renderEditorPreviews();
};

document.getElementById('ed-photos-input').addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  for (const file of files) {
    const compressed = await compressImage(file);
    editorState.photos.push(compressed);
  }
  e.target.value = '';
  renderEditorPreviews();
});

document.getElementById('open-add-moment').addEventListener('click', () => openEditor('moment', 'add'));
document.getElementById('open-add-gift').addEventListener('click', () => openEditor('gift', 'add'));
document.getElementById('editor-close').addEventListener('click', () => document.getElementById('editor-modal').classList.add('hidden'));

document.getElementById('editor-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('ed-title').value.trim();
  const extra = document.getElementById('ed-extra').value.trim();
  const date = document.getElementById('ed-date').value;
  const desc = document.getElementById('ed-desc').value.trim();

  if (editorState.type === 'moment') {
    const payload = { title, description: desc, moment_date: date, moment_time: extra, photos: editorState.photos, added_by: currentUser };
    if (editorState.mode === 'edit') await apiCall('edit_moment', 'POST', { id: editorState.id, ...payload });
    else await apiCall('add_moment', 'POST', payload);
  } else {
    const received_by = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
    const payload = { gift_name: title, notes: desc, gift_date: date, occasion: extra, photos: editorState.photos, given_by: currentUser, received_by };
    if (editorState.mode === 'edit') await apiCall('edit_gift', 'POST', { id: editorState.id, ...payload });
    else await apiCall('add_gift', 'POST', payload);
  }

  document.getElementById('editor-modal').classList.add('hidden');
  showToast('Saved!');
  await loadAllData(false);
  if (editorState.mode === 'edit' && activeSlide.id === editorState.id) {
    openSlide(editorState.type, editorState.id);
  }
});

// ============================================================
// LETTERS & PASSCODE
// ============================================================
document.getElementById('toggle-letter-form').addEventListener('click', () => {
  document.getElementById('letter-form').classList.toggle('hidden');
});
document.getElementById('letter-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  await apiCall('add_letter', 'POST', {
    sender: currentUser,
    title: document.getElementById('l-title').value.trim(),
    open_when_tag: document.getElementById('l-tag').value.trim() || null,
    content: document.getElementById('l-content').value.trim()
  });
  e.target.reset();
  e.target.classList.add('hidden');
  showToast('Letter sent!');
  loadAllData(false);
});

document.getElementById('passcode-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const next = document.getElementById('new-passcode').value.trim();
  await apiCall('update_passcode', 'POST', { passcode: next });
  document.getElementById('passcode-msg').textContent = 'Passcode updated in database!';
  e.target.reset();
});

// ============================================================
// 999-TAP EVOLVING "I MISS YOU" BUTTON (COLOR + SIZE)
// ============================================================
function updateMissButtonVisual(count) {
  const btn = document.getElementById('miss-btn');
  const scale = Math.min(1.55, 1 + (count / 999) * 0.55 + Math.min(0.18, count * 0.004));
  let bg = 'var(--accent-grad)';
  if (count >= 600) bg = 'linear-gradient(135deg, #f6b93b, #e55039)';
  else if (count >= 300) bg = 'linear-gradient(135deg, #a55eea, #eb3b5a)';
  else if (count >= 150) bg = 'linear-gradient(135deg, #b33939, #7d1928)';
  else if (count >= 50) bg = 'linear-gradient(135deg, #ff6b81, #e84393)';
  btn.style.background = bg;
  btn.style.transform = `scale(${scale.toFixed(3)})`;
}

document.getElementById('miss-modal-close').addEventListener('click', async () => {
  document.getElementById('miss-modal').classList.add('hidden');
  await apiCall('mark_seen', 'POST', { user: currentUser });
});

document.getElementById('miss-btn').addEventListener('click', () => {
  if (missBatchCount >= 999) return;
  missBatchCount += 1;
  if (navigator.vibrate) navigator.vibrate(12);

  const badge = document.getElementById('miss-badge');
  badge.textContent = missBatchCount;
  badge.classList.remove('hidden');
  updateMissButtonVisual(missBatchCount);

  const icons = ['❤️', '💗', '✨', '💕', '💖'];
  const heart = document.createElement('span');
  heart.className = 'float-heart';
  heart.textContent = icons[Math.floor(Math.random() * icons.length)];
  heart.style.right = `${25 + Math.random() * 65}px`;
  document.getElementById('hearts-layer').appendChild(heart);
  setTimeout(() => heart.remove(), 1050);

  clearTimeout(missSaveTimer);
  missSaveTimer = setTimeout(async () => {
    const countToSave = missBatchCount;
    const partner = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
    missBatchCount = 0;
    badge.classList.add('hidden');
    const btn = document.getElementById('miss-btn');
    btn.style.transform = 'scale(1)';
    btn.style.background = '';
    await apiCall('miss', 'POST', { sender: currentUser, count: countToSave });
    showToast(`Sent ${countToSave} heart${countToSave > 1 ? 's' : ''} to ${partner}!`);
  }, 650);
});

// ============================================================
// 3D INTERACTIVE FLOWER MEADOW BACKGROUND (THREE.JS)
// ============================================================
function initMeadow() {
  const container = document.getElementById('meadow-bg');
  if (!container || typeof THREE === 'undefined') return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 420);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  const MOODS = {
    morning: {
      zenith: new THREE.Color('#4a90d9'), mid: new THREE.Color('#9fd3f7'), horizon: new THREE.Color('#f7fbff'),
      sunColor: new THREE.Color('#fffef0'), sunDir: new THREE.Vector3(0.25, 0.36, -0.9).normalize(),
      fog: 0xdceef8, hemiSky: 0xeaf6ff, hemiGround: 0x456b2b, hemiInt: 1.15
    },
    golden: {
      zenith: new THREE.Color('#4d6fa6'), mid: new THREE.Color('#e8b2a2'), horizon: new THREE.Color('#ffebb8'),
      sunColor: new THREE.Color('#fff6d2'), sunDir: new THREE.Vector3(0.08, 0.14, -1.0).normalize(),
      fog: 0xf7d5b2, hemiSky: 0xffe8c8, hemiGround: 0x3b5822, hemiInt: 1.05
    },
    night: {
      zenith: new THREE.Color('#131438'), mid: new THREE.Color('#472c5e'), horizon: new THREE.Color('#c87686'),
      sunColor: new THREE.Color('#ffe0cf'), sunDir: new THREE.Vector3(-0.08, 0.06, -1.0).normalize(),
      fog: 0x4f3554, hemiSky: 0xb08ec4, hemiGround: 0x1a2a18, hemiInt: 0.8
    }
  };

  let targetMood = MOODS[getAutoMood()];
  const fog = new THREE.FogExp2(targetMood.fog, 0.0085);
  scene.fog = fog;
  const hemi = new THREE.HemisphereLight(targetMood.hemiSky, targetMood.hemiGround, targetMood.hemiInt);
  scene.add(hemi);

  const skyUniforms = {
    uZenith: { value: targetMood.zenith.clone() },
    uMid: { value: targetMood.mid.clone() },
    uHorizon: { value: targetMood.horizon.clone() },
    uSunColor: { value: targetMood.sunColor.clone() },
    uSunDir: { value: targetMood.sunDir.clone() }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(320, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
      vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 uZenith,uMid,uHorizon,uSunColor,uSunDir; varying vec3 vDir;
        void main(){
          vec3 d=normalize(vDir); float h=clamp(d.y,0.0,1.0);
          vec3 c=mix(uHorizon,uMid,smoothstep(0.0,0.28,h));
          c=mix(c,uZenith,smoothstep(0.22,0.85,h));
          float sd=max(dot(d,normalize(uSunDir)),0.0);
          c+=uSunColor*(pow(sd,7.0)*0.6+smoothstep(0.992,0.9985,sd)*1.1);
          gl_FragColor=vec4(c,1.0);
        }`
    })
  );
  scene.add(sky);

  const terrainH = (x, z) => Math.sin(x * 0.035) * Math.cos(z * 0.03) * 1.3 + Math.sin(x * 0.07) * Math.sin(z * 0.06) * 0.45;
  const gGeo = new THREE.PlaneGeometry(240, 240, 64, 64);
  gGeo.rotateX(-Math.PI / 2);
  const gp = gGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, terrainH(gp.getX(i), gp.getZ(i)));
  gGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ color: 0x3b6e26, roughness: 0.95 })));

  // Instanced colorful flower dots across the meadow
  const flowerColors = [0xeb3b2d, 0xff7b3b, 0xff9ecc, 0xffe14a, 0xfffdf9, 0x9d6ee3];
  const dummy = new THREE.Object3D();
  const headGeo = new THREE.CircleGeometry(0.32, 7);
  flowerColors.forEach((hex, idx) => {
    const count = 420;
    const mesh = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide }), count);
    for (let i = 0; i < count; i++) {
      const r = 4 + Math.pow(Math.random(), 0.78) * 85;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = terrainH(x, z) + 0.5 + Math.random() * 0.6;
      dummy.position.set(x, y, z);
      dummy.rotation.set(-Math.PI * 0.36, Math.random() * Math.PI * 2, 0);
      const s = 0.7 + Math.random() * 0.8 + (idx === 3 ? 0.3 : 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  });

  meadowController = {
    setMood(key) { if (MOODS[key]) targetMood = MOODS[key]; }
  };

  let t = 0;
  function animate() {
    requestAnimationFrame(animate);
    t += 0.0022;
    const k = 0.04;
    skyUniforms.uZenith.value.lerp(targetMood.zenith, k);
    skyUniforms.uMid.value.lerp(targetMood.mid, k);
    skyUniforms.uHorizon.value.lerp(targetMood.horizon, k);
    skyUniforms.uSunColor.value.lerp(targetMood.sunColor, k);
    skyUniforms.uSunDir.value.lerp(targetMood.sunDir, k).normalize();
    fog.color.lerp(new THREE.Color(targetMood.fog), k);
    hemi.color.lerp(new THREE.Color(targetMood.hemiSky), k);
    hemi.intensity += (targetMood.hemiInt - hemi.intensity) * k;

    const cx = Math.sin(t) * 24;
    const cz = Math.cos(t * 1.4) * 18;
    camera.position.set(cx, terrainH(cx, cz) + 2.3, cz);
    camera.lookAt(Math.sin(t + 0.3) * 24, terrainH(cx, cz) + 1.1, cz - 14);
    renderer.render(scene, camera);
  }
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  animate();
}

applySkyTheme();
initMeadow();
