# AniComGo · 二次元番剧点评网站

AniComGo 是一个前后端分离的番剧浏览与点评社区：游客可以浏览、搜索番剧并查看详情；注册用户可以追番、维护观看进度与个人评分、发表评论/回复、点赞互动、管理个人资料；管理员可以管理番剧、用户和评论。系统提供 **PC 端与手机端**两套响应式界面（`≥768px` 为 PC 流式布局，`<768px` 为手机布局，不单独做平板适配），后端使用 MySQL 8 与 Valkey 7.2 缓存，并通过 Docker Compose + Nginx 完成全栈部署。

> **当前状态**：目标 1～13 全部完成；正式测试文档、TC 34/34 通过、Docker Compose 部署与 TC-31 验收通过；部署栈当前可访问 <http://localhost:8088>（管理员 `admin / Admin@123456`，普通用户 `demo / Demo@123456`）。

## 界面预览

| PC 端 | 手机端 |
|---|---|
| ![PC 首页](docs/testing/screenshots/deployed-home-pc.jpg) | ![手机首页](docs/testing/screenshots/home-mobile.jpg) |
| ![PC 管理后台](docs/testing/screenshots/admin-dashboard-pc.jpg) | ![手机管理后台](docs/testing/screenshots/admin-anime-mobile.jpg) |
| ![PC 番剧详情](docs/testing/screenshots/detail-pc.jpg) | ![手机番剧详情](docs/testing/screenshots/deployed-detail-mobile.jpg) |

更多截图（共 19 张）见 [`docs/testing/screenshots/`](docs/testing/screenshots/)：首页/搜索/详情/追番/个人中心/登录弹窗/手机抽屉、管理后台仪表盘/番剧/用户/评论的 PC 与手机页面，以及部署站点截图。

## 功能特性

- **游客**：首页热门番剧、本季新番（连载中/已完结分组）、标题搜索、番剧详情（简介、标签、制作公司、角色、声优、评分与评论）。
- **注册用户**：注册自动登录、JWT 会话恢复、个人资料与头像上传、修改密码；追番/取消追番；观看进度（`0～总集数`）与个人评分（`1～5`）；仅追番后可评论/回复；评论点赞/取消；评论编辑/删除（保留子回复结构）；我的追番与个人中心统计。
- **管理员**：真实数据仪表盘；番剧新增/编辑/删除（含标签、制作公司关系同步与海报上传，存在追番/评论时禁止删除）；用户搜索/筛选、禁用/启用、角色调整、重置密码；评论状态/关键字筛选、隐藏/显示、单条删除与批量审核；收藏管理 API。
- **双端体验**：PC 顶栏 + 管理侧边栏；手机抽屉导航、单列详情 + 底部固定操作栏、管理后台卡片列表 + 全宽 Drawer 表单；手机关键触控目标 ≥44px；PC `1440×900`、手机 `390×844` 全部页面无横向溢出。
- **后端能力**：Spring Security + JWT + RBAC、统一响应包 `{code, message, data}`、全局异常处理、上传扩展名/Content-Type/大小/魔数校验、CORS 白名单、MyBatis-Plus 13 表规范化模型、Redis（Valkey）缓存详情/列表（TTL 10 分钟、写后事务提交删缓存、缓存异常降级）、健康检查 `/health`。

## 技术栈

| 层次 | 技术 | 版本 |
|---|---|---|
| 前端 | React、TypeScript、Vite、Ant Design、React Router、Axios、js-cookie | React 19.2.4、TypeScript 5.9.3、Vite 8.0.0、Ant Design 6.3.3 |
| 后端 | Spring Boot、Spring Security、MyBatis-Plus、JJWT、Lombok | Spring Boot 3.5.11、MyBatis-Plus 3.5.15、JJWT 0.12.7；Java 目标字节码 17 |
| 数据与缓存 | MySQL Community、Valkey（Redis 7.2 开源分支） | MySQL 8.0.44；Valkey 7.2.14（本地 WSL 服务）/ `valkey/valkey:7.2-alpine`（容器部署） |
| 部署 | Docker Engine、Docker Compose v2、Nginx | Docker 29.1.3、Compose v2.40.3、Nginx 1.24（`nginx:1.24-alpine`） |
| 测试 | JUnit 5 / MockMvc / Mockito、Vitest + React Testing Library、Playwright（本机 Edge） | 后端 43 项、前端 23 项、E2E 12 次执行（11 passed / 1 skipped） |

> 环境安装与镜像加速说明见 [`docs/records/environment-setup.md`](docs/records/environment-setup.md) 与 [`deploy/README.md`](deploy/README.md)。

## 目录结构

```text
AniComGo/
├─ backend/                 # Spring Boot 后端（src/main、src/test、Dockerfile、pom.xml）
├─ frontend/                # React + Vite 前端（src、e2e、Dockerfile、playwright.config.ts）
├─ database/                # schema.sql（13 表 DDL）、seed.sql（种子数据）、README.md
├─ deploy/                  # docker-compose.yml、nginx/default.conf、.env.example、scripts/、README.md
├─ scripts/                 # run-e2e.ps1（临时库 + 后端/Vite + Playwright 一键回归）
├─ docs/
│  ├─ api/openapi.yaml      # OpenAPI 3.0.3 接口契约（29 路径 / 38 操作 / 42 schema）
│  ├─ handoff/              # 项目交接说明、设计基线与追溯表（供文档组撰写正式 Word）
│  ├─ records/              # 目标验证记录（环境、缓存、双端、管理后台、测试、部署等）
│  └─ testing/              # TC用例表、BUG清单、测试报告、results/、screenshots/
├─ reference docs/          # 课程参考模板（保持未改动）
└─ submit docs/             # 正式提交模板（由文档组填写，保持未改动）
```

## 快速开始

### 方式一：Docker Compose 全栈部署（推荐体验）

前置：Windows 11 + WSL2 Ubuntu 24.04（已安装 Docker Engine/Compose）、JDK 17+、Maven、Node.js；宿主 `8088` 端口空闲。本机已配置 WSL Docker 镜像加速与 `.wslconfig vmIdleTimeout`，基础镜像已缓存。

```powershell
# 在仓库根目录执行：构建 jar/dist → docker compose 构建启动四容器 → 等待 /api/health=UP
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action up

# TC-31 部署验收（Nginx 入口、/api 反代、SPA 深链、/uploads 上传访问，共 16 项）
powershell -ExecutionPolicy Bypass -File deploy\scripts\verify.ps1
```

访问 **<http://localhost:8088>**（PC 与手机视口均可）。常用维护命令：

```powershell
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action status         # 容器与健康状态
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action logs           # 最近 120 行日志
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action down           # 停止容器并回收 WSL keepalive（保留数据卷）
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action up -SkipBuild   # 复用已有 jar/dist 启动
powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action reset          # 清空数据卷并从 schema/seed 重新初始化
```

编排说明：四容器为 `mysql`（`mysql:8.0`）、`redis`（`valkey/valkey:7.2-alpine`）、`backend`（`eclipse-temurin:17-jre-alpine`）、`web`（`nginx:1.24-alpine`，宿主 `8088→80`）；仅 `web` 暴露宿主端口。详见 [`deploy/README.md`](deploy/README.md)。

### 方式二：本地开发（前端 5173 + 后端 8080）

```powershell
# 1) 初始化数据库（若 anicomgo 尚未初始化；会重建 13 表并写入种子数据）
$mysql = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe'
$env:MYSQL_PWD = '123456'
& $mysql -uroot -e "CREATE DATABASE IF NOT EXISTS anicomgo DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
& $mysql -uroot --default-character-set=utf8mb4 -D anicomgo -e "SOURCE C:/Users/31216/Desktop/AniComGo/database/schema.sql"
& $mysql -uroot --default-character-set=utf8mb4 -D anicomgo -e "SOURCE C:/Users/31216/Desktop/AniComGo/database/seed.sql"

# 2) 启动 Valkey（WSL Ubuntu-24.04；Windows 重启后需先触发 WSL）
Start-Process wsl.exe -ArgumentList '-d','Ubuntu-24.04','-u','root','--','sleep','infinity' -WindowStyle Hidden
wsl -d Ubuntu-24.04 -u root -- bash -lc "systemctl start valkey-server; valkey-cli ping"   # 期望 PONG

# 3) 启动后端（默认连接本机 MySQL anicomgo 与 localhost:6379 Valkey）
cd backend
mvn -s .mvn\local-settings.xml spring-boot:run
# 或已构建 jar：java -jar target\anicomgo-backend-0.0.1-SNAPSHOT.jar

# 4) 启动前端（Vite 代理 /api 与 /uploads 到 127.0.0.1:8080）
cd ..\frontend
npm ci
npm run dev        # http://localhost:5173
```

> 环境变量均可通过外部设置覆盖（见 `backend/src/main/resources/application.yml`）：`DB_URL`、`DB_USERNAME`、`DB_PASSWORD`、`REDIS_HOST/PORT/PASSWORD/DATABASE`、`JWT_SECRET`、`UPLOAD_SAVE_PATH`、`UPLOAD_BASE_URL`、`CORS_ALLOWED_ORIGINS`。`frontend/.npmrc` 已配置 `include=dev`，`dev` 脚本使用 `cross-env` 处理全局 `NODE_ENV=production` 影响。

### 演示账号

| 用户名 | 密码 | 角色 |
|---|---|---|
| `admin` | `Admin@123456` | 管理员（登录后头像菜单 → 管理后台；或直接访问 `/admin`） |
| `demo` | `Demo@123456` | 普通用户 |

## 自动化测试与验收

```powershell
# 1) 后端 43 项：JUnit 5 + MockMvc + Mockito（需 Valkey 运行；每用例重置 anicomgo_test 为种子状态）
Start-Process wsl.exe -ArgumentList '-d','Ubuntu-24.04','-u','root','--','sleep','infinity' -WindowStyle Hidden
wsl -d Ubuntu-24.04 -u root -- bash -lc "systemctl start valkey-server; valkey-cli ping"
cd backend
mvn -s .mvn\local-settings.xml test

# 2) 前端 23 项 Vitest + 构建 + ESLint
cd ..\frontend
npm test            # 10 files / 23 tests
npm run lint        # 0 errors / 0 warnings
npm run build       # tsc -b && vite build

# 3) 本地 Playwright E2E（自动创建临时库/启后端与 Vite/清理；pc 1440×900 + mobile 390×844）
cd ..
powershell -ExecutionPolicy Bypass -File scripts\run-e2e.ps1

# 4) 部署栈（8088）TC-31 验收与全量 E2E
powershell -ExecutionPolicy Bypass -File deploy\scripts\verify.ps1   # 16/16 PASS
cd frontend
$env:E2E_BASE_URL='http://127.0.0.1:8088'; $env:E2E_API_BASE_URL='http://127.0.0.1:8088/api'
npx playwright test                                                   # 11 passed / 1 skipped（TC-30 仅手机执行）
```

当前质量状态：

| 项目 | 结果 |
|---|---|
| TC-01～TC-34 | **34/34 通过**（TC-31 部署验收 16/16；TC-30 按设计仅手机执行） |
| 后端 JUnit | **43/43 通过**（`BUILD SUCCESS`） |
| 前端 Vitest | **10 文件 / 23 项通过** |
| 本地 Playwright E2E | **11 passed / 1 skipped**（12 次执行，跳过为设计使然） |
| 部署栈 E2E（8088） | **11 passed / 1 skipped** |
| 构建 / ESLint | `BUILD_EXIT=0`；`LINT_EXIT=0`（0 errors / 0 warnings） |
| 性能（NFR-01） | 缓存命中详情 60 次：平均 8.83ms、P50 8.55ms、**P95 11.58ms**（目标 ≤200ms）；列表 P95 10.96ms |
| 缺陷 | 12 项产品缺陷全部关闭，未关闭 0 项 |

## 文档与证据索引

| 文档 | 说明 |
|---|---|
| [`docs/handoff/项目交接说明.md`](docs/handoff/项目交接说明.md) | 项目背景、技术选型、运行方式、团队分工建议、素材索引（供文档组撰写正式 Word） |
| [`docs/handoff/设计基线与追溯表.md`](docs/handoff/设计基线与追溯表.md) | 用户画像、FR-01～20、NFR-01～05、模块、接口、ER/架构、TC-01～34 与追溯矩阵 |
| [`docs/api/openapi.yaml`](docs/api/openapi.yaml) | OpenAPI 3.0.3 接口契约（29 路径 / 38 操作 / 42 schema） |
| [`database/README.md`](database/README.md) | 13 表说明、约束与删除规则、种子数据、初始化命令 |
| [`deploy/README.md`](deploy/README.md) | Docker Compose 架构、一键部署、环境变量、数据卷、重置与排障 |
| [`docs/testing/测试报告.md`](docs/testing/测试报告.md) | 正式测试报告（环境、策略、结果、FR/NFR 覆盖、缺陷分析、性能、风险与结论） |
| [`docs/testing/TC用例表.md`](docs/testing/TC用例表.md) | TC-01～TC-34 详细步骤、实际结果、结论与证据 |
| [`docs/testing/BUG清单.md`](docs/testing/BUG清单.md) | 12 项产品缺陷（全部关闭）与测试工具问题记录 |
| [`docs/testing/results/`](docs/testing/results/) | 后端/Vitest/Playwright/性能/TC-31 原始结果与 JSON |
| [`docs/records/`](docs/records/) | 环境安装、缓存验证、双端响应式、管理后台、自动化测试、测试收口、部署验收、最终回归记录 |
| [`docs/testing/screenshots/`](docs/testing/screenshots/) | 19 张 PC/手机/部署站点截图 |

## 已知限制与说明

- 仅适配 **PC（≥768px）与手机（<768px）** 两档，不做平板专项；验收视口固定 `1440×900` / `390×844`。
- `FR-17` 管理员收藏管理仅提供 API，无独立管理页面；无服务端登出/Token 黑名单（JWT 无状态）；上传文件保存在本地上传卷，生产式部署由 Nginx 托管 `/uploads/`。
- 部署依赖 WSL Docker Engine 与镜像加速配置（本机 Docker Hub 不可直连，已配置 `registry-mirrors`）；WSL 需保持常驻（`.wslconfig vmIdleTimeout` + `deploy.ps1` keepalive），停止请使用 `deploy.ps1 -Action down`。
- 容器首次初始化数据卷后，修改 `database/schema.sql` / `seed.sql` 不会自动重跑，需 `deploy.ps1 -Action reset` 重建数据卷。
- 自动化测试环境依赖本机 MySQL 8、WSL Valkey 与本机 Microsoft Edge；未接入独立 CI 流水线；浏览器自动化覆盖最新版 Edge（Chromium），符合 NFR-03“支持最新版 Chrome/Edge”的范围。
- 前端主 JS chunk 约 1.26MB（gzip 402KB），Vite 有体积提示，后续可按需路由级懒加载，不影响当前课程项目功能与性能目标。
- 正式 Word/PDF 文档、学号姓名、组号、评审记录与答辩材料由文档组按 `submit docs/` 模板填写；本仓库只提供代码、配置、测试与 Markdown 交接/证据文档，`reference docs/` 与 `submit docs/` 模板保持未改动。

## 许可与素材

本项目为课程《软件综合设计开发》作品，仅用于教学演示。使用的主要开源组件：Spring Boot（Apache-2.0）、React / Ant Design（MIT）、MySQL Community（GPLv2，课程学习用途）、Valkey（BSD-3-Clause）、Nginx（BSD-2-Clause）、JUnit（EPL-2.0）、Vitest / Playwright（MIT / Apache-2.0）。页面图片素材来自项目原有本地图库（`frontend/public/gallery/`），仅用于课程演示；未引入付费服务或商业素材。
