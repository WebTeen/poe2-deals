# PoE2 Daily Deals (Next.js SSR)

一个面向 PoE2 玩家的每日折扣站点，数据来自 PoE 官方商城 `Specials` 页面。

## 功能

- Next.js SSR 页面，首屏直接渲染商品
- 每个商品可点击跳转官网详情页（`/shop/item/{id}`）
- 后端自动抓取并缓存数据到本地文件
- 按 PoE 日更时间（太平洋时间 21:05）每天刷新一次
- 支持手动刷新 API 与健康检查 API

## 接口

- `GET /api/daily-deals`：获取缓存数据
- `GET /api/daily-deals?force=1`：强制刷新后返回
- `POST /api/refresh`：手动刷新（可配 `x-refresh-token`）
- `GET /api/health`：健康状态与缓存信息

## 本地开发

```bash
npm install
npm run dev
```

打开 `http://127.0.0.1:3000`

## 生产部署（Docker）

如果 `3000` 端口被占用，先在项目根目录创建 `.env` 并设置：

```bash
HOST_PORT=3010
```

然后启动：

```bash
docker compose up -d --build
```

## 极空间 + Lucky + Cloudflared 推荐接入

1. 在极空间里部署该项目容器，映射端口使用 `HOST_PORT`（默认 `3000`）。
2. 在 Lucky 新建站点，目标填 `http://<极空间内网IP>:HOST_PORT`（例如 `3010`）。
3. 在 Lucky 里配置 Cloudflared 隧道，把你的域名绑定到该站点。
4. 打开 `https://你的域名` 验证访问。
5. 如果不需要 `POST /api/refresh` 外网调用，可不设置 `REFRESH_TOKEN`。

## 可选：Nginx 反向代理

如果你更倾向 Nginx，也可以把 Nginx 指向容器 `3000` 端口，再由 Nginx 做 TLS、缓存策略和访问控制。

## 环境变量

参考 `.env.example`：

- `DEALS_TIMEZONE=America/Los_Angeles`
- `DEALS_RESET_HOUR=21`
- `DEALS_RESET_MINUTE=5`
- `SCHEDULER_POLL_MINUTES=5`
- `FETCH_TIMEOUT_MS=25000`
- `HOST_PORT=3000`（NAS 对外端口，可改）
- `REFRESH_TOKEN=...`（可选）

## 说明

- 每日刷新由服务内定时检查触发；即使请求量低，也会按计划自动更新。
- 抓取失败时会保留旧缓存，避免页面不可用。
