# FishAgent 本机部署说明（外部 PG/Redis + 本地 MinIO）

> 部署时间：2026-12-11　目标：在本机 Docker 上跑起 FishAgent（apps/api + worker + MinIO），
> 连接阿里云服务器上的 PostgreSQL / Redis，用于评估是否能替代现有 xianyu-super-butler。

## 一、访问地址

| 服务 | 地址 | 说明 |
|---|---|---|
| **Web 控制台** | http://127.0.0.1:5280/ | Vite dev server，已代理 /api 到 18082 |
| API | http://127.0.0.1:18082/ | `/healthz` 健康检查返回 200 |
| MinIO 控制台 | http://127.0.0.1:19001/ | 账号 xianyu / xianyu_dev_only |
| MinIO S3 API | http://127.0.0.1:19000/ | bucket: xianyu-assets |

首次打开 Web 控制台会进入 **引导页**（`bootstrapRequired:true`），
需创建第一个管理员账号（邮箱/密码≥8位/显示名）。

## 二、外部依赖（阿里云服务器 101.133.234.32）

- **PostgreSQL**：`101.133.234.32:5072`，库 `xianyu_agent`，用户 `xianyu`，密码 `1210Gcm`
  - ⚠️ 关键：容器端口必须绑定 `0.0.0.0:5072:5432`（不是 `127.0.0.1`），否则外部连不上。
- **Redis**：`101.133.234.32:6388`，密码 `19930707`

## 三、本机改了哪些文件

1. `apps/api/package.json`：`patchright` 从 `^1.63.0` 固定为精确 `1.63.0`
   （新版丢失 evaluate 第4参数，导致 tsc 报 TS2554）。
2. `apps/api/Dockerfile`：两处 `npm install` 增加 `--registry=https://registry.npmmirror.com`。
3. `apps/api/Dockerfile.full`（新建）：原 Dockerfile 的 arm64 版，下载 `google-chrome-stable_current_arm64.deb`
   （原版是 amd64，在本机 arm64 跑不了）。**当前 compose 用的就是它**，含 Chrome 159 + xvfb。
   另留有 `apps/api/Dockerfile.slim` 作为无浏览器精简备用。
4. `.env`（新建，从 .env.example 派生）：NODE_ENV/DATABASE_URL/REDIS_URL/ALLOW_IN_MEMORY=false/
   COOKIE_SECURE=false/CREDENTIAL_ENCRYPTION_KEY/XIANYU_QR_MODE=real。
5. `runtime-config/xianyu-system-users.json`（新建）。
6. `compose.local.yml`（新建）：三服务编排（object-storage=bitnami minio、api、worker），
   build 用 Dockerfile.full，api command 用 `xvfb-run ... node dist/index.js`（Chrome 在虚拟显示下运行）。
7. `~/.docker/daemon.json`：加镜像源 `docker.1ms.run`（已备份 daemon.json.bak）。

## 四、启动 / 停止

```bash
cd /Volumes/zt512/sourcecode/FishAgent

# 启动整套
docker compose -f compose.local.yml up -d --build

# 查看状态 / 日志
docker compose -f compose.local.yml ps
docker logs -f fishagent-api-1
docker logs -f fishagent-worker-1

# Web 前端（另开终端，需 node24）
cd apps/web
PATH=/opt/homebrew/opt/node@24/bin:$PATH \
  VITE_API_PROXY_TARGET=http://127.0.0.1:18082 VITE_PORT=5280 \
  npx vite --host 0.0.0.0 --port 5280

# 停止
docker compose -f compose.local.yml down
```

## 五、已验证

- ✅ 数据库迁移：077 个 migration 全部 applied，共 66 张应用表（12 个 schema）
- ✅ `/healthz` → 200
- ✅ worker 连上真实 Redis（日志：`redis=redis://:19930707@101.133.234.32:6388 ... repairMode=enforce`）
- ✅ 端到端：bootstrap 管理员写入 PG → session 返回 `authenticated:true`
- ✅ MinIO healthy，bucket 就绪

## 六、浏览器能力（已启用）

- 镜像内含 **Google Chrome 159** + xvfb，api 启动日志显示：
  `verificationBrowser=launch verificationSlider=auto verificationHeadless=false`
- 已在容器内实测 Chrome 能在 xvfb 下启动渲染（`--dump-dom about:blank` 正常返回）。
- 支持扫码登录、滑块验证、密码登录兜底。
- 相关 .env：`XIANYU_VERIFICATION_BROWSER_MODE=launch`、`XIANYU_VERIFICATION_SLIDER_MODE=auto`、
  `XIANYU_VERIFICATION_BROWSER_EXECUTABLE=/usr/bin/google-chrome`。
- 浏览器登录态持久化在卷 fishagent_browser_data（`/app/browser_data`）。

## 七、注意事项 / 待办

- 图片/文件上传依赖 MinIO，已配置好。
- Web 前端目前跑在 dev server；生产应 `vite build` 后用静态服务 + /api 反代。
- 数据都在阿里云 PG（持久化），本机重启不丢；MinIO 数据在 docker 卷 fishagent_object_storage_data。
