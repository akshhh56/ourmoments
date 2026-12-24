const API_URL = '/api/db';
const OFFICIAL_DATE = new Date('2026-12-24T01:28:00+05:30');

let currentUser = localStorage.getItem('pa_user') || null;
let giftTab = 'given';
let allGifts = [];
let allMoments = [];
let allLetters = [];
let missBatchCount = 0;
let missSaveTimer = null;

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
  window._toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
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

// ---- LIVE TIMER (FIXED TOTAL HOURS + MILESTONE) ----
function updateTimer() {
  const now = new Date();
  const diff = Math.max(0, now.getTime() - OFFICIAL_DATE.getTime());
  const secs = Math.floor(diff / 1000);
  const totalHours = Math.floor(diff / 3600000);
  const days = Math.floor(secs / 86400);

  document.getElementById('t-days').textContent = days;
  document.getElementById('t-hours').textContent = Math.floor((secs % 86400) / 3600);
  document.getElementById('t-mins').textContent = Math.floor((secs % 3600) / 60);
  document.getElementById('t-secs').textContent = secs % 60;

  const detailEl = document.getElementById('timer-detail');
  if (detailEl) {
    const nextMonth = new Date('2027-01-24T01:28:00+05:30');
    const daysLeft = Math.max(0, Math.ceil((nextMonth - now) / 86400000));
    detailEl.textContent = `${totalHours} hrs total · ${daysLeft}d to 1 month`;
  }
}
setInterval(updateTimer, 1000);
updateTimer();

// ---- BLOOMING FLOWER TRANSITION ----
function playFlowerTransition(callback) {
  const overlay = document.getElementById('flower-overlay');
  if (!overlay) return callback();
  overlay.classList.remove('hidden');
  overlay.style.animation = 'none';
  overlay.offsetHeight;
  overlay.style.animation = '';
  setTimeout(() => callback(), 900);
  setTimeout(() => overlay.classList.add('hidden'), 2100);
}

// ---- SHOW APP WITH PROFILE-AWARE INTERFACE ----
function applyProfileUI() {
  document.documentElement.setAttribute('data-profile', currentUser);
  const drawerUser = document.getElementById('drawer-user-name');
  if (drawerUser) drawerUser.textContent = currentUser;
  const moodInput = document.getElementById('my-mood-input');
  if (moodInput) moodInput.placeholder = `Update ${currentUser}'s mood...`;
  updateGiftTabLabels();
}

function showApp() {
  playFlowerTransition(() => {
    lockScreen.classList.remove('active');
    userScreen.classList.remove('active');
    appShell.classList.remove('hidden');
    applyProfileUI();

    const cached = localStorage.getItem('pa_cache_' + currentUser);
    if (cached) {
      try { renderDashboard(JSON.parse(cached), false); } catch {}
    }
    loadAllData();
  });
}

function showUserScreen() {
  lockScreen.classList.remove('active');
  appShell.classList.add('hidden');
  userScreen.classList.add('active');
}

// ---- PASSCODE CHECK ----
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

// ---- USER SELECTOR ----
document.querySelectorAll('.user-choice-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentUser = btn.dataset.user;
    localStorage.setItem('pa_user', currentUser);
    showApp();
  });
});

// ---- DRAWER & NAV ----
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

// ---- GIFT TABS ----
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

// ---- CUSTOM MOOD (25 CHAR LIMIT + EMOJI CHIPS + DROPDOWN FALLBACK) ----
const moodInput = document.getElementById('my-mood-input');
const moodSelect = document.getElementById('my-mood-select');
const moodCount = document.getElementById('mood-char-count');

if (moodInput && moodCount) {
  moodInput.addEventListener('input', () => {
    moodCount.textContent = `${moodInput.value.length}/25`;
  });
}
document.querySelectorAll('.emoji-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    if (!moodInput) return;
    if ((moodInput.value + chip.textContent).length <= 25) {
      moodInput.value += chip.textContent;
      if (moodCount) moodCount.textContent = `${moodInput.value.length}/25`;
    }
  });
});
document.getElementById('save-mood-btn').addEventListener('click', async () => {
  const raw = moodInput ? moodInput.value : (moodSelect ? moodSelect.value : '');
  const mood = raw.trim().slice(0, 25);
  if (!mood) return;
  if (currentUser === 'Aksh') document.getElementById('mood-aksh').textContent = mood;
  if (currentUser === 'Pari') document.getElementById('mood-pari').textContent = mood;
  if (moodInput) {
    moodInput.value = '';
    if (moodCount) moodCount.textContent = '0/25';
  }
  showToast('Mood updated!');
  await apiCall('save_mood', 'POST', { user: currentUser, mood });
});

// ---- LOAD & RENDER DASHBOARD ----
async function loadAllData() {
  const data = await apiCall('dashboard', 'GET', null, `user=${encodeURIComponent(currentUser)}`);
  localStorage.setItem('pa_cache_' + currentUser, JSON.stringify(data));
  renderDashboard(data, true);
}

function renderDashboard(data, checkMissModal) {
  allMoments = data.moments || [];
  allLetters = data.letters || [];
  allGifts = data.gifts || [];

  document.getElementById('stat-moments').textContent = `${allMoments.length} memories`;
  document.getElementById('stat-letters').textContent = `${allLetters.length} letters`;
  document.getElementById('stat-gifts').textContent = `${allGifts.length} gifts`;

  // Moments: ONLY show Edit button if added_by matches currentUser (profile-aware!)
  document.getElementById('moments-list').innerHTML = allMoments.map(m => {
    const canEdit = m.added_by === currentUser;
    return `
    <div class="card item-card" id="moment-card-${m.id}">
      <div class="item-header">
        <div class="item-meta">${m.moment_date}${m.moment_time ? ' · ' + m.moment_time : ''} · by ${m.added_by}${m.is_edited ? '<span class="edited-tag">edited</span>' : ''}</div>
        ${canEdit ? `<button class="edit-btn" onclick="openEditMoment(${m.id})">Edit</button>` : ''}
      </div>
      <div class="item-title">${m.title}</div>
      ${m.description ? `<p class="item-body">${m.description}</p>` : ''}
      ${m.image_url ? `<img src="${m.image_url}" alt="${m.title}" />` : ''}
    </div>`;
  }).join('') || '<p class="hint">No moments yet.</p>';

  // Letters: ONLY show Edit button if sender matches currentUser (profile-aware!)
  document.getElementById('letters-list').innerHTML = allLetters.map(l => {
    const canEdit = l.sender === currentUser;
    return `
    <div class="card item-card" id="letter-card-${l.id}">
      ${l.open_when_tag ? `<span class="tag-pill">${l.open_when_tag}</span>` : ''}
      <div class="item-header">
        <div class="item-meta">From ${l.sender} · ${l.letter_date || ''}${l.is_edited ? '<span class="edited-tag">edited</span>' : ''}</div>
        ${canEdit ? `<button class="edit-btn" onclick="openEditLetter(${l.id})">Edit</button>` : ''}
      </div>
      <div class="item-title">${l.title}</div>
      <p class="item-body letter-body">${l.content}</p>
      ${l.image_url ? `<img src="${l.image_url}" alt="${l.title}" />` : ''}
    </div>`;
  }).join('') || '<p class="hint">No letters yet.</p>';

  renderGifts();

  (data.statuses || []).forEach(s => {
    if (s.user_name === 'Aksh') document.getElementById('mood-aksh').textContent = s.mood;
    if (s.user_name === 'Pari') document.getElementById('mood-pari').textContent = s.mood;
  });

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

// ---- INLINE EDIT HANDLERS (PROFILE-SCOPED) ----
window.openEditMoment = function(id) {
  const m = allMoments.find(x => x.id === id);
  if (!m || m.added_by !== currentUser) return;
  const newTitle = prompt('Edit moment title:', m.title);
  if (newTitle === null) return;
  const newDesc = prompt('Edit description:', m.description || '');
  if (newDesc === null) return;
  apiCall('edit_moment', 'POST', { id, title: newTitle.trim(), description: newDesc.trim() }).then(() => {
    showToast('Moment updated!');
    loadAllData();
  });
};

window.openEditLetter = function(id) {
  const l = allLetters.find(x => x.id === id);
  if (!l || l.sender !== currentUser) return;
  const newTitle = prompt('Edit letter title:', l.title);
  if (newTitle === null) return;
  const newContent = prompt('Edit letter message:', l.content);
  if (newContent === null) return;
  apiCall('edit_letter', 'POST', { id, title: newTitle.trim(), content: newContent.trim() }).then(() => {
    showToast('Letter updated!');
    loadAllData();
  });
};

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

  const icons = ['❤️', '💗', '✨', '💕'];
  const heart = document.createElement('span');
  heart.className = 'float-heart';
  heart.textContent = icons[Math.floor(Math.random() * icons.length)];
  heart.style.right = `${25 + Math.random() * 55}px`;
  document.getElementById('hearts-layer').appendChild(heart);
  setTimeout(() => heart.remove(), 1050);

  clearTimeout(missSaveTimer);
  missSaveTimer = setTimeout(async () => {
    const countToSave = missBatchCount;
    const partner = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
    missBatchCount = 0;
    badge.classList.add('hidden');
    await apiCall('miss', 'POST', { sender: currentUser, count: countToSave });
    showToast(`Sent ${countToSave} heart${countToSave > 1 ? 's' : ''} to ${partner}!`);
  }, 600);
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

// ---- UPDATE PASSCODE ----
document.getElementById('passcode-form').addEventListener('submit', async e => {
  e.preventDefault();
  const next = document.getElementById('new-passcode').value.trim();
  await apiCall('update_passcode', 'POST', { passcode: next });
  document.getElementById('passcode-msg').textContent = 'Passcode updated in database!';
  e.target.reset();
});
