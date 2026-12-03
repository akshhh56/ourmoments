async function loadChapters() {
  const container = document.getElementById("chapters-container");
  const { data, error } = await db.rpc("get_visible_chapters");

  if (error || !data || data.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:var(--ink-muted);">The first page is still being written...</p>`;
    return;
  }

  const savedCache = JSON.parse(localStorage.getItem("unlocked_letters_v1") || "{}");

  container.innerHTML = data.map(ch => {
    const isUnlocked = Boolean(savedCache[ch.chapter_num]);
    return `
      <a href="letter.html?ch=${ch.chapter_num}" class="chapter-card">
        <div class="chapter-info">
          <h3>${ch.title}</h3>
          <span class="chapter-date">${ch.date_label || "Written for you"}</span>
        </div>
        <span class="status-pill ${isUnlocked ? "unlocked" : ""}">
          ${isUnlocked ? "Opened" : "Sealed"}
        </span>
      </a>
    `;
  }).join("");
}

loadChapters();
