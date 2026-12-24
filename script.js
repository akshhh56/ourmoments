// ============================================================
// VERCEL API CONNECTION (https://ourmoments-fayx.vercel.app/)
// ============================================================
const API_URL = 'https://ourmoments-fayx.vercel.app/api/db';
const OFFICIAL_DATE = new Date('2026-12-24T01:28:00+05:30');
​let currentUser = localStorage.getItem('pa_user') || null;
let giftTab = 'given';
let allMoments = [];
let allLetters = [];
let allGifts = [];
let polaroidPhotos = [];
let polIndex = 0;
​let momentPhotoData = null;
let letterPhotoData = null;
let giftPhotoData = null;
​let missBatchCount = 0;
let missSaveTimer = null;
​const lockScreen = document.getElementById('lock-screen');
const userScreen = document.getElementById('user-screen');
const appShell = document.getElementById('app');
​// ---- API HELPER ----
async function apiCall(action, method = 'GET', body = null, query = '') {
const url = ${API_URL}?action=${action}${query ? '&' + query : ''};
const options = { method, headers: { 'Content-Type': 'application/json' } };
if (body) options.body = JSON.stringify(body);
const res = await fetch(url, options);
return res.json();
}
​// ---- TOAST ----
function showToast(msg) {
const t = document.getElementById('toast');
t.textContent = msg;
t.classList.remove('hidden');
setTimeout(() => t.classList.add('hidden'), 2400);
}
​// ---- AMBIENT FALLING PETALS ----
(function spawnAmbientPetals() {
const layer = document.getElementById('ambient-petals');
for (let i = 0; i < 8; i++) {
const p = document.createElement('span');
p.className = 'amb-petal';
p.textContent = i % 2 === 0 ? '🌸' : '💗';
p.style.left = ${Math.random() * 100}vw;
p.style.animationDuration = ${11 + Math.random() * 9}s;
p.style.animationDelay = ${Math.random() * 8}s;
layer.appendChild(p);
}
})();
​// ---- IMAGE COMPRESSION (Phone File -> Lightweight Data URL) ----
function compressImage(file) {
return new Promise(resolve => {
const reader = new FileReader();
reader.onload = e => {
const img = new Image();
img.onload = () => {
const canvas = document.createElement('canvas');
const MAX_W = 800;
const scale = Math.min(1, MAX_W / img.width);
canvas.width = img.width * scale;
canvas.height = img.height * scale;
const ctx = canvas.getContext('2d');
ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
resolve(canvas.toDataURL('image/jpeg', 0.68));
};
img.src = e.target.result;
};
reader.readAsDataURL(file);
});
}
​// File listeners
document.getElementById('m-file').addEventListener('change', async e => {
if (!e.target.files[0]) return;
momentPhotoData = await compressImage(e.target.files[0]);
const prev = document.getElementById('m-preview');
prev.src = momentPhotoData;
prev.classList.remove('hidden');
});
​document.getElementById('l-file').addEventListener('change', async e => {
if (!e.target.files[0]) return;
letterPhotoData = await compressImage(e.target.files[0]);
const prev = document.getElementById('l-preview');
prev.src = letterPhotoData;
prev.classList.remove('hidden');
});
​document.getElementById('g-file').addEventListener('change', async e => {
if (!e.target.files[0]) return;
giftPhotoData = await compressImage(e.target.files[0]);
const prev = document.getElementById('g-preview');
prev.src = giftPhotoData;
prev.classList.remove('hidden');
});
​// ---- THEME ----
const savedTheme = localStorage.getItem('pa_theme') || 'day';
document.documentElement.setAttribute('data-theme', savedTheme);
document.getElementById('theme-btn').textContent = savedTheme === 'night' ? '☀️' : '🌙';
document.getElementById('theme-btn').addEventListener('click', () => {
const next = document.documentElement.getAttribute('data-theme') === 'night' ? 'day' : 'night';
document.documentElement.setAttribute('data-theme', next);
localStorage.setItem('pa_theme', next);
document.getElementById('theme-btn').textContent = next === 'night' ? '☀️' : '🌙';
});
​// ---- RICHER LIVE TIMER & 1:28 EASTER EGG ----
function updateTimer() {
const now = new Date();
const diff = Math.max(0, now.getTime() - OFFICIAL_DATE.getTime());
const secs = Math.floor(diff / 1000);
const days = Math.floor(secs / 86400);
const totalHours = Math.floor(secs / 3600);
​document.getElementById('t-days').textContent = days;
document.getElementById('t-hours').textContent = Math.floor((secs % 86400) / 3600);
document.getElementById('t-mins').textContent = Math.floor((secs % 3600) / 60);
document.getElementById('t-secs').textContent = secs % 60;
document.getElementById('t-total-hours').textContent = ${totalHours} hrs together;
​const nextMilestone = days < 30 ? 30 : days < 100 ? 100 : days < 365 ? 365 : Math.ceil(days / 365) * 365;
const daysLeft = nextMilestone - days;
document.getElementById('t-milestone').textContent =
nextMilestone === 30 ? ${daysLeft}d to 1-month : ${daysLeft}d to ${nextMilestone}d;
​// 1:28 AM / PM Easter Egg
const h = now.getHours() % 12;
const m = now.getMinutes();
document.getElementById('magic-minute-banner').classList.toggle('hidden', !(h === 1 && m === 28));
}
setInterval(updateTimer, 1000);
updateTimer();
​// ---- BLOOMING FLOWER TRANSITION ----
function playFlowerTransition(callback) {
const overlay = document.getElementById('flower-overlay');
if (!overlay) return callback();
overlay.classList.remove('hidden');
overlay.style.animation = 'none';
overlay.offsetHeight;
overlay.style.animation = '';
setTimeout(() => callback(), 950);
setTimeout(() => overlay.classList.add('hidden'), 2200);
}
​// ---- SCREENS ----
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
​function showUserScreen() {
lockScreen.classList.remove('active');
appShell.classList.add('hidden');
userScreen.classList.add('active');
}
​// ---- PASSCODE CHECK ----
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
​// ---- USER SELECTOR ----
document.querySelectorAll('.user-choice-btn').forEach(btn => {
btn.addEventListener('click', () => {
currentUser = btn.dataset.user;
localStorage.setItem('pa_user', currentUser);
showApp();
});
});
​// ---- DRAWER & NAVIGATION ----
const drawer = document.getElementById('drawer');
const backdrop = document.getElementById('drawer-backdrop');
function openDrawer() { drawer.classList.add('open'); backdrop.classList.remove('hidden'); }
function closeDrawer() { drawer.classList.remove('open'); backdrop.classList.add('hidden'); }
document.getElementById('menu-btn').addEventListener('click', openDrawer);
document.getElementById('drawer-close').addEventListener('click', closeDrawer);
backdrop.addEventListener('click', closeDrawer);
​function switchView(name) {
document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
document.getElementById(view-${name}).classList.add('active');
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
​// ---- CUSTOM MOOD TRACKER (25 CHARS) ----
const moodInput = document.getElementById('my-mood-input');
const moodCounter = document.getElementById('mood-char-count');
moodInput.addEventListener('input', () => {
moodCounter.textContent = ${moodInput.value.length}/25;
});
document.querySelectorAll('.chip').forEach(chip => {
chip.addEventListener('click', () => {
if (moodInput.value.length + chip.dataset.emoji.length <= 25) {
moodInput.value += (moodInput.value ? ' ' : '') + chip.dataset.emoji;
moodCounter.textContent = ${moodInput.value.length}/25;
}
});
});
document.getElementById('save-mood-btn').addEventListener('click', async () => {
const mood = moodInput.value.trim().slice(0, 25);
if (!mood) return;
await apiCall('save_mood', 'POST', { user: currentUser, mood });
moodInput.value = '';
moodCounter.textContent = '0/25';
showToast('Mood updated!');
loadAllData();
});
​// ---- DYNAMIC GIFT TABS ----
function updateGiftTabLabels() {
const partner = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
document.getElementById('tab-given').textContent = What I gave ${partner};
document.getElementById('tab-received').textContent = What ${partner} gave me;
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
​// ---- POLAROID CONTROLS ----
function renderPolaroid() {
const sec = document.getElementById('polaroid-section');
if (polaroidPhotos.length === 0) { sec.classList.add('hidden'); return; }
sec.classList.remove('hidden');
const item = polaroidPhotos[polIndex % polaroidPhotos.length];
document.getElementById('pol-img').src = item.image_url;
document.getElementById('pol-caption').textContent = item.title;
}
document.getElementById('pol-prev').addEventListener('click', () => {
if (!polaroidPhotos.length) return;
polIndex = (polIndex - 1 + polaroidPhotos.length) % polaroidPhotos.length;
renderPolaroid();
});
document.getElementById('pol-next').addEventListener('click', () => {
if (!polaroidPhotos.length) return;
polIndex = (polIndex + 1) % polaroidPhotos.length;
renderPolaroid();
});
​// ---- TOGGLE FORMS ----
document.getElementById('toggle-moment-form').addEventListener('click', () => {
resetMomentForm();
document.getElementById('moment-form').classList.toggle('hidden');
});
document.getElementById('toggle-letter-form').addEventListener('click', () => {
resetLetterForm();
document.getElementById('letter-form').classList.toggle('hidden');
});
document.getElementById('toggle-gift-form').addEventListener('click', () => {
document.getElementById('gift-form').classList.toggle('hidden');
});
​function resetMomentForm() {
document.getElementById('moment-form').reset();
document.getElementById('m-edit-id').value = '';
document.getElementById('m-form-heading').textContent = 'New Moment';
document.getElementById('m-submit-btn').textContent = 'Save Moment';
document.getElementById('m-cancel-btn').classList.add('hidden');
document.getElementById('m-preview').classList.add('hidden');
momentPhotoData = undefined;
}
document.getElementById('m-cancel-btn').addEventListener('click', () => {
resetMomentForm();
document.getElementById('moment-form').classList.add('hidden');
});
​function resetLetterForm() {
document.getElementById('letter-form').reset();
document.getElementById('l-edit-id').value = '';
document.getElementById('l-form-heading').textContent = 'New Letter';
document.getElementById('l-submit-btn').textContent = 'Send Letter';
document.getElementById('l-cancel-btn').classList.add('hidden');
document.getElementById('l-preview').classList.add('hidden');
letterPhotoData = undefined;
}
document.getElementById('l-cancel-btn').addEventListener('click', () => {
resetLetterForm();
document.getElementById('letter-form').classList.add('hidden');
});
​// ---- LOAD ALL DATA ----
async function loadAllData() {
const data = await apiCall('dashboard', 'GET', null, user=${encodeURIComponent(currentUser)});
​// Moments
allMoments = data.moments || [];
document.getElementById('stat-moments').textContent = ${allMoments.length} memories;
polaroidPhotos = allMoments.filter(m => m.image_url);
renderPolaroid();
​document.getElementById('moments-list').innerHTML = allMoments.map(m => <div class="card item-card"> <div class="item-top"> <div class="item-meta"> ${m.moment_date}${m.moment_time ? ' · ' + m.moment_time : ''} · by ${m.added_by} ${m.is_edited ? '<span class="edited-badge">edited</span>' : ''} </div> <button class="edit-mini-btn" onclick="startEditMoment(${m.id})">Edit</button> </div> <div class="item-title">${m.title}</div> ${m.description ?<p class="item-body">${m.description}</p>: ''} ${m.image_url ?<img src="${m.image_url}" alt="${m.title}" />: ''} </div>).join('') || '<p class="hint">No moments yet.</p>';
​// Letters
allLetters = data.letters || [];
document.getElementById('stat-letters').textContent = ${allLetters.length} letters;
document.getElementById('letters-list').innerHTML = allLetters.map(l => {
const sealed = l.open_when_tag && !sessionStorage.getItem(opened_${l.id});
return <div class="card item-card"> <div class="item-top"> <div class="item-meta"> From ${l.sender} · ${l.letter_date || ''} ${l.is_edited ? '<span class="edited-badge">edited</span>' : ''} </div> <button class="edit-mini-btn" onclick="startEditLetter(${l.id})">Edit</button> </div> ${l.open_when_tag ?<span class="tag-pill">{l.open_when_tag}</span>` : ''}
<div class="item-title">${l.title}</div>
${sealed ? `
<div class="sealed-letter" onclick="openSealedLetter(${l.id})">
<span class="seal">💌</span>
<strong>Tap to break the seal &amp; read</strong>
</div>
` : `
<p class="item-body letter-body">{l.content}</p>${l.image_url ? <img src="${l.image_url}" alt="Letter photo" /> : ''}
} </div> ;
}).join('') || '<p class="hint">No letters yet.</p>';
​// Gifts
allGifts = data.gifts || [];
document.getElementById('stat-gifts').textContent = ${allGifts.length} gifts;
renderGifts();
​// Bucket list
const bucket = data.bucket || [];
document.getElementById('stat-bucket').textContent = ${bucket.length} ideas;
document.getElementById('bucket-list').innerHTML = bucket.map(b => <label class="card bucket-item ${b.is_done ? 'done' : ''}"> <input type="checkbox" ${b.is_done ? 'checked' : ''} onchange="toggleBucket(${b.id}, this.checked)" /> <span>${b.item_text}</span> </label>).join('') || '<p class="hint">No bucket list ideas yet.</p>';
​// Moods
(data.statuses || []).forEach(s => {
if (s.user_name === 'Aksh') document.getElementById('mood-aksh').textContent = s.mood;
if (s.user_name === 'Pari') document.getElementById('mood-pari').textContent = s.mood;
});
​// Unread Miss You Modal
const unread = data.unreadMiss || [];
if (unread.length > 0) {
const total = unread.reduce((sum, e) => sum + e.tap_count, 0);
const sender = unread[0].sender;
document.getElementById('miss-modal-title').textContent = ${sender} missed you!;
document.getElementById('miss-modal-text').textContent = ${sender} tapped "I miss you" ${total} time${total > 1 ? 's' : ''} while you were away.;
document.getElementById('miss-modal').classList.remove('hidden');
}
}
​window.openSealedLetter = function(id) {
sessionStorage.setItem(opened_${id}, '1');
loadAllData();
};
​window.startEditMoment = function(id) {
const m = allMoments.find(x => x.id === id);
if (!m) return;
document.getElementById('m-edit-id').value = m.id;
document.getElementById('m-title').value = m.title;
document.getElementById('m-desc').value = m.description || '';
document.getElementById('m-date').value = m.moment_date;
document.getElementById('m-time').value = m.moment_time || '';
momentPhotoData = undefined;
if (m.image_url) {
const prev = document.getElementById('m-preview');
prev.src = m.image_url;
prev.classList.remove('hidden');
}
document.getElementById('m-form-heading').textContent = 'Edit Moment';
document.getElementById('m-submit-btn').textContent = 'Update Moment';
document.getElementById('m-cancel-btn').classList.remove('hidden');
document.getElementById('moment-form').classList.remove('hidden');
document.getElementById('moment-form').scrollIntoView({ behavior: 'smooth' });
};
​window.startEditLetter = function(id) {
const l = allLetters.find(x => x.id === id);
if (!l) return;
document.getElementById('l-edit-id').value = l.id;
document.getElementById('l-title').value = l.title;
document.getElementById('l-tag').value = l.open_when_tag || '';
document.getElementById('l-content').value = l.content;
letterPhotoData = undefined;
if (l.image_url) {
const prev = document.getElementById('l-preview');
prev.src = l.image_url;
prev.classList.remove('hidden');
}
document.getElementById('l-form-heading').textContent = 'Edit Letter';
document.getElementById('l-submit-btn').textContent = 'Update Letter';
document.getElementById('l-cancel-btn').classList.remove('hidden');
document.getElementById('letter-form').classList.remove('hidden');
document.getElementById('letter-form').scrollIntoView({ behavior: 'smooth' });
};
​window.toggleBucket = async function(id, is_done) {
await apiCall('toggle_bucket', 'POST', { id, is_done });
loadAllData();
};
​function renderGifts() {
const filtered = allGifts.filter(g => giftTab === 'given' ? g.given_by === currentUser : g.received_by === currentUser);
document.getElementById('gifts-list').innerHTML = filtered.map(g => <div class="card item-card"> <div class="item-meta">${g.gift_date}${g.occasion ? ' · ' + g.occasion : ''}</div> <div class="item-title">${g.gift_name}</div> ${g.notes ?<p class="item-body">${g.notes}</p>: ''} ${g.image_url ?<img src="${g.image_url}" alt="${g.gift_name}" />: ''} </div>).join('') || '<p class="hint">No gifts logged here yet.</p>';
}
​// ---- DISMISS MISS YOU MODAL ----
document.getElementById('miss-modal-close').addEventListener('click', async () => {
document.getElementById('miss-modal').classList.add('hidden');
await apiCall('mark_seen', 'POST', { user: currentUser });
});
// ---- UPGRADED 299-TAP "I MISS YOU" SPAM BUTTON ----
const burstIcons = ['❤️', '💗', '✨', '🌸', '💕'];
document.getElementById('miss-btn').addEventListener('click', () => {
if (missBatchCount >= 299) return;
missBatchCount += 1;
​const badge = document.getElementById('miss-badge');
badge.textContent = missBatchCount;
badge.classList.remove('hidden');
​const pWrap = document.getElementById('miss-progress-wrap');
const pBar = document.getElementById('miss-progress-bar');
pWrap.classList.remove('hidden');
pBar.style.width = ${(missBatchCount / 299) * 100}%;
​const heart = document.createElement('span');
heart.className = 'float-heart';
heart.textContent = burstIcons[missBatchCount % burstIcons.length];
heart.style.right = ${20 + Math.random() * 65}px;
document.getElementById('hearts-layer').appendChild(heart);
setTimeout(() => heart.remove(), 1150);
​clearTimeout(missSaveTimer);
missSaveTimer = setTimeout(async () => {
const countToSave = missBatchCount;
missBatchCount = 0;
badge.classList.add('hidden');
pWrap.classList.add('hidden');
pBar.style.width = '0%';
await apiCall('miss', 'POST', { sender: currentUser, count: countToSave });
const partner = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
showToast(Sent ${countToSave} heart${countToSave > 1 ? 's' : ''} to ${partner}!);
}, 1300);
});
​// ---- SUBMIT MOMENT (ADD OR EDIT) ----
document.getElementById('moment-form').addEventListener('submit', async e => {
e.preventDefault();
const editId = document.getElementById('m-edit-id').value;
const payload = {
title: document.getElementById('m-title').value.trim(),
description: document.getElementById('m-desc').value.trim() || null,
moment_date: document.getElementById('m-date').value,
moment_time: document.getElementById('m-time').value.trim() || null,
added_by: currentUser
};
if (momentPhotoData !== undefined) payload.image_url = momentPhotoData;
​if (editId) {
payload.id = Number(editId);
await apiCall('edit_moment', 'POST', payload);
showToast('Moment updated!');
} else {
await apiCall('add_moment', 'POST', payload);
showToast('Moment saved!');
}
resetMomentForm();
document.getElementById('moment-form').classList.add('hidden');
loadAllData();
});
​// ---- SUBMIT LETTER (ADD OR EDIT) ----
document.getElementById('letter-form').addEventListener('submit', async e => {
e.preventDefault();
const editId = document.getElementById('l-edit-id').value;
const payload = {
sender: currentUser,
title: document.getElementById('l-title').value.trim(),
open_when_tag: document.getElementById('l-tag').value.trim() || null,
content: document.getElementById('l-content').value.trim()
};
if (letterPhotoData !== undefined) payload.image_url = letterPhotoData;
​if (editId) {
payload.id = Number(editId);
await apiCall('edit_letter', 'POST', payload);
showToast('Letter updated!');
} else {
await apiCall('add_letter', 'POST', payload);
showToast('Letter sent!');
}
resetLetterForm();
document.getElementById('letter-form').classList.add('hidden');
loadAllData();
});
​// ---- SUBMIT GIFT ----
document.getElementById('gift-form').addEventListener('submit', async e => {
e.preventDefault();
const received_by = currentUser === 'Aksh' ? 'Pari' : 'Aksh';
await apiCall('add_gift', 'POST', {
gift_name: document.getElementById('g-name').value.trim(),
given_by: currentUser,
received_by,
occasion: document.getElementById('g-occasion').value.trim() || null,
gift_date: document.getElementById('g-date').value,
image_url: giftPhotoData || null,
notes: document.getElementById('g-notes').value.trim() || null
});
e.target.reset();
giftPhotoData = null;
document.getElementById('g-preview').classList.add('hidden');
e.target.classList.add('hidden');
showToast('Gift saved!');
loadAllData();
});
​// ---- SUBMIT BUCKET LIST ITEM ----
document.getElementById('bucket-form').addEventListener('submit', async e => {
e.preventDefault();
const text = document.getElementById('b-text').value.trim();
if (!text) return;
await apiCall('add_bucket', 'POST', { item_text: text, added_by: currentUser });
e.target.reset();
loadAllData();
});
​// ---- UPDATE PASSCODE ----
document.getElementById('passcode-form').addEventListener('submit', async e => {
e.preventDefault();
const next = document.getElementById('new-passcode').value.trim();
await apiCall('update_passcode', 'POST', { passcode: next });
document.getElementById('passcode-msg').textContent = 'Passcode updated in database!';
e.target.reset();
});