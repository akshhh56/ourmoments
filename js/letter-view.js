const params = new URLSearchParams(window.location.search);
const chapterNum = parseInt(params.get("ch"), 10);

const lockSection = document.getElementById("lock-section");
const letterSection = document.getElementById("letter-section");
const unlockForm = document.getElementById("unlock-form");
const lockError = document.getElementById("lock-error");
const photoFileInput = document.getElementById("her-photo-file");

let activePasscode = "";
let currentHerPhotoUrl = "";

function getCache() {
  return JSON.parse(localStorage.getItem("unlocked_letters_v1") || "{}");
}

function saveToCache(chNum, passcode, letterData) {
  const cache = getCache();
  cache[chNum] = {
    passcode,
    seal_version: letterData.seal_version,
    data: letterData
  };
  localStorage.setItem("unlocked_letters_v1", JSON.stringify(cache));
}

function removeFromCache(chNum) {
  const cache = getCache();
  delete cache[chNum];
  localStorage.setItem("unlocked_letters_v1", JSON.stringify(cache));
}

function convertToJpgBlob(file, maxWidth = 1080, quality = 0.85) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

photoFileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  document.getElementById("selected-file-name").textContent = file.name;
  const previewUrl = URL.createObjectURL(file);
  document.getElementById("her-photo-img").src = previewUrl;
  document.getElementById("her-polaroid-preview").style.display = "block";
});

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
  currentHerPhotoUrl = letter.her_photo_url || "";
  saveToCache(chapterNum, passcode, letter);

  lockSection.style.display = "none";
  letterSection.style.display = "block";

  document.getElementById("letter-title").textContent = letter.title;
  document.getElementById("letter-date").textContent = letter.date_label || "";
  document.getElementById("letter-body").textContent = letter.letter_body;

  if (letter.photo_url && letter.photo_url.trim() !== "") {
    document.getElementById("letter-photo").src = letter.photo_url;
    document.getElementById("photo-wrapper").style.display = "block";
  }

  document.getElementById("her-note-input").value = letter.her_note || "";

  if (currentHerPhotoUrl) {
    document.getElementById("her-photo-img").src = currentHerPhotoUrl;
    document.getElementById("her-polaroid-preview").style.display = "block";
  }

  if (letter.chapter_num === 14) {
    document.getElementById("finale-trigger").style.display = "block";
  }

  return true;
}

(async function init() {
  if (!chapterNum) {
    window.location.href = "index.html";
    return;
  }

  const { data: liveChapters } = await db.rpc("get_visible_chapters");
  const liveCh = liveChapters?.find(c => c.chapter_num === chapterNum);
  const cached = getCache()[chapterNum];

  if (cached && liveCh && cached.seal_version === liveCh.seal_version) {
    await fetchAndRender(cached.passcode, true);
  } else if (cached) {
    removeFromCache(chapterNum);
  }
})();

unlockForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  lockError.textContent = "Checking seal...";
  const pass = document.getElementById("passcode-input").value;
  await fetchAndRender(pass, false);
});

document.getElementById("save-note-btn").addEventListener("click", async () => {
  const noteText = document.getElementById("her-note-input").value;
  const statusEl = document.getElementById("note-status");
  const file = photoFileInput.files[0];

  statusEl.textContent = file ? "Developing Polaroid & saving..." : "Saving note...";

  let uploadedPhotoUrl = currentHerPhotoUrl;

  if (file) {
    const jpgBlob = await convertToJpgBlob(file);
    const filePath = `gf-ch${chapterNum}-${Date.now()}.jpg`;

    const { error: uploadError } = await db.storage
      .from("gf-memories")
      .upload(filePath, jpgBlob, { contentType: "image/jpeg", upsert: true });

    if (uploadError) {
      statusEl.textContent = "Photo upload failed. Try again.";
      return;
    }

    const { data: urlData } = db.storage.from("gf-memories").getPublicUrl(filePath);
    uploadedPhotoUrl = urlData.publicUrl;
    currentHerPhotoUrl = uploadedPhotoUrl;
  }

  const { data, error } = await db.rpc("save_her_note", {
    p_chapter: chapterNum,
    p_passcode: activePasscode,
    p_note: noteText,
    p_her_photo: uploadedPhotoUrl
  });

  if (!error && data === true) {
    const cache = getCache();
    if (cache[chapterNum]) {
      cache[chapterNum].data.her_note = noteText;
      cache[chapterNum].data.her_photo_url = uploadedPhotoUrl;
      localStorage.setItem("unlocked_letters_v1", JSON.stringify(cache));
    }
    statusEl.textContent = "Pinned to our memory!";
    setTimeout(() => (statusEl.textContent = ""), 3000);
  } else {
    statusEl.textContent = "Could not save. Please try again.";
  }
});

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
          ${item.her_note ? `<p style="margin-top:0.8rem; font-style:italic; color:var(--accent-wax); font-size:0.95rem;">Her note: "${item.her_note}"</p>` : ""}
          ${item.her_photo_url ? `
            <div class="polaroid-frame" style="max-width:210px; margin:1rem auto 0.5rem;">
              <img src="${item.her_photo_url}" alt="Memory" />
              <span class="polaroid-caption">Pinned by you</span>
            </div>` : ""}
        </div>
      `;
    }
  }
  recapBox.innerHTML = recapHTML;
  overlay.classList.add("active");
});
