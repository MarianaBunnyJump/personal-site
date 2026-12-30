/* ============================================================
   个人 PM · 云端同步层
   在 app.html 主脚本之后加载。
   - 启动：先拉云端状态；云端为空则把本机数据推上去（首次迁移）
   - 保存：拦截全局 save()，防抖 700ms 推送到 /api/pm/state
   - 冲突：服务端版本不一致时提示，不静默覆盖
   - 轮询：每 90 秒检查一次，另一台设备改过就自动载入
   ============================================================ */
(function () {
  "use strict";

  var API = "/api/pm";
  var LOCAL_KEY = "mypm.v2";
  var POLL_MS = 90000;

  var ver = 0;
  var timer = null;
  var applying = false;
  var conflict = false;
  var lastEdit = 0;
  var booted = false;

  var originalSave = window.save;

  if (typeof originalSave !== "function") return;

  /* ---------- 小 UI：同步状态 + 冲突条 ---------- */
  var chip = document.createElement("div");
  chip.id = "pmSyncChip";
  chip.style.cssText =
    "position:fixed;right:14px;bottom:12px;z-index:70;font:11px/1.5 -apple-system,'PingFang SC',sans-serif;" +
    "color:#8b8b83;background:rgba(255,255,255,.86);border:1px solid rgba(0,0,0,.08);border-radius:999px;" +
    "padding:4px 10px;opacity:0;transition:opacity .25s;pointer-events:none;backdrop-filter:blur(6px)";
  document.body.appendChild(chip);

  var chipTimer = null;
  function setStatus(text, hold) {
    chip.textContent = text;
    chip.style.opacity = "1";
    clearTimeout(chipTimer);
    chipTimer = setTimeout(function () {
      chip.style.opacity = "0";
    }, hold || 1800);
  }

  var bar = document.createElement("div");
  bar.id = "pmSyncBar";
  bar.style.cssText =
    "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:80;display:none;" +
    "align-items:center;gap:10px;font:12.5px/1.4 -apple-system,'PingFang SC',sans-serif;" +
    "background:#1f1f22;color:#f3f3ee;border-radius:10px;padding:9px 12px;box-shadow:0 10px 30px rgba(0,0,0,.25)";
  document.body.appendChild(bar);

  function showBar(text, actions) {
    bar.innerHTML = "";
    var span = document.createElement("span");
    span.textContent = text;
    bar.appendChild(span);
    (actions || []).forEach(function (a) {
      var b = document.createElement("button");
      b.textContent = a.label;
      b.style.cssText =
        "border:1px solid rgba(255,255,255,.28);background:none;color:inherit;border-radius:6px;" +
        "padding:3px 9px;font:inherit;cursor:pointer";
      b.onclick = a.fn;
      bar.appendChild(b);
    });
    bar.style.display = "flex";
  }
  function hideBar() {
    bar.style.display = "none";
  }

  /* ---------- 请求 ---------- */
  function req(path, opts) {
    opts = opts || {};
    opts.credentials = "same-origin";
    opts.cache = "no-store";
    return fetch(API + path, opts);
  }

  function unauth() {
    try { parent.postMessage({ type: "pm:unauth" }, location.origin); } catch (e) {}
    try {
      if (window.top !== window.self) {
        window.top.location.href = "/pm/?expired=1";
        return;
      }
    } catch (e) {}
    location.replace("/pm/?expired=1");
  }

  function rerender() {
    try {
      renderWall();
      renderBin();
      renderCalendar();
      if (ui && ui.view === "detail" && byId(ui.id)) renderDetail();
      else if (ui && ui.view === "detail") switchView("wall");
    } catch (e) {}
  }

  function applyState(state, version) {
    if (!state || typeof state !== "object") return;
    if (!Array.isArray(state.inbox)) state.inbox = [];   /* 旧云端状态没有待归类待办，兜底为空 */
    applying = true;
    S = state;
    if (typeof window.normInbox === "function") { try { window.normInbox(); } catch (e) {} }
    ver = version;
    try { originalSave(); } catch (e) {}
    applying = false;
    rerender();
  }

  /* ---------- 推送 ---------- */
  function push() {
    if (conflict) return;
    clearTimeout(timer);
    timer = null;

    var body = JSON.stringify({ version: ver, state: S });
    req("/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: body
    })
      .then(function (res) {
        if (res.status === 401) return unauth();
        if (res.status === 409) {
          conflict = true;
          setStatus("云端有更新", 4000);
          showBar("另一台设备已更新数据，为免覆盖，请选择：", [
            { label: "载入云端", fn: loadRemote },
            { label: "用本机覆盖", fn: forcePush }
          ]);
          return null;
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (d) {
        if (!d) return;
        if (typeof d.version === "number") ver = d.version;
        setStatus("已同步");
      })
      .catch(function () {
        setStatus("未同步 · 本地已存", 3000);
      });
  }

  function schedulePush() {
    if (applying) return;
    lastEdit = Date.now();
    clearTimeout(timer);
    timer = setTimeout(push, 700);
  }

  function loadRemote() {
    return req("/state")
      .then(function (res) {
        if (res.status === 401) return unauth();
        return res.json();
      })
      .then(function (d) {
        if (!d || !d.state) return;
        conflict = false;
        hideBar();
        applyState(d.state, d.version);
        setStatus("已载入云端");
      })
      .catch(function () {
        setStatus("载入失败", 3000);
      });
  }

  function forcePush() {
    return req("/state")
      .then(function (res) { return res.json(); })
      .then(function (d) {
        conflict = false;
        hideBar();
        ver = d.version || 0;
        return push();
      })
      .catch(function () {
        setStatus("覆盖失败", 3000);
      });
  }

  /* ---------- 启动 ---------- */
  function boot() {
    var guardTimer = setTimeout(show, 8000);

    function show() {
      clearTimeout(guardTimer);
      document.documentElement.style.visibility = "visible";
    }

    req("/state")
      .then(function (res) {
        if (res.status === 401) {
          unauth();
          throw new Error("unauth");
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (d) {
        booted = true;
        show();

        if (d.empty) {
          /* 云端为空：把本机现有数据推上去（首次迁移） */
          ver = 0;
          conflict = false;
          push();
          return;
        }

        ver = d.version || 0;
        if (d.state && Array.isArray(d.state.projects)) {
          applyState(d.state, ver);
          setStatus("已同步");
        }
      })
      .catch(function (err) {
        show();
        if (err && err.message === "unauth") return;
        /* 离线：继续用本机缓存 */
        setStatus("离线 · 使用本机缓存", 4000);
      });
  }

  /* ---------- 拦截保存 ---------- */
  window.save = function () {
    originalSave();
    if (!booted) return;
    schedulePush();
  };

  /* ---------- 多设备轮询 ---------- */
  setInterval(function () {
    if (!booted || conflict || timer || document.hidden) return;
    if (Date.now() - lastEdit < 15000) return;
    req("/state")
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (d) {
        if (!d || !d.state || typeof d.version !== "number") return;
        if (d.version > ver) {
          applyState(d.state, d.version);
          setStatus("已载入其它设备改动", 2500);
        }
      })
      .catch(function () {});
  }, POLL_MS);

  window.addEventListener("online", function () {
    if (booted && !conflict) push();
  });

  window.addEventListener("beforeunload", function () {
    if (timer && booted && !conflict) {
      try {
        var blob = new Blob([JSON.stringify({ version: ver, state: S })], {
          type: "application/json"
        });
        navigator.sendBeacon(API + "/state?beacon=1", blob);
      } catch (e) {}
    }
  });

  boot();
})();
