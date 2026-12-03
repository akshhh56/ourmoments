const params = new URLSearchParams(window.location.search);
const chapterNum = parseInt(params.get("ch"), 10);

const lockSection = document.getElementById("lock-section");
const letterSection = document.getElementById("letter-section");
const unlockForm = document.getElementById("unlock-form");
const lockError = document.getElementById("lock-error");

let activePasscode = "";

function getCache() {
  return JSON.parse(localStorage.getItem("unlocked_letters_v1") || "{}");
}

function saveToCache(chNum, passcode, letterData) {
  const cache = getCache();
  cache[chNum] = { passcode, data: letterData };
  localStorage.setItem("unlocked_letters_v1", JSON.stringify(cache));
}

async function fetchAndRender(passcode, silent = false) {
  const { data, error } = await db.rpc("unlock_letter", {
    p_chapter: chapterNum,
    p_passcode: passcode
  });

  if (error || !data || data.length === 0) {
    if (!silent) lockError.textContent = "That word doesn't match the seal. Try again.";
    return false;
  }

  const letter = data[0];
  activePasscode = passcode;
  saveToCache(chapterNum, passcode, letter);

  lockSection.style.display = "none";
  letterSection.style.display = "block";

  document.getElementById("letter-title").textContent = letter.title;
  document.getElementById("letter-date").textContent = letter.date_label || "";
  // Normal rendering for letters 1-13 (NO bold/large first letter spoiler!)
  document.getElementById("letter-body").textContent = letter.letter_body;

  if (letter.photo_url && letter.photo_url.trim() !== "") {
    document.getElementById("letter-photo").src = letter.photo_url;
    document.getElementById("photo-wrapper").style.display = "block";
  }

  document.getElementById("her-note-input").value = letter.her_note || "";

  // Show Grand Finale button ONLY on Chapter 14
  if (letter.chapter_num === 14) {
    document.getElementById("finale-trigger").style.display = "block";
  }

  return true;
}

// Check if already unlocked previously on her phone
(async function init() {
  if (!chapterNum) {
    window.location.href = "index.html";
    return;
  }
  const cached = getCache()[chapterNum];
  if (cached && cached.passcode) {
    await fetchAndRender(cached.passcode, true);
  }
})();

unlockForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  lockError.textContent = "Checking seal...";
  const pass = document.getElementById("passcode-input").value;
  await fetchAndRender(pass, false);
});

// Save Her Review / Reply Note
document.getElementById("save-note-btn").addEventListener("click", async () => {
  const noteText = document.getElementById("her-note-input").value;
  const statusEl = document.getElementById("note-status");
  statusEl.textContent = "Saving...";

  const { data, error } = await db.rpc("save_her_note", {
    p_chapter: chapterNum,
    p_passcode: activePasscode,
    p_note: noteText
  });

  if (!error && data === true) {
    statusEl.textContent = "Saved to our memory.";
    setTimeout(() => (statusEl.textContent = ""), 3000);
  } else {
    statusEl.textContent = "Could not save. Please try again.";
  }
});

// Chapter 14 Finale Sequence ("W I L L  Y O U  M A R R Y  M E ?")
document.getElementById("open-finale-btn").addEventListener("click", () => {
  const overlay = document.getElementById("finale-overlay");
  const phraseBox = document.getElementById("secret-phrase-container");
  const recapBox = document.getElementById("all-letters-recap");

  const cache = getCache();
  const sequence = ["W","I","L","L"," ","Y","O","U"," ","M","A","R","R","Y"," ","M","E","?"];

  phraseBox.innerHTML = "";
  let delay = 0;

  sequence.forEach((char) => {
    if (char === " ") {
      const sp = document.createElement("span");
      sp.className = "word-space";
      phraseBox.appendChild(sp);
    } else {
      const box = document.createElement("span");
      box.className = "glow-letter";
      box.style.animationDelay = `${delay}s`;
      box.textContent = char;
      phraseBox.appendChild(box);
      delay += 0.14;
    }
  });

  // Render all 14 unlocked letters with highlighted first letter + her notes
  let recapHTML = "";
  for (let i = 1; i <= 14; i++) {
    const item = cache[i]?.data;
    if (item) {
      const firstChar = item.letter_body.charAt(0);
      const restText = item.letter_body.slice(1);
      recapHTML += `
        <div class="mini-letter-card">
          <div class="letter-meta">
            <span>${item.title}</span>
            <span>${item.date_label || ""}</span>
          </div>
          <p><span class="first-char-highlight">${firstChar}</span>${restText}</p>
          ${item.her_note ? `<p style="margin-top:0.8rem; font-style:italic; color:var(--accent-wax); font-size:0.92rem;">Her note: "${item.her_note}"</p>` : ""}
        </div>
      `;
    }
  }
  recapBox.innerHTML = recapHTML;
  overlay.classList.add("active");
});
