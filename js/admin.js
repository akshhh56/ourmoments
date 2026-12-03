let masterPass = "";
let allLettersData = [];

document.getElementById("admin-login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  masterPass = document.getElementById("admin-pass-input").value;
  await loadAdminData();
});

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
    <div class="letter-sheet" style="padding:1.6rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
        <h3>#${ch.chapter_num} — Starts with "${ch.secret_char}"</h3>
        <label style="cursor:pointer; font-weight:600; color:${ch.is_visible ? 'green' : 'var(--accent-wax)'};">
          <input type="checkbox" id="vis-${ch.chapter_num}" ${ch.is_visible ? "checked" : ""} />
          Visible on Website
        </label>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.8rem;">
        <div>
          <label style="font-size:0.85rem;">Chapter Title</label>
          <input type="text" id="title-${ch.chapter_num}" value="${ch.title}" />
        </div>
        <div>
          <label style="font-size:0.85rem;">Date / Occasion Label</label>
          <input type="text" id="date-${ch.chapter_num}" value="${ch.date_label || ""}" />
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.8rem; margin-top:0.6rem;">
        <div>
          <label style="font-size:0.85rem;">Secret Passcode (Written on paper)</label>
          <input type="text" id="pass-${ch.chapter_num}" value="${ch.passcode}" />
        </div>
        <div>
          <label style="font-size:0.85rem;">Polaroid Photo URL (Optional)</label>
          <input type="text" id="photo-${ch.chapter_num}" value="${ch.photo_url || ""}" />
        </div>
      </div>

      <div style="margin-top:0.8rem;">
        <label style="font-size:0.85rem;">Letter Content (Must start with <strong>${ch.secret_char}</strong>)</label>
        <textarea id="body-${ch.chapter_num}" rows="4">${ch.letter_body}</textarea>
      </div>

      ${ch.her_note ? `
        <div class="her-note-box" style="margin-top:1rem; padding:1rem;">
          <strong>Her Reply Note:</strong>
          <p style="margin-top:0.3rem;">${ch.her_note}</p>
        </div>
      ` : `<p style="font-size:0.85rem; color:var(--ink-muted); margin-top:0.8rem;">No reply note from her yet.</p>`}

      <button class="btn" onclick="saveChapter(${ch.chapter_num})" style="margin-top:1rem;">Save Chapter #${ch.chapter_num}</button>
      <span id="save-msg-${ch.chapter_num}" style="margin-left:0.8rem; font-size:0.9rem; color:green;"></span>
    </div>
  `).join("");
}

async function saveChapter(num) {
  const msgEl = document.getElementById(`save-msg-${num}`);
  msgEl.textContent = "Saving...";

  const { error } = await db.rpc("admin_update_letter", {
    p_admin_pass: masterPass,
    p_chapter: num,
    p_title: document.getElementById(`title-${num}`).value,
    p_date_label: document.getElementById(`date-${num}`).value,
    p_is_visible: document.getElementById(`vis-${num}`).checked,
    p_passcode: document.getElementById(`pass-${num}`).value,
    p_letter_body: document.getElementById(`body-${num}`).value,
    p_photo_url: document.getElementById(`photo-${num}`).value
  });

  if (!error) {
    msgEl.textContent = "Updated!";
    setTimeout(() => (msgEl.textContent = ""), 2500);
  } else {
    msgEl.textContent = "Error saving!";
  }
}

document.getElementById("export-backup-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(allLettersData, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `letters-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
});
