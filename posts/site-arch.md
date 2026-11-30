# 本站技术架构速览

这个个人站从设计到部署全流程独立完成，本文记录它的技术构成，也当自己的备忘。

## 整体架构

- **主站**：纯静态 SPA，原生 HTML/CSS/JS 零框架零依赖
- **路由**：History API 路径路由（/games /tools /about /notes），nginx `try_files` 回退
- **部署**：自有阿里云轻量服务器 + 宝塔 nginx，`deploy.sh` 免密一键发布
- **HTTPS**：Let's Encrypt + certbot 自动续期
- **PWA**：manifest + Service Worker（内容缓存 + 离线兜底）

## 前端设计要点

- 三套皮肤（深海/暗夜/浅色）+ 七种主题色，CSS 变量驱动
- 工具页：搜索、标签筛选、卡片/列表视图、置顶、最近使用
- 编辑模式：口令验证后全站文字 contenteditable，localStorage 持久化
- 游戏页：数据驱动轮播，支持录屏 video 与 WebGL 可玩构建

## 踩过的坑

- Service Worker 缓存旧版：每次发版必须 bump `sw.js` 的 CACHE 版本号
- 宝塔 nginx 的 vhost 目录在 `/www/server/panel/vhost/nginx/`，不是 `nginx/conf/vhost`
- DNS 记录被「暂停」状态会让全网 NXDOMAIN，控制台里不太显眼
- Windows 下管道给交互式 CLI 喂密码会把后续输出一起吞进输入

## 后续计划

- 笔记全站搜索
- 访客统计（自托管 Umami）
- 后端应用子域名逐个点亮
