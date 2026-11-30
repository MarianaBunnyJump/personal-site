#!/usr/bin/env node
/* ============================================================
   个人 PM · 私有模块后端
   纯 Node，无第三方依赖。只监听 127.0.0.1，由 nginx 反代。
   环境变量：
     PM_PASSWORD        访问口令（必填，只存在服务器环境文件里）
     PM_SESSION_SECRET  会话签名密钥（必填，随机长串）
     PM_DATA_DIR        数据目录，默认 /var/lib/mariana-pm
     PM_PORT            端口，默认 8790
     PM_ALLOWED_IPS     可选，逗号/空格分隔的白名单；留空=不启用
     PM_COOKIE_SECURE   默认 1；本地 http 调试设为 0
   ============================================================ */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PM_PORT || 8790);
const DATA_DIR = path.resolve(process.env.PM_DATA_DIR || "/var/lib/mariana-pm");
const STATE_FILE = path.join(DATA_DIR, "state.json");
const SNAP_DIR = path.join(DATA_DIR, "snapshots");
const PASSWORD = process.env.PM_PASSWORD || "";
const SECRET = process.env.PM_SESSION_SECRET || "";
const ALLOWED = (process.env.PM_ALLOWED_IPS || "")
  .split(/[,\s]+/)
  .map((s) => s.trim())
  .filter(Boolean);
const COOKIE_SECURE = (process.env.PM_COOKIE_SECURE || "1") !== "0";
const COOKIE_NAME = "pm_session";
const SESSION_DAYS = 30;
const MAX_BODY = 4 * 1024 * 1024;

if (!PASSWORD || !SECRET) {
  console.error("[pm] PM_PASSWORD / PM_SESSION_SECRET 未设置，拒绝启动");
  process.exit(1);
}
if (SECRET.length < 16) {
  console.error("[pm] PM_SESSION_SECRET 太短（至少 16 字符）");
  process.exit(1);
}

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- 数据 ---------- */
let db = { version: 0, updatedAt: 0, state: null };
try {
  if (fs.existsSync(STATE_FILE)) {
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.version === "number") db = parsed;
  }
} catch (e) {
  console.error("[pm] 读取 state.json 失败：", e.message);
}

function pruneSnapshots() {
  try {
    const files = fs.readdirSync(SNAP_DIR).filter((f) => /^state-.*\.json$/.test(f)).sort();
    while (files.length > 60) fs.unlinkSync(path.join(SNAP_DIR, files.shift()));
  } catch (e) {}
}

function persist() {
  const tmp = STATE_FILE + ".tmp";
  const payload = JSON.stringify(db);
  fs.writeFileSync(tmp, payload, "utf8");
  try {
    if (fs.existsSync(STATE_FILE)) fs.copyFileSync(STATE_FILE, STATE_FILE + ".bak");
  } catch (e) {}
  fs.renameSync(tmp, STATE_FILE);
  /* 每次落盘留一份带时间戳的快照，误覆盖时可回滚 */
  try {
    fs.mkdirSync(SNAP_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    fs.writeFileSync(path.join(SNAP_DIR, "state-" + stamp + "-v" + db.version + ".json"), payload, "utf8");
    pruneSnapshots();
  } catch (e) {}
}

/* ---------- 小工具 ---------- */
function sha256(s) {
  return crypto.createHash("sha256").update(String(s), "utf8").digest();
}
const PWD_HASH = sha256(PASSWORD);

function safeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function hmac(s) {
  return crypto.createHmac("sha256", SECRET).update(String(s)).digest("base64url");
}

function makeToken() {
  const exp = Date.now() + SESSION_DAYS * 24 * 3600 * 1000;
  return exp + "." + hmac(exp);
}

function verifyToken(tok) {
  if (!tok || typeof tok !== "string") return false;
  const i = tok.lastIndexOf(".");
  if (i < 0) return false;
  const exp = tok.slice(0, i);
  const sig = tok.slice(i + 1);
  if (!/^\d+$/.test(exp)) return false;
  if (Number(exp) < Date.now()) return false;
  return safeEqual(Buffer.from(sig), Buffer.from(hmac(exp)));
}

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  const out = {};
  raw.split(";").forEach((part) => {
    const p = part.trim();
    if (!p) return;
    const eq = p.indexOf("=");
    if (eq < 0) return;
    out[p.slice(0, eq)] = decodeURIComponent(p.slice(eq + 1));
  });
  return out;
}

function clientIP(req) {
  const real = req.headers["x-real-ip"];
  if (real) return String(real).trim();
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) return String(fwd).split(",")[0].trim();
  return (req.socket.remoteAddress || "").replace(/^::ffff:/, "");
}

function allowedIP(ip) {
  if (!ALLOWED.length) return true;
  return ALLOWED.includes(ip);
}

function send(res, code, obj, extra) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer"
  }, extra || {}));
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseJSON(raw) {
  try { return JSON.parse(raw); } catch (e) { return null; }
}

/* ---------- 登录限速 ---------- */
const LIMIT_WINDOW = 15 * 60 * 1000;
const LIMIT_MAX = 8;
const LOCK_MS = 15 * 60 * 1000;
const attempts = new Map();

function attemptState(ip) {
  const now = Date.now();
  let a = attempts.get(ip);
  if (!a || now - a.start > LIMIT_WINDOW) {
    a = { start: now, fails: 0, lockedUntil: 0 };
    attempts.set(ip, a);
  }
  return a;
}

function isLocked(ip) {
  const a = attempts.get(ip);
  if (!a) return 0;
  if (a.lockedUntil > Date.now()) return Math.ceil((a.lockedUntil - Date.now()) / 1000);
  return 0;
}

function noteFail(ip) {
  const a = attemptState(ip);
  a.fails += 1;
  if (a.fails >= LIMIT_MAX) {
    a.lockedUntil = Date.now() + LOCK_MS;
    a.fails = 0;
    a.start = Date.now();
  }
}

function noteSuccess(ip) {
  attempts.delete(ip);
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, a] of attempts) {
    if (a.lockedUntil < now && now - a.start > LIMIT_WINDOW) attempts.delete(ip);
  }
}, 10 * 60 * 1000).unref();

/* ---------- 路由 ---------- */
function authed(req) {
  return verifyToken(parseCookies(req)[COOKIE_NAME]);
}

function cookieHeader(token, maxAge) {
  const parts = [
    COOKIE_NAME + "=" + token,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=" + maxAge
  ];
  if (COOKIE_SECURE) parts.push("Secure");
  return parts.join("; ");
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const p = url.pathname;
  const ip = clientIP(req);

  if (p === "/api/pm/health") {
    return send(res, 200, { ok: true, version: db.version });
  }

  if (!p.startsWith("/api/pm/")) {
    return send(res, 404, { error: "not found" });
  }

  if (!allowedIP(ip)) {
    return send(res, 403, { error: "ip not allowed" });
  }

  try {
    if (p === "/api/pm/session" && req.method === "GET") {
      return send(res, 200, { authed: authed(req) });
    }

    if (p === "/api/pm/login" && req.method === "POST") {
      const locked = isLocked(ip);
      if (locked) {
        return send(res, 429, { error: "too many attempts", retryAfter: locked }, {
          "Retry-After": String(locked)
        });
      }
      const body = parseJSON(await readBody(req));
      const pwd = body && typeof body.password === "string" ? body.password : "";
      if (!pwd || pwd.length > 128) {
        return send(res, 400, { error: "bad request" });
      }
      if (safeEqual(sha256(pwd), PWD_HASH)) {
        noteSuccess(ip);
        const token = makeToken();
        return send(res, 200, { ok: true }, {
          "Set-Cookie": cookieHeader(token, SESSION_DAYS * 24 * 3600)
        });
      }
      noteFail(ip);
      console.warn("[pm] 登录失败 ip=" + ip + " 次数=" + (attempts.get(ip) || {}).fails);
      return send(res, 401, { error: "wrong password" });
    }

    if (p === "/api/pm/logout" && req.method === "POST") {
      return send(res, 200, { ok: true }, {
        "Set-Cookie": cookieHeader("", 0)
      });
    }

    if (p === "/api/pm/state" && req.method === "GET") {
      if (!authed(req)) return send(res, 401, { error: "unauthorized" });
      if (!db.state) return send(res, 200, { empty: true, version: 0 });
      return send(res, 200, { empty: false, version: db.version, updatedAt: db.updatedAt, state: db.state });
    }

    if (p === "/api/pm/state" && (req.method === "PUT" || req.method === "POST")) {
      if (!authed(req)) return send(res, 401, { error: "unauthorized" });
      const raw = await readBody(req);
      const body = parseJSON(raw);
      if (!body || !body.state || !Array.isArray(body.state.projects) || !Array.isArray(body.state.cats)) {
        return send(res, 400, { error: "bad state" });
      }
      const beacon = url.searchParams.get("beacon") === "1";

      if (beacon) {
        /* 关页兜底：只在版本一致时落盘，避免覆盖更新的数据 */
        if (Number(body.version) === db.version) {
          db.state = body.state;
          db.version += 1;
          db.updatedAt = Date.now();
          persist();
        }
        res.writeHead(204);
        return res.end();
      }

      const base = Number(body.version);
      if (!Number.isFinite(base) || base !== db.version) {
        return send(res, 409, { error: "conflict", version: db.version });
      }
      db.state = body.state;
      db.version += 1;
      db.updatedAt = Date.now();
      persist();
      return send(res, 200, { ok: true, version: db.version, updatedAt: db.updatedAt });
    }

    return send(res, 404, { error: "not found" });
  } catch (e) {
    if (e && e.message === "body too large") {
      return send(res, 413, { error: "payload too large" });
    }
    console.error("[pm] 处理请求失败：", e && e.stack ? e.stack : e);
    return send(res, 500, { error: "server error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("[pm] listening on 127.0.0.1:" + PORT + "  data=" + DATA_DIR);
  if (ALLOWED.length) console.log("[pm] IP 白名单已启用：" + ALLOWED.join(", "));
  else console.log("[pm] IP 白名单未启用（只校验口令）");
});
