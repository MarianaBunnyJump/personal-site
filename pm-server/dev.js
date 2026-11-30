#!/usr/bin/env node
/* 本地联调：静态站 + /api/pm 反代（模拟 nginx），默认 http://127.0.0.1:8899 */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.DEV_PORT || 8899);
const API = { host: "127.0.0.1", port: Number(process.env.PM_PORT || 8790) };

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8"
};

const SPA = ["/games", "/tools", "/notes", "/about"];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname.startsWith("/api/pm/")) {
    const proxy = http.request({
      host: API.host, port: API.port, path: req.url, method: req.method,
      headers: Object.assign({}, req.headers, {
        "x-real-ip": req.socket.remoteAddress.replace(/^::ffff:/, ""),
        "x-forwarded-proto": "http"
      })
    }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    proxy.on("error", () => {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "pm backend offline" }));
    });
    req.pipe(proxy);
    return;
  }

  let rel = decodeURIComponent(url.pathname);
  if (rel === "/" || SPA.includes(rel.replace(/\/+$/, ""))) rel = "/index.html";
  if (rel === "/pm" || rel === "/pm/") rel = "/pm/index.html";

  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end("forbidden"); }

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("404");
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    fs.createReadStream(file).pipe(res);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("[dev] http://127.0.0.1:" + PORT + "/pm/  (api -> 127.0.0.1:" + API.port + ")");
});
