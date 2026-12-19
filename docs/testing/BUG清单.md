# AniComGo 缺陷清单（BUG 清单）

- 版本：v1.0（目标 11 汇总版）
- 日期：2026-12-20
- 说明：本清单汇总项目开发与测试过程中发现并修复的缺陷。所有条目均已关闭（修复 + 回归验证）；当前**未关闭产品缺陷 0 项**。测试脚本/环境搭建类问题单独列在文末，不计入产品缺陷。

## 1. 缺陷统计

| 严重级别 | 数量 | 已关闭 | 未关闭 |
|---|---|---|---|
| 高（安全/核心可用性） | 3 | 3 | 0 |
| 中（功能/数据一致性/环境可靠性） | 5 | 5 | 0 |
| 低（兼容/控制台/代码质量） | 4 | 4 | 0 |
| **合计** | **12** | **12** | **0** |

| 编号 | 严重级别 | 关联模块 / TC | 问题简述 | 修复提交 | 状态 |
|---|---|---|---|---|---|
| BUG-01 | 高 | 安全 / M-01、M-02、M-04、M-06；TC-15、TC-24 | 旧用户接口暴露实体与敏感字段；`/collections` 未按当前用户隔离，存在越权风险 | `a7191fe` | 已关闭 |
| BUG-02 | 高 | 安全 / M-07；TC-07、TC-25 | 上传仅校验扩展名、保存路径固定且文件名可预测，可伪造图片或路径穿越 | `a7191fe` | 已关闭 |
| BUG-03 | 中 | 功能 / M-03；TC-11 | 番剧详情页存在模拟剧情文本，角色/声优关系未真实展示 | `caf5300` | 已关闭 |
| BUG-04 | 中 | 数据一致性 / M-03、M-06；TC-20、TC-34 | 番剧 tags/studios 旧冗余列与关联表不同步，新增/编辑后关系丢失 | `be5164b`、`caf5300` | 已关闭 |
| BUG-05 | 中 | 功能 / M-06；TC-32 | 管理仪表盘统计写死为 0，并显示虚假“总浏览量 93210 / 系统健康 99.9%” | `d3774d3` | 已关闭 |
| BUG-06 | 高 | 可用性 / M-09；TC-28、TC-29 | 手机端缺少抽屉导航、卡片列数固定、触控偏小并出现横向溢出 | `f65bdf6` | 已关闭 |
| BUG-07 | 中 | 功能/并发 / M-03、M-04；TC-12、TC-29 | 登录后详情页整页闪烁；登录后立即点击“追番”偶发失效（目标 8 Playwright 测试发现） | `f65bdf6` | 已关闭 |
| BUG-08 | 低 | 控制台兼容 / M-02、M-09；TC-06、TC-28、TC-29 | 用户头像为空时向 `<Avatar src="">` 传入空字符串，浏览器控制台报错 | `d3774d3` | 已关闭 |
| BUG-09 | 低 | 控制台兼容 / M-09；TC-28、TC-29、TC-30 | Ant Design 6 弃用属性与静态方法告警（Drawer width、Divider type、List、Descriptions labelStyle、Statistic valueStyle、静态 message/modal） | `f65bdf6`、`d3774d3` | 已关闭 |
| BUG-10 | 中 | 环境/可靠性 / M-08；TC-26、TC-27 | WSL2 空闲关闭导致 Valkey 停止，后端日志出现 Redis `Connection refused` | `d3774d3` | 已关闭 |
| BUG-11 | 低 | 代码质量 / 全局 | 前端 ESLint 遗留 52 errors / 1 warning（any、未使用变量、effect 同步 setState、fast-refresh 等） | `f65bdf6`、`d3774d3` | 已关闭 |
| BUG-12 | 低 | 兼容/控制台 / M-06；TC-22 | 管理后台重置密码弹窗在移动端首次打开时出现 `useForm` 未连接告警（目标 11 E2E 发现） | 目标 11 提交 | 已关闭 |

## 2. 缺陷详情与回归验证

### BUG-01（高）旧用户接口信息暴露与收藏未隔离
- **发现阶段/方式**：目标 5 安全与契约审查（对照 FR-10、NFR-02）。
- **描述与影响**：旧 `/users`、`/users/{id}` 等接口直接返回用户实体；`/collections` 未强制限定当前登录用户；管理端用户列表使用实体 DTO，存在返回口令字段风险。
- **根因**：早期原型接口未按资源归属与最小暴露原则设计。
- **修复**：删除旧用户接口及冗余 Avatar 服务；`/admin/users` 改为 `UserProfileResponse` 安全 DTO；`GET /collections` 强制当前用户并支持 `animeId` 过滤；`PUT /collections/anime/{animeId}` 支持更新进度/评分；删除收藏增加归属/管理员校验。
- **回归证据**：`AuthApiTest.tc24`（普通用户 403、用户响应无 `"password"`）、`CollectionApiTest.tc15`（收藏隔离、越权删除 403）全部通过；`docs/records/security-contract-verification.md`。

### BUG-02（高）图片上传校验不足
- **发现阶段/方式**：目标 5 安全审查（FR-19、NFR-02）。
- **描述与影响**：只检查扩展名，未校验真实文件头与 Content-Type；固定路径/文件名可能被遍历或伪造图片。
- **修复**：`POST /upload` 校验非空、大小 ≤2MB、扩展名白名单（jpg/jpeg/png/webp）、Content-Type 白名单、魔数（JPEG/PNG/WebP）与扩展名/Content-Type 一致性；类型白名单（common/avatar/poster）；UUID 随机文件名 + 年份/类型目录 + 规范化路径确保不逃逸上传根目录；返回相对路径 `/uploads/...`。
- **回归证据**：`AuthApiTest.tc07AndTc25`（合法 PNG 成功并可 GET；伪造 jpg、gif、PNG 伪装 jpg、2MB+1、匿名上传全部符合预期）。

### BUG-03（中）详情页模拟文本与角色/声优缺失
- **发现阶段/方式**：目标 6 契约与页面核对（FR-07）。
- **描述与影响**：详情页展示“模拟的更多剧情文本”，角色/声优数据未随接口展示，信息不真实。
- **修复**：后端 `AnimeResponse` 组装 tags/studios/characters/voiceActors 嵌套 DTO；前端 `animeService` 映射并展示真实角色/声优，删除模拟文本。
- **回归证据**：`AnimeApiTest.tc11`（详情关系与 `/gallery` 本地图片）、E2E 详情页断言（含伊地知星歌/青山吉能、不含模拟文本）。

### BUG-04（中）番剧标签/制作公司关系不同步
- **发现阶段/方式**：目标 3/6 数据库规范化与关系同步核对（FR-14、NFR-04）。
- **描述与影响**：`animes.tags/studios` 冗余列与字典关联表并存，新增/编辑后关联数据不一致，删除也无法保证清理。
- **修复**：移除冗余列，落地 13 表（字典表 + 关联表）；新增/修改在事务中拆分并同步 `anime_tags`/`anime_studios`；删除前检查收藏/评论，存在关联返回 400；外键 CASCADE/RESTRICT 由数据库约束兜底。
- **回归证据**：`AnimeApiTest.tc20`（关联表同步与旧关系清理）、`tc21`（含追番拒绝删除、干净番剧关联清理）、`DatabaseConstraintTest`（13 表/外键/CHECK）。

### BUG-05（中）管理仪表盘虚假统计
- **发现阶段/方式**：目标 9 管理后台审查（FR-18）。
- **描述与影响**：仪表盘统计写死为 0，并展示虚假“总浏览量 93210”和“系统健康 99.9%”，无法反映真实数据。
- **修复**：删除全部虚假指标；并发调用 `/animes`、`/admin/users`、`/admin/comments` 获取真实总数与状态分布（番剧总数/连载中/已完结/用户总数/正常/禁用/评论总数）；提供刷新按钮。
- **回归证据**：`AdminApiTest.tc32`（与数据库 COUNT 一致）、`Dashboard.test.tsx`、Playwright 双端仪表盘与 API 总数核对、无虚假文案断言。

### BUG-06（高）手机端布局与导航不可用
- **发现阶段/方式**：目标 8 双端改造前走查（NFR-03）。
- **描述与影响**：手机端沿用桌面顶栏/固定宽度，缺少抽屉导航；卡片列数在窄屏挤压；触控目标偏小；部分页面出现横向溢出。
- **修复**：建立 `768px` 两档断点与 44px 触控规范；重写全局响应式样式与 `PageLayout`；新增手机顶栏 + 汉堡按钮 + 左 Drawer；首页/本季/搜索 PC 4 列 / 手机 2 列，详情手机单列 + 底部 sticky 操作栏，追番/个人中心手机单列；删除冗余 `AnimeCardExpanded`。
- **回归证据**：目标 8 Playwright 38/38；目标 10/11 E2E pc/mobile 全部页面 `scrollWidth=clientWidth`、触控高度 ≥44px；截图 `docs/testing/screenshots/`。

### BUG-07（中）登录后详情页闪烁与追番竞态
- **发现阶段/方式**：目标 8 Playwright 测试“登录后立即点击追番”偶发失败（TC-12/TC-29 相关）。
- **描述与影响**：登录状态变化触发番剧数据与收藏数据同一 effect 重载，页面整页 spinner 闪回；旧按钮事件闭包读取到未登录状态或收藏查询覆盖刚提交的收藏，导致追番失败。
- **根因**：番剧加载、收藏查询、评论加载耦合在同一 effect，且收藏查询完成前追番按钮可点击。
- **修复**：拆分为“按 id 加载番剧”和“按 id+user 加载收藏/评论状态”两个 effect；增加 `collectionReady` 状态，用户已登录且收藏状态加载中时追番按钮 loading + disabled；失败不覆盖已成功追番状态。
- **回归证据**：目标 8 Playwright 38/38；目标 10/11 E2E 注册→刷新→追番稳定通过，无页面闪烁报错。

### BUG-08（低）空头像 src 控制台报错
- **发现阶段/方式**：目标 9 调试管理后台登录时发现浏览器 console error：“An empty string ("") was passed to the src attribute”。
- **描述与影响**：后端用户未设置头像时接口返回空值，前端映射为 `''` 并传给 AntD `Avatar src`，触发浏览器错误日志，影响“无 console error”验收。
- **修复**：`mapUserFromApi` 保持模型默认空串；所有 `<Avatar>` 使用 `src={... || undefined}`（导航、管理布局、评论区等）。
- **回归证据**：目标 9 Playwright 35/35 无 console error；目标 10/11 E2E 全部用例断言 `errors=[]`。

### BUG-09（低）Ant Design 6 弃用属性与静态方法告警
- **发现阶段/方式**：目标 8/9 Playwright 测试收集 console error 时发现。
- **描述与影响**：`Drawer width`、`Divider type`、`List`、`Descriptions labelStyle`、`Statistic valueStyle` 等弃用属性，以及静态 `message/modal` 无法消费主题上下文，均以 console.error 输出警告；`List` 将在下个大版本移除。
- **修复**：Drawer 改 `size`；Divider 改 `vertical`；评论区改为普通 div 卡片列表；Descriptions 改 `styles.label`；Statistic 改 `styles.content`；`App.tsx` 增加 AntD `<App>` 上下文，页面改用 `App.useApp()` 的 `message/modal`；Modal 改 `destroyOnHidden`。
- **回归证据**：目标 8 Playwright 38/38 无 console/pageerror；目标 9 35/35 无 console/pageerror；目标 10/11 E2E 全部 `errors=[]`。

### BUG-10（中）WSL 空闲关闭导致 Valkey 停止
- **发现阶段/方式**：目标 9 管理后台 E2E 运行期间后端日志出现 `Cannot reconnect ... Connection refused: localhost/127.0.0.1:6379`，登录/接口测试异常。
- **描述与影响**：Windows 端一次性 `wsl` 命令退出后 WSL2 虚拟机空闲关闭，Valkey 随之中断；缓存请求超时、健康检查降级，影响自动化和本地演示稳定性。
- **修复**：用户级 `C:\Users\31216\.wslconfig` 增加 `[wsl2] vmIdleTimeout=86400000`（24 小时）；`scripts/run-e2e.ps1` 启动后台 `wsl ... sleep infinity` 保持 VM 常驻并校验 `PONG`；环境文档同步说明。
- **回归证据**：目标 10 后端测试 43/43 稳定通过（含缓存/健康检查）；目标 10/11 E2E 多次运行均 `Valkey PONG`、`backend healthy` 且通过。

### BUG-11（低）前端 ESLint 历史债务
- **发现阶段/方式**：目标 2 前端构建验收（当时 52 errors / 1 warning）。
- **描述与影响**：大量 `any`、未使用变量与参数、effect 内同步 setState、AuthContext fast-refresh 导出问题，降低可维护性并阻塞质量门禁。
- **修复**：目标 8 重写用户端页面、清理未使用导入与 effect 依赖；目标 9 新增 `apiTypes`/`useIsMobile`，重写 services 移除 `any`，拆分 `auth-context.ts` 与 `AuthContext.tsx`，管理页面去掉全部弃用/未使用写法。
- **回归证据**：`npm run lint` 由 52 errors / 1 warning → 目标 8 的 40 errors / 0 warnings → 目标 9/10/11 均为 **0 errors / 0 warnings**（`LINT_EXIT=0`）。

### BUG-12（低）管理后台重置密码弹窗 `useForm` 未连接告警
- **发现阶段/方式**：目标 11 新增 E2E 用例“管理员重置用户密码并调整角色（TC-22 UI）”在手机端运行时捕获 console error：`Warning: Instance created by useForm is not connected to any Form element`。
- **根因**：`UserMgt` 的重置密码 Modal 使用 `destroyOnHidden`，关闭时表单卸载；`openResetPassword` 在 Modal 打开前调用 `passwordForm.resetFields()`，此时表单实例未连接。
- **修复**：Modal 改为 `forceRender` 保持表单挂载并移除 `destroyOnHidden`（`frontend/src/pages/admin/UserMgt.tsx`），每次打开弹窗前 `resetFields()` 均可正常连接。
- **回归证据**：目标 11 最终 E2E 全部通过（TC-22 UI PC/手机均无 console error）；`errors=[]` 断言通过；Vitest 23/23、后端 43/43 回归通过。

## 3. 测试脚本 / 环境类问题（非产品缺陷）

以下问题发生在自动化测试代码或运行脚本中，已修复并纳入最终回归，不改变产品缺陷计数：

| 编号 | 问题 | 修复 |
|---|---|---|
| T-01 | MySQL CHECK 约束违例在 Spring 中表现为 `UncategorizedSQLException` 而非 `DataIntegrityViolationException` | 约束测试断言改为 `DataAccessException` 且消息包含 `Check constraint` |
| T-02 | Mockito 严格模式对 `AnimeCacheManagerTest` 空 ID 用例报告不必要 stub | `setUp` 使用 `lenient()` |
| T-03 | 种子数据中文排序受 `utf8mb4_unicode_ci` 影响，顺序断言不稳定；`voice_actors` 无头像列 | 改用 `containsExactlyInAnyOrder`；图片校验限定为番剧海报与角色头像 |
| T-04 | `scripts/run-e2e.ps1` 中 PowerShell 字符串 `$dbName?useUnicode` 被解析为变量名，导致 `DB_URL` 缺库名 | 改为 `${dbName}?useUnicode...`；健康检查增加 `status=UP` 与种子计数输出 |
| T-05 | E2E 辅助函数未处理 PC 头像下拉菜单中的“个人中心”；手机用户状态断言与按钮文案存在竞态；Vitest 中卡片外层 button 与 `+1 话` 按钮角色重名 | 增加 PC 下拉菜单导航分支；等待按钮文案切换；改用 `.progress-row button` 定位 |
| T-06 | 目标 11 新增 TC-07 用例的图片路径误用 `testInfo.config.rootDir`（指向 e2e 目录）；成功提示 locator 在快速 PC 运行时同时匹配“注册成功”和“头像上传成功” | 路径改为 `process.cwd()/public/gallery/anime/frieren.jpg`；成功提示限定 `hasText: '头像上传'` |
| T-07 | 目标 12 `verify.ps1` 中内联中文标题字面量在 Windows PowerShell 5.1 下因脚本 UTF-8 无 BOM 被按 ANSI 解析，导致语法错误 | 断言改为 `id=3` + `posterUrl` 匹配 `/gallery/`，脚本保持 ASCII-only，PS5.1/PS7 均可运行 |
| T-08 | 目标 12 `verify.ps1` 使用 `$home = Invoke-WebRequest ...`，与 PowerShell 只读自动变量 `$HOME` 冲突导致运行时异常 | 变量重命名为 `$homePage` |

## 4. 未关闭缺陷与风险

- **未关闭产品缺陷**：0 项。
- **遗留风险**：
  1. Redis 停服降级场景目前采用目标 7 手工实测记录 + 单元测试覆盖异常处理，尚未做“停服状态下全量 E2E”自动化（避免影响同机其他测试）；Compose 部署中通过 `/api/health` 验证 `redis=UP`。
  2. 测试与部署环境依赖本机 MySQL 8 / WSL Valkey / WSL Docker Engine 与本机 Edge，没有独立 CI 流水线；`scripts/run-e2e.ps1` 与 `deploy/scripts/deploy.ps1` 已统一管理临时库、进程与容器生命周期。
  3. Docker Compose 依赖 WSL 的镜像加速配置与 keepalive/`vmIdleTimeout`；首次初始化后修改 `schema.sql`/`seed.sql` 需使用 `deploy.ps1 -Action reset` 清空数据卷重建。部署验收（TC-31）已于目标 12 通过（16/16），无未关闭部署缺陷。
