# 个人 PM · 部署说明

> 部署到阿里云 ECS `8.133.166.123`，站点 `https://www.mariana66.xyz`。
> **只增量部署，不要整站覆盖**（线上有 `/notes`，本地仓库没有）。

## 1. 文件放哪

```
/var/www/<站点根>/pm/              ← index.html / app.html / sync.js
/opt/mariana-pm/server.js          ← 后端
/opt/mariana-pm/deploy/backup.sh   ← 备份脚本（可选）
/etc/mariana-pm.env                ← 口令与密钥，chmod 600
/var/lib/mariana-pm/state.json     ← 数据
```

## 2. 口令文件

```
cat > /etc/mariana-pm.env <<'EOF'
PM_PASSWORD=填访问口令
PM_SESSION_SECRET=填随机长串
PM_DATA_DIR=/var/lib/mariana-pm
PM_PORT=8790
PM_COOKIE_SECURE=1
PM_ALLOWED_IPS=
EOF
chmod 600 /etc/mariana-pm.env
```

`PM_SESSION_SECRET` 生成：`openssl rand -hex 32`。
`PM_ALLOWED_IPS` 留空=不启用；要启用就填公网 IP，逗号分隔。改完 `systemctl restart mariana-pm`。

## 3. 服务

```
cp pm.service /etc/systemd/system/mariana-pm.service
systemctl daemon-reload
systemctl enable --now mariana-pm
systemctl status mariana-pm --no-pager
```

验证：`curl -s http://127.0.0.1:8790/api/pm/health` → `{"ok":true,...}`

## 4. nginx

把 `nginx-pm.conf` 里的三段 `location` 加进站点 vhost（`server { ... }` 内），然后：

```
nginx -t && systemctl reload nginx
```

## 5. 站点导航

线上 `index.html` 只加一行，放在「开发手记」后面：

```html
<a href="/pm/" class="nav-link">个人PM</a>
```

不要带 `data-nav`，避免被主站 SPA 路由拦截。

## 6. 收尾

- `robots.txt` 加 `Disallow: /pm/`
- `sw.js` 的 fetch 里加 `if (url.pathname.indexOf("/api/") === 0) return;`，并升 `CACHE` 版本
- `/pm` 已带 `noindex`，nginx 也加了 `X-Robots-Tag`

## 7. 验证

1. 无痕窗口打开 `https://www.mariana66.xyz/pm/` → 应停在登录卡
2. 输错口令 → 提示不对；连续错 8 次 → 429
3. 输对 → 进入项目墙，右下角出现「已同步」
4. 改一条任务 → 刷新页面仍在；换一台电脑登录 → 看到同样数据
5. `curl -I https://www.mariana66.xyz/api/pm/state` → 401

## 8. 备份

```
chmod +x backup.sh
( crontab -l 2>/dev/null; echo "0 4 * * * /opt/mariana-pm/deploy/backup.sh" ) | crontab -
```

数据只有一个 JSON，备份就是复制 `state.json` 和 `.bak`。
