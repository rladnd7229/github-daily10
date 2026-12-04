(() => {
  "use strict";

  const STORAGE_KEYS = {
    savedRepos: "ghd10_saved_repos_v1",
    savedGenius: "ghd10_saved_genius_v1",
    memos: "ghd10_memos_v1",
    nsfw: "ghd10_nsfw_enabled_v1",
    theme: "ghd10_theme_v1",
  };

  const state = {
    activeTab: "Feed",
    dates: [],
    currentDate: "",
    currentData: null,
    category: "all",
    search: "",
    geniusList: [],
    geniusCategory: "all",
    geniusSearch: "",
    savedSubTab: "repos",
    // 19금 스위치 기본값 ON (사용자가 끌 생각 없음 명시)
    nsfwEnabled: loadBool(STORAGE_KEYS.nsfw, true),
    theme: localStorage.getItem(STORAGE_KEYS.theme) || "dark",
    savedRepos: loadJson(STORAGE_KEYS.savedRepos, {}),
    savedGenius: loadJson(STORAGE_KEYS.savedGenius, {}),
    memos: loadJson(STORAGE_KEYS.memos, {}),
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function loadBool(key, fallback) {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === "true";
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEYS.savedRepos, JSON.stringify(state.savedRepos));
    localStorage.setItem(STORAGE_KEYS.savedGenius, JSON.stringify(state.savedGenius));
    localStorage.setItem(STORAGE_KEYS.memos, JSON.stringify(state.memos));
    localStorage.setItem(STORAGE_KEYS.nsfw, String(state.nsfwEnabled));
    localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtStars(num) {
    const n = Number(num) || 0;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return String(n);
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.getElementById("themeToggle").checked = state.theme === "dark";
  }

  function applyNsfwUi() {
    const pill = document.getElementById("nsfwQuickBtn");
    const toggle = document.getElementById("nsfwToggle");
    pill.classList.toggle("active", state.nsfwEnabled);
    pill.setAttribute("aria-pressed", String(state.nsfwEnabled));
    pill.textContent = state.nsfwEnabled ? "🔞 ON" : "🔞 OFF";
    toggle.checked = state.nsfwEnabled;
  }

  function renderToolCard(item, showSavedDate = false) {
    const key = item.full_name;
    const isSaved = Boolean(state.savedRepos[key]);
    const memo = state.memos[key] || "";
    const ideasHtml = (item.genius_ideas || [])
      .map((idea) => `<li>${esc(idea)}</li>`)
      .join("");

    return `
      <article class="tool-card ${item.is_nsfw ? "is-nsfw" : ""}" data-repo="${esc(key)}">
        <div class="card-top">
          <div class="badges-left">
            <span class="rank-badge">#${esc(item.rank || "★")}</span>
            <span class="cat-badge">${esc(item.category_emoji || "🔧")} ${esc(item.category_label || "도구")}</span>
            ${item.is_nsfw ? `<span class="nsfw-badge">🔞 19금</span>` : ""}
          </div>
          <span class="stars-badge">⭐ ${esc(fmtStars(item.stars))}</span>
        </div>

        <h2 class="card-title">${esc(item.title_ko)}</h2>
        <p class="repo-sub">${esc(item.full_name)}${showSavedDate && item.saved_date ? ` · ${esc(item.saved_date)} 저장` : ""}</p>

        <div class="kid-box">
          <span class="box-label">🎈 10살도 이해하는 한 줄 설명</span>
          <p>${esc(item.kid_summary)}</p>
        </div>

        <div class="origin-box">
          <strong>▶ 원래 용도:</strong> ${esc(item.original_use)}
        </div>

        <div class="genius-box">
          <span class="box-label">💡 잔머리 천재들의 새로운 관점</span>
          <ul class="genius-list">${ideasHtml}</ul>
        </div>

        <div class="meta-row">
          <span class="meta-pill">${esc(item.difficulty || "초보 OK")}</span>
          <span class="meta-pill neutral">${esc(item.free_badge || "무료 오픈소스")}</span>
        </div>

        ${memo ? `<div class="memo-preview">📝 <strong>내 메모:</strong> ${esc(memo)}</div>` : ""}

        <div class="card-actions">
          <button class="card-btn js-save-repo ${isSaved ? "saved" : ""}" data-repo="${esc(key)}" type="button">
            ${isSaved ? "⭐ 찜완료" : "☆ 찜하기"}
          </button>
          <button class="card-btn js-toggle-memo" data-repo="${esc(key)}" type="button">
            📝 메모
          </button>
          <a class="card-btn" href="${esc(item.html_url)}" target="_blank" rel="noopener noreferrer">
            🔗 원문
          </a>
        </div>

        <div class="memo-drawer hidden" data-memo-for="${esc(key)}">
          <textarea class="memo-input" placeholder="이 툴을 어디에 써먹을지 내 아이디어를 적어두세요!">${esc(memo)}</textarea>
          <button class="memo-save-btn js-save-memo" data-repo="${esc(key)}" type="button">메모 저장</button>
        </div>
      </article>
    `;
  }

  function renderFeed() {
    const listEl = document.getElementById("feedList");
    const bannerEl = document.getElementById("feedSummaryBar");
    if (!state.currentData) {
      bannerEl.innerHTML = "<strong>데이터를 불러오는 중입니다...</strong>";
      listEl.innerHTML = "";
      return;
    }

    const q = state.search.trim().toLowerCase();
    const filtered = (state.currentData.items || []).filter((item) => {
      if (!state.nsfwEnabled && item.is_nsfw) return false;
      if (state.category !== "all" && item.category !== state.category) return false;
      if (q) {
        const hay = [
          item.title_ko,
          item.full_name,
          item.kid_summary,
          item.original_use,
          ...(item.genius_ideas || []),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    bannerEl.innerHTML = `
      <strong>📅 ${esc(state.currentData.date)} 브리핑 · 총 ${filtered.length}개 표시 중</strong>
      <p>갱신: ${esc(state.currentData.generated_at || "")} · 19금 스위치 ${state.nsfwEnabled ? "켜짐(ON)" : "꺼짐(OFF)"}</p>
    `;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state">조건에 맞는 툴이 없어요.<br/>다른 분야 탭을 누르거나 검색어를 지워보세요!</div>`;
      return;
    }
    listEl.innerHTML = filtered.map((item) => renderToolCard(item, false)).join("");
  }

  function renderGeniusCard(item) {
    const id = String(item.id);
    const isSaved = Boolean(state.savedGenius[id]);
    return `
      <article class="tool-card ${item.is_nsfw ? "is-nsfw" : ""}">
        <div class="card-top">
          <div class="badges-left">
            <span class="rank-badge">관점 #${esc(item.id)}</span>
            <span class="cat-badge">${esc(item.category_emoji)} ${esc(item.category_label)}</span>
            ${item.is_nsfw ? `<span class="nsfw-badge">🔞 19금 포함</span>` : ""}
          </div>
        </div>
        <h2 class="card-title">${esc(item.title)}</h2>
        <div class="compare-grid">
          <div class="compare-normal">
            <strong>😐 보통 사람 생각:</strong> ${esc(item.normal_view)}
          </div>
          <div class="compare-genius">
            <strong>⚡ 잔머리 천재 관점:</strong> ${esc(item.genius_view)}
          </div>
        </div>
        <div class="kid-box">
          <span class="box-label">🎈 10살도 이해하는 비유</span>
          <p>${esc(item.kid_analogy)}</p>
        </div>
        <div class="meta-row">
          <span class="meta-pill neutral">🔧 활용 툴 유형: ${esc(item.tool_type)}</span>
        </div>
        <div class="card-actions two-col">
          <button class="card-btn js-save-genius ${isSaved ? "saved" : ""}" data-gid="${esc(id)}" type="button">
            ${isSaved ? "⭐ 관점 찜완료" : "☆ 이 관점 찜하기"}
          </button>
          <button class="card-btn js-copy-genius" data-gid="${esc(id)}" type="button">
            📋 아이디어 복사
          </button>
        </div>
      </article>
    `;
  }

  function renderGenius() {
    const listEl = document.getElementById("geniusList");
    const q = state.geniusSearch.trim().toLowerCase();
    const filtered = state.geniusList.filter((item) => {
      if (!state.nsfwEnabled && item.is_nsfw) return false;
      if (state.geniusCategory !== "all" && item.category !== state.geniusCategory) return false;
      if (q) {
        const hay = [item.title, item.normal_view, item.genius_view, item.kid_analogy, item.tool_type]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state">조건에 맞는 관점이 없어요. 검색어를 바꿔보세요!</div>`;
      return;
    }
    listEl.innerHTML = filtered.map(renderGeniusCard).join("");
  }

  function renderSaved() {
    const repoItems = Object.values(state.savedRepos);
    const geniusItems = Object.values(state.savedGenius);
    document.getElementById("savedReposCount").textContent = String(repoItems.length);
    document.getElementById("savedGeniusCount").textContent = String(geniusItems.length);

    const listEl = document.getElementById("savedList");
    if (state.savedSubTab === "repos") {
      if (!repoItems.length) {
        listEl.innerHTML = `<div class="empty-state">아직 찜한 깃허브 툴이 없어요.<br/>오늘 10선에서 ⭐ 찜하기를 눌러 모아두세요!</div>`;
        return;
      }
      listEl.innerHTML = repoItems.map((item) => renderToolCard(item, true)).join("");
    } else {
      if (!geniusItems.length) {
        listEl.innerHTML = `<div class="empty-state">아직 찜한 천재 관점이 없어요.<br/>🧠 천재관점 30 탭에서 마음에 드는 관점을 찜해두세요!</div>`;
        return;
      }
      listEl.innerHTML = geniusItems.map(renderGeniusCard).join("");
    }
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".tab-panel").forEach((el) => {
      el.classList.toggle("active", el.id === `tab${tabName}`);
    });
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.getElementById("feedControls").classList.toggle("hidden", tabName !== "Feed");
    document.getElementById("geniusControls").classList.toggle("hidden", tabName !== "Genius");

    if (tabName === "Saved") renderSaved();
    if (tabName === "Genius") renderGenius();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function loadDateData(dateStr) {
    const url = dateStr ? `./data/${dateStr}.json` : "./data/latest.json";
    try {
      const resp = await fetch(url, { cache: "no-cache" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.currentData = await resp.json();
      state.currentDate = state.currentData.date;
      renderFeed();
    } catch (err) {
      document.getElementById("feedSummaryBar").innerHTML =
        `<strong>데이터를 불러오지 못했어요</strong><p>${esc(err.message)}</p>`;
    }
  }

  async function initData() {
    try {
      const idxResp = await fetch("./data/index.json", { cache: "no-cache" });
      if (idxResp.ok) {
        const idx = await idxResp.json();
        state.dates = idx.dates || [];
        const sel = document.getElementById("dateSelect");
        sel.innerHTML = state.dates
          .map((d) => `<option value="${esc(d)}">${esc(d)}</option>`)
          .join("");
        if (state.dates.length) {
          sel.value = state.dates[0];
          await loadDateData(state.dates[0]);
        } else {
          await loadDateData("");
        }
      } else {
        await loadDateData("");
      }
    } catch {
      await loadDateData("");
    }

    try {
      const gResp = await fetch("./data/genius_perspectives_30.json", { cache: "no-cache" });
      if (gResp.ok) {
        const gData = await gResp.json();
        state.geniusList = gData.items || [];
        renderGenius();
      }
    } catch {
      state.geniusList = [];
    }
  }

  function findRepoByKey(key) {
    if (state.currentData && state.currentData.items) {
      const found = state.currentData.items.find((x) => x.full_name === key);
      if (found) return found;
    }
    return state.savedRepos[key] || null;
  }

  function bindEvents() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.getElementById("dateSelect").addEventListener("change", (e) => {
      loadDateData(e.target.value);
    });

    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderFeed();
    });

    document.getElementById("categoryChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      state.category = btn.dataset.cat;
      document.querySelectorAll("#categoryChips .chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderFeed();
    });

    document.getElementById("geniusSearchInput").addEventListener("input", (e) => {
      state.geniusSearch = e.target.value;
      renderGenius();
    });

    document.getElementById("geniusCategoryChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      state.geniusCategory = btn.dataset.gcat;
      document.querySelectorAll("#geniusCategoryChips .chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderGenius();
    });

    function toggleNsfw(nextVal) {
      state.nsfwEnabled = nextVal;
      saveState();
      applyNsfwUi();
      renderFeed();
      renderGenius();
      showToast(state.nsfwEnabled ? "🔞 19금 항목 켜짐" : "19금 항목 잠시 숨김");
    }

    document.getElementById("nsfwQuickBtn").addEventListener("click", () => toggleNsfw(!state.nsfwEnabled));
    document.getElementById("nsfwToggle").addEventListener("change", (e) => toggleNsfw(e.target.checked));

    document.getElementById("themeToggle").addEventListener("change", (e) => {
      state.theme = e.target.checked ? "dark" : "light";
      saveState();
      applyTheme();
    });

    document.getElementById("savedReposBtn").addEventListener("click", () => {
      state.savedSubTab = "repos";
      document.getElementById("savedReposBtn").classList.add("active");
      document.getElementById("savedGeniusBtn").classList.remove("active");
      renderSaved();
    });

    document.getElementById("savedGeniusBtn").addEventListener("click", () => {
      state.savedSubTab = "genius";
      document.getElementById("savedGeniusBtn").classList.add("active");
      document.getElementById("savedReposBtn").classList.remove("active");
      renderSaved();
    });

    // 이벤트 위임: 찜하기 / 메모 / 복사
    document.querySelector(".main-content").addEventListener("click", (e) => {
      const saveRepoBtn = e.target.closest(".js-save-repo");
      if (saveRepoBtn) {
        const key = saveRepoBtn.dataset.repo;
        if (state.savedRepos[key]) {
          delete state.savedRepos[key];
          showToast("찜 목록에서 뺐어요");
        } else {
          const item = findRepoByKey(key);
          if (item) {
            state.savedRepos[key] = { ...item, saved_date: state.currentDate || "오늘" };
            showToast("⭐ 내 찜 목록에 저장했어요!");
          }
        }
        saveState();
        renderFeed();
        if (state.activeTab === "Saved") renderSaved();
        return;
      }

      const memoToggle = e.target.closest(".js-toggle-memo");
      if (memoToggle) {
        const card = memoToggle.closest(".tool-card");
        const drawer = card ? card.querySelector(".memo-drawer") : null;
        if (drawer) drawer.classList.toggle("hidden");
        return;
      }

      const memoSave = e.target.closest(".js-save-memo");
      if (memoSave) {
        const key = memoSave.dataset.repo;
        const card = memoSave.closest(".tool-card");
        const textarea = card ? card.querySelector(".memo-input") : null;
        if (textarea) {
          const text = textarea.value.trim();
          if (text) {
            state.memos[key] = text;
            showToast("📝 메모를 저장했어요!");
          } else {
            delete state.memos[key];
            showToast("메모를 비웠어요");
          }
          saveState();
          renderFeed();
          if (state.activeTab === "Saved") renderSaved();
        }
        return;
      }

      const saveGeniusBtn = e.target.closest(".js-save-genius");
      if (saveGeniusBtn) {
        const gid = saveGeniusBtn.dataset.gid;
        if (state.savedGenius[gid]) {
          delete state.savedGenius[gid];
          showToast("관점 찜을 해제했어요");
        } else {
          const found = state.geniusList.find((x) => String(x.id) === gid);
          if (found) {
            state.savedGenius[gid] = found;
            showToast("🧠 천재 관점을 찜했어요!");
          }
        }
        saveState();
        renderGenius();
        if (state.activeTab === "Saved") renderSaved();
        return;
      }

      const copyGeniusBtn = e.target.closest(".js-copy-genius");
      if (copyGeniusBtn) {
        const gid = copyGeniusBtn.dataset.gid;
        const found = state.geniusList.find((x) => String(x.id) === gid);
        if (found && navigator.clipboard) {
          const txt = `[천재관점 #${found.id}] ${found.title}\n- 새 관점: ${found.genius_view}\n- 10살 비유: ${found.kid_analogy}`;
          navigator.clipboard.writeText(txt).then(() => showToast("📋 아이디어를 복사했어요!"));
        }
      }
    });

    // 백업 / 복원
    document.getElementById("exportBtn").addEventListener("click", () => {
      const backup = {
        exported_at: new Date().toISOString(),
        savedRepos: state.savedRepos,
        savedGenius: state.savedGenius,
        memos: state.memos,
        nsfwEnabled: state.nsfwEnabled,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `github-daily10-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("⬇️ 백업 파일을 저장했어요!");
    });

    document.getElementById("importInput").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result));
          state.savedRepos = data.savedRepos || {};
          state.savedGenius = data.savedGenius || {};
          state.memos = data.memos || {};
          if (typeof data.nsfwEnabled === "boolean") state.nsfwEnabled = data.nsfwEnabled;
          saveState();
          applyNsfwUi();
          renderFeed();
          renderGenius();
          renderSaved();
          showToast("⬆️ 백업을 복원했어요!");
        } catch {
          showToast("올바른 백업 파일이 아니에요");
        }
      };
      reader.readAsText(file);
    });
  }

  function registerSW() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  applyTheme();
  applyNsfwUi();
  bindEvents();
  initData();
  registerSW();
})();
