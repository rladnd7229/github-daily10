(() => {
  "use strict";

  const STORAGE_KEYS = {
    savedRepos: "ghd10_saved_repos_v1",
    savedGenius: "ghd10_saved_genius_v1",
    memos: "ghd10_memos_v1",
    nsfw: "ghd10_nsfw_enabled_v1",
    theme: "ghd10_theme_v1",
    chatHistory: "ghd10_chat_history_v1",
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
    toolbox: [],
    toolboxCounts: { total: 0, daily10: 0, uploader_radar: 0, both: 0 },
    chatHistory: loadJson(STORAGE_KEYS.chatHistory, []),
    rubricOpen: false,
    // 19금 스위치 기본값 ON (사용자가 끌 생각 없음 명시)
    nsfwEnabled: loadBool(STORAGE_KEYS.nsfw, true),
    theme: (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEYS.theme) : null) || "dark",
    savedRepos: loadJson(STORAGE_KEYS.savedRepos, {}),
    savedGenius: loadJson(STORAGE_KEYS.savedGenius, {}),
    memos: loadJson(STORAGE_KEYS.memos, {}),
  };

  function loadJson(key, fallback) {
    if (typeof localStorage === "undefined") return fallback;
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function loadBool(key, fallback) {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === "true";
  }

  function saveState() {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEYS.savedRepos, JSON.stringify(state.savedRepos));
    localStorage.setItem(STORAGE_KEYS.savedGenius, JSON.stringify(state.savedGenius));
    localStorage.setItem(STORAGE_KEYS.memos, JSON.stringify(state.memos));
    localStorage.setItem(STORAGE_KEYS.nsfw, String(state.nsfwEnabled));
    localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    localStorage.setItem(STORAGE_KEYS.chatHistory, JSON.stringify(state.chatHistory.slice(-30)));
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

  // =========================================================================
  // 엄격한 3단계 신호등 툴 추천 엔진 (scoreToolsForQuery)
  // =========================================================================
  const ASCII_WORD_RE = /^[a-z0-9][a-z0-9_-]*$/;
  const STOP_TOKENS = new Set([
    "있어", "있나요", "없어", "싶어", "싶어요", "만드는데", "만들고", "만들기", "만들",
    "넣고", "해서", "하는", "하고", "해주", "해줘", "알려줘", "추천", "찾아", "찾아줘",
    "기능", "방법", "어떻게", "무엇", "바로", "지금", "작업", "관련", "사용", "쓰는",
    "좋을", "좋은", "괜찮은", "툴", "도구", "프로그램", "앱", "받기", "있는", "되는",
  ]);
  const KOREAN_SUFFIXES = [
    "만드는데", "는데", "에서", "으로", "하고", "이랑", "랑", "까지", "부터", "처럼",
    "이나", "나", "은", "는", "이", "가", "을", "를", "의", "에", "도", "만",
  ];

  const CHANNEL_NOISE = ["내 유튜브 업로더", "내유튜브업로더", "세상의 설계도", "머니로그"];

  const INTENT_GROUPS = [
    {
      id: "web_ui",
      label: "홈페이지·웹 UI",
      isModifier: false,
      queryTriggers: ["홈페이지", "웹사이트", "웹앱", "웹페이지", "ui", "화면", "프론트엔드", "랜딩", "인터페이스", "컴포넌트", "웹디자인", "웹개발"],
      specificTriggers: ["홈페이지", "웹사이트", "웹앱", "웹페이지", "ui", "화면", "프론트엔드", "랜딩", "인터페이스", "웹디자인", "웹개발"],
      strong: ["웹/ui", "html/ui", "웹개발", "openui", "stitch", "웹앱", "사용자 화면", "랜딩페이지", "웹 빌더", "html/css", "인터페이스", "프론트엔드"],
      medium: ["html", "css", "react", "vue", "프로토타입", "디자인"],
      suggestKw: "openui, react ui builder, landing page",
    },
    {
      id: "chart_diagram",
      label: "도표·차트·HTML 시각화",
      isModifier: false,
      queryTriggers: ["도표", "차트", "그래프", "다이어그램", "인포그래픽", "시각화", "상표", "비교표", "도식", "지도", "html", "svg"],
      specificTriggers: ["도표", "차트", "그래프", "다이어그램", "인포그래픽", "시각화", "상표", "비교표", "도식", "지도", "svg"],
      strong: ["도표/차트", "html/svg", "인포그래픽", "데이터시각화", "데이터 시각화", "도표", "다이어그램", "차트", "d3", "diagram", "chart", "grafana", "superset", "대시보드", "브랜드 맞춤형"],
      medium: ["svg", "시각화", "그래프", "브랜드", "지도", "html"],
      suggestKw: "d3 chart, diagram svg, infographic html",
    },
    {
      id: "workflow_order",
      label: "발주·주문·워크플로우 연동",
      isModifier: true,
      queryTriggers: ["발주", "주문", "워크플로우", "자동화", "자동", "연동", "연결", "트리거", "webhook", "예약", "처리"],
      specificTriggers: ["발주", "주문", "워크플로우", "연동", "트리거", "webhook", "예약"],
      strong: ["workflow", "n8n", "data-flow", "워크플로우", "webhook", "브라우저 자동화", "발주", "주문 관리", "주문 처리", "400+"],
      medium: ["자동화/워크플로우", "integrations", "연동", "mcp", "스케줄", "자동 처리"],
      suggestKw: "n8n workflow automation, order webhook",
    },
    {
      id: "video_shorts",
      label: "유튜브·쇼츠·영상 분석·편집",
      isModifier: false,
      queryTriggers: ["유튜브", "쇼츠", "숏폼", "릴스", "틱톡", "영상", "편집", "컷", "떡상", "조회수", "구조", "훅", "자막", "워터마크", "다운로드"],
      specificTriggers: ["유튜브", "쇼츠", "숏폼", "릴스", "틱톡", "영상", "편집", "떡상", "자막", "워터마크"],
      strong: ["유튜브/쇼츠", "쇼츠자동화", "쇼츠", "숏폼", "viralforge", "autoclip", "hyperframes", "video-explainer", "yt-dlp", "youtube-dl", "떡상", "영상편집", "영상 제작", "영상 자동화", "리프레이밍", "자막"],
      medium: ["유튜브", "youtube", "video", "영상", "릴스", "틱톡", "워터마크"],
      suggestKw: "youtube shorts analyzer, video editor",
    },
    {
      id: "voice_dubbing",
      label: "목소리·더빙·음성·TTS",
      isModifier: false,
      queryTriggers: ["목소리", "더빙", "음성", "성우", "tts", "나레이션", "내레이션", "오디오", "발음", "소리", "받아쓰기", "녹음", "다국어"],
      specificTriggers: ["목소리", "더빙", "음성", "성우", "tts", "나레이션", "내레이션", "오디오", "받아쓰기"],
      strong: ["음성/더빙", "tts/더빙", "voicestudio", "whisper", "tts", "더빙", "dubbing", "성우", "목소리", "오디오북", "다국어 더빙", "나레이션", "내레이션", "받아쓰기", "음성 합성", "음성 제작"],
      medium: ["speech", "voice", "audio", "오디오", "다국어"],
      suggestKw: "local tts dubbing, voice cloning",
    },
    {
      id: "crawl_trend",
      label: "크롤링·트렌드·자료 수집",
      isModifier: false,
      queryTriggers: ["크롤링", "수집", "긁어", "스크래핑", "트렌드", "여론", "리서치", "검색", "조사", "뉴스"],
      specificTriggers: ["크롤링", "수집", "긁어", "스크래핑", "트렌드", "여론", "리서치"],
      strong: ["크롤링/수집", "데이터수집", "firecrawl", "scrapling", "last30days", "agent-reach", "크롤러", "크롤링", "스크래핑", "scraper", "crawler", "트렌드", "여론", "웹 수집"],
      medium: ["리서치", "수집", "검색", "뉴스"],
      suggestKw: "web scraper, trend monitor, firecrawl",
    },
    {
      id: "shopping_price",
      label: "쇼핑몰·최저가·가격 비교",
      isModifier: false,
      queryTriggers: ["쇼핑몰", "최저가", "가격", "상품", "할인", "이커머스", "스마트스토어"],
      specificTriggers: ["쇼핑몰", "최저가", "가격", "상품", "할인", "이커머스", "스마트스토어"],
      strong: ["쇼핑/가격", "쇼핑몰", "최저가", "이커머스", "스마트스토어", "가격 비교", "가격 변동", "price-tracker"],
      medium: ["ecommerce", "shopping", "가격", "할인"],
      suggestKw: "price tracker, ecommerce monitor",
    },
    {
      id: "finance_trading",
      label: "주식·코인·금융·투자",
      isModifier: false,
      queryTriggers: ["돈", "매출", "장사", "주식", "코인", "투자", "트레이딩", "환율", "금융", "시세", "경제"],
      specificTriggers: ["주식", "코인", "투자", "트레이딩", "환율", "금융", "시세", "경제"],
      strong: ["금융/트레이딩", "tradingagents", "openbb", "freqtrade", "트레이딩", "주식", "코인", "금융", "환율", "암호화폐"],
      medium: ["finance", "trading", "투자", "경제", "시세"],
      suggestKw: "trading research, finance data",
    },
    {
      id: "alert_monitor",
      label: "알림·감시·텔레그램·모니터링",
      isModifier: true,
      queryTriggers: ["알림", "알려", "감시", "모니터링", "텔레그램", "카톡", "메신저", "오류", "보안", "경고", "실시간"],
      specificTriggers: ["모니터링", "텔레그램", "오류", "보안"],
      strong: ["모니터링/알림", "인프라 모니터링", "netdata", "opensre", "bughunter", "infisical", "텔레그램", "알림", "모니터링", "감시", "오류 추적"],
      medium: ["보안", "실시간", "트래킹"],
      suggestKw: "telegram alert bot, price monitor",
    },
    {
      id: "ai_agent",
      label: "AI 비서·에이전트·프롬프트",
      isModifier: true,
      queryTriggers: ["ai", "인공지능", "에이전트", "비서", "챗봇", "gpt", "클로드", "프롬프트", "로컬ai", "모델", "스킬"],
      specificTriggers: ["에이전트", "비서", "챗봇", "프롬프트", "로컬ai", "모델", "스킬"],
      strong: ["ai/에이전트", "ai 에이전트", "ai에이전트", "로컬ai", "hermes-agent", "autogpt", "superpowers", "prompts.chat", "openworker", "linger", "minimind", "에이전트", "프롬프트", "비서"],
      medium: ["ai", "llm", "claude", "chatgpt", "agent", "인공지능"],
      suggestKw: "ai agent, local llm assistant",
    },
    {
      id: "docs_office",
      label: "문서·오피스·노션·기획",
      isModifier: false,
      queryTriggers: ["문서", "오피스", "엑셀", "보고서", "노션", "메모", "기획", "정리", "강의", "책", "공부", "pdf"],
      specificTriggers: ["문서", "오피스", "엑셀", "보고서", "노션", "강의", "pdf"],
      strong: ["문서/오피스", "기획/생산성", "문서자동화", "affine", "mroffice", "오피스", "노션", "문서", "엑셀", "보고서", "커리큘럼"],
      medium: ["pdf", "메모", "정리", "기획"],
      suggestKw: "open source office, notion alternative",
    },
    {
      id: "design_3d",
      label: "3D·이미지·게임·19금",
      isModifier: false,
      queryTriggers: ["3d", "모델링", "그림", "이미지", "게임", "캐릭터", "화풍", "썸네일", "성인", "19금", "무검열"],
      specificTriggers: ["3d", "모델링", "그림", "이미지", "게임", "19금", "무검열"],
      strong: ["3d/모델링", "19금/무검열", "forma", "opengame", "open-generative-ai", "3d", "모델링", "게임", "무검열", "nsfw", "이미지 생성"],
      medium: ["그림", "이미지", "썸네일", "19금"],
      suggestKw: "3d modeling ai, image generator",
    },
  ];

  function hasKeyword(text, kw) {
    if (!text || !kw) return false;
    if (ASCII_WORD_RE.test(kw)) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`);
      return re.test(text);
    }
    return text.includes(kw);
  }

  function extractQueryTokens(query) {
    const rawTokens = String(query || "")
      .toLowerCase()
      .split(/[\s,+·/!?.,()[\]{}'"]+/)
      .filter(Boolean);
    const out = [];
    const seen = new Set();
    for (const raw of rawTokens) {
      let tok = raw;
      for (const suf of KOREAN_SUFFIXES) {
        if (tok.length > suf.length + 1 && tok.endsWith(suf)) {
          tok = tok.slice(0, -suf.length);
          break;
        }
      }
      if (tok.length < 2 || STOP_TOKENS.has(tok) || STOP_TOKENS.has(raw)) continue;
      if (!seen.has(tok)) {
        seen.add(tok);
        out.push(tok);
      }
    }
    return out;
  }

  function analyzeQueryIntents(query) {
    const low = String(query || "").toLowerCase().trim();
    const matchedIntents = [];
    for (const g of INTENT_GROUPS) {
      if (g.queryTriggers.some((trig) => hasKeyword(low, trig))) {
        const hasSpecific = (g.specificTriggers || g.queryTriggers).some((trig) => hasKeyword(low, trig));
        matchedIntents.push({ ...g, isGenericOnly: Boolean(g.isModifier && !hasSpecific) });
      }
    }
    // 한글 복합어 내 '표' 단독 체크 ("표 " / " 표" / "표+")는 "목표/발표" 오탐 방지를 위해 토큰 단위로만 허용
    const tokens = extractQueryTokens(query);
    if (!matchedIntents.some((g) => g.id === "chart_diagram") && tokens.includes("표")) {
      const chartGroup = INTENT_GROUPS.find((g) => g.id === "chart_diagram");
      if (chartGroup) matchedIntents.push({ ...chartGroup, isGenericOnly: false });
    }
    return { low, tokens, matchedIntents };
  }

  function stripChannelNoise(text) {
    let out = String(text || "").toLowerCase();
    for (const phrase of CHANNEL_NOISE) {
      out = out.split(phrase).join(" ");
    }
    return out;
  }

  function scoreSingleTool(tool, analysis) {
    const { tokens, matchedIntents } = analysis;
    const hasCustom = tool.has_custom_summary !== false;

    const titleText = stripChannelNoise([tool.title_ko, tool.name, tool.full_name].join(" "));
    const cleanTags = (tool.fit_tags || []).filter((t) => !CHANNEL_NOISE.includes(String(t).toLowerCase()));
    const tierPrimary = stripChannelNoise([
      tool.title_ko,
      tool.name,
      tool.full_name,
      cleanTags.join(" "),
      (tool.topics || []).join(" "),
      tool.raw_description,
    ].join(" "));

    const tierSummary = hasCustom
      ? stripChannelNoise([tool.kid_summary, tool.original_use].join(" "))
      : "";

    const tierSecondary = hasCustom
      ? stripChannelNoise([(tool.use_cases || []).join(" "), (tool.ideas || []).join(" ")].join(" "))
      : "";

    const reasons = [];
    const matchedIntentIds = [];
    const intentStrengths = [];
    let directMatchedCount = 0;
    let specificMatchedCount = 0;
    let titleIntentHits = 0;

    for (const g of matchedIntents) {
      let strength = 0;
      const strongInTitle = g.strong.some((kw) => hasKeyword(titleText, kw));
      const strongInPrimary = g.strong.some((kw) => hasKeyword(tierPrimary, kw));
      const strongInSummary = g.strong.some((kw) => hasKeyword(tierSummary, kw));
      const medInCore = g.medium.some((kw) => hasKeyword(tierPrimary, kw) || hasKeyword(tierSummary, kw));
      const strongInSecondary = g.strong.some((kw) => hasKeyword(tierSecondary, kw));

      if (strongInTitle) {
        strength += 1.0;
        titleIntentHits += 1;
      } else if (strongInPrimary) {
        strength += 0.9;
      } else if (strongInSummary) {
        strength += 0.72;
      }
      if (medInCore) strength += 0.3;
      if (!strongInPrimary && !strongInSummary && strongInSecondary) strength += 0.15;

      const rawClamped = Math.min(1.0, strength);
      const effectiveStrength = g.isGenericOnly && matchedIntents.some((x) => !x.isGenericOnly)
        ? rawClamped * 0.55
        : rawClamped;
      intentStrengths.push(effectiveStrength);
      if (rawClamped >= 0.45) {
        directMatchedCount += 1;
        if (!g.isGenericOnly) {
          specificMatchedCount += 1;
          matchedIntentIds.push(g.id);
        }
        reasons.push(g.label);
      }
    }

    let directTitleHits = 0;
    let directPrimaryHits = 0;
    let directSummaryHits = 0;
    let directSecondaryHits = 0;
    const hitTokens = [];
    for (const tok of tokens) {
      if (hasKeyword(titleText, tok)) {
        directTitleHits += 1;
        directPrimaryHits += 1;
        hitTokens.push(tok);
      } else if (hasKeyword(tierPrimary, tok)) {
        directPrimaryHits += 1;
        hitTokens.push(tok);
      } else if (hasKeyword(tierSummary, tok)) {
        directSummaryHits += 1;
        hitTokens.push(tok);
      } else if (hasKeyword(tierSecondary, tok)) {
        directSecondaryHits += 1;
      }
    }

    const totalCoreHits = directPrimaryHits + directSummaryHits;
    const K = matchedIntents.length;
    const hasSpecificIntent = matchedIntents.some((g) => !g.isGenericOnly);
    const specificIntentCount = matchedIntents.filter((g) => !g.isGenericOnly).length;
    let coreScore = 0;
    let maxStrength = 0;

    if (K > 0) {
      const denom = hasSpecificIntent
        ? matchedIntents.reduce((acc, g) => acc + (g.isGenericOnly ? 0.45 : 1.0), 0)
        : K;
      const weightedSum = intentStrengths.reduce((acc, val, idx) => {
        const w = hasSpecificIntent && matchedIntents[idx].isGenericOnly ? 0.45 : 1.0;
        return acc + val * w;
      }, 0);
      const avgStrength = denom > 0 ? weightedSum / denom : 0;
      maxStrength = Math.max(...intentStrengths);
      const tokenRatio = tokens.length ? totalCoreHits / tokens.length : 0;
      const tokenBonus = Math.min(15, Math.round(tokenRatio * 6 + directTitleHits * 3.5 + (directPrimaryHits - directTitleHits) * 2 + directSummaryHits * 1));
      coreScore = Math.min(60, Math.round(maxStrength * 27 + avgStrength * 18 + tokenBonus));
    } else if (tokens.length > 0) {
      const coreRatio = totalCoreHits / tokens.length;
      const secRatio = (totalCoreHits + directSecondaryHits * 0.3) / tokens.length;
      if (totalCoreHits >= 1 && coreRatio >= 0.35) {
        coreScore = Math.min(56, Math.round(coreRatio * 42 + directPrimaryHits * 6 + secRatio * 6));
      }
    }

    // 엄격 탈락 관문:
    // 1) 핵심 매칭 점수가 낮거나 직접 일치 의도가 없으면 탈락
    // 2) 질문에 핵심 주제 의도가 있는데 일반 수식어('AI/자동/알림')만 걸치고 핵심 주제가 0개면 무조건 탈락!
    if (
      coreScore < 22 ||
      (K > 0 && directMatchedCount === 0 && directPrimaryHits === 0) ||
      (hasSpecificIntent && specificMatchedCount === 0) ||
      (specificIntentCount >= 2 && maxStrength < 0.72 && specificMatchedCount < 2)
    ) {
      return {
        tool,
        score: Math.min(coreScore, 28),
        tier: "rejected",
        reasons: [],
        matchedIntentIds: [],
        hitTokens: [],
      };
    }

    // ② 실전 활용도·검증도 (최대 25점)
    const fitScore = Math.max(1, Math.min(5, Number(tool.fit_score) || 3));
    const fitPts = (fitScore / 5) * 10;
    const stars = Number(tool.stars) || 0;
    const starPts = stars >= 50000 ? 6 : stars >= 10000 ? 5 : stars >= 1000 ? 4 : stars >= 200 ? 3 : 1;
    const howPts = String(tool.how_to_use || "").trim().length > 20 ? 5 : 0;
    const casePts = Array.isArray(tool.use_cases) && tool.use_cases.length > 0 ? 4 : 0;
    const usabilityScore = Math.min(25, Math.round(fitPts + starPts + howPts + casePts));

    // ③ 복합 작업 커버리지 보너스 (최대 15점)
    let coverageScore = 0;
    if (K >= 2) {
      coverageScore = Math.round((directMatchedCount / K) * 15);
      if (titleIntentHits >= 1 && coverageScore < 8) coverageScore = 8;
      else if (directMatchedCount >= 1 && coverageScore < 6) coverageScore = 6;
    } else if (K === 1) {
      coverageScore = maxStrength >= 0.85 && directPrimaryHits >= 1 ? 12 : maxStrength >= 0.5 ? 7 : 0;
    } else if (tokens.length > 0 && directPrimaryHits / tokens.length >= 0.6) {
      coverageScore = 8;
    }

    const total = Math.min(100, Math.round(coreScore + usabilityScore + coverageScore));
    const tier = total >= 70 ? "high" : total >= 40 ? "mid" : "rejected";

    if (hitTokens.length && reasons.length < 3) {
      for (const tok of hitTokens.slice(0, 3)) {
        const label = `키워드 "${tok}" 일치`;
        if (!reasons.includes(label)) reasons.push(label);
      }
    }

    return {
      tool,
      score: total,
      tier,
      reasons,
      matchedIntentIds,
      hitTokens,
    };
  }

  function pickDiverseRecommendations(candidates, queryIntentCount) {
    const highPool = candidates.filter((c) => c.tier === "high").sort((a, b) => b.score - a.score || b.tool.stars - a.tool.stars);
    const midPool = candidates.filter((c) => c.tier === "mid").sort((a, b) => b.score - a.score || b.tool.stars - a.tool.stars);

    const coveredIntents = new Set();
    const pickFromPool = (pool, limit) => {
      const picked = [];
      const usedKeys = new Set();
      for (let slot = 0; slot < limit && picked.length < limit; slot += 1) {
        let best = null;
        let bestRankScore = -1;
        for (const cand of pool) {
          const key = cand.tool.full_name.toLowerCase();
          if (usedKeys.has(key)) continue;
          let bonus = 0;
          if (queryIntentCount >= 2) {
            const newIntents = cand.matchedIntentIds.filter((id) => !coveredIntents.has(id)).length;
            bonus = newIntents * 20;
          }
          const rankScore = cand.score + bonus;
          if (rankScore > bestRankScore) {
            bestRankScore = rankScore;
            best = cand;
          }
        }
        if (!best) break;
        usedKeys.add(best.tool.full_name.toLowerCase());
        for (const id of best.matchedIntentIds) coveredIntents.add(id);
        picked.push(best);
      }
      return picked.sort((a, b) => b.score - a.score || b.tool.stars - a.tool.stars);
    };

    const high = pickFromPool(highPool, 3);
    const mid = pickFromPool(midPool, 2);
    return { high, mid };
  }

  function scoreToolsForQuery(query, tools) {
    const analysis = analyzeQueryIntents(query);
    if (!analysis.low) {
      return { query, intents: [], tokens: [], high: [], mid: [], totalPassed: 0, totalTools: (tools || []).length };
    }
    const candidates = [];
    for (const tool of tools || []) {
      const res = scoreSingleTool(tool, analysis);
      if (res.tier !== "rejected") {
        candidates.push(res);
      }
    }
    const { high, mid } = pickDiverseRecommendations(candidates, analysis.matchedIntents.length);
    return {
      query,
      intents: analysis.matchedIntents.map((g) => ({ id: g.id, label: g.label, suggestKw: g.suggestKw })),
      tokens: analysis.tokens,
      high,
      mid,
      totalPassed: candidates.length,
      totalTools: (tools || []).length,
    };
  }

  function formatSourcesBadges(sources) {
    const arr = Array.isArray(sources) ? sources : [];
    const badges = [];
    if (arr.includes("daily10")) badges.push(`<span class="source-badge">🧭 데일리10</span>`);
    if (arr.includes("uploader_radar")) badges.push(`<span class="source-badge">📺 업로더</span>`);
    return badges.join("");
  }

  function summarizeHowToUse(tool) {
    const raw = String(tool.how_to_use || "").trim();
    if (raw) {
      const lines = raw.split(/\n+/).map((s) => s.trim()).filter(Boolean);
      return lines.slice(0, 2).join(" ");
    }
    if (tool.original_use) return `${tool.original_use} (자세한 설치는 깃허브 원문 안내 참고)`;
    return "깃허브 원문 페이지의 설치·사용 가이드를 참고해 바로 실행할 수 있어요.";
  }

  function renderBotRecCard(rec) {
    const item = rec.tool;
    const key = item.full_name;
    const isSaved = Boolean(state.savedRepos[key]);
    const tierClass = rec.tier === "high" ? "tier-high" : "tier-mid";
    const tierLabel = rec.tier === "high" ? "🟢 강력 추천" : "🟡 보조·조합";
    const reasonTags = (rec.reasons || [])
      .slice(0, 4)
      .map((r) => `<span class="reason-tag">✓ ${esc(r)}</span>`)
      .join("");
    const whyText = item.kid_summary || item.original_use || item.raw_description || "";
    const howText = summarizeHowToUse(item);

    return `
      <div class="bot-rec-card ${tierClass}">
        <div class="bot-rec-top">
          <div class="bot-rec-badges">
            <span class="score-badge">${esc(rec.score)}% 적합</span>
            <span class="tier-pill ${tierClass}">${tierLabel}</span>
            ${formatSourcesBadges(item.sources)}
          </div>
          <span class="stars-badge">⭐ ${esc(fmtStars(item.stars))}</span>
        </div>
        <h3 class="bot-rec-title">${esc(item.title_ko || item.name)}</h3>
        <div class="bot-rec-repo">${esc(item.full_name)} · ${esc(item.category_emoji || "🔧")} ${esc(item.category_label || "도구")}</div>
        ${reasonTags ? `<div class="bot-match-reasons">${reasonTags}</div>` : ""}
        <div class="bot-rec-box">
          <strong>💡 왜 이 작업에 쓰면 좋은가요?</strong>
          <span>${esc(whyText)}</span>
        </div>
        <div class="bot-rec-box how">
          <strong>🛠️ 어떻게 붙이면 되나요?</strong>
          <span>${esc(howText)}</span>
        </div>
        <div class="card-actions two-col">
          <button class="card-btn js-save-repo ${isSaved ? "saved" : ""}" data-repo="${esc(key)}" type="button">
            ${isSaved ? "⭐ 찜완료" : "☆ 찜하기"}
          </button>
          <a class="card-btn" href="${esc(item.html_url)}" target="_blank" rel="noopener noreferrer">
            🔗 깃허브 열기
          </a>
        </div>
      </div>
    `;
  }

  function renderBotHeader() {
    const el = document.getElementById("botToolboxSummary");
    if (!el) return;
    const c = state.toolboxCounts || {};
    const dCount = Number(c.daily10) || 0;
    const uCount = Number(c.uploader_radar) || 0;
    const tCount = Number(c.total) || state.toolbox.length || 0;
    const both = Number(c.both) || 0;
    const overlapNote = both > 0 ? ` <span class="muted">(공통 ${both}개 병합)</span>` : "";
    el.innerHTML = `🧭 데일리10 <strong>${dCount}</strong>개 + 📺 업로더 <strong>${uCount}</strong>개 = 총 <strong>${tCount}</strong>개${overlapNote}`;
  }

  function renderChatHistory() {
    const container = document.getElementById("chatMessages");
    if (!container) return;
    const totalCount = state.toolbox.length;

    if (!state.chatHistory.length) {
      container.innerHTML = `
        <div class="chat-msg bot">
          <div class="chat-bubble">
            <div class="bot-reply-head">🤖 통합 공구함 추천 챗봇 준비 완료!</div>
            <p style="margin:0 0 6px;">현재 공구함에 모인 <strong>${esc(totalCount)}개</strong> 툴 중에서 지금 하려는 작업에 <strong>40점 이상</strong> 딱 맞는 도구만 골라드려요.</p>
            <p style="margin:0;color:var(--text-muted);font-size:13px;">위 예시 질문을 눌러보거나, 아래 입력창에 만들고 싶은 기능을 적어보세요.</p>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = state.chatHistory
      .map((entry) => {
        if (entry.role === "user") {
          return `
            <div class="chat-msg user">
              <div class="chat-bubble">${esc(entry.text)}</div>
            </div>
          `;
        }
        const res = entry.result || {};
        const high = res.high || [];
        const mid = res.mid || [];
        const intents = res.intents || [];
        const intentPills = intents.length
          ? `<div class="bot-intent-pills">${intents.map((i) => `<span class="bot-intent-pill"># ${esc(i.label)}</span>`).join("")}</div>`
          : "";

        if (!high.length && !mid.length) {
          const fallbackHint = (res.tokens || []).length
            ? `이번 질문 키워드(<strong>${esc((res.tokens || []).join(", "))}</strong>)와 관련된 깃허브 프로젝트를 새로 모아두면 다음부터 바로 추천할 수 있어요.`
            : "원하시는 작업 종류(예: 홈페이지, 자동화, 영상 편집, 크롤링, 차트)를 조금만 더 구체적으로 적어주시면 딱 맞는 툴을 찾아드릴게요!";
          return `
            <div class="chat-msg bot">
              <div class="chat-bubble">
                <div class="bot-reply-head">🔍 솔직히 말씀드릴게요</div>
                ${intentPills}
                <div class="bot-empty-advice">
                  현재 공구함(총 <strong>${esc(res.totalTools || totalCount)}</strong>개)에는 이 작업에 <strong>40점 이상</strong>으로 딱 맞는 툴이 아직 없어요.<br/>
                  억지로 아무 툴이나 끼워 넣지 않았습니다.<br/><br/>
                  💡 <strong>추천 검색 키워드:</strong> ${fallbackHint}
                </div>
              </div>
            </div>
          `;
        }

        const highHtml = high.length
          ? `
            <div class="bot-tier-section">
              <div class="bot-tier-heading"><span class="tier-pill tier-high">🟢 70점 이상 · 강력 추천 (${high.length}개)</span></div>
              ${high.map(renderBotRecCard).join("")}
            </div>
          `
          : "";

        const midHtml = mid.length
          ? `
            <div class="bot-tier-section">
              <div class="bot-tier-heading"><span class="tier-pill tier-mid">🟡 40~69점 · 보조·조합 후보 (${mid.length}개)</span></div>
              ${mid.map(renderBotRecCard).join("")}
            </div>
          `
          : "";

        const totalShown = high.length + mid.length;
        const droppedCount = Math.max(0, (res.totalTools || totalCount) - (res.totalPassed || totalShown));
        return `
          <div class="chat-msg bot">
            <div class="chat-bubble">
              <div class="bot-reply-head">🎯 총 ${esc(res.totalTools || totalCount)}개 중 엄격 기준 통과 ${esc(totalShown)}개 추천 <span style="font-weight:500;font-size:12px;color:var(--text-muted);">(40점 미만 ${esc(droppedCount)}개 제외)</span></div>
              ${intentPills}
              ${highHtml}
              ${midHtml}
            </div>
          </div>
        `;
      })
      .join("");
  }

  function handleBotQuery(rawQuery) {
    const query = String(rawQuery || "").trim();
    if (!query) return;
    if (!state.toolbox.length) {
      showToast("공구함 데이터를 불러오는 중이에요");
      return;
    }
    const visibleTools = state.toolbox.filter((t) => state.nsfwEnabled || !t.is_nsfw);
    const result = scoreToolsForQuery(query, visibleTools);
    state.chatHistory.push({ role: "user", text: query, at: Date.now() });
    state.chatHistory.push({ role: "bot", result, at: Date.now() });
    if (state.chatHistory.length > 30) {
      state.chatHistory = state.chatHistory.slice(-30);
    }
    saveState();
    renderChatHistory();

    const chatEl = document.getElementById("chatMessages");
    if (chatEl && chatEl.lastElementChild) {
      chatEl.lastElementChild.scrollIntoView({ behavior: "smooth", block: "end" });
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
    if (tabName === "Chatbot") {
      renderBotHeader();
      renderChatHistory();
    }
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

    try {
      const tbResp = await fetch("./data/toolbox.json", { cache: "no-cache" });
      if (tbResp.ok) {
        const tbData = await tbResp.json();
        state.toolbox = tbData.items || [];
        state.toolboxCounts = tbData.counts || {
          total: state.toolbox.length,
          daily10: 0,
          uploader_radar: 0,
          both: 0,
        };
        renderBotHeader();
        renderChatHistory();
      }
    } catch {
      state.toolbox = [];
    }
  }

  function findRepoByKey(key) {
    if (state.currentData && state.currentData.items) {
      const found = state.currentData.items.find((x) => x.full_name === key);
      if (found) return found;
    }
    const tbFound = state.toolbox.find((x) => x.full_name === key);
    if (tbFound) {
      return {
        ...tbFound,
        genius_ideas: tbFound.genius_ideas || tbFound.ideas || [],
        original_use: tbFound.original_use || tbFound.kid_summary || tbFound.raw_description || "",
      };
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

    document.getElementById("botRubricBtn").addEventListener("click", () => {
      state.rubricOpen = !state.rubricOpen;
      const card = document.getElementById("botRubricCard");
      const btn = document.getElementById("botRubricBtn");
      card.classList.toggle("hidden", !state.rubricOpen);
      btn.classList.toggle("active", state.rubricOpen);
      btn.setAttribute("aria-expanded", String(state.rubricOpen));
    });

    document.getElementById("botClearBtn").addEventListener("click", () => {
      state.chatHistory = [];
      saveState();
      renderChatHistory();
      showToast("🗑️ 대화 기록을 비웠어요");
    });

    document.getElementById("botQuickChips").addEventListener("click", (e) => {
      const chip = e.target.closest(".quick-chip");
      if (!chip) return;
      const q = chip.dataset.query || chip.textContent || "";
      handleBotQuery(q);
    });

    document.getElementById("chatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("chatInput");
      const val = input.value.trim();
      if (!val) return;
      input.value = "";
      handleBotQuery(val);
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
        renderChatHistory();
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

  if (typeof globalThis !== "undefined") {
    globalThis.__ghd10 = { scoreToolsForQuery, analyzeQueryIntents };
  }

  if (typeof document !== "undefined") {
    applyTheme();
    applyNsfwUi();
    bindEvents();
    initData();
    registerSW();
  }
})();
