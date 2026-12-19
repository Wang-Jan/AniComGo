# 目标 9：管理后台 PC / 手机适配与真实统计验证记录

- 日期：2026-12-20
- 范围：`AdminLayout`、`Dashboard`、`AnimeMgt`、`UserMgt`、`CommentAudit`、管理相关服务类型重构与前端 lint 清零
- 验收视口：PC `1440×900`，手机 `390×844`
- 测试数据：临时克隆库 `anicomgo_goal9_test` + 临时上传目录；测试后已删除临时库、上传目录并清理 Valkey。正式库 `anicomgo` 未改动。

## 1. 改造内容

### 1.1 管理布局 `AdminLayout`
- PC：左侧 200px 可折叠深色 Sider + 64px 顶栏（页面标题、欢迎语、头像菜单）；Sider 与顶栏 sticky。
- 手机：隐藏 Sider，56px 顶栏显示汉堡按钮（44×44px）+ 页面标题 + 头像菜单；导航收进左侧 Drawer（仪表盘、番剧管理、用户管理、评论审核、返回前台）。
- 头像按钮 44×44px，使用 `<button>` 提升可访问性；用户头像为空时不传空字符串给 `src`。

### 1.2 管理仪表盘 `Dashboard`（真实统计）
- 删除写死的 `0` 与虚假“总浏览量 93210”“系统健康 99.9%”。
- 通过现有接口并发获取真实数据并展示：
  - 顶部统计卡：番剧总数、用户总数、评论总数、已完结番剧；
  - 第二行：番剧状态分布（连载中/已完结）、用户状态分布（正常/禁用）。
- 数据来源：`GET /animes?status=`、`GET /admin/users?status=`、`GET /admin/comments`，提供“刷新数据”按钮与 loading 状态。

### 1.3 番剧管理 `AnimeMgt`
- PC：Table 展示海报、标题、标签、集数、评分、状态、操作；新增/编辑使用 680px Modal；删除前 `modal.confirm`，后端存在追番/评论时显示真实错误信息。
- 手机：卡片列表（海报 + 标题 + 状态/评分/集数/标签 + 44px 操作按钮）+ 分页；新增/编辑使用右侧全宽 Drawer（`size="100%"`，390px 视口下宽 390px）+ 底部取消/保存按钮。
- 表单字段：标题、海报上传（JPG/PNG/WebP，≤2MB）、集数、评分（0～5）、状态（1/2）、标签（`Select mode="tags"`，可输入新标签）、制作公司、简介（最多 1000 字）。
- 移除数据库不存在的“类型”字段与展示列；保存时正确提交 `rating`、逗号形式的 tags/studios，并保留原 `release_date`。

### 1.4 用户管理 `UserMgt`
- 新增工具栏：用户名搜索、角色筛选、状态筛选（分页查询）。
- PC：Table 展示 ID/头像/用户名/角色/状态/注册时间；手机：用户卡片列表 + 分页。
- 完整操作：禁用/启用（管理员账号不显示禁用按钮）、重置密码（Modal 表单 6～100 位）、设为管理员/取消管理员（`modal.confirm`，禁止修改当前登录管理员自己的角色）。
- 重置密码与状态/角色接口失败时展示后端真实消息。

### 1.5 评论审核 `CommentAudit`
- 工具栏：状态筛选（已通过/已隐藏）、评论内容关键字搜索、批量隐藏、批量显示（显示已选数量）。
- PC：Table + 行选择，展示 ID、用户 ID、番剧 ID、内容（Tooltip）、状态、创建时间、操作；手机：卡片列表（复选框 + 用户/番剧/状态/时间/内容 + ≥44px 操作按钮）+ 分页。
- 操作：隐藏/显示、删除（二次确认）、批量隐藏/批量显示；操作后刷新当前页与总数。

### 1.6 服务与工程清理
- 新增 `services/apiTypes.ts`（`ApiResponse`、`PageData`、`ApiUser`、`mapUserFromApi`、`getApiErrorMessage`）。
- 重写 `authService`、`userService`、`commentService`、`fileService`，移除全部 `any`，补充 `updateRole`、`resetPassword`、`deleteCommentAdmin`、`batchAuditComments`、筛选参数；`animeService` 写操作失败时抛出后端消息。
- 将 `AuthContext` 拆分为 `auth-context.ts`（Context + `useAuth`）与 `AuthContext.tsx`（仅 `AuthProvider`），解决 react-refresh 仅导出组件告警。
- 新增 `utils/useIsMobile.ts`（`matchMedia('(max-width: 767px)')`），管理页面统一使用 `768px` 断点。
- 管理页面全部改用 `App.useApp()` 的 `message` / `modal`，清理 AntD 6 弃用属性（`Drawer size`、`Descriptions styles.label`、`Statistic styles.content` 等）。

## 2. 自动化实测（Playwright + 本机 Edge）

最终结果：**35/35 项断言通过**，`NODE_EXIT=0`，无浏览器 console/pageerror。

```text
SUMMARY 35/35 checks passed
PASS | No browser console/page errors | []
```

关键断言：

```text
PC:
PASS | Seed comments for audit | A=200 B=200
PASS | PC admin login success
PASS | PC dashboard shows real counts | {"番剧总数":"5","用户总数":"2","评论总数":"2","已完结番剧":"4","连载中":"1","已完结":"4","正常":"2","禁用":"0"}
PASS | PC dashboard removed fake metrics
PASS | PC admin dashboard no horizontal overflow
PASS | PC anime table lists 5 animes | rows=5
PASS | PC admin create anime via modal + poster upload
PASS | PC admin edit anime rating | 目标9测试番剧 日常 12 4.6 连载中
PASS | PC admin delete anime
PASS | PC admin reset user password
PASS | PC admin disable user / enable user
PASS | PC admin hide / show / delete comment
PASS | PC admin batch hide comment

Mobile 390×844:
PASS | Mobile admin dashboard real counts | 番剧总数 5 / 用户总数 2 / 连载中 1 / 已完结 4
PASS | Mobile admin menu button visible & >=44px
PASS | Mobile admin hides desktop sider
PASS | Mobile anime cards replace table（5 张卡片，无 Table）
PASS | Mobile anime form uses full-width Drawer | {"w":390,"h":844}
PASS | Mobile anime Drawer save button >=44px | {"w":64,"h":44}
PASS | Mobile user action button >=44px | {"w":82,"h":44}
PASS | Mobile admin disable user
PASS | Mobile admin show comment
PASS | 所有管理页面无横向溢出（scrollWidth = clientWidth = 1440 / 390）
```

- 统计数字与数据库/接口一致：种子库 5 部番剧（连载中 1、已完结 4）、2 个用户（正常 2、禁用 0）、种子评论 2 条；PC 审核删除 1 条后，手机端仪表盘评论总数实时变为 1。
- 删除番剧、删除评论均使用二次确认；重置密码、禁用/启用、隐藏/显示/删除/批量隐藏均实测生效（仅作用于临时克隆库）。

## 3. 截图证据（`docs/testing/screenshots/`）

| 文件 | 说明 |
|---|---|
| `admin-dashboard-pc.jpg` / `admin-dashboard-mobile.jpg` | 真实统计仪表盘 PC / 手机 |
| `admin-anime-pc.jpg` / `admin-anime-mobile.jpg` | 番剧管理 PC 表格 / 手机卡片 |
| `admin-users-pc.jpg` / `admin-users-mobile.jpg` | 用户管理 PC 表格 / 手机卡片 |
| `admin-comments-pc.jpg` / `admin-comments-mobile.jpg` | 评论审核 PC 表格 / 手机卡片 |

## 4. 构建与 lint

| 检查 | 结果 |
|---|---|
| `npm run build` | **BUILD_EXIT=0**，3084 模块，JS 1257.90 kB / gzip 401.76 kB，CSS 13.53 kB |
| `npm run lint` | **LINT_EXIT=0**（0 errors / 0 warnings）；目标 8 结束时为 40 errors / 0 warnings，本次全部清零 |

## 5. WSL/Valkey 稳定性修复

- 测试期间发现：Windows 端执行一次性 `wsl` 命令后，WSL2 虚拟机在无前台会话时可能空闲关闭，导致 Valkey 停止、后端日志出现 `Connection refused: localhost:6379`。
- 已在用户级配置 `C:\Users\31216\.wslconfig` 写入：
  ```ini
  [wsl2]
  vmIdleTimeout=86400000
  ```
  （24 小时空闲超时；`wsl --shutdown` 后重启验证 `valkey-cli ping -> PONG` 且 Windows `127.0.0.1:6379` 可连接）。
- 说明：长跑演示/测试时仍建议保留一个 WSL 前台会话（如 `wsl -d Ubuntu-24.04 -u root -- sleep infinity`）或使用目标 12 的部署脚本拉起并检查 Valkey；该经验已同步到环境文档。

## 6. 数据清理与状态

- 临时库 `anicomgo_goal9_test` 已删除；临时上传目录、临时 SQL 已清理；Valkey 已 `FLUSHALL`。
- 正式库 `anicomgo` 保持 5 部番剧 / 2 用户 / 0 收藏 / 0 评论；`anicomgo_test` 保持脚本验证用种子状态。
- 测试后端、Vite 开发服务器、WSL keepalive 进程均已停止。

## 7. 变更文件

- 修改：`frontend/src/layout/AdminLayout.tsx`、`frontend/src/pages/admin/{Dashboard,AnimeMgt,UserMgt,CommentAudit}.tsx`、`frontend/src/context/AuthContext.tsx`、`frontend/src/services/{authService,userService,commentService,fileService,animeService}.ts`、`frontend/src/pages/{NavPage,AnimeDetailPage}.tsx`、`frontend/src/index.css`
- 新增：`frontend/src/context/auth-context.ts`、`frontend/src/services/apiTypes.ts`、`frontend/src/utils/useIsMobile.ts`、`docs/testing/screenshots/admin-*.jpg`、`docs/records/admin-console-verification.md`
- 环境：`C:\Users\31216\.wslconfig`（本地用户配置，不入库）
