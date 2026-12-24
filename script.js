// ============================================================
// VERCEL API CONNECTION (https://ourmoments-fayx.vercel.app/)
// ============================================================
const API_URL = 'https://ourmoments-fayx.vercel.app/api/db';
const OFFICIAL_DATE = new Date('2026-12-24T01:28:00+05:30');

let currentUser = localStorage.getItem('pa_user') || null;
let giftTab = 'given';
let allGifts = [];
let missBatchCount = 0;
let missSaveTimer = null;

// Elements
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

// ---- THEME ----
const savedTheme = localStorage.getItem('pa_theme') || 'day';
document.documentElement.setAttribute('data-theme', savedTheme);
document.getElementById('theme-btn').textContent = savedTheme === 'night' ? '☀️' : '🌙';
document.getElementById('theme-btn').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'night' ? 'day' : 'night';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('pa_theme', next);
  document.getElementById('theme-btn').textContent = next === 'night' ? '☀️' : '🌙';
});

// ---- LIVE TIMER ----
function updateTimer() {
  const diff = Math.max(0, Date.now() - OFFICIAL_DATE.getTime());
  const secs = Math.floor(diff / 1000);
  document.getElementById('t-days').textContent = Math.floor(secs / 86400);
  document.getElementById('t-hours').textContent = Math.floor((secs % 86400) / 3600);
  document.getElementById('t-mins').textContent = Math.floor((secs % 3600) / 60);
  document.getElementById('t-secs').textContent = secs % 60;
}
setInterval(updateTimer, 1000);
updateTimer();

// ---- BLOOMING FLOWER TRANSITION ----
function playFlowerTransition(callback) {
  const overlay = document.getElementById('flower-overlay');
  if (!overlay) return callback();
  overlay.classList.remove('hidden');
  overlay.style.animation = 'none';
  overlay.offsetHeight; // restart animation
  overlay.style.animation = '';

  setTimeout(() => callback(), 950);
  setTimeout(() => overlay.classList.add('hidden'), 2200);
}

// ---- SCREEN HELPERS ----
function showApp() {
  playFlowerTransition(() => {
    lockScreen.classList.remove('active');
    userScreen.classList.remove('active');
    appShell.classList.remove('hidden');
    document.getElementById('drawer-user-name').textContent = currentUser;
    updateGiftTabLabels();
    loadAllData();
  });
}

function showUserScreen() {
  lockScreen.classList.remove('active');
  appShell.classList.add('hidden');
  userScreen.classList.add('active');
}

// ---- 1. PASSCODE CHECK ----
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

// ---- 2. USER SELECTOR (AKSH / PARI) ----
document.querySelectorAll('.user-choice-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentUser = btn.dataset.user;
    localStorage.setItem('pa_user', currentUser);
    showApp();
  });
});

// ---- DRAWER & NAVIGATION ----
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
  closeDrawer();
  appShell.classList.add('hidden');
  document.getElementById('passcode-input').value = '';
  lockScreen.classList.add('active');
});

// ---- DYNAMIC GIFT TAB LABELS ----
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

// ---- TOGGLE FORMS ----
document.getElementById('toggle-moment-form').addEventListener('click', () => {
  document.getElementById('moment-form').classList.toggle('hidden');
});
document.getElementById('toggle-letter-form').addEventListener('click', () => {
  document.getElementById('letter-form').classList.toggle('hidden');
});
document.getElementById('toggle-gift-form').addEventListener('click', () => {
  document.getElementById('gift-form').classList.toggle('hidden');
});

// ---- LOAD ALL DATA ----
async function loadAllData() {
  const data = await apiCall('dashboard', 'GET', null, `user=${encodeURIComponent(currentUser)}`);

  // Moments
  const moments = data.moments || [];
  document.getElementById('stat-moments').textContent = `${moments.length} memories`;
  document.getElementById('moments-list').innerHTML = moments.map(m => `
    <div class="card item-card">
      <div class="item-meta">${m.moment_date}${m.moment_time ? ' · ' + m.moment_time : ''} · by ${m.added_by}</div>
      <div class="item-title">${m.title}</div>
      ${m.description ? `<p class="item-body">${m.description}</p>` : ''}
      ${m.image_url ? `<img src="${m.image_url}" alt="${m.title}" />` : ''}
    </div>
  `).join('') || '<p class="hint">No moments yet.</p>';

  // Letters
  const letters = data.letters || [];
  document.getElementById('stat-letters').textContent = `${letters.length} letters`;
  document.getElementById('letters-list').innerHTML = letters.map(l => `
    <div class="card item-card">
      ${l.open_when_tag ? `<span class="tag-pill">${l.open_when_tag}</span>` : ''}
      <div class="item-meta">From ${l.sender} · ${l.letter_date || ''}</div>
      <div class="item-title">${l.title}</div>
      <p class="item-body letter-body">${l.content}</p>
    </div>
  `).join('') || '<p class="hint">No letters yet.</p>';

  // Gifts
  allGifts = data.gifts || [];
  document.getElementById('stat-gifts').textContent = `${allGifts.length} gifts`;
  renderGifts();

  // Moods
  (data.statuses || []).forEach(s => {
    if (s.user_name === 'Aksh') document.getElementById('mood-aksh').textContent = s.mood;
    if (s.user_name === 'Pari') document.getElementById('mood-pari').textContent = s.mood;
  });

  // Unread "Miss You" Notification
  const unread = data.unreadMiss || [];
  if (unread.length > 0) {
    const total = unread.reduce((sum, e) => sum + e.tap_count, 0);
    const sender = unread[0].sender;
    document.getElementById('miss-modal-title').textContent = `${sender} missed you!`;
    document.getElementById('miss-modal-text').textContent = `${sender} tapped "I miss you" ${total} time${total > 1 ? 's' : ''} while you were away.`;
    document.getElementById('miss-modal').classList.remove('hidden');
  }
}

function renderGifts() {
  const filtered = allGifts.filter(g => giftTab === 'given' ? g.given_by === currentUser : g.received_by === currentUser);
  document.getElementById('gifts-list').innerHTML = filtered.map(g => `
    <div class="card item-card">
      <div class="item-meta">${g.gift_date}${g.occasion ? ' · ' + g.occasion : ''}</div>
      <div class="item-title">${g.gift_name}</div>
      ${g.notes ? `<p class="item-body">${g.notes}</p>` : ''}
      ${g.image_url ? `<img src="${g.image_url}" alt="${g.gift_name}" />` : ''}
    </div>
  `).join('') || '<p class="hint">No gifts logged here yet.</p>';
}

// ---- DISMISS MISS YOU MODAL ----
document.getElementById('miss-modal-close').addEventListener('click', async () => {
  document.getElementById('miss-modal').classList.add('hidden');
  await apiCall('mark_seen', 'POST', { user: currentUser });
});

// ---- 299-TAP "I MISS YOU" SPAM BUTTON ----
document.getElementById('miss-btn').addEventListener('click', () => {
  if (missBatchCount >= 299) return;
  missBatchCount += 1;

  const badge = document.getElementById('miss-badge');
  badge.textContent = missBatchCount;
  badge.classList.remove('hidden');

  const heart = document.createElement('span');
  heart.className = 'float-heart';
  heart.textContent = '❤️';
  heart.style.right = `${25 + Math.random() * 55}px`;
  document.getElementById('hearts-layer').appendChild(heart);
  setTimeout(() => heart.remove(), 1100);

  clearTimeout(missSaveTimer);
  missSaveTimer = setTimeout(async () => {
    const countToSave = missBatchCount;
    missBatchCount = 0;
    badge.classList.add('hidden');
    await apiCall('miss', 'POST', { sender: currentUser, count: countToSave });
  }, 1200);
});

// ---- SAVE MOOD ----
document.getElementById('save-mood-btn').addEventListener('click', async () => {
  const mood = document.getElementById('my-mood-select').value;
  await apiCall('save_mood', 'POST', { user: currentUser, mood });
  loadAllData();
});

// ---- ADD MOMENT ----
document.getElementById('moment-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_moment', 'POST', {
    title: document.getElementById('m-title').value.trim(),
    description: document.getElementById('m-desc').value.trim() || null,
    moment_date: document.getElementById('m-date').value,
    moment_time: document.getElementById('m-time').value.trim() || null,
    image_url: document.getElementById('m-image').value.trim() || null,
    added_by: currentUser
  });
  e.target.reset();
  e.target.classList.add('hidden');
  loadAllData();
});

// ---- ADD LETTER ----
document.getElementById('letter-form').addEventListener('submit', async e => {
  e.preventDefault();
  await apiCall('add_letter', 'POST', {
    sender: currentUser,
    title: document.getElementById('l-title').value.trim(),
    open_when_tag: document.getElementById('l-tag').value.trim() || null,
    content: document.getElementById('l-content').value.trim()
  });
  e.target.reset();
  e.target.classList.add('hidden');
  loadAllData();
});

// ---- ADD GIFT ----
document.getElementById('gift-form').addEventListener('submit', async e => {
  e.preventDefault();
  const received_by = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
  await apiCall('add_gift', 'POST', {
    gift_name: document.getElementById('g-name').value.trim(),
    given_by: currentUser,
    received_by,
    occasion: document.getElementById('g-occasion').value.trim() || null,
    gift_date: document.getElementById('g-date').value,
    image_url: document.getElementById('g-image').value.trim() || null,
    notes: document.getElementById('g-notes').value.trim() || null
  });
  e.target.reset();
  e.target.classList.add('hidden');
  loadAllData();
});

// ---- UPDATE PASSCODE ----
document.getElementById('passcode-form').addEventListener('submit', async e => {
  e.preventDefault();
  const next = document.getElementById('new-passcode').value.trim();
  await apiCall('update_passcode', 'POST', { passcode: next });
  document.getElementById('passcode-msg').textContent = 'Passcode updated in database!';
  e.target.reset();
});
