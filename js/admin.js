let masterPass = "";
let allLettersData = [];

document.getElementById("admin-login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  masterPass = document.getElementById("admin-pass-input").value;
  await loadAdminData();
});

function convertAdminImageToJpg(file, maxWidth = 1080, quality = 0.85) {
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

async function loadAdminData() {
  const errEl = document.getElementById("admin-error");
  const { data, error } = await db.rpc("admin_get_all", { p_admin_pass: masterPass });

  if (error || !data) {
    errEl.textContent = "Wrong master password.";
    return;
  }

  allLettersData = data;
  document.getElementById("admin-login-box").style.display = "none";
  document.getElementById("admin-dashboard").style.display = "block";
  renderAdminCards(data);
}

function renderAdminCards(letters) {
  const list = document.getElementById("admin-letters-list");
  list.innerHTML = letters.map(ch => `
    <div class="letter-sheet" style="padding:1.8rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
        <h3>#${ch.chapter_num} — Starts with "${ch.secret_char}"</h3>
        <label style="cursor:pointer; font-weight:600; color:${ch.is_visible ? 'green' : 'var(--accent-wax)'};">
          <input type="checkbox" id="vis-${ch.chapter_num}" ${ch.is_visible ? "checked" : ""} />
          Visible on Website
        </label>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.8rem;">
        <div>
          <label style="font-size:0.88rem;">Chapter Title</label>
          <input type="text" id="title-${ch.chapter_num}" value="${ch.title}" />
        </div>
        <div>
          <label style="font-size:0.88rem;">Date / Occasion Label</label>
          <input type="text" id="date-${ch.chapter_num}" value="${ch.date_label || ""}" />
        </div>
      </div>

      <div style="margin-top:0.7rem;">
        <label style="font-size:0.88rem;">Secret Passcode (Written on paper)</label>
        <input type="text" id="pass-${ch.chapter_num}" value="${ch.passcode}" />
      </div>

      <div style="margin-top:0.9rem;">
        <label for="admin-photo-file-${ch.chapter_num}" class="gallery-pick-btn">
          &#128247; Attach Your Polaroid Photo from Gallery
        </label>
        <input type="file" id="admin-photo-file-${ch.chapter_num}" accept="image/*" style="display:none;" onchange="previewAdminPhoto(${ch.chapter_num}, this)" />
        <input type="hidden" id="photo-existing-${ch.chapter_num}" value="${ch.photo_url || ""}" />

        <div id="admin-polaroid-wrap-${ch.chapter_num}" class="polaroid-frame" style="display:${ch.photo_url ? 'block' : 'none'}; max-width:220px; margin-top:1rem;">
          <img id="admin-polaroid-img-${ch.chapter_num}" src="${ch.photo_url || ""}" alt="Your Polaroid" />
          <span class="polaroid-caption">Your Polaroid</span>
        </div>
      </div>

      <div style="margin-top:0.9rem;">
        <label style="font-size:0.88rem;">Letter Content (Must start with <strong>${ch.secret_char}</strong>)</label>
        <textarea id="body-${ch.chapter_num}" rows="4">${ch.letter_body}</textarea>
      </div>

      ${(ch.her_note || ch.her_photo_url) ? `
        <div class="her-note-box" style="margin-top:1.1rem; padding:1rem;">
          <strong>Her Reply &amp; Polaroid:</strong>
          ${ch.her_note ? `<p style="margin-top:0.3rem;">${ch.her_note}</p>` : ""}
          ${ch.her_photo_url ? `
            <div class="polaroid-frame" style="max-width:210px; margin:0.9rem auto 0.3rem; transform:rotate(2deg);">
              <img src="${ch.her_photo_url}" alt="Her Polaroid" />
              <span class="polaroid-caption">Pinned by her &#10084;</span>
            </div>` : ""}
        </div>
      ` : `<p style="font-size:0.88rem; color:var(--ink-faded); margin-top:0.8rem;">No reply note or Polaroid from her yet.</p>`}

      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.8rem; margin-top:1rem;">
        <button class="btn" style="margin-top:0;" onclick="saveChapter(${ch.chapter_num})">Save Chapter #${ch.chapter_num}</button>
        <button class="btn" type="button" style="margin-top:0; background: var(--accent-wax);" onclick="resealChapter(${ch.chapter_num})">
          &#128274; Re-seal Letter
        </button>
        <span id="save-msg-${ch.chapter_num}" style="font-size:0.92rem; color:green;"></span>
      </div>
    </div>
  `).join("");
}

function previewAdminPhoto(num, input) {
  const file = input.files[0];
  if (!file) return;
  document.getElementById(`admin-polaroid-img-${num}`).src = URL.createObjectURL(file);
  document.getElementById(`admin-polaroid-wrap-${num}`).style.display = "block";
}

async function saveChapter(num) {
  const msgEl = document.getElementById(`save-msg-${num}`);
  const fileInput = document.getElementById(`admin-photo-file-${num}`);
  const file = fileInput.files[0];

  msgEl.textContent = file ? "Uploading Polaroid & saving..." : "Saving...";

  let finalPhotoUrl = document.getElementById(`photo-existing-${num}`).value;

  if (file) {
    const jpgBlob = await convertAdminImageToJpg(file);
    const filePath = `admin-ch${num}-${Date.now()}.jpg`;

    const { error: uploadErr } = await db.storage
      .from("gf-memories")
      .upload(filePath, jpgBlob, { contentType: "image/jpeg", upsert: true });

    if (uploadErr) {
      msgEl.textContent = "Photo upload failed!";
      return;
    }

    const { data: urlData } = db.storage.from("gf-memories").getPublicUrl(filePath);
    finalPhotoUrl = urlData.publicUrl;
    document.getElementById(`photo-existing-${num}`).value = finalPhotoUrl;
  }

  const { error } = await db.rpc("admin_update_letter", {
    p_admin_pass: masterPass,
    p_chapter: num,
    p_title: document.getElementById(`title-${num}`).value,
    p_date_label: document.getElementById(`date-${num}`).value,
    p_is_visible: document.getElementById(`vis-${num}`).checked,
    p_passcode: document.getElementById(`pass-${num}`).value,
    p_letter_body: document.getElementById(`body-${num}`).value,
    p_photo_url: finalPhotoUrl
  });

  if (!error) {
    msgEl.textContent = "Saved!";
    setTimeout(() => (msgEl.textContent = ""), 2500);
  } else {
    msgEl.textContent = "Error saving!";
  }
}

async function resealChapter(num) {
  const msgEl = document.getElementById(`save-msg-${num}`);
  msgEl.textContent = "Re-sealing...";

  const { error } = await db.rpc("admin_reseal_letter", {
    p_admin_pass: masterPass,
    p_chapter: num
  });

  if (!error) {
    const cache = JSON.parse(localStorage.getItem("unlocked_letters_v1") || "{}");
    delete cache[num];
    localStorage.setItem("unlocked_letters_v1", JSON.stringify(cache));

    msgEl.textContent = "Letter Re-sealed! Password required again.";
    setTimeout(() => (msgEl.textContent = ""), 3500);
  } else {
    msgEl.textContent = "Error re-sealing!";
  }
}

document.getElementById("export-backup-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(allLettersData, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `letters-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
});
