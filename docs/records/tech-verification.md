# 目标 2：原工程技术验证记录

- 日期：2026-12-19
- 分支：`main`
- 目的：在重构业务代码前，验证现有前后端能够安装依赖、构建、启动并完成最小联调，同时记录环境阻塞项与处理方式。

## 1. 环境

| 项目 | 版本/状态 |
|---|---|
| 操作系统 | Windows（PowerShell） |
| JDK | Oracle JDK 25.0.1（`pom.xml` 的 `java.version` 为 17） |
| Maven | 3.8.9（系统安装）；本地仓库 `backend/.m2/repository`，通过 `backend/.mvn/local-settings.xml` 指定 |
| Node / npm | Node v24.24.0 / npm 11.21.3；全局环境变量 `NODE_ENV=production` |
| 前端栈 | React 19.2.4 + TypeScript 5.9.3 + Vite 8.0.0 + Ant Design 6.3.3 |
| 后端栈 | Spring Boot 3.5.11 + MyBatis-Plus 3.5.15 |
| 数据库 | MySQL 8.0.44（Windows 服务 `MySQL80` 运行中，旧库 `anicomgo` 可连接，含 4 条番剧） |
| Redis / Nginx / Docker | 尚未安装（目标 7、12 使用，需先安装 WSL2 + Docker Desktop） |
| 浏览器自动化 | 临时安装的 `playwright-core 1.66.1` + 本机 Microsoft Edge（仅用于本次验证，未写入项目依赖） |

## 2. 后端构建与基线测试

在 `backend/` 下执行：

```powershell
mvn -s .mvn\local-settings.xml -DskipTests package
mvn -s .mvn\local-settings.xml test
```

结果：

- `package`：**BUILD SUCCESS**，耗时 03:44，生成 `backend/target/anicomgo-backend-0.0.1-SNAPSHOT.jar`（38,900,406 字节）。构建期间从 Maven Central 下载了 `jna-5.17.0.jar`，说明当前网络可访问中央仓库。
- `test`：**BUILD SUCCESS**，`Tests run: 1, Failures: 0, Errors: 0, Skipped: 0`（现有 `AnicomgoBackendApplicationTests.contextLoads` 空壳测试，时长 4.554s）。
- JDK 25 搭配 Maven 3.8.9 编译 Java 17 目标当前可用，暂不需要安装 JDK 17；后续在目标 7/10 新增依赖时继续观察兼容性。
- 已知告警：IDE 生成的安全密码日志、Mockito 自附加 agent 警告，后续测试阶段处理。

## 3. 前端依赖安装、检查与构建

### 3.1 发现并修复的环境阻塞

全局 `NODE_ENV=production` 导致两个问题：

1. 直接 `npm ci` 只安装了 97 个生产依赖，`node_modules/.bin` 缺失，`eslint`、`tsc`、`vite` 均不可用。
   - 处理：新增 `frontend/.npmrc`，写入 `include=dev`。
   - 验证：在 `NODE_ENV=production` 下清空 `node_modules` 后重新 `npm ci`，安装 **268 个包**，`vite/tsc/eslint/cross-env` 可执行文件均存在，`npm config get omit` 为空。
2. `npm run dev` 启动 Vite 时页面空白并报 `$RefreshSig$ is not defined`，因为 React 开发态刷新转换与 `NODE_ENV=production` 冲突。
   - 处理：新增开发依赖 `cross-env`，将 `dev` 脚本改为 `cross-env NODE_ENV=development vite`。
   - 验证：在继承 `NODE_ENV=production` 的终端执行 `npm run dev -- --host 127.0.0.1 --port 5173`，页面正常挂载。

### 3.2 代理配置

`frontend/vite.config.ts` 已修改：

- 删除 `allowedHosts: ['frp-dog.com']` 与远端目标 `https://frp-dry.com:29960`；
- `/api` 代理目标改为 `http://localhost:8080`，保留去 `/api` 前缀的 rewrite；
- 新增 `/uploads` 代理到 `http://localhost:8080`，为后续本地上传访问做准备。

### 3.3 lint 与 build 结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run build` | **通过**（`BUILD_EXIT=0`） | 3081 个模块（首次 16.78s，复验缓存 0.69s）；生成 `frontend/dist`（index.html、JS 1246.67 kB / gzip 397.67 kB、CSS 0.27 kB、background.jpg 及 20 张 `gallery` 图片）。Vite 提示 JS chunk >500 kB，后续优化。 |
| `npm run lint` | **未通过**（`LINT_EXIT=1`） | 61 errors、1 warning：主要为旧代码的 `no-explicit-any`、未使用 catch 变量、`react-hooks/set-state-in-effect`（`ProfilePage.tsx`）；不阻塞构建，计划在前端重构目标 6/8/9 中清除并在目标 10 作为质量门槛。 |

## 4. 启动与联调验证

验证步骤：启动 `backend/target/anicomgo-backend-0.0.1-SNAPSHOT.jar`（连接旧库 `anicomgo`）与 Vite 开发服务器（`127.0.0.1:5173`），通过代理访问接口，并用 Edge 无头浏览器渲染首页。

### 4.1 接口与代理

```text
GET http://127.0.0.1:8080/health
{"code":200,"message":"成功","data":{"status":"UP","service":"AniComGo backend"}}

GET http://127.0.0.1:5173/api/animes?page=1&size=5  （经 Vite 代理）
id  title
1   孤独摇滚！
2   药屋少女的呢喃
3   葬送的芙莉莲
4   进击的巨人
```

- 说明：返回的 `posterUrl` 仍为旧的外网 `https://frp-dry.com:...` 地址，属于目标 3/6 的替换范围；当前接口链路本身正常。

### 4.2 页面渲染

使用 Playwright 驱动本机 Edge，视口 1440×900 打开 `http://127.0.0.1:5173/`：

```text
TITLE=front_ended
BODY_LENGTH=151
BODY_HEAD=AniComGo 热门番剧 本季新番 我的追番 登 录 大家都在看 🔥 查看更多 > 全12话 孤独摇滚！ 日常 音乐 3.6 更新至第10话 药屋少女的呢喃 宫廷悬疑 4.0 更新至第10话 葬送的芙莉莲 奇幻冒险 3.9 全75话 进击的巨人 动作 史诗 4.1 AnimeComGo ©2026
HAS_ANIME=true
HAS_ERROR_TEXT=false
```

- 截图：`docs/records/screenshots/tech-verification-home-pc.png`（503,179 字节）。
- 控制台非阻塞告警：Ant Design 6 提示 `Modal destroyOnClose` 已弃用（改用 `destroyOnHidden`）与 `Tag bordered={false}` 已弃用（改用 `variant="filled"`），在前端重构中修复。
- `index.html` 的标题仍为 `front_ended`、`lang="en"`，按计划在目标 8 修正。

## 5. 结论与遗留事项

- 现有工程在修复 `NODE_ENV=production` 环境干扰后，**后端可构建、可启动、可测试，前端可安装、可构建、可代理联调并渲染数据库数据**；技术路线可行，无需安装 JDK 17。
- 遗留到后续目标处理：
  1. 61 条 ESLint 错误与 Ant Design 弃用告警（目标 6/8/9/10）。
  2. 旧的外网图片地址与旧 5 表脚本（目标 3/6）。
  3. JS 包体积较大（1.5 MB），后续视时间做路由懒加载/拆包。
  4. 未安装 WSL2/Docker/Redis/Nginx（目标 7/12 前需完成）。
- 本次目标改动的文件：`frontend/vite.config.ts`、`frontend/package.json`、`frontend/package-lock.json`、`frontend/.npmrc`、`docs/records/tech-verification.md`、`docs/records/screenshots/tech-verification-home-pc.png`。
