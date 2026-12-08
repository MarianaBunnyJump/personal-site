/* ============================================================
   mariana.dev — 主逻辑
   ============================================================ */
(function () {
  "use strict";

  /* ============================================================
     ★★★ 部署配置区 —— 以后只需要改这里 ★★★

     1. 应用部署到笔记本后：把对应 url 改成实际访问地址
        （局域网 http://192.168.x.x:端口，或公网域名）
     2. 要隐藏所有「需启动后端」的黄色提示：把下面的
        SHOW_BACKEND_NOTES 改成 false 即可，一次性全部隐藏
     ============================================================ */
  var SHOW_BACKEND_NOTES = false;

  /* ★ 编辑模式口令（防路人误开，纯前端拦截）
     当前口令：Mariana1204 —— 再改口令：让 ZCode 换一个并重新生成这里的哈希 */
  var EDITOR_PASS_HASH = "152cb6c8460a20";
  var EDITOR_AUTH_KEY = "mariana-editor-auth";

  function passHash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  function isEditorAuthed() {
    try { return localStorage.getItem(EDITOR_AUTH_KEY) === "1"; } catch (e) { return false; }
  }

  var EXTERNAL_APPS = [
    {
      id: "sentinel",
      icon: "radar",
      kind: "全栈",
      title: "哨兵站 · AI 资讯监控",
      desc: "39 个数据源定时抓取、AI 相关性判定、WebSocket 实时推送，React 控制台 + 双 Android 客户端。",
      stack: "Node.js · Express · Socket.io · SQLite · React",
      tags: ["AI", "全栈", "监控"],
      url: "https://sentinel.mariana66.xyz",
      enabled: false,
      backend: true,
      run: "sentinel-station 目录 · npm start（端口 8787）"
    },
    {
      id: "ppt",
      icon: "slides",
      kind: "全栈",
      title: "AI PPT 工作台",
      desc: "主题 / 文本 / PDF → AI 大纲 → 并发逐页生成 → 在线编辑，导出原生可编辑 PPTX（含演讲备注）。",
      stack: "FastAPI · LangGraph · React 19 · python-pptx",
      tags: ["AI", "全栈", "办公"],
      url: "https://ppt.mariana66.xyz",
      enabled: false,
      backend: true,
      run: "PPT_Helper 目录 · make dev-api / dev-worker / dev-web（前端 47600）"
    },
    {
      id: "labu",
      icon: "sparkles",
      kind: "全栈",
      title: "AI 修图智能体",
      desc: "一句话 AI 修图：抠图、消除、替换，LangGraph 编排 + SAM / rembg，画布式编辑器。",
      stack: "FastAPI · LangGraph · React · react-konva",
      tags: ["AI", "全栈", "图像"],
      url: "https://labu.mariana66.xyz",
      enabled: false,
      backend: true,
      run: "backend 目录 · uvicorn（端口 7302）+ docker compose 依赖"
    },
    {
      id: "wxlearn",
      icon: "book",
      kind: "全栈",
      title: "AI 闯关学习",
      desc: "想学什么，AI 出题闯关：游戏化答题、AI 复盘报告、错题本与徽章，小程序 + H5 双端。",
      stack: "Taro · React · FastAPI · MySQL",
      tags: ["AI", "全栈", "学习"],
      url: "https://learn.mariana66.xyz",
      enabled: false,
      backend: true,
      run: "server 目录 · uvicorn（端口 8000）+ miniapp 目录起 H5"
    },
    {
      id: "protocol",
      icon: "download",
      kind: "全栈",
      title: "协传 · 视频下载器",
      desc: "yt-dlp 支持 1800+ 平台，抖音无水印，AI 总结 / 思维导图，账号与 VIP 体系。",
      stack: "Vue 3 · FastAPI · yt-dlp · SQLite",
      tags: ["工具", "下载"],
      url: "https://dl.mariana66.xyz",
      enabled: false,
      backend: true,
      run: "backend 目录 · uvicorn（端口 8000，前后端同端口）"
    },
    {
      id: "uselesstools",
      icon: "smile",
      kind: "小程序",
      kindClass: "green",
      title: "趣工局 · 微信小程序",
      desc: "已上线的解压小工具合集：情绪粉碎机、人生倒计时、白噪音、电子木鱼、借口生成器、决策转盘。",
      stack: "Taro 4 · TypeScript · NutUI",
      tags: ["娱乐", "移动端"],
      url: "https://github.com/MarianaBunnyJump/UselessTools",
      backend: false,
      run: ""
    }
  ];

  /* ---------- 用户外链配置 ---------- */
  var USER_LINKS = {
    github: "https://github.com/MarianaBunnyJump",
    csdn: "https://blog.csdn.net/weixin_71572744"
  };

  /* ---------- 站内工具配置 ----------
     每个工具通过 iframe 嵌入独立项目构建产物 */
  var TOOLS = {
    markdown: { title: "Markdown 编辑器",  src: "tools/markdown/index.html", tags: ["效率", "写作"] },
    wheel:    { title: "随机转盘",         src: "tools/wheel/index.html",    tags: ["娱乐", "决策"] },
    pomodoro: { title: "惜时 · 番茄钟",    src: "tools/pomodoro/index.html", tags: ["效率", "专注"] },
    todo:     { title: "待办清单",         src: "tools/todo/index.html",     tags: ["效率", "待办"] }
  };

  /* ============================================================
     ★ 游戏作品数据区 —— 游戏页轮播的内容全部来自这里
     改文案 / 加作品 / 补录屏链接，只需要编辑这个数组：
       · video  : mp4 直链（有值自动变成 <video> 播放窗）
       · poster : 封面图路径（有 video 时生效）
       · links  : [{label, url}] 按钮列表，空数组则不显示按钮
     ============================================================ */
  var GAMES = [
    {
      id: "cpu",
      cover: "CPU",
      coverGrad: "linear-gradient(128deg,#3B78F0,#0A1E3C)",
      tag: "WINDOWS 桌面游戏",
      title: "CPU Racer",
      meta: [".NET 8 · C#", "独立开发", "Box2D 物理", "v1.2.0 已发布"],
      desc: "基于 .NET 8 自研的 2D 竞速游戏：Box2D 物理驱动赛车与碰撞，任务管理器联动、游戏内 Overlay、多语言本地化，已打包发布 Windows 版。",
      stack: "C# · .NET 8 · Box2D · Vortice (DirectX) · SharpGen",
      video: "", poster: "",
      links: []
    },
    {
      id: "vr",
      cover: "VR",
      coverGrad: "linear-gradient(128deg,#6FA8FF,#1443C4)",
      tag: "UNITY · XR",
      title: "Unity VR 交互项目",
      meta: ["Unity · C#", "团队项目 · 程序", "XR Interaction Toolkit", "2024"],
      desc: "使用 Timeline 编排多段交互序列，结合 XR Interaction Toolkit 实现手柄交互，并用 AVPro Video 播放 360° 视频，完成沉浸式 VR 体验流程。",
      stack: "Unity · C# · Timeline · XR Interaction Toolkit · AVPro Video",
      video: "", poster: "",
      links: []
    },
    {
      id: "tcg",
      cover: "TCG",
      coverGrad: "var(--grad-sea)",
      tag: "UNITY · 开发中",
      title: "猫猫卡牌 · TCG 对战",
      meta: ["Unity · GameFrameX", "独立开发", "9 类卡牌体系", "开发中"],
      desc: "Unity 卡牌对战游戏：将 TCG Engine 的核心对战逻辑迁移到 GameFrameX 框架之上，独立规划英雄 / 法术 / 装备 / 秘密等 9 类卡牌体系与整套对战 UI 素材方案。",
      stack: "Unity · C# · GameFrameX · TCG Engine",
      video: "", poster: "",
      links: []
    },
    {
      id: "kitchen",
      cover: "Party",
      coverGrad: "linear-gradient(128deg,#8FBEFF,#2B6DE8)",
      tag: "UNITY DEMO",
      title: "Kitchen Party · 派对烹饪",
      meta: ["Unity · Cinemachine", "Demo · 双人协作", "订单-烹饪-出餐循环", "完整可玩"],
      desc: "派对烹饪玩法 Demo：订单 - 烹饪 - 出餐的完整玩法循环与双人协作机制，配合 Cinemachine 运镜，完整可玩。",
      stack: "Unity · C# · Cinemachine",
      video: "", poster: "",
      links: []
    },
    {
      id: "neon",
      cover: "NEON",
      coverGrad: "linear-gradient(128deg,#3FE8CA,#0A1E3C)",
      tag: "WEB · H5 小游戏",
      title: "霓虹碎灯",
      meta: ["Taro · Canvas 2D", "自研物理引擎", "弹弓发射 · 碎灯", "手机可玩"],
      desc: "复刻超休闲游戏《Hit the Light》的 H5 小游戏：弹弓式后拉发射弹珠，穿透击碎霓虹灯管拼成的图案，12 个预置图案可随意切换，回弹/力度/速度可在设置里实时调。Taro 一套代码同时编译 H5 与微信小程序，游戏引擎与音效（WebAudio 合成）全部自研、零第三方依赖。",
      stack: "TypeScript · Taro 4 · React 18 · Canvas 2D · WebAudio",
      video: "", poster: "",
      webgl: "games/neon/",
      links: []
    }
  ];

  /* ---------- 描边图标库（viewBox 24 · 统一笔画） ---------- */
  var ICONS = {
    radar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6.3-6.3"/></svg>',
    slides: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4M8 21h8"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6 4.6 1.9-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/></svg>',
    smile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/></svg>'
  };

  function icon(name) {
    return ICONS[name] || ICONS.radar;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ============================================================
     用户数据层：卡片覆盖配置 / 自定义应用（localStorage 持久化）
     覆盖配置让「编辑模式」改的名称、描述、链接不用动代码；
     自定义应用让任何链接都能临时挂进工具箱，无需重新发版。
     ============================================================ */
  var OVERRIDES_KEY = "mariana-card-overrides";
  var CUSTOM_KEY = "mariana-custom-apps";
  var cardOverrides = loadStore(OVERRIDES_KEY, {});
  var customApps = loadStore(CUSTOM_KEY, []);

  function loadStore(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v && typeof v === "object" ? v : fallback;
    } catch (e) { return fallback; }
  }

  function saveStore(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function getOverride(id) { return cardOverrides[id] || null; }

  /* 应用覆盖后的展示数据（不改动原配置对象） */
  function eff(app) {
    var o = cardOverrides[app.id];
    if (!o) return app;
    var out = {};
    for (var k in app) out[k] = app[k];
    if (o.title) out.title = o.title;
    if (o.desc) out.desc = o.desc;
    if (o.url) out.url = o.url;
    return out;
  }

  function toolTitle(name) {
    var o = getOverride(name);
    return (o && o.title) || TOOLS[name].title;
  }

  function normUrl(v, fallback) {
    v = (v || "").trim();
    if (!v) return fallback || "";
    if (!/^https?:\/\//i.test(v)) v = "https://" + v;
    return v;
  }

  /* ---------- 全局 Toast ---------- */
  var toastEl = null;
  var toastTimer = null;

  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }

  /* ============================================================
     ★ 开发手记数据区 —— 文章列表
     写好的 .md 放 notes/ 目录，在这里加一行即可上线：
     { id, title, date, tags, file }
     ============================================================ */
  var NOTES = [
    { id: "hello",     title: "欢迎来到我的开发手记", date: "2026-10-24", tags: ["开始"], file: "posts/hello.md" },
    { id: "site-arch", title: "本站技术架构速览",     date: "2026-10-24", tags: ["架构", "部署"], file: "posts/site-arch.md" }
  ];

  var overlay = document.getElementById("toolOverlay");
  var overlayBody = document.getElementById("toolWindowBody");
  var overlayTitle = document.getElementById("toolWindowTitle");
  var currentTool = null;

  /* ============================================================
     外观设置（皮肤：深海 / 暗夜 / 浅色 · 主题色 · 背景网格）
     存储：localStorage["mariana-site-settings"]
     ============================================================ */
  var SETTINGS_KEY = "mariana-site-settings";
  var ACCENTS = ["sea", "teal", "blue", "violet", "rose", "amber", "green"];
  var DEFAULT_SETTINGS = { theme: "ocean", accent: "sea", noGrid: false, editMode: false, toolView: "grid", cat: true };
  var settings = loadSettings();

  function loadSettings() {
    var base = {};
    for (var k in DEFAULT_SETTINGS) base[k] = DEFAULT_SETTINGS[k];
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && typeof saved === "object") {
          if (saved.theme === "ocean" || saved.theme === "dark" || saved.theme === "light") base.theme = saved.theme;
          if (ACCENTS.indexOf(saved.accent) !== -1) base.accent = saved.accent;
          base.noGrid = saved.noGrid === true;
          base.editMode = saved.editMode === true;
          base.toolView = saved.toolView === "list" ? "list" : "grid";
          base.cat = saved.cat !== false;
        }
      }
    } catch (e) {}
    return base;
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
  }

  function applySettings() {
    var root = document.documentElement;
    root.setAttribute("data-theme", settings.theme);
    root.setAttribute("data-accent", settings.accent);
    root.classList.toggle("no-grid", settings.noGrid);

    document.querySelectorAll("[data-set-theme]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-set-theme") === settings.theme);
    });
    document.querySelectorAll("[data-set-accent]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-set-accent") === settings.accent);
    });
    var gs = document.getElementById("gridSwitch");
    if (gs) {
      gs.setAttribute("aria-checked", settings.noGrid ? "false" : "true");
    }
    var es = document.getElementById("editSwitch");
    if (es) {
      es.setAttribute("aria-checked", settings.editMode ? "true" : "false");
    }
    var cs2 = document.getElementById("catSwitch");
    if (cs2) {
      cs2.setAttribute("aria-checked", settings.cat ? "true" : "false");
      if (typeof catSetEnabled === "function") catSetEnabled(settings.cat);
    }
    document.body.classList.toggle("edit-mode", settings.editMode === true);
    document.body.classList.toggle("tools-list-view", settings.toolView === "list");
  }

  var settingsPop = document.getElementById("settingsPop");
  var settingsBtn = document.getElementById("navSettings");

  function toggleSettings(open) {
    var willOpen = typeof open === "boolean" ? open : settingsPop.hidden;
    settingsPop.hidden = !willOpen;
    settingsBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    settingsBtn.classList.toggle("active", willOpen);
  }

  if (settingsBtn && settingsPop) {
    settingsBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleSettings();
    });
    document.addEventListener("click", function (e) {
      if (!settingsPop.hidden &&
          !e.target.closest("#settingsPop") &&
          !e.target.closest("#navSettings")) {
        toggleSettings(false);
      }
    });

    document.querySelectorAll("[data-set-theme]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        settings.theme = btn.getAttribute("data-set-theme");
        saveSettings();
        applySettings();
      });
    });
    document.querySelectorAll("[data-set-accent]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        settings.accent = btn.getAttribute("data-set-accent");
        saveSettings();
        applySettings();
      });
    });
    document.getElementById("gridSwitch").addEventListener("click", function () {
      settings.noGrid = !settings.noGrid;
      saveSettings();
      applySettings();
    });
    document.getElementById("editSwitch").addEventListener("click", function () {
      if (!settings.editMode && !isEditorAuthed()) { openPassModal(); return; }
      settings.editMode = !settings.editMode;
      saveSettings();
      applySettings();
      setTextEditing(settings.editMode);
      showToast(settings.editMode ? "编辑模式已开启：点任意文字即可修改（含标题/正文），失焦自动保存" : "编辑模式已关闭");
    });
    document.getElementById("settingsReset").addEventListener("click", function () {
      settings = {};
      for (var k in DEFAULT_SETTINGS) settings[k] = DEFAULT_SETTINGS[k];
      saveSettings();
      applySettings();
    });
    document.getElementById("catSwitch").addEventListener("click", function () {
      settings.cat = !settings.cat;
      saveSettings();
      applySettings();
      showToast(settings.cat ? "小猫回来了 🐱" : "小猫去睡了（设置里随时叫回来）");
    });
  }

  applySettings();

  /* ============================================================
     路由与导航（History API · 路径式 URL，SEO 友好）
     /  /games  /tools  /about   旧 hash 地址自动兼容
     ============================================================ */
  var PAGES = ["home", "games", "tools", "notes", "about"];
  var PAGE_PATHS = { home: "/", games: "/games", tools: "/tools", notes: "/notes", about: "/about" };
  var PATH_PAGES = { "/": "home", "/games": "games", "/tools": "tools", "/notes": "notes", "/about": "about" };
  var PAGE_TITLES = {
    home: "Mariana · 游戏开发 × 全栈作品集",
    games: "游戏作品 · Mariana",
    tools: "日常工具 · Mariana",
    notes: "开发手记 · Mariana",
    about: "关于我 · Mariana"
  };
  var PAGE_DESCRIPTIONS = {
    home: "Mariana 的个人网站 —— Unity / VR / 桌面游戏作品，与 10+ 独立开发的全栈工具，全部真实可体验。",
    games: "游戏作品集：Unity VR 交互项目、CPU Racer 桌面竞速、猫猫卡牌 TCG 对战与 Kitchen Party 派对烹饪。",
    tools: "日常工具箱：4 个点开即用的站内工具（Markdown 编辑器 / 随机转盘 / 番茄钟 / 待办清单）与 6 个独立部署的全栈应用。",
    notes: "开发手记：踩坑记录、技术笔记与学习心得，markdown 原文部署，站内直接阅读。",
    about: "关于 Mariana：游戏开发 × 全栈，技能栈、项目经历与联系方式，正在寻找游戏开发 / 全栈方向的机会。"
  };
  /* 旧地址兼容：#works -> #games */
  var LEGACY_PAGES = { works: "games" };
  var pendingTool = null;
  var IS_FILE = location.protocol === "file:";

  /* ---------- 导航滑动高亮块 ----------
     白色 pill 绝对定位在 #navLinks 内，切换页面时平滑滑动到当前项 */
  var navLinksBox = document.getElementById("navLinks");
  var navInd = document.getElementById("navInd");

  function slideTo(el) {
    if (!navInd || !el) return;
    navInd.style.width = el.offsetWidth + "px";
    navInd.style.transform = "translateX(" + el.offsetLeft + "px)";
  }

  function moveNavInd(page) {
    if (!navInd || !navLinksBox) return;
    var target = navLinksBox.querySelector('.nav-link[data-page="' + page + '"]');
    if (!target) return;
    slideTo(target);
  }

  /* 字体加载 / 窗口缩放 / 标签页重新可见都会改变或冻结布局，
     高亮块需要在回到可见状态时重新对位 */
  window.addEventListener("resize", function () { moveNavInd(getPage()); });
  window.addEventListener("load", function () { moveNavInd(getPage()); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) moveNavInd(getPage());
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { moveNavInd(getPage()); });
  }

  function getPage() {
    var path = location.pathname.replace(/\/+$/, "") || "/";
    if (PATH_PAGES[path]) return PATH_PAGES[path];
    var hash = location.hash.replace("#", "");
    if (LEGACY_PAGES[hash]) return LEGACY_PAGES[hash];
    return PAGES.indexOf(hash) !== -1 ? hash : "home";
  }

  /* 页内跳转：优先 pushState；file:// 下退回 hash */
  function navigate(page) {
    var path = PAGE_PATHS[page] || "/";
    var done = false;
    if (!IS_FILE && window.history && history.pushState) {
      try { history.pushState({}, "", path); done = true; } catch (e) {}
    }
    if (!done) {
      location.hash = "#" + page;
    }
    goPage(page);
  }

  function goPage(page) {
    PAGES.forEach(function (p) {
      var el = document.getElementById("page-" + p);
      if (el) el.classList.toggle("active", p === page);
    });
    document.querySelectorAll(".nav-link").forEach(function (a) {
      var isActive = a.dataset.page === page;
      a.classList.toggle("active", isActive);
      if (isActive) {
        a.setAttribute("aria-current", "page");
      } else {
        a.removeAttribute("aria-current");
      }
    });
    document.querySelectorAll(".bn-item").forEach(function (a) {
      a.classList.toggle("active", a.dataset.page === page);
    });
    if (PAGE_TITLES[page]) document.title = PAGE_TITLES[page];
    if (PAGE_DESCRIPTIONS[page]) {
      var metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute("content", PAGE_DESCRIPTIONS[page]);
    }
    moveNavInd(page);
    document.getElementById("navLinks").classList.remove("open");
    document.getElementById("navBurger").setAttribute("aria-expanded", "false");
    window.scrollTo(0, 0);
    closeTool();
    if (page === "tools" && pendingTool) {
      var t = pendingTool;
      pendingTool = null;
      setTimeout(function () { openTool(t); }, 30);
    }
  }

  /* 拦截页内导航链接（data-nav），走 History API */
  document.addEventListener("click", function (e) {
    var nav = e.target.closest("[data-nav]");
    if (!nav) return;
    var href = nav.getAttribute("href") || "";
    var page = PATH_PAGES[href.replace(/\/+$/, "") || "/"];
    if (!page) return;
    e.preventDefault();
    navigate(page);
  });

  /* 跨文档页签（如「个人PM」是独立页面，不能走 SPA 路由）：
     点击后先让高亮块滑到位再跳转，保证所有页签手感一致。
     规范：新增跨文档页签不要在 #navLinks 里加 data-nav。 */
  var navLeaving = false;
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest(".nav-link") : null;
    if (!a || a.dataset.page) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var href = a.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#") return;
    if (href === location.pathname) return;
    e.preventDefault();
    if (navLeaving) return;
    navLeaving = true;
    document.querySelectorAll(".nav-link").forEach(function (x) {
      var on = x === a;
      x.classList.toggle("active", on);
      if (on) x.setAttribute("aria-current", "page");
      else x.removeAttribute("aria-current");
    });
    slideTo(a);
    setTimeout(function () { location.href = href; }, 340);
  });

  /* 浏览器前进/后退（也覆盖旧的 #hash 变化）：
     工具打开时返回 = 关闭工具并停留在当前页 */
  window.addEventListener("popstate", function () {
    if (currentTool) closeTool(true);
    goPage(getPage());
  });

  /* 统一处理「点击工具卡片打开工作区」；
     .tool-ext 是「新窗口打开」按钮，交给浏览器默认行为 */
  document.addEventListener("click", function (e) {
    if (e.target.closest(".tool-ext") || e.target.closest(".tool-edit") ||
        e.target.closest(".tool-pin") || e.target.closest(".tool-copy")) return;
    var card = e.target.closest("[data-open-tool]");
    if (!card) return;
    e.preventDefault();
    openTool(card.getAttribute("data-open-tool"));
  });

  /* 外链应用卡片：部署中拦截 + 记录最近使用 */
  document.addEventListener("click", function (e) {
    var card = e.target.closest("#extToolsGrid .tool-card[data-id]");
    if (!card || card.classList.contains("tool-add-card")) return;
    if (e.target.closest(".tool-pin") || e.target.closest(".tool-copy") || e.target.closest(".tool-edit")) return;
    if (card.classList.contains("wip")) {
      e.preventDefault();
      showToast("这个应用还在部署中，上线后这里直接可以玩 🚧");
      return;
    }
    recordRecent(card.getAttribute("data-id"), card.getAttribute("data-kind"));
  });

  /* div 卡片的键盘可达性（Enter / 空格） */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var card = e.target.closest ? e.target.closest('[data-open-tool][role="button"]') : null;
    if (!card) return;
    e.preventDefault();
    openTool(card.getAttribute("data-open-tool"));
  });

  /* 移动端菜单 */
  var burger = document.getElementById("navBurger");
  burger.addEventListener("click", function () {
    var links = document.getElementById("navLinks");
    var open = links.classList.toggle("open");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });

  /* ============================================================
     工具工作区（iframe 嵌入）
     打开时 pushState 占一条历史：浏览器/手势返回 = 关闭工具
     而不是退出整站（移动端高频诉求）
     ============================================================ */
  var popSuppress = false;

  function openTool(name) {
    if (!TOOLS[name]) return;
    recordRecent(name, "tool");
    var wasOpen = !!currentTool;
    currentTool = name;
    overlayTitle.textContent = toolTitle(name);
    overlayBody.innerHTML = "";
    var frame = document.createElement("iframe");
    frame.className = "tool-frame";
    frame.src = TOOLS[name].src;
    frame.title = toolTitle(name);
    frame.setAttribute("allow", "clipboard-write");
    overlayBody.appendChild(frame);
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    if (!IS_FILE && window.history && history.pushState) {
      try {
        if (wasOpen) {
          history.replaceState({ tool: name }, "");
        } else {
          history.pushState({ tool: name }, "");
        }
      } catch (e) {}
    }
  }

  function closeTool(fromPop) {
    if (!currentTool) return;
    currentTool = null;
    overlayBody.innerHTML = "";
    overlay.hidden = true;
    document.body.style.overflow = "";
    /* 非返回键触发的关闭：把占用的历史条目弹掉，避免「返回一次没反应」 */
    if (!fromPop && !IS_FILE && window.history && history.back &&
        history.state && history.state.tool) {
      popSuppress = true;
      history.back();
    }
  }

  document.getElementById("toolBack").addEventListener("click", function () { closeTool(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (helpOv && !helpOv.hidden) { toggleHelp(false); return; }
    if (typeof cmdk !== "undefined" && cmdk && !cmdk.hidden) { cmdkClose(); return; }
    if (typeof editModal !== "undefined" && editModal && !editModal.hidden) { closeEdit(); return; }
    if (settingsPop && !settingsPop.hidden) { toggleSettings(false); return; }
    if (!overlay.hidden) closeTool();
  });

  /* ============================================================
     全栈应用卡片渲染（数据来自顶部 EXTERNAL_APPS + 用户自定义）
     每张卡带 data-id / data-tags / data-text，供搜索与标签筛选
     ============================================================ */
  function findApp(id) {
    for (var i = 0; i < EXTERNAL_APPS.length; i++) {
      if (EXTERNAL_APPS[i].id === id) return EXTERNAL_APPS[i];
    }
    return null;
  }

  function findCustom(id) {
    for (var i = 0; i < customApps.length; i++) {
      if (customApps[i].id === id) return customApps[i];
    }
    return null;
  }

  function cardMeta(app, kind) {
    var tags = app.tags || (kind === "custom" ? ["自定义"] : []);
    return {
      id: app.id,
      kind: kind,
      tags: tags.join("|"),
      text: (app.title + " " + app.desc + " " + (app.stack || "") + " " + tags.join(" ")).toLowerCase()
    };
  }

  function buildExtCard(app, kind) {
    var m = cardMeta(app, kind);
    var kindCls = app.kindClass ? " " + app.kindClass : "";
    var wip = app.enabled === false;
    var note = "";
    if (app.backend && SHOW_BACKEND_NOTES) {
      note = '<div class="tool-backend-note"><b>⚠ 需启动后端</b>' + esc(app.run) + "</div>";
    }
    return (
      '<a class="tool-card' + (wip ? " wip" : "") + '" href="' + (wip ? "#" : esc(app.url)) + '"' +
        (wip ? "" : ' target="_blank" rel="noopener"') +
        ' data-id="' + esc(m.id) + '" data-kind="' + kind + '"' +
        ' data-tags="' + esc(m.tags) + '" data-text="' + esc(m.text) + '">' +
        '<div class="tool-top">' +
          '<div class="tool-ic">' + icon(app.icon) + "</div>" +
          '<span class="tool-kind' + kindCls + '">' + esc(app.kind || (kind === "custom" ? "自定义" : "应用")) + "</span>" +
        "</div>" +
        (wip ? '<span class="tool-wip-badge">🚧 部署中</span>' : "") +
        "<h3>" + esc(app.title) + "</h3>" +
        '<p class="tool-desc">' + esc(app.desc) + "</p>" +
        '<span class="tool-stack">' + esc(app.stack) + "</span>" +
        note +
        (wip ? '<span class="tool-go tool-go-wip">部署完成即开放 · 敬请期待</span>'
             : '<span class="tool-go">打开应用 <span class="ar">→</span></span>') +
        '<button class="tool-pin" type="button" aria-label="置顶">☆</button>' +
        '<button class="tool-copy" type="button" aria-label="复制链接">⧉</button>' +
        '<button class="tool-edit" type="button" title="编辑卡片" aria-label="编辑卡片">✎</button>' +
      "</a>"
    );
  }

  function renderExternalTools() {
    var grid = document.getElementById("extToolsGrid");
    if (!grid) return;
    var html = orderedApps().map(function (entry) {
      return buildExtCard(entry.data, entry.type);
    }).join("");
    html += '<div class="tool-card tool-add-card" role="button" tabindex="0">' +
              '<span class="tool-add-plus">+</span> 添加自定义应用' +
            "</div>";
    grid.innerHTML = html;
    grid.querySelectorAll(".tool-add-card").forEach(function (el) {
      el.addEventListener("click", function () { openEdit(null, "custom"); });
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openEdit(null, "custom"); }
      });
    });
    grid.querySelectorAll(".tool-card[data-id]").forEach(function (card) {
      var on = isPinned(card.getAttribute("data-id"));
      var btn = card.querySelector(".tool-pin");
      if (btn) {
        btn.classList.toggle("on", on);
        btn.textContent = on ? "★" : "☆";
      }
    });
    buildTagChips();
    applyToolFilter();
  }

  /* ---------- 站内工具静态卡片：补数据属性 + 编辑按钮 + 应用覆盖 ---------- */
  function prepSiteToolCards() {
    document.querySelectorAll("[data-open-tool]").forEach(function (card) {
      var id = card.getAttribute("data-open-tool");
      if (!TOOLS[id]) return;
      card.setAttribute("data-id", id);
      card.setAttribute("data-kind", "tool");
      card.setAttribute("data-tags", (TOOLS[id].tags || []).join("|"));
      card.insertAdjacentHTML("beforeend",
        '<button class="tool-pin" type="button" aria-label="置顶">☆</button>' +
        '<button class="tool-edit" type="button" title="编辑卡片" aria-label="编辑卡片">✎</button>');
    });
    applySiteToolOverrides();
  }

  function applySiteToolOverrides() {
    document.querySelectorAll("[data-open-tool]").forEach(function (card) {
      var id = card.getAttribute("data-open-tool");
      if (!TOOLS[id]) return;
      var o = getOverride(id);
      var h = card.querySelector("h3");
      var p = card.querySelector("p");
      if (o && o.title && h) h.textContent = o.title;
      if (o && o.desc && p) p.textContent = o.desc;
      if (h && p) {
        card.setAttribute("data-text",
          (h.textContent + " " + p.textContent + " " + (TOOLS[id].tags || []).join(" ")).toLowerCase());
      }
    });
  }

  /* ---------- 搜索 + 标签筛选（两组卡片共用） ---------- */
  var toolSearchState = { q: "", tags: [] };

  function buildTagChips() {
    var box = document.getElementById("toolTags");
    if (!box) return;
    var tags = [];
    var seen = {};
    function add(t) { if (t && !seen[t]) { seen[t] = 1; tags.push(t); } }
    Object.keys(TOOLS).forEach(function (k) { (TOOLS[k].tags || []).forEach(add); });
    EXTERNAL_APPS.forEach(function (a) { (a.tags || []).forEach(add); });
    customApps.forEach(function (a) { (a.tags || []).forEach(add); });

    box.innerHTML = "";
    var chips = [{ label: "全部", isAll: true }].concat(tags.map(function (t) { return { label: t, isAll: false }; }));
    chips.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tag-chip" + (c.isAll
        ? (toolSearchState.tags.length === 0 ? " active" : "")
        : (toolSearchState.tags.indexOf(c.label) !== -1 ? " active" : ""));
      b.textContent = c.label;
      b.addEventListener("click", function () {
        if (c.isAll) {
          toolSearchState.tags = [];
        } else {
          var i = toolSearchState.tags.indexOf(c.label);
          if (i === -1) toolSearchState.tags.push(c.label);
          else toolSearchState.tags.splice(i, 1);
        }
        buildTagChips();
        applyToolFilter();
      });
      box.appendChild(b);
    });
  }

  function applyToolFilter() {
    var q = toolSearchState.q.trim().toLowerCase();
    var sel = toolSearchState.tags;
    var anyVisible = false;
    document.querySelectorAll("#siteToolsGrid .tool-card, #extToolsGrid .tool-card").forEach(function (card) {
      if (card.classList.contains("tool-add-card")) return;
      var okQ = !q || (card.getAttribute("data-text") || "").indexOf(q) !== -1;
      var cardTags = (card.getAttribute("data-tags") || "").split("|").filter(Boolean);
      var okT = !sel.length || sel.some(function (t) { return cardTags.indexOf(t) !== -1; });
      var show = okQ && okT;
      card.style.display = show ? "" : "none";
      if (show) anyVisible = true;
    });
    var empty = document.getElementById("toolsEmpty");
    if (empty) empty.hidden = anyVisible;
  }

  function initToolsToolbar() {
    var input = document.getElementById("toolSearch");
    if (input) {
      input.addEventListener("input", function () {
        toolSearchState.q = input.value;
        applyToolFilter();
      });
    }
    /* 视图切换（卡片 / 列表） */
    var gridBtn = document.getElementById("viewGrid");
    var listBtn = document.getElementById("viewList");
    function syncViewBtns() {
      if (gridBtn) gridBtn.classList.toggle("active", settings.toolView !== "list");
      if (listBtn) listBtn.classList.toggle("active", settings.toolView === "list");
    }
    if (gridBtn) gridBtn.addEventListener("click", function () {
      settings.toolView = "grid"; saveSettings(); applySettings(); syncViewBtns();
    });
    if (listBtn) listBtn.addEventListener("click", function () {
      settings.toolView = "list"; saveSettings(); applySettings(); syncViewBtns();
    });
    syncViewBtns();
  }

  /* ============================================================
     置顶收藏 / 最近使用（localStorage 持久化）
     ============================================================ */
  var PIN_KEY = "mariana-pinned-tools";
  var RECENT_KEY = "mariana-recent-tools";
  var pinned = loadStore(PIN_KEY, []);
  var recent = loadStore(RECENT_KEY, []);

  function isPinned(id) { return pinned.indexOf(id) !== -1; }

  function togglePin(id) {
    var i = pinned.indexOf(id);
    if (i === -1) { pinned.unshift(id); showToast("已置顶「" + toolTitle(id) + "」"); }
    else { pinned.splice(i, 1); showToast("已取消置顶"); }
    saveStore(PIN_KEY, pinned);
    applyPinOrder();
    renderRecent();
  }

  /* 置顶的卡片排到两组网格最前面（站内卡片 DOM 重排，应用卡片重渲染排序） */
  function applyPinOrder() {
    var site = document.getElementById("siteToolsGrid");
    if (site) {
      pinned.slice().reverse().forEach(function (id) {
        var card = site.querySelector('[data-id="' + id + '"]');
        if (card) site.insertBefore(card, site.firstChild);
      });
      site.querySelectorAll(".tool-card").forEach(function (card) {
        var btn = card.querySelector(".tool-pin");
        if (btn) {
          var on = isPinned(card.getAttribute("data-id"));
          btn.classList.toggle("on", on);
          btn.textContent = on ? "★" : "☆";
          btn.setAttribute("aria-label", on ? "取消置顶" : "置顶");
        }
      });
    }
    var keep = currentExtOrder;
    currentExtOrder = null;
    renderExternalTools();
    currentExtOrder = keep;
  }

  /* ext 网格渲染顺序：置顶在前（不改变原配置数组） */
  var currentExtOrder = null;
  function orderedApps() {
    var list = EXTERNAL_APPS.map(function (raw) { return { type: "app", data: eff(raw) }; })
      .concat(customApps.map(function (a) { return { type: "custom", data: a }; }));
    list.sort(function (a, b) {
      var pa = isPinned(a.data.id) ? 0 : 1, pb = isPinned(b.data.id) ? 0 : 1;
      return pa - pb;
    });
    return list;
  }

  function recordRecent(id, kind) {
    recent = recent.filter(function (r) { return r.id !== id; });
    recent.unshift({ id: id, kind: kind, ts: Date.now() });
    if (recent.length > 6) recent.length = 6;
    saveStore(RECENT_KEY, recent);
    renderRecent();
  }

  function renderRecent() {
    var box = document.getElementById("toolsRecent");
    if (!box) return;
    box.innerHTML = "";
    if (!recent.length) { box.hidden = true; return; }
    recent.forEach(function (r) {
      var name, isTool = r.kind === "tool";
      if (isTool) name = toolTitle(r.id);
      else {
        var base = r.kind === "custom" ? findCustom(r.id) : findApp(r.id);
        if (!base) return;
        name = base.title;
      }
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "recent-chip";
      chip.textContent = name;
      chip.addEventListener("click", function () {
        if (isTool) openTool(r.id);
        else {
          var b = r.kind === "custom" ? findCustom(r.id) : findApp(r.id);
          if (b) window.open(b.url, "_blank", "noopener");
        }
      });
      box.appendChild(chip);
    });
    var label = document.createElement("span");
    label.className = "recent-label";
    label.textContent = "最近 ↓";
    box.insertBefore(label, box.firstChild);
    box.hidden = false;
  }

  /* 卡片上的 ★ / ⧉ 按钮（事件委托） */
  document.addEventListener("click", function (e) {
    var pin = e.target.closest(".tool-pin");
    if (pin) {
      e.preventDefault(); e.stopPropagation();
      var card = pin.closest(".tool-card");
      if (card) togglePin(card.getAttribute("data-id") || card.getAttribute("data-open-tool"));
      return;
    }
    var copy = e.target.closest(".tool-copy");
    if (copy) {
      e.preventDefault(); e.stopPropagation();
      var c = copy.closest(".tool-card");
      var href = c && c.getAttribute("href");
      if (href && navigator.clipboard) {
        navigator.clipboard.writeText(href).then(function () { showToast("链接已复制：" + href); });
      }
    }
  });

  /* ============================================================
     游戏作品页 · 轮播（缩略图滚动槽 + 大媒体窗 + 左右切换）
     数据来自顶部 GAMES 配置区
     ============================================================ */
  var gIndex = 0;

  function renderGames() {
    var strip = document.getElementById("gStrip");
    if (!strip) return;
    strip.innerHTML = GAMES.map(function (g, i) {
      return '<button type="button" class="g-thumb" data-gi="' + i + '" role="tab"' +
        ' style="--cover:' + g.coverGrad + '">' + esc(g.cover) + "</button>";
    }).join("");
    strip.querySelectorAll(".g-thumb").forEach(function (btn) {
      btn.addEventListener("click", function () { selectGame(parseInt(btn.getAttribute("data-gi"), 10)); });
    });
    var prev = document.getElementById("gPrev");
    var next = document.getElementById("gNext");
    if (prev) prev.addEventListener("click", function () { selectGame(gIndex - 1); });
    if (next) next.addEventListener("click", function () { selectGame(gIndex + 1); });
    selectGame(0);
  }

  function selectGame(i) {
    if (!GAMES.length) return;
    gIndex = (i + GAMES.length) % GAMES.length;
    var g = GAMES[gIndex];

    var strip = document.getElementById("gStrip");
    strip.querySelectorAll(".g-thumb").forEach(function (btn, j) {
      var on = j === gIndex;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    var thumb = strip.children[gIndex];
    if (thumb && thumb.scrollIntoView) thumb.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });

    var count = document.getElementById("gCount");
    if (count) count.textContent = ("0" + (gIndex + 1)).slice(-2) + " / " + ("0" + GAMES.length).slice(-2);

    var media = document.getElementById("gMedia");
    var inner;
    if (g.video) {
      inner = '<video class="g-video" controls playsinline preload="metadata" poster="' + esc(g.poster || "") + '"><source src="' + esc(g.video) + '" type="video/mp4" /></video>';
    } else if (g.webgl) {
      inner = '<iframe class="g-iframe" src="' + esc(g.webgl) + '" title="' + esc(g.title) + '" allow="fullscreen; gamepad; autoplay" loading="lazy"></iframe>' +
        '<a class="g-open" href="' + esc(g.webgl) + '" target="_blank" rel="noopener">↗ 新窗口全屏玩</a>';
    } else {
      inner = '<div class="g-placeholder" style="--cover:' + g.coverGrad + '">' +
        '<span class="g-placeholder-word">' + esc(g.cover) + "</span>" +
        '<span class="g-placeholder-hint">🎮 填 webgl 直接玩 · 填 video 放录屏</span>' +
        "</div>";
    }
    media.innerHTML = '<div class="g-media-inner">' + inner + "</div>";
    media.classList.remove("swap");
    void media.offsetWidth;
    media.classList.add("swap");

    var info = document.getElementById("gInfo");
    info.innerHTML =
      '<div class="g-info-tag">' + esc(g.tag) + "</div>" +
      "<h3>" + esc(g.title) + "</h3>" +
      '<div class="g-meta">' + g.meta.map(function (m) {
        return "<span>" + esc(m) + "</span>";
      }).join("") + "</div>" +
      "<p>" + esc(g.desc) + "</p>" +
      '<span class="work-meta">' + esc(g.stack) + "</span>" +
      (g.links && g.links.length
        ? '<div class="g-links">' + g.links.map(function (l) {
            return '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(l.url) + '">' + esc(l.label) + "</a>";
          }).join("") + "</div>"
        : "");
  }

  /* 游戏页激活时 ←→ 切换作品（输入框聚焦时不抢键） */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    var pageEl = document.getElementById("page-games");
    if (!pageEl || !pageEl.classList.contains("active")) return;
    if (overlay && !overlay.hidden) return;
    if (e.target.closest && e.target.closest("input,textarea,select,[contenteditable]")) return;
    selectGame(gIndex + (e.key === "ArrowRight" ? 1 : -1));
  });

  /* ============================================================
     全局快捷键：1-4 切页 · ? 帮助 · 底部导航 · 页面过渡
     ============================================================ */
  var helpOv = document.getElementById("helpOv");

  function toggleHelp(open) {
    if (!helpOv) return;
    helpOv.hidden = typeof open === "boolean" ? !open : !helpOv.hidden;
  }
  var helpBtn = document.getElementById("helpBtn");
  if (helpBtn) helpBtn.addEventListener("click", function () { toggleHelp(); });
  if (helpOv) helpOv.addEventListener("click", function (e) { if (e.target === helpOv) toggleHelp(false); });

  document.addEventListener("keydown", function (e) {
    var typing = e.target.closest && e.target.closest("input,textarea,select,[contenteditable]");
    if (e.key === "?" && !typing) { e.preventDefault(); toggleHelp(); return; }
    if ((e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") && !typing &&
        !(overlay && !overlay.hidden) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      navigate(PAGES[parseInt(e.key, 10) - 1]);
    }
  });

  /* 页面切换过渡（View Transition API，渐进增强；减弱动效用户自动跳过） */
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function transitionTo(page) {
    if (document.startViewTransition && !REDUCED) {
      document.startViewTransition(function () { goPage(page); });
    } else {
      goPage(page);
    }
  }

  /* 彩蛋：页脚摸鱼计数器（点击 +1，纯本地，自我解压） */
  function initFishCounter() {
    var el = document.getElementById("fishCount");
    if (!el) return;
    var n = loadStore("mariana-fish-count", 0);
    var span = el.querySelector("b");
    function paint() { if (span) span.textContent = n; }
    paint();
    el.addEventListener("click", function () {
      n += 1;
      saveStore("mariana-fish-count", n);
      paint();
      showToast(n % 10 === 0 ? "摸鱼 " + n + " 次，注意补水 🐟💦" : "摸鱼 +1，当前 " + n + " 次 🐟");
    });
  }

  /* 首页优选作品里的外链卡片：填 url + 提示备注 */
  function applyExternalLinks() {
    document.querySelectorAll("[data-ext-link]").forEach(function (el) {
      var app = findApp(el.getAttribute("data-ext-link"));
      if (app && app.enabled !== false) el.setAttribute("href", app.url);
    });
    document.querySelectorAll("[data-ext-note]").forEach(function (el) {
      var app = findApp(el.getAttribute("data-ext-note"));
      if (app && app.backend && SHOW_BACKEND_NOTES) {
        el.textContent = "⚠ 需启动后端 · " + app.run;
        el.hidden = false;
      }
    });
  }

  /* ============================================================
     外链卡片配置（GitHub / CSDN）
     ============================================================ */
  function applyLinks() {
    var github = USER_LINKS.github;
    var csdn = USER_LINKS.csdn;
    var pairs = [
      [github, ["linkGithubCard", "linkGithubCard2"]],
      [csdn, ["linkCsdnCard", "linkCsdnCard2"]]
    ];
    pairs.forEach(function (pair) {
      var url = pair[0];
      var ids = pair[1];
      ids.forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (url) {
          el.setAttribute("href", url);
        } else {
          el.style.display = "none";
        }
      });
    });
  }

  /* ============================================================
     编辑模式弹窗：改卡片名称 / 描述 / 链接，增删自定义应用
     ============================================================ */
  var editModal = document.getElementById("editModal");
  var editName = document.getElementById("editName");
  var editDesc = document.getElementById("editDesc");
  var editUrl = document.getElementById("editUrl");
  var editUrlField = document.getElementById("editUrlField");
  var editingId = null;    /* null = 新建自定义应用 */
  var editingKind = null;  /* "tool" | "app" | "custom" */

  function openEdit(id, kind) {
    if (!editModal) return;
    editingId = id;
    editingKind = kind;
    var data = { title: "", desc: "", url: "" };

    if (id === null) {
      data = { title: "", desc: "", url: "" };
    } else if (kind === "tool") {
      var o = getOverride(id);
      var card = document.querySelector('[data-open-tool="' + id + '"]');
      var baseP = card ? card.querySelector("p") : null;
      data.title = (o && o.title) || TOOLS[id].title;
      data.desc = (o && o.desc) || (baseP ? baseP.textContent : "");
    } else {
      var base = kind === "custom" ? findCustom(id) : findApp(id);
      if (!base) return;
      var ov = getOverride(id);
      data.title = (ov && ov.title) || base.title;
      data.desc = (ov && ov.desc) || base.desc;
      data.url = (ov && ov.url) || base.url;
    }

    document.getElementById("editModalTitle").textContent =
      id === null ? "添加自定义应用" : "编辑卡片";
    editName.value = data.title;
    editDesc.value = data.desc;
    editUrl.value = data.url;
    editUrlField.hidden = kind === "tool";           /* 站内工具没有可改的外链 */
    document.getElementById("editDelete").hidden = kind !== "custom" || id === null;
    document.getElementById("editReset").hidden = id === null || kind === "custom";
    editModal.hidden = false;
    editName.focus();
  }

  function closeEdit() {
    if (!editModal) return;
    editModal.hidden = true;
    editingId = null;
    editingKind = null;
  }

  function saveEdit() {
    var title = editName.value.trim();
    var desc = editDesc.value.trim();
    if (!title) { showToast("名称不能为空"); return; }

    if (editingId === null) {
      var url = normUrl(editUrl.value, "");
      if (!url) { showToast("请填写链接地址"); return; }
      customApps.push({
        id: "custom-" + Date.now(),
        icon: "smile",
        kind: "自定义",
        kindClass: "green",
        title: title,
        desc: desc || "自定义应用",
        stack: "",
        tags: ["自定义"],
        url: url,
        backend: false
      });
      saveStore(CUSTOM_KEY, customApps);
      renderExternalTools();
      showToast("已添加「" + title + "」");
    } else if (editingKind === "custom") {
      var app = findCustom(editingId);
      if (app) {
        app.title = title;
        app.desc = desc;
        app.url = normUrl(editUrl.value, app.url);
      }
      saveStore(CUSTOM_KEY, customApps);
      renderExternalTools();
      showToast("已保存");
    } else {
      var ov = cardOverrides[editingId] || {};
      ov.title = title;
      ov.desc = desc;
      if (editingKind === "app" && editUrl.value.trim()) ov.url = normUrl(editUrl.value, "");
      cardOverrides[editingId] = ov;
      saveStore(OVERRIDES_KEY, cardOverrides);
      applySiteToolOverrides();
      renderExternalTools();
      showToast("已保存，刷新后依然生效");
    }
    closeEdit();
  }

  function resetEdit() {
    if (!editingId) return;
    delete cardOverrides[editingId];
    saveStore(OVERRIDES_KEY, cardOverrides);
    applySiteToolOverrides();
    renderExternalTools();
    closeEdit();
    showToast("已还原为默认内容");
  }

  function deleteEdit() {
    if (editingKind !== "custom" || !editingId) return;
    customApps = customApps.filter(function (a) { return a.id !== editingId; });
    saveStore(CUSTOM_KEY, customApps);
    renderExternalTools();
    closeEdit();
    showToast("已删除自定义应用");
  }

  /* 编辑按钮（事件委托，覆盖动态渲染的卡片） */
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".tool-edit");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var card = btn.closest(".tool-card");
    if (!card) return;
    var id = card.getAttribute("data-id") || card.getAttribute("data-open-tool");
    var kind = card.getAttribute("data-kind") || "tool";
    if (id) openEdit(id, kind);
  });

  function initEditModal() {
    if (!editModal) return;
    document.getElementById("editSave").addEventListener("click", saveEdit);
    document.getElementById("editReset").addEventListener("click", resetEdit);
    document.getElementById("editDelete").addEventListener("click", deleteEdit);
    document.getElementById("editCancel").addEventListener("click", closeEdit);
    editModal.addEventListener("click", function (e) {
      if (e.target === editModal) closeEdit();
    });
  }

  /* ============================================================
     Ctrl+K 快速导航命令面板
     索引：页面 / 站内工具 / 全栈应用与自定义 / 常用设置动作
     ============================================================ */
  var cmdk = document.getElementById("cmdk");
  var cmdkInput = document.getElementById("cmdkInput");
  var cmdkList = document.getElementById("cmdkList");
  var cmdkItems = [];
  var cmdkActive = 0;
  var PAGE_NAMES = { home: "首页", games: "游戏作品", tools: "日常工具", notes: "开发手记", about: "关于" };

  function buildCmdkIndex() {
    var items = [];
    PAGES.forEach(function (p) {
      items.push({
        label: PAGE_NAMES[p],
        hint: "页面",
        run: function () { if (getPage() === p) goPage(p); else navigate(p); }
      });
    });
    Object.keys(TOOLS).forEach(function (id) {
      items.push({
        label: toolTitle(id),
        hint: "站内工具",
        kw: TOOLS[id].tags ? TOOLS[id].tags.join(" ") : "",
        run: function () { openTool(id); }
      });
    });
    EXTERNAL_APPS.forEach(function (raw) {
      if (raw.enabled === false) return;
      var app = eff(raw);
      items.push({
        label: app.title,
        hint: "应用",
        kw: app.desc + " " + (app.tags || []).join(" "),
        run: function () { window.open(app.url, "_blank", "noopener"); }
      });
    });
    customApps.forEach(function (app) {
      items.push({
        label: app.title,
        hint: "自定义",
        kw: app.desc || "",
        run: function () { window.open(app.url, "_blank", "noopener"); }
      });
    });
    ["ocean", "dark", "light"].forEach(function (t) {
      var names = { ocean: "深海皮肤", dark: "暗夜皮肤", light: "浅色皮肤" };
      items.push({
        label: "切换到" + names[t],
        hint: "设置",
        run: function () {
          settings.theme = t;
          saveSettings();
          applySettings();
          showToast("已切换到" + names[t]);
        }
      });
    });
    items.push({
      label: "打开外观设置",
      hint: "设置",
      run: function () { toggleSettings(true); }
    });
    return items;
  }

  function cmdkOpen() {
    if (!cmdk) return;
    cmdk.hidden = false;
    cmdkInput.value = "";
    cmdkRender("");
    setTimeout(function () { cmdkInput.focus(); }, 0);
  }

  function cmdkClose() {
    if (cmdk) cmdk.hidden = true;
  }

  function cmdkRender(q) {
    q = q.trim().toLowerCase();
    var all = buildCmdkIndex();
    cmdkItems = all.filter(function (it) {
      if (!q) return true;
      return ((it.label + " " + (it.kw || "") + " " + it.hint).toLowerCase().indexOf(q) !== -1);
    }).slice(0, 9);
    cmdkActive = 0;
    cmdkList.innerHTML = "";
    if (!cmdkItems.length) {
      var li = document.createElement("li");
      li.className = "cmdk-empty";
      li.textContent = "没有匹配项";
      cmdkList.appendChild(li);
      return;
    }
    cmdkItems.forEach(function (it, i) {
      var li = document.createElement("li");
      li.setAttribute("role", "option");
      if (i === cmdkActive) li.classList.add("active");
      var label = document.createElement("span");
      label.textContent = it.label;
      var hint = document.createElement("span");
      hint.className = "cmdk-hint";
      hint.textContent = it.hint;
      li.appendChild(label);
      li.appendChild(hint);
      li.addEventListener("mouseenter", function () { cmdkSetActive(i); });
      li.addEventListener("click", function () { cmdkRun(i); });
      cmdkList.appendChild(li);
    });
  }

  function cmdkSetActive(i) {
    cmdkActive = i;
    cmdkList.querySelectorAll("li").forEach(function (li, j) {
      li.classList.toggle("active", j === i);
    });
  }

  function cmdkRun(i) {
    var it = cmdkItems[i];
    cmdkClose();
    if (it) it.run();
  }

  function initCmdk() {
    if (!cmdk) return;
    cmdkInput.addEventListener("input", function () { cmdkRender(cmdkInput.value); });
    cmdkInput.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (cmdkItems.length) cmdkSetActive((cmdkActive + 1) % cmdkItems.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (cmdkItems.length) cmdkSetActive((cmdkActive - 1 + cmdkItems.length) % cmdkItems.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        cmdkRun(cmdkActive);
      }
    });
    cmdk.addEventListener("click", function (e) {
      if (e.target === cmdk) cmdkClose();
    });
    var btn = document.getElementById("navSearch");
    if (btn) btn.addEventListener("click", cmdkOpen);
  }

  /* Ctrl/Cmd + K 唤起命令面板 */
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      if (cmdk && !cmdk.hidden) cmdkClose();
      else cmdkOpen();
    }
  });

  /* ============================================================
     滚动揭示
     ============================================================ */
  function observeReveal() {
    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll(".rv").forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    document.querySelectorAll(".rv").forEach(function (el) { io.observe(el); });
  }

  /* ============================================================
     编辑模式 · 口令验证（路人打不开，本人验证后全站可编辑）
     ============================================================ */
  var passModal = document.getElementById("passModal");
  var passInput = document.getElementById("passInput");

  function openPassModal() {
    if (!passModal) { settings.editMode = true; saveSettings(); applySettings(); setTextEditing(true); return; }
    passInput.value = "";
    passModal.hidden = false;
    setTimeout(function () { passInput.focus(); }, 0);
  }

  function closePassModal() { if (passModal) passModal.hidden = true; }

  function tryPass() {
    if (passHash(passInput.value) === EDITOR_PASS_HASH) {
      try { localStorage.setItem(EDITOR_AUTH_KEY, "1"); } catch (e) {}
      closePassModal();
      settings.editMode = true;
      saveSettings();
      applySettings();
      setTextEditing(true);
      showToast("身份验证通过 ✓ 编辑模式已开启：点任意文字即可修改");
    } else {
      passInput.value = "";
      passInput.focus();
      showToast("口令不对哦，再想想？");
    }
  }

  function initPassModal() {
    if (!passModal) return;
    document.getElementById("passOk").addEventListener("click", tryPass);
    document.getElementById("passCancel").addEventListener("click", closePassModal);
    passModal.addEventListener("click", function (e) { if (e.target === passModal) closePassModal(); });
    passInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") tryPass();
    });
  }

  /* ============================================================
     全站文字编辑：编辑模式下所有静态文字可点选修改，本地持久化
     （卡片文字走卡片自己的 ✎；这里管的是标题/正文/标签等静态文案）
     ============================================================ */
  var TEXT_KEY = "mariana-text-overrides";
  var textOverrides = loadStore(TEXT_KEY, {});
  var EDIT_DYNAMIC = "#extToolsGrid, #gInfo, #gShow, #toolsRecent, .tool-card, #cmdk, #notesList, #notesView";

  /* 混合内容（如首页大标题：文字 + <br> + 渐变 span）里的裸文字
     运行时包一层 span.edit-inline，使其成为可独立编辑的叶子，
     编辑时不破坏换行/渐变结构 */
  function prepMixedWraps(sec) {
    sec.querySelectorAll("h1,h2,h3,p,li,blockquote").forEach(function (el) {
      if (el.closest(EDIT_DYNAMIC)) return;
      Array.prototype.slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.textContent.trim().length > 1) {
          var s = document.createElement("span");
          s.className = "edit-inline";
          el.replaceChild(s, n);
          s.appendChild(n);
        }
      });
    });
  }

  function textLeaves() {
    var out = [];
    PAGES.forEach(function (p) {
      var sec = document.getElementById("page-" + p);
      if (!sec) return;
      prepMixedWraps(sec);
      var els = sec.querySelectorAll("*");
      var counters = {};
      els.forEach(function (el) {
        if (el.children.length > 0) return;                    /* 只编辑纯文本叶子 */
        if (!el.textContent.trim()) return;
        if (el.closest(EDIT_DYNAMIC)) return;
        if (el.closest("svg")) return;
        var tag = el.tagName;
        if (tag === "BR" || tag === "SCRIPT" || tag === "STYLE" || tag === "IFRAME") return;
        counters[tag] = (counters[tag] || 0) + 1;
        el.setAttribute("data-edit-key", p + ":" + tag + ":" + counters[tag]);
        out.push(el);
      });
    });
    return out;
  }

  function applyTextOverrides() {
    textLeaves().forEach(function (el) {
      var k = el.getAttribute("data-edit-key");
      if (k && typeof textOverrides[k] === "string" && textOverrides[k] !== el.textContent) {
        el.textContent = textOverrides[k];
      }
    });
  }

  function setTextEditing(on) {
    textLeaves().forEach(function (el) {
      el.setAttribute("contenteditable", on ? "true" : "false");
      el.classList.toggle("edit-text", on);
    });
  }

  /* 输入即存（去抖），路人即使开了控制台也只改自己浏览器 */
  var textSaveTimer = null;
  document.addEventListener("input", function (e) {
    var el = e.target.closest && e.target.closest("[data-edit-key][contenteditable='true']");
    if (!el) return;
    clearTimeout(textSaveTimer);
    textSaveTimer = setTimeout(function () {
      textOverrides[el.getAttribute("data-edit-key")] = el.textContent;
      saveStore(TEXT_KEY, textOverrides);
    }, 400);
  });

  /* 每次进站编辑模式一律默认关闭（正常浏览体验）；
     已验证设备点设置里的开关即可开启，无需再输口令 */
  function resetEditMode() {
    if (settings.editMode) {
      settings.editMode = false;
      saveSettings();
    }
    applySettings();
  }

  /* ============================================================
     开发手记：列表 + 站内 markdown 阅读
     ============================================================ */
  function mdToHtml(src) {
    function escMd(s) {
      return s.replace(/[&<>"]/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
      });
    }
    var codes = [];
    src = src.replace(/```([\s\S]*?)```/g, function (_, code) {
      codes.push('<pre><code>' + escMd(code.replace(/^\n|\n$/g, "")) + "</code></pre>");
      return "\u0000CODE" + (codes.length - 1) + "\u0000";
    });
    src = escMd(src);
    src = src
      .replace(/^### (.*)$/gm, "<h3>$1</h3>")
      .replace(/^## (.*)$/gm, "<h2>$1</h2>")
      .replace(/^# (.*)$/gm, "<h2>$1</h2>")
      .replace(/^&gt; ?(.*)$/gm, "<blockquote>$1</blockquote>")
      .replace(/^---$/gm, "<hr />")
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/\*([^*]+)\*/g, "<i>$1</i>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/^- (.*)$/gm, "<li>$1</li>");
    src = src.replace(/(<li>[\s\S]*?<\/li>)(?![\s\S]*?<li>)/, function (m) { return "<ul>" + m + "</ul>"; });
    /* 段落：把零散行包进 <p> */
    src = src.split(/\n{2,}/).map(function (block) {
      var t = block.trim();
      if (!t) return "";
      if (/^<(h2|h3|blockquote|hr|ul|pre|\u0000)/.test(t)) return t;
      return "<p>" + t.replace(/\n/g, "<br />") + "</p>";
    }).join("\n");
    src = src.replace(/\u0000CODE(\d+)\u0000/g, function (_, i) { return codes[i]; });
    return src;
  }

  function renderNotes() {
    var list = document.getElementById("notesList");
    if (!list) return;
    list.innerHTML = NOTES.map(function (n, i) {
      return '<article class="note-card" role="button" tabindex="0" data-note="' + i + '">' +
        '<div class="note-date">' + esc(n.date) + " · " + n.tags.map(esc).join(" / ") + "</div>" +
        "<h3>" + esc(n.title) + "</h3>" +
        '<span class="note-go">阅读全文 →</span>' +
        "</article>";
    }).join("");
    list.querySelectorAll("[data-note]").forEach(function (card) {
      var open = function () { openNote(parseInt(card.getAttribute("data-note"), 10)); };
      card.addEventListener("click", open);
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
    });
  }

  function openNote(i) {
    var n = NOTES[i];
    if (!n) return;
    var view = document.getElementById("notesView");
    var body = document.getElementById("notesBody");
    view.hidden = false;
    document.getElementById("notesList").hidden = true;
    body.innerHTML = '<p class="md-loading">正在加载…</p>';
    fetch(n.file).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (md) {
      body.innerHTML = mdToHtml(md);
      document.getElementById("notesViewTitle").textContent = n.title;
      document.getElementById("notesViewMeta").textContent = n.date + " · " + n.tags.join(" / ");
    }).catch(function () {
      body.innerHTML = '<p class="md-loading">😢 文章加载失败（' + esc(n.file) + "），稍后再试试</p>";
    });
  }

  function closeNote() {
    document.getElementById("notesView").hidden = true;
    document.getElementById("notesList").hidden = false;
  }

  function initNotes() {
    var back = document.getElementById("notesBack");
    if (back) back.addEventListener("click", closeNote);
    renderNotes();
  }

  /* ============================================================
     🐱 网页宠物猫：固定在视口底部蹦跳，可抚摸养好感
     ============================================================ */
  var CAT_KEY = "mariana-cat";
  var catState = loadStore(CAT_KEY, { love: 0, pets: 0 });
  var catEl = null;
  var catBubbleTimer = null;
  var catHopTimer = null;
  var CAT_MOODS = [
    { min: 0,   face: "🐣", name: "初次见面" },
    { min: 10,  face: "🐱", name: "眼熟" },
    { min: 30,  face: "😸", name: "熟悉" },
    { min: 80,  face: "😻", name: "挚友" },
    { min: 200, face: "👑", name: "猫王认证" }
  ];

  function catMood() {
    var m = CAT_MOODS[0];
    CAT_MOODS.forEach(function (x) { if (catState.love >= x.min) m = x; });
    return m;
  }

  function catSay(text) {
    var b = catEl && catEl.querySelector(".cat-bubble");
    if (!b) return;
    b.textContent = text;
    b.classList.add("show");
    clearTimeout(catBubbleTimer);
    catBubbleTimer = setTimeout(function () { b.classList.remove("show"); }, 2000);
  }

  function catHop() {
    if (!catEl || !settings.cat) return;
    catEl.classList.remove("jumping");
    void catEl.offsetWidth;
    catEl.classList.add("jumping");
    var vw = window.innerWidth;
    var margin = 24;
    var newX = margin + Math.random() * Math.max(120, vw - 150 - margin);
    var cur = parseFloat(catEl.style.left || "40");
    var inner = catEl.querySelector(".cat-body");
    if (inner) inner.classList.toggle("flip", newX < cur);
    catEl.style.left = newX + "px";
    if (Math.random() < 0.35) {
      setTimeout(function () {
        catSay(["喵？", "喵~", "喵呜！", "…咕噜咕噜"][Math.floor(Math.random() * 4)]);
      }, 620);
    }
    catHopTimer = setTimeout(catHop, 3800 + Math.random() * 5000);
  }

  function spawnHearts(x, y) {
    for (var i = 0; i < 3; i++) {
      (function (i) {
        var h = document.createElement("span");
        h.className = "cat-heart";
        h.textContent = "♥";
        h.style.left = x + (Math.random() * 34 - 17) + "px";
        h.style.top = y + "px";
        document.body.appendChild(h);
        setTimeout(function () { h.remove(); }, 1300 + i * 160);
      })(i);
    }
  }

  function petCat(e) {
    e.stopPropagation();
    var before = catMood();
    catState.love += 1;
    catState.pets += 1;
    saveStore(CAT_KEY, catState);
    var r = catEl.getBoundingClientRect();
    spawnHearts(r.left + r.width / 2 - 8, r.top - 6);
    catEl.classList.remove("happy");
    void catEl.offsetWidth;
    catEl.classList.add("happy");
    var after = catMood();
    if (after !== before) {
      catSay(after.face + " 好感升级 →「" + after.name + "」！");
      showToast("小猫对你的好感升级了：" + after.face + " " + after.name);
    } else {
      catSay(["咕噜咕噜~", "喵呜♡", "再摸摸！", "呼噜呼噜…"][Math.floor(Math.random() * 4)]);
    }
    var badge = catEl.querySelector(".cat-love");
    if (badge) badge.textContent = catMood().face + " " + catState.love;
  }

  function initCat() {
    catEl = document.getElementById("catPet");
    if (!catEl) return;
    catEl.addEventListener("click", petCat);
    catEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); petCat(e); }
    });
    catEl.setAttribute("tabindex", "0");
    catEl.setAttribute("role", "button");
    catEl.setAttribute("aria-label", "摸摸小猫");
    var badge = catEl.querySelector(".cat-love");
    if (badge) badge.textContent = catMood().face + " " + catState.love;
    if (settings.cat) catHop();
  }

  function catSetEnabled(on) {
    if (!catEl) return;
    catEl.style.display = on ? "" : "none";
    clearTimeout(catHopTimer);
    if (on) catHop();
    else catEl.classList.remove("jumping");
  }

  /* ============================================================
     初始化
     ============================================================ */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
  prepSiteToolCards();
  renderExternalTools();
  applyExternalLinks();
  applyLinks();
  initToolsToolbar();
  initEditModal();
  initCmdk();
  initPassModal();
  applyTextOverrides();
  resetEditMode();
  initNotes();
  initCat();
  renderGames();
  renderRecent();
  applyPinOrder();
  initFishCounter();
  goPage(getPage());
  /* 先强制一次重排：让高亮块的初始位置在「还没有过渡」时就生效，
     否则同一帧内「定位 + 开启过渡」会被当成一次位移变化，每次加载都从首页滑过来 */
  if (navInd) void navInd.offsetWidth;
  if (navLinksBox) navLinksBox.classList.add("ready");
  observeReveal();

  /* ============================================================
     PWA：Service Worker 注册（https 或 localhost 下生效）
     ============================================================ */
  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" ||
       location.hostname === "localhost" ||
       location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
