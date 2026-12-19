# 目标 12：Docker Compose 全栈部署与交付包验证记录

- 日期：2026-12-20
- 范围：Dockerfile（后端/前端）、`deploy/docker-compose.yml`、Nginx 站点配置、环境变量示例、一键部署与 TC-31 验收脚本、部署后全员回归
- 结论：**全栈容器部署成功，TC-31 全部 16 项检查通过；部署环境（8088）全量 E2E 11 passed / 1 skipped；`down` → `up -SkipBuild` 生命周期与 `reset` 重建数据卷均验证通过，当前部署栈保持运行且为干净种子状态。**

## 1. 部署架构与镜像

```text
Windows: http://localhost:8088 -> WSL2 Docker: anicomgo-web (nginx:1.24-alpine) :80
  /            -> /usr/share/nginx/html (frontend/dist，含 /gallery)
  /api/*       -> http://backend:8080/*   (去掉 /api 前缀)
  /uploads/*   -> /var/www/uploads (uploads_data 卷只读)
内部网络 anicomgo-net:
  anicomgo-backend (anicomgo-backend:local, eclipse-temurin:17-jre-alpine) :8080, /app/uploads
  anicomgo-mysql   (mysql:8.0) :3306, mysql_data 卷, 首次初始化执行 database/schema.sql + seed.sql
  anicomgo-redis   (valkey/valkey:7.2-alpine) :6379, 纯缓存不持久化
```

| 项目 | 值 |
|---|---|
| 基础镜像 | `mysql:8.0`（1.1GB，digest `7dcddc01…`）、`valkey/valkey:7.2-alpine`（59.1MB，digest `0fb712c4…`）、`eclipse-temurin:17-jre-alpine`（266MB，digest `2b4113ae…`）、`nginx:1.24-alpine`（64.4MB，digest `77e5d4a6…`） |
| 本地构建镜像 | `anicomgo-backend:local`（360MB，复制 48MB 可执行 jar）、`anicomgo-frontend:local`（77.5MB，复制 `frontend/dist`） |
| Docker 加速 | WSL `/etc/docker/daemon.json` 配置 `registry-mirrors: ["https://docker.m.daocloud.io", "https://docker.1ms.run"]`（Docker Hub 直连在本机不可用）；非仓库文件，已在 `deploy/README.md` 排障说明 |
| 对外端口 | 仅 `8088:80`（Nginx）；MySQL/Redis/后端不暴露宿主端口，避免与本机 MySQL 3306 冲突 |
| 数据卷 | `anicomgo_mysql_data`（MySQL 数据）、`anicomgo_uploads_data`（后端 `/app/uploads` 读写 + Nginx `/var/www/uploads` 只读） |
| 环境变量 | `deploy/.env.example`：`WEB_PORT`、`MYSQL_*`、`JWT_SECRET`、`CORS_ALLOWED_ORIGINS`（`deploy/.env` 可覆盖，已 git-ignore） |

### 1.1 镜像构建方式

- `backend/Dockerfile`：`eclipse-temurin:17-jre-alpine` 运行时，创建非 root 用户 `anicomgo`，复制 `target/anicomgo-backend-0.0.1-SNAPSHOT.jar` 到 `/app/app.jar`，创建 `/app/uploads` 属主为 `anicomgo`，`ENTRYPOINT ["sh","-c","exec java $JAVA_OPTS -jar /app/app.jar"]`。
- `frontend/Dockerfile`：`nginx:1.24-alpine`，复制 `dist/` 到 `/usr/share/nginx/html/`；站点配置由 Compose 将 `deploy/nginx/default.conf` 挂载到 `/etc/nginx/conf.d/default.conf`。
- `backend/.dockerignore`、`frontend/.dockerignore` 仅发送运行时所需产物（jar / dist），避免把源码、依赖和 node_modules 发送进构建上下文，也不需要容器内重新下载 Maven/npm 依赖。
- 构建由 `deploy/scripts/deploy.ps1 -Action up` 自动完成：`mvn -s .mvn\local-settings.xml -DskipTests package` + `npm run build` → `docker compose up -d --build` → 轮询 `/api/health` 直到 `status=UP`。
- 四容器均配置健康检查与 `depends_on: condition: service_healthy`：`redis`、`mysql` 健康后启动 `backend`，`backend` 健康后启动 `web`。

## 2. 一键部署实测

命令：

```powershell
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action up
```

结果（`DEPLOY_EXIT=0`）：

```text
Network anicomgo_anicomgo-net  Created
Volume anicomgo_uploads_data   Created
Volume anicomgo_mysql_data     Created
Container anicomgo-redis       Healthy
Container anicomgo-mysql       Healthy
Container anicomgo-backend     Healthy
Container anicomgo-web         Started
[deploy] waiting for http://127.0.0.1:8088/api/health ...
[deploy] stack is healthy: http://127.0.0.1:8088
anicomgo-backend   backend  Up (healthy)  8080/tcp
anicomgo-mysql     mysql    Up (healthy)  3306/tcp, 33060/tcp
anicomgo-redis     redis    Up (healthy)  6379/tcp
anicomgo-web       web      Up           0.0.0.0:8088->80/tcp, [::]:8088->80/tcp
```

- MySQL 首次初始化自动应用 `database/schema.sql` + `database/seed.sql`，后端启动即连接内部 `mysql:3306` 与 `redis:6379`，`/api/health` 返回 `status=UP, database=UP, redis=UP`。
- 容器启动后 `web` 健康状态在数秒内变为 `healthy`。

## 3. TC-31 部署验收（`deploy/scripts/verify.ps1`）

原始输出归档：`docs/testing/results/tc31-deployment-verification.txt`（最终一次运行 16/16 PASS）：

```text
=== TC-31 deployment verification: http://127.0.0.1:8088 ===
PASS | Nginx entry /healthz returns 200
PASS | /api/health proxied to backend | status=UP, database=UP, redis=UP
PASS | MySQL and Valkey containers healthy
PASS | GET / returns SPA index
PASS | SPA deep link /anime/1 returns index.html
PASS | SPA deep link /season returns index.html
PASS | SPA deep link /search?q=%E8%8A%99%E8%8E%89%E8%8E%B2 returns index.html
PASS | SPA deep link /admin/users returns index.html
PASS | SPA deep link /profile returns index.html
PASS | /api/animes reverse proxy with query params | total=5
PASS | /api/animes/3 returns related data
PASS | /gallery static image served by Nginx | bytes=309100
PASS | /api/auth/login via Nginx
PASS | POST /api/upload via Nginx returns /uploads URL | url=/uploads/common/2026/...jpg
PASS | Uploaded image served by Nginx /uploads/ | bytes=309100
PASS | Missing upload returns 404 from Nginx | http=404
=== TC-31 summary: failures=0 ===
RESULT | TC-31 PASS
```

- 深链刷新：`/anime/1`、`/season`、`/search?q=...`、`/admin/users`、`/profile` 均返回 SPA `index.html`（Nginx `try_files ... /index.html`）；浏览器实测 `/anime/1` 正常渲染（`deployed-detail-mobile.jpg`）。
- `/api` 反代：查询参数透传与 `/api/animes/3` 关系数据正常；`POST /api/upload` 通过 Nginx 访问后端，返回 `/uploads/common/yyyy/uuid.jpg`，Nginx 直接从共享 `uploads_data` 卷托管且字节数与上传文件一致（309100 bytes）；不存在的上传路径返回 404。
- `/gallery` 种子图片由 Nginx 静态托管；上传测试文件由脚本通过后端容器清理，最终上传卷文件数为 0。
- `deploy.ps1 -Action verify` 委托 `verify.ps1` 同样通过（`FINAL_VERIFY_EXIT=0`）。

## 4. 部署环境全量 E2E 回归（8088 入口）

在容器部署栈上直接执行现有全量 Playwright E2E（无需 Vite/本地后端）：

```powershell
cd frontend
$env:E2E_BASE_URL='http://127.0.0.1:8088'
$env:E2E_API_BASE_URL='http://127.0.0.1:8088/api'
npx playwright test
```

结果（`DEPLOY_E2E_EXIT=0`，归档见 `docs/testing/results/tc31-deployment-e2e-summary.txt`、`tc31-deployment-e2e-results.json`）：

```text
Running 12 tests using 1 worker
ok  1 [pc]     管理后台 › 仪表盘展示真实统计且无虚假指标（TC-32）
-   2 [pc]     管理后台 › 手机端管理后台应急操作（TC-30 按设计仅手机执行）
ok  3 [pc]     管理后台 › 管理员重置用户密码并调整角色（TC-22 UI）
ok  4 [pc]     用户端核心流程 › 首页、本季新番、搜索与详情（TC-28/TC-29）
ok  5 [pc]     用户端核心流程 › 注册、会话、追番、进度、评论、点赞、个人中心
ok  6 [pc]     用户端核心流程 › 个人中心上传头像并持久化（TC-07 UI）
ok  7 [mobile] 管理后台 › 仪表盘真实统计（TC-32）
ok  8 [mobile] 管理后台 › 手机端应急操作：禁用/启用用户、隐藏/删除评论（TC-30）
ok  9 [mobile] 管理后台 › 管理员重置用户密码并调整角色（TC-22 UI）
ok 10 [mobile] 用户端核心流程 › 首页、本季新番、搜索与详情（TC-29）
ok 11 [mobile] 用户端核心流程 › 注册、会话、追番、进度、评论、点赞、个人中心
ok 12 [mobile] 用户端核心流程 › 个人中心上传头像并持久化（TC-07 UI）
1 skipped
11 passed (44.9s)
```

**说明与部署前差异验证点**：
- 该轮 E2E 全部通过 Nginx 8088 访问：前端静态资源、`/api` 反代、SPA 深链、`/uploads` 共享卷（TC-07 头像上传后刷新仍可加载）均在容器部署形态下验证；无横向溢出、手机触控 ≥44px、无 console/pageerror 断言全部通过。
- E2E 会在部署库中注册临时用户/写入评论/收藏与上传头像，因此随后执行了 `deploy.ps1 -Action reset` 重建数据卷恢复种子状态，并再次执行 `verify.ps1` 确认 16/16 PASS。

## 5. 生命周期与数据校验

| 操作/检查 | 结果 |
|---|---|
| `deploy.ps1 -Action reset` | 成功：`down -v` 重建 `mysql_data` 与 `uploads_data`，重新 `schema.sql` + `seed.sql`，`/api/health` `UP` |
| 浏览器截图（部署站点） | `docs/testing/screenshots/deployed-home-pc.jpg`（PC 1440×900，无横向溢出、无 console error）、`deployed-detail-mobile.jpg`（手机 390×844 深链 `/anime/1` 渲染《孤独摇滚！》，无横向溢出、无 console error） |
| 种子数据校验（reset 后，容器 MySQL 查询） | `users=2`、`animes=5`、`comments=0`、`collections=0`、`comment_likes=0` |
| 上传卷校验 | `/app/uploads` 文件数 0（verify 测试上传文件已清理） |
| `deploy.ps1 -Action down` | 退出码 0，四容器与网络移除，数据卷保留 |
| `deploy.ps1 -Action up -SkipBuild` | 退出码 0，四容器重新启动且全部 healthy，`/api/health` `status=UP` |
| `deploy.ps1 -Action status` | 显示容器状态与 `{"status":"UP","service":"AniComGo backend","database":"UP","redis":"UP"}` |
| `deploy.ps1 -Action verify` | `FINAL_VERIFY_EXIT=0`，16/16 PASS（结果已更新到 `tc31-deployment-verification.txt`） |

## 6. 部署脚本调试中修正的问题（非产品缺陷）

| 编号 | 问题 | 修复 |
|---|---|---|
| T-07 | `verify.ps1` 内联中文标题字面量在 Windows PowerShell 5.1 下因 UTF-8 无 BOM 被按 ANSI 解析，导致脚本语法错误 | 断言改为 `$detail.data.id -eq 3` + `posterUrl` 匹配 `/gallery/`，脚本保持 ASCII-only，PS5.1/PS7 均可解析 |
| T-08 | `verify.ps1` 使用 `$home = Invoke-WebRequest ...`，`$HOME` 为 PowerShell 只读自动变量，运行时报错 | 变量重命名为 `$homePage` |

> 另有环境侧问题：Docker Hub 直连失败（`dial tcp [::1]:443: connect: connection refused`），已在 WSL `/etc/docker/daemon.json` 配置镜像加速解决；镜像拉取耗时较长（mysql:8.0 1.1GB、temurin alpine 266MB），均为一次性成本。业务代码与接口未发现新缺陷，产品缺陷仍为 12 项全部关闭。

## 7. 交付包与文件清单

| 路径 | 说明 |
|---|---|
| `deploy/docker-compose.yml` | 四服务编排（mysql/redis/backend/web）、健康检查、依赖顺序、命名卷、内部网络 |
| `deploy/nginx/default.conf` | Nginx SPA 回退、`/api/` 反代、`/uploads/` 共享卷静态托管、缓存与 2MB 上传限制 |
| `deploy/.env.example` | 可覆盖环境变量示例 |
| `deploy/scripts/deploy.ps1` | 一键构建 + Compose 启停 + 健康等待 + 状态/日志/重置/验收入口 |
| `deploy/scripts/verify.ps1` | TC-31 部署验收脚本（16 项检查） |
| `deploy/README.md` | 架构、前置条件、一键部署、手动 Compose、环境变量、数据卷、排障、验收说明 |
| `backend/Dockerfile`、`backend/.dockerignore` | 后端 JRE Alpine 运行时镜像（非 root、`/app/uploads`） |
| `frontend/Dockerfile`、`frontend/.dockerignore` | 前端 Nginx Alpine 运行时镜像（复制 `dist`） |
| `docs/testing/results/tc31-deployment-verification.txt` | TC-31 验收输出（16/16 PASS） |
| `docs/testing/results/tc31-deployment-e2e-summary.txt`、`tc31-deployment-e2e-results.json` | 8088 部署环境全量 E2E 结果（11 passed / 1 skipped） |
| `docs/testing/screenshots/deployed-home-pc.jpg`、`deployed-detail-mobile.jpg` | 部署站点截图证据 |

## 8. 当前环境状态

- 部署栈当前保持运行：`http://localhost:8088`，四容器 `anicomgo-mysql` / `anicomgo-redis` / `anicomgo-backend` / `anicomgo-web` 均为 `Up (healthy)`，数据卷为干净种子状态（2 用户 / 5 番剧 / 0 评论 / 0 收藏，上传卷 0 文件）。
- 部署脚本启动的 WSL keepalive 进程（`%TEMP%\anicomgo_wsl_keepalive.pid`）保持运行中，用于防止 WSL 空闲关闭导致容器停止；演示/审核结束后可执行：
  ```powershell
  powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action down
  ```
  停止容器并回收 keepalive；数据卷保留，再次 `-Action up -SkipBuild` 可恢复。需要清空数据时使用 `-Action reset`。
- 本机 Windows MySQL 正式库 `anicomgo` 与测试库 `anicomgo_test` 未被容器操作修改；容器 MySQL 使用独立 `anicomgo_mysql_data` 卷。
- 基础镜像已缓存在 WSL Docker 中，后续重新部署无需再次拉取；`deploy.ps1` 默认会重建 jar/dist 与镜像，`-SkipBuild` 可复用现有产物。
