async function loadChapters() {
  const container = document.getElementById("chapters-container");
  const { data, error } = await db.rpc("get_visible_chapters");

  if (error || !data || data.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:var(--ink-faded);">The first page is still being written...</p>`;
    return;
  }

  const savedCache = JSON.parse(localStorage.getItem("unlocked_letters_v1") || "{}");
  let cacheChanged = false;

  container.innerHTML = data.map(ch => {
    const cachedItem = savedCache[ch.chapter_num];
    if (cachedItem && cachedItem.seal_version !== ch.seal_version) {
      delete savedCache[ch.chapter_num];
      cacheChanged = true;
    }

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

  if (cacheChanged) {
    localStorage.setItem("unlocked_letters_v1", JSON.stringify(savedCache));
  }
}

loadChapters();
