# AniComGo 部署说明（Docker Compose + Nginx）

本目录提供 AniComGo 的容器化全栈编排：MySQL 8 + Valkey 7.2（Redis 兼容）+ Spring Boot 后端 + Nginx（前端静态资源 + `/api` 反向代理 + `/uploads` 静态托管），宿主统一通过 **`http://localhost:8088`** 访问。

## 1. 架构与端口

```text
Windows 浏览器
   │  http://localhost:8088
   ▼
[web] nginx:1.24-alpine  (宿主 8088 -> 容器 80)
   ├─ /                -> /usr/share/nginx/html (frontend/dist，含 /gallery 种子图片)
   ├─ /api/*           -> http://backend:8080/*（去掉 /api 前缀）
   └─ /uploads/*       -> /var/www/uploads（共享上传卷，只读挂载）
          │ 内部 Docker 网络 anicomgo-net
          ├── [backend] eclipse-temurin:17-jre-alpine，内部 :8080，/app/uploads（上传卷）
          ├── [mysql]   mysql:8.0，内部 :3306，mysql_data 卷 + database/schema.sql & seed.sql 初始化
          └── [redis]   valkey/valkey:7.2-alpine，内部 :6379（仅缓存）
```

| 服务 | 镜像/构建 | 宿主端口 | 内部端口 | 数据卷/挂载 | 健康检查 |
|---|---|---|---|---|---|
| `mysql` | `mysql:8.0` | 不暴露（避免与本机 3306 冲突） | 3306 | `mysql_data:/var/lib/mysql`；`database/schema.sql`、`database/seed.sql` 挂载到 `/docker-entrypoint-initdb.d/` | `mysqladmin ping` |
| `redis` | `valkey/valkey:7.2-alpine` | 不暴露 | 6379 | 纯缓存，不持久化（`--save "" --appendonly no`） | `valkey-cli ping` |
| `backend` | 由 `backend/Dockerfile` 构建（复制 `target/anicomgo-backend-0.0.1-SNAPSHOT.jar`） | 不暴露 | 8080 | `uploads_data:/app/uploads` | `wget /health` 且 `status=UP` |
| `web` | 由 `frontend/Dockerfile` 构建（复制 `frontend/dist`） | `8088:80` | 80 | `uploads_data:/var/www/uploads:ro`；`deploy/nginx/default.conf` 挂载为 Nginx 站点配置 | `wget /` |

- 数据库首次初始化时，官方 MySQL 镜像会按文件名顺序在 `${MYSQL_DATABASE}`（默认 `anicomgo`）中执行 `schema.sql` 与 `seed.sql`，自动得到 13 表 + 2 用户 / 5 番剧 / 8 标签 / 7 制作公司 / 15 角色 / 12 声优的干净种子数据。
- 后端与 Nginx 共享 `uploads_data` 卷：`POST /api/upload` 写入 `/app/uploads/{type}/yyyy/uuid.ext`，返回 `/uploads/...`（相对路径），生产环境由 Nginx 直接托管 `/uploads/`（后端也保留 `/uploads/**` 映射用于开发态）。
- `/gallery/**` 种子图片随 `frontend/dist` 静态托管；SPA 路由（`/anime/1`、`/season`、`/admin/users` 等）刷新时由 Nginx `try_files $uri $uri/ /index.html` 回退到 `index.html`。

## 2. 前置条件

以下环境已在目标 7/12 配置完成（Windows 11）：

- WSL2 + Ubuntu 24.04（`wsl -d Ubuntu-24.04 ...`），已安装并启用 Docker Engine 29.x 与 Docker Compose v2（开源 Docker Engine，未安装 Docker Desktop）。
- Docker 镜像加速：`/etc/docker/daemon.json` 配置 `registry-mirrors`（如 `https://docker.m.daocloud.io`、`https://docker.1ms.run`），否则 Docker Hub 在本机网络不可直连。
- 宿主机构建工具：JDK 17+、Maven 3.8+（项目自带 `.mvn/local-settings.xml` 镜像配置）、Node 20+/npm（`frontend/.npmrc` 已配置 `include=dev`，项目脚本使用 `cross-env` 规避全局 `NODE_ENV=production` 干扰）。
- 宿主 `8088` 端口空闲；`3306/6379` 无需改动（容器不占用宿主数据库/缓存端口）。
- 建议保留 `C:\Users\31216\.wslconfig` 的 `[wsl2] vmIdleTimeout=86400000`，部署脚本也会启动一个隐藏的 WSL keepalive 进程（`sleep infinity`）防止 WSL 空闲关闭导致容器停止；`-Action down` 时会结束该 keepalive 进程。

## 3. 一键部署

在仓库根目录执行（PowerShell 5.1 / PowerShell 7 均可）：

```powershell
# 1) 构建 jar 与前端 dist，构建镜像并启动全部服务，等待 /api/health 为 UP
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action up

# 2) 运行 TC-31 部署验收（/api/health、深链刷新、/api 反代、/uploads 上传访问）
powershell -ExecutionPolicy Bypass -File deploy\scripts\verify.ps1
```

首次启动需要拉取 `mysql:8.0`、`valkey/valkey:7.2-alpine`、`eclipse-temurin:17-jre-alpine`、`nginx:1.24-alpine` 镜像（走 Docker 镜像加速，耗时取决于网络）；`mysql` 首次初始化约需 20～40 秒，脚本会轮询 `/api/health` 直到 `status=UP`。

部署完成后访问：**<http://localhost:8088>**

| 账号 | 密码 | 角色 |
|---|---|---|
| `admin` | `Admin@123456` | 管理员（可进入 `/admin`） |
| `demo` | `Demo@123456` | 普通用户 |

### 3.1 deploy.ps1 常用操作

```powershell
# 代码/配置更新后重新构建并滚动启动（默认重新执行 Maven/npm 构建）
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action up

# 复用已有 jar/dist，只重建镜像并启动
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action up -SkipBuild

# 查看容器状态与健康信息 / 最近 120 行日志
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action status
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action logs

# 停止并移除容器（保留 mysql_data / uploads_data 卷）
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action down

# 删除数据卷并重新从 schema.sql + seed.sql 初始化（清空业务数据与上传文件）
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action reset

# 等价于运行 deploy\scripts\verify.ps1
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action verify
```

### 3.2 手动使用 Docker Compose（不使用脚本）

```powershell
# 1) 在宿主机构建两个交付物（Dockerfile 只封装运行时，避免容器内重复下载 Maven/npm 依赖）
cd backend
mvn -s .mvn\local-settings.xml -DskipTests package
cd ..\frontend
npm ci
npm run build

# 2) 在 WSL 中启动 Compose（路径按实际仓库位置调整；Compose 相对路径以 deploy/ 为基准）
wsl -d Ubuntu-24.04 -u root -- bash -lc "cd /mnt/c/Users/31216/Desktop/AniComGo && docker compose -f deploy/docker-compose.yml up -d --build"
wsl -d Ubuntu-24.04 -u root -- bash -lc "cd /mnt/c/Users/31216/Desktop/AniComGo && docker compose -f deploy/docker-compose.yml ps"
```

> 说明：`backend/Dockerfile` 与 `frontend/Dockerfile` 采用“宿主构建产物 + 轻量运行时镜像”的方式（`backend/.dockerignore`、`frontend/.dockerignore` 只发送 `target` 中的 jar / `dist`），这样无需在容器内重复下载 Maven/npm 依赖，构建更快且离线可复现。`deploy.ps1` 已自动完成宿主构建，因此仍是一条命令完成“构建 + 编排 + 健康检查”。

## 4. 环境变量与数据卷

复制 `deploy/.env.example` 为 `deploy/.env` 可覆盖默认值（`.env` 已被 `.gitignore` 忽略）：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `WEB_PORT` | `8088` | Nginx 对外端口（`WEB_PORT:80`） |
| `MYSQL_ROOT_PASSWORD` | `anicomgo_root_2026` | MySQL root 密码（仅首次初始化生效） |
| `MYSQL_DATABASE` | `anicomgo` | 业务数据库名，同时用于后端 JDBC URL |
| `MYSQL_USER` / `MYSQL_PASSWORD` | `anicomgo` / `anicomgo_pass_2026` | 后端连接数据库使用的账号（仅首次初始化生效） |
| `JWT_SECRET` | `anicomgo-docker-jwt-secret-key-change-me-please-2026` | JWT 签名密钥（HS256，长度 ≥32 字节） |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:8088,http://127.0.0.1:8088` | 后端 CORS 白名单 |

| 卷 | 内容 | 重置方式 |
|---|---|---|
| `anicomgo_mysql_data`（compose 卷名 `mysql_data`） | MySQL 数据目录，首次启动自动执行 `schema.sql` + `seed.sql` | `deploy.ps1 -Action reset` 或 `docker compose down -v`（会清空业务数据并重新初始化） |
| `anicomgo_uploads_data`（compose 卷名 `uploads_data`） | 用户上传头像/海报（`/app/uploads`，Nginx 只读挂载到 `/var/www/uploads`） | 同上 |

> 注意：`schema.sql` 会先 `DROP TABLE` 再重建 13 张表，**仅首次初始化数据卷时由 MySQL entrypoint 执行**；如果修改了表结构或种子数据，需要 `-Action reset` 删除卷重建，否则已有卷不会重新执行脚本。

## 5. 排障

1. **Docker Hub 拉取失败/超时**：确认 `/etc/docker/daemon.json` 已配置镜像加速并 `systemctl restart docker`；`docker info` 查看 `Registry Mirrors`。
2. **`Docker daemon is not ready`**：`wsl -d Ubuntu-24.04 -u root -- systemctl start docker`，等待数秒后重试。
3. **8088 被占用**：编辑 `deploy/.env` 设置 `WEB_PORT=18088` 后重新 `up`，访问对应端口；`verify.ps1` 可用 `-BaseUrl http://127.0.0.1:18088`。
4. **容器启动后 WSL 空闲导致服务停止**：确认 `.wslconfig` 中 `vmIdleTimeout` 已设置较大值，或使用 `deploy.ps1 -Action up` 让脚本保持 WSL keepalive；`-Action down` 会回收 keepalive。
5. **首次初始化失败/数据库缺表**：`deploy.ps1 -Action reset` 清空卷后重试；确认 `database/schema.sql`、`database/seed.sql` 存在且为 UTF-8。
6. **上传 404 或图片无法访问**：确认 `backend` 与 `web` 均挂载 `uploads_data`（后端 `/app/uploads`、Nginx `/var/www/uploads` 只读），`backend` 容器以 `anicomgo` 用户运行且上传目录属主为 `anicomgo`；`verify.ps1` 会自动测试上传→Nginx `/uploads/` 读取并清理测试文件。
7. **前端构建失败**：在 `frontend` 执行 `npm ci` 后 `npm run build`；确保 `frontend/.npmrc` 含 `include=dev`（项目已配置）避免全局 `NODE_ENV=production` 跳过 devDependencies。
8. **重置全部数据**：`deploy.ps1 -Action reset`（清空 `mysql_data` 与 `uploads_data` 并从种子重新初始化）。

## 6. 部署验收（TC-31）

`deploy/scripts/verify.ps1` 覆盖以下 16 项检查；目标 12 实测结果 **16/16 PASS**，并在 8088 部署栈上完成全量 Playwright E2E **11 passed / 1 skipped**（TC-30 按设计仅手机执行）。完整记录见 `docs/records/deployment-verification.md`，原始输出见 `docs/testing/results/tc31-deployment-verification.txt`、`tc31-deployment-e2e-summary.txt`、`tc31-deployment-e2e-results.json`，部署站点截图见 `docs/testing/screenshots/deployed-home-pc.jpg`、`deployed-detail-mobile.jpg`：

- Nginx 入口 `/healthz` 返回 200；
- `GET /api/health` 经 `/api` 反向代理到后端，`status=UP`、`database=UP`、`redis=UP`；
- `GET /` 返回 SPA `index.html`，`/anime/1`、`/season`、`/search?q=...`、`/admin/users`、`/profile` 深链刷新均返回 `index.html`（200）；
- `/api/animes` 查询参数与 `/api/animes/3` 关系数据经反向代理正常返回；
- `/gallery/anime/frieren.jpg` 由 Nginx 静态托管；
- `POST /api/upload` 上传真实 JPEG → 返回 `/uploads/common/yyyy/uuid.jpg` → 通过 Nginx `/uploads/` 读取且字节数一致 → 清理测试文件；不存在的上传路径返回 404。

> 当前机器上的部署栈保持运行在 <http://localhost:8088>，数据卷为干净种子状态；如需停止：`powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action down`。首次拉取镜像后已缓存在 WSL Docker 中，后续 `up` 无需重新拉取。

## 7. 文件清单

| 文件 | 说明 |
|---|---|
| `deploy/docker-compose.yml` | 四服务编排（mysql/redis/backend/web）、健康检查、依赖顺序、数据卷与内部网络 |
| `deploy/nginx/default.conf` | Nginx 站点配置：SPA 回退、`/api/` 反代、`/uploads/` 共享卷静态托管、缓存与上传大小限制 |
| `deploy/.env.example` | 可覆盖环境变量示例 |
| `deploy/scripts/deploy.ps1` | 一键构建 + Compose 启停 + 健康等待 + 状态/日志/重置/验收入口 |
| `deploy/scripts/verify.ps1` | TC-31 部署验收脚本（深链、反代、上传访问） |
| `backend/Dockerfile`、`backend/.dockerignore` | 后端 JRE Alpine 运行时镜像（非 root 用户、`/app/uploads` 卷） |
| `frontend/Dockerfile`、`frontend/.dockerignore` | 前端 Nginx Alpine 运行时镜像（内置 `dist`，站点配置由 Compose 挂载） |
