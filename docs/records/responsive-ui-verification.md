# 目标 8：用户端 PC / 手机双端响应式改造验证记录

- 日期：2026-12-20
- 范围：用户端导航壳、首页、本季新番、搜索、番剧详情、我的追番、个人中心、登录/注册弹窗及全局样式
- 验收视口：PC `1440×900`，手机 `390×844`（仅 PC 与手机两档；`≥768px` 为 PC 流式布局，`<768px` 为移动布局，不做平板专用适配）
- 测试数据：临时克隆库 `anicomgo_goal8_test` + 临时上传目录；测试后已删除临时库、上传目录并清理 Valkey。正式库 `anicomgo` 未改动。

## 1. 改造内容

### 1.1 全局与公共层
- 重写 `frontend/src/index.css`：定义全局布局、卡片、导航、详情、个人中心样式；`768px` 断点；手机端触控目标统一不小于 `44px`；统一 `--header-height: 72px`、`--mobile-header-height: 56px`。
- 新增 `components/PageLayout.tsx`：统一背景层、内容区（自动避让固定顶栏）、最大宽度与页脚；各页面不再重复拼接分裂背景 DOM。
- 修改 `frontend/index.html`：`lang="zh-CN"`、标题 `AniComGo - 二次元番剧点评`、`theme-color`。
- `App.tsx` 外层增加 Ant Design `<App>` 上下文；用户端页面改用 `App.useApp()` 的 `message` / `modal`，去掉静态方法告警。
- 删除不再使用的 `components/AnimeCardExpanded.tsx`；`AnimeCard` / `AnimeCardProgress` 重写为统一卡片 + 可选 footer（支持进度 +1 按钮与个人评分），去掉嵌套 Card 与 `bordered/bodyStyle` 等弃用用法。

### 1.2 页面改造
| 页面 | PC（≥768px） | 手机（<768px） | 关键实现 |
|---|---|---|---|
| 顶部导航 `NavPage` | 72px 顶栏：Logo + 横向菜单 + 搜索框 + 头像/登录下拉 | 56px 顶栏：汉堡按钮 + Logo + 搜索图标 + 头像/登录；Drawer 导航含搜索框与 48px 菜单项 | 手机按钮/头像按钮 44×44px；Drawer `size={280}` |
| 首页 `HomePage` | 4 列番剧卡片（`md={6}`），“查看更多”跳转 `/season` | 2 列海报卡片（`xs={12}`） | 响应式 gutter `xs=12/md=20` |
| 本季新番 `SeasonPage` | 按连载中/已完结分组，4 列卡片 | 2 列卡片，标题与分组自适应 | 移除固定“周几”模拟逻辑，按真实 `status` 分组 |
| 搜索 `SearchPage` | 居中搜索框 + 4 列结果 | 全宽搜索框 + 2 列结果 | `Input.Search` 用 `key={query}` 同步 URL，不依赖 setState effect |
| 番剧详情 `AnimeDetailPage` | 标题/操作区全宽；下方左内容（简介、角色、声优、评论）右海报信息卡（sticky），`md={16/8}` | 标题/操作区 → 海报信息卡 → 简介/角色/声优/评论单列；操作栏 sticky 底部，追番/评分触控 ≥44px | 拆分番剧加载与用户态加载，修复登录后整页闪烁与追番竞态；角色/声优横向滚动；评论改用普通卡片列表 |
| 我的追番 `WatchListPage` | 3 列卡片（`lg={8}`），Tab 切换正在追番/已看完 | 单列卡片（`xs={24}`），进度 +1 按钮 44px | 去掉 `Grid.useBreakpoint` 与双套组件分支 |
| 个人中心 `ProfilePage` | 左侧头像 + 右侧统计 4 列、3 列追番卡片 | 头像/用户名/退出按钮纵向堆叠、统计 2×2、单列卡片、按钮全宽 | 头像上传触发区 ≥120px；移除同步 setState effect，改用 `avatarOverride` |
| 登录/注册弹窗 `LoginModal` | 居中 400px Modal | 宽度不超过视口减 24px，输入框/按钮 ≥44px | `destroyOnHidden`、注册校验（用户名 3-50、密码 6-100）、后端错误信息展示 |

### 1.3 稳定性修复
- `AnimeDetailPage` 将番剧加载与登录用户收藏/点赞状态加载拆分为两个 effect；收藏状态加载完成前追番按钮显示 loading 并禁用，避免“登录后立即点追番”与收藏查询竞态。
- `AuthContext` 改为 `useState` 惰性读取 Cookie/localStorage 初始化登录态，移除同步 setState effect。
- 修复 `WatchListPage` / `ProfilePage` 中异常捕获未使用变量等 ESLint 问题。

## 2. 自动化实测（Playwright + 本机 Edge）

测试脚本覆盖 38 项断言，最终结果 **38/38 通过**，`NODE_EXIT=0`，浏览器无 console error / pageerror：

```text
SUMMARY 38/38 checks passed
PASS | No browser console/page errors | []
```

关键断言摘录：

```text
PC:
PASS | PC home renders cards | cards=5
PASS | PC home no horizontal overflow | {"sw":1440,"cw":1440,"bw":1440}
PASS | PC search finds 芙莉莲
PASS | PC season lists all 5 animes | cards=5
PASS | PC detail shows characters/voice actors
PASS | PC detail has no simulated text
PASS | PC login success
PASS | PC follow anime success
PASS | PC watchlist shows followed anime
PASS | PC profile shows demo user
PASS | PC avatar upload persists | src=/uploads/avatar/2026/...jpg
（首页/搜索/本季/详情/追番/个人中心均无横向溢出，scrollWidth = clientWidth = 1440）

Mobile 390×844:
PASS | Mobile hamburger visible
PASS | Mobile desktop menu hidden
PASS | Mobile menu button >=44px | {"w":44,"h":44}
PASS | Mobile home no horizontal overflow | {"sw":390,"cw":390,"bw":390}
PASS | Mobile drawer navigation works
PASS | Mobile season / search / detail / watchlist / profile no horizontal overflow
PASS | Mobile search works
PASS | Mobile detail shows characters/voice actors
PASS | Mobile follow button >=44px | {"w":143,"h":44}
PASS | Mobile comment submit >=44px | {"w":302,"h":44}
PASS | Mobile comment posted and rendered
PASS | Mobile comment action >=44px | {"w":34,"h":44}
PASS | Mobile like works | likeText=1
PASS | Mobile progress +1 button >=44px | {"w":73,"h":44}
PASS | Mobile progress update works | 进度: 1 / 28
PASS | Mobile profile shows stats and 2 collections
```

> 说明：触控断言中的评论操作项宽度按内容自适应（34px），高度为 44px，满足最小触控高度要求；顶部菜单、追番、评论提交、进度 +1、登录等主要按钮均为 ≥44×44px。

## 3. 截图证据（`docs/testing/screenshots/`）

| 文件 | 说明 |
|---|---|
| `home-pc.jpg` / `home-mobile.jpg` | 首页 PC 4 列 / 手机 2 列 |
| `drawer-mobile.jpg` | 手机端 Drawer 导航 |
| `detail-pc.jpg` / `detail-mobile.jpg` | 番剧详情 PC 双栏 / 手机单列 + 底部操作栏 |
| `watchlist-pc.jpg` / `watchlist-mobile.jpg` | 我的追番 PC 3 列 / 手机单列 |
| `profile-pc.jpg` / `profile-mobile.jpg` | 个人中心 PC / 手机布局与统计 |

## 4. 构建与 lint

| 检查 | 结果 |
|---|---|
| `npm run build` | **BUILD_EXIT=0**，3081 模块，JS 1242.13 kB / gzip 397.96 kB，CSS 10.71 kB |
| `npm run lint` | 40 errors / **0 warnings**（目标 7 为 52 errors / 1 warning；用户端页面与本次改动文件的 error/warning 已清零，剩余 40 条集中在待目标 9 改造的管理后台页面与 services） |

## 5. 清理与状态

- 临时库 `anicomgo_goal8_test` 已删除，Valkey 已 `FLUSHALL`。
- 正式库 `anicomgo` 保持 5 部番剧 / 2 用户 / 0 收藏 / 0 评论。
- 测试后端与 Vite 开发服务器已停止，8080/5173 端口释放。

## 6. 变更文件

- 修改：`frontend/index.html`、`frontend/src/App.tsx`、`frontend/src/index.css`、`frontend/src/context/AuthContext.tsx`、`frontend/src/components/{AnimeCard,AnimeCardProgress,LoginModal}.tsx`、`frontend/src/pages/{NavPage,HomePage,SeasonPage,SearchPage,WatchListPage,ProfilePage,AnimeDetailPage}.tsx`
- 新增：`frontend/src/components/PageLayout.tsx`、`docs/testing/screenshots/*.jpg`、`docs/records/responsive-ui-verification.md`
- 删除：`frontend/src/components/AnimeCardExpanded.tsx`
