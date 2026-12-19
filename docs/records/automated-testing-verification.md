# 目标 10：自动化测试体系接入与执行验证记录

- 日期：2026-12-20
- 范围：后端 JUnit 5 / MockMvc / Mockito 集成与单元测试；前端 Vitest + React Testing Library 测试；Playwright（本机 Edge）PC/手机 E2E；测试数据清理与测试结果归档
- 说明：目标 11 将据此产出正式《TC 用例表》《BUG 清单》《测试报告》并完成回归；本记录聚焦目标 10 的自动化测试代码、命令与原始结果。

> **目标 11 增补说明**：目标 11 在 E2E 中补充 TC-07（头像上传并持久化）与 TC-22（重置密码/角色调整）PC/手机用例，并修复 BUG-12（`UserMgt` 重置密码弹窗 `useForm` 未连接告警）。最终 E2E 结果为 **11 passed / 1 skipped**（12 次执行，TC-30 按设计仅手机执行），后端 43/43、Vitest 23/23、lint 0/0 回归通过；正式交付文档为 `docs/testing/TC用例表.md`、`docs/testing/BUG清单.md`、`docs/testing/测试报告.md`，收口记录见 `docs/records/goal11-test-closure-verification.md`。

## 1. 测试技术栈与依赖

| 层级 | 技术 | 版本/来源 |
|---|---|---|
| 后端 | JUnit 5、MockMvc、Mockito、AssertJ | Spring Boot 3.5.11 `spring-boot-starter-test`、`spring-security-test`（已有） |
| 前端单元/组件 | Vitest 5.1.2、jsdom 31.3.0、@testing-library/react 16.3.3、@testing-library/jest-dom 8.0.0、@testing-library/user-event 14.6.15 | 目标 10 新增 devDependencies |
| 浏览器 E2E | @playwright/test 1.66.1 + 本机 Microsoft Edge | 目标 10 新增 devDependencies；`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` 安装，不下载 Chromium |

前端新增脚本（`frontend/package.json`）：

```json
"test": "vitest run",
"test:e2e": "playwright test"
```

## 2. 后端自动化测试（43 项，全部通过）

- 配置：`backend/src/test/resources/application-test.yml`，使用独立测试库 `anicomgo_test`（可通过 `TEST_DB_URL` 覆盖），上传目录 `target/test-uploads`，MyBatis 日志关闭。
- 隔离：`support/IntegrationTestSupport.java` 在每个测试前执行 `database/schema.sql` + `database/seed.sql` 重建 13 表与种子数据，并清理 Redis 缓存键 `anicomgo:cache:*`；每个测试独立可重复。
- 启动前提：MySQL 8.0 运行且 `anicomgo_test` 可连接；Valkey 在 `localhost:6379` 运行（`wsl -d Ubuntu-24.04 -u root -- systemctl start valkey-server`，长跑时保持 WSL 前台会话或 `sleep infinity`）。

| 测试类 | 数量 | 覆盖内容（对应 TC） |
|---|---|---|
| `AnicomgoBackendApplicationTests` | 1 | Spring 上下文加载（test profile） |
| `api/AuthApiTest` | 10 | TC-01 注册自动登录与 BCrypt、TC-02 重复/非法注册、TC-03 登录、TC-04 错误密码/禁用账号、TC-05 未登录 401、TC-06 `/auth/me` 与禁用后旧 token 失效、TC-07 改资料与上传合法 PNG、TC-08 修改密码、TC-24 普通用户 403 与响应无 password、TC-25 伪造图片/非法类型/伪装扩展名/超 2MB/匿名上传 |
| `api/AnimeApiTest` | 5 | TC-09 分页与空结果、TC-10 搜索/状态过滤/非法状态、TC-11 详情嵌套标签/制作公司/角色/声优与 `/gallery` 本地图片、TC-20 管理员新增/编辑与标签制作公司关联同步、TC-21 含追番番剧删除被拒与干净番剧删除 |
| `api/CollectionApiTest` | 5 | TC-12 追番/取消/重复追番、TC-13 进度 0/总集数/越界/未收藏、TC-14 评分 1～5/越界/收藏 ID 不变、TC-15 用户收藏数据隔离与越权删除、TC-33 管理员收藏查询/评分筛选/单删/批量删 |
| `api/CommentApiTest` | 5 | TC-16 未收藏 403 与收藏后评论/回复、TC-17 跨番剧父评论 400、TC-18 点赞/取消/重复操作/越权匿名、TC-19 编辑删除归属校验与删除父评论保留子回复、TC-23 管理员隐藏/显示/关键词/状态筛选/批量/删除 |
| `api/AdminApiTest` | 2 | TC-22 禁用/启用、旧 token 失效、重置密码、角色升降级与权限即时生效；TC-32 仪表盘统计接口与数据库 COUNT 一致 |
| `api/CacheAndHealthApiTest` | 3 | TC-26 详情/列表缓存键与 TTL（1～600s）、直接改库仍读缓存（命中证明）、管理员写后提交清缓存并返回新值、删除失败不误删缓存；TC-27 `/health` 与 `/` 返回 UP/database/redis |
| `controller/HealthControllerTest` | 3 | TC-27 及 TC-26 降级：数据库故障/Redis 故障时返回 `DEGRADED` 与对应 DOWN（Mockito） |
| `database/DatabaseConstraintTest` | 4 | TC-34 13 表清单与种子数量、BCrypt 口令、种子图片路径与本地文件存在、CHECK/唯一约束、外键 RESTRICT 与父评论删除 SET NULL/点赞 CASCADE |
| `service/AnimeCacheManagerTest` | 5 | Mockito 单元测试：`evictNow`、空 ID、无事务立即清、事务同步 `afterCommit` 后清、缓存异常被吞不破坏写操作 |

执行结果（原始摘要见 `docs/testing/results/backend-surefire-summary.txt`）：

```text
[INFO] Tests run: 43, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
MVN_EXIT=0
```

## 3. 前端单元与组件测试（10 个文件 / 23 项，全部通过）

配置文件：`frontend/vitest.config.ts`（jsdom + `src/test/setup.ts`，mock `matchMedia` / `ResizeObserver` / `scrollTo`）。

| 测试文件 | 数量 | 覆盖内容 |
|---|---|---|
| `src/utils/animeUtils.test.ts` | 4 | 更新信息文案（剧场版/完结/连载/未知）、`isWatching` 进度边界、追番分组、评分等级映射 |
| `src/utils/watchListUtils.test.ts` | 2 | 追番/已看完判定（含缺失 anime 记录）与分组 |
| `src/utils/useIsMobile.test.tsx` | 1 | `767px` 媒体查询初始值与 `change` 事件响应、卸载清理监听 |
| `src/services/apiTypes.test.ts` | 2 | 后端 `ApiUser` → 前端 `User` 字段映射与默认值、错误消息提取/回退 |
| `src/components/AnimeCard.test.tsx` | 3 | 海报/标题/标签/评分/更新角标/footer 渲染；点击、Enter、Space 触发；可选内容省略 |
| `src/components/AnimeCardProgress.test.tsx` | 3 | 进度与个人评分展示、`+1 话` 回调且阻止冒泡、进度到顶隐藏按钮、已完成标签与评分 0 隐藏 |
| `src/components/PageLayout.test.tsx` | 2 | 背景图、内容、页脚与自定义/默认最大宽度 |
| `src/context/AuthContext.test.tsx` | 3 | localStorage/Cookie 同步恢复会话、损坏数据清理、登录/更新/弹窗开关/退出持久化 |
| `src/components/LoginModal.test.tsx` | 2 | 登录表单提交调用 authService 并写入会话、失败时展示后端错误并保持未登录 |
| `src/pages/admin/Dashboard.test.tsx` | 1 | 并发调用统计服务展示真实数字，确认无“总浏览量/系统健康/99.9%” |

执行结果（原始摘要见 `docs/testing/results/frontend-vitest-summary.txt`）：

```text
Test Files  10 passed (10)
     Tests  23 passed (23)
TEST_EXIT=0
```

## 4. Playwright E2E（目标 10 阶段：PC 1440×900 + 手机 390×844，7 passed / 1 skipped；目标 11 增补后为 11 passed / 1 skipped）

- 配置：`frontend/playwright.config.ts`，`testDir: e2e`，项目 `pc`（1440×900）与 `mobile`（390×844、`isMobile`、`hasTouch`），使用本机 Edge（可用 `E2E_BROWSER_PATH` 覆盖），输出 list/html/json 报告。
- 运行脚本：`scripts/run-e2e.ps1`：创建临时库 `anicomgo_e2e_test` 并执行 `schema.sql` + `seed.sql`；保持 WSL 常驻并检查 Valkey PONG；按需构建后端 jar；以临时库/上传目录启动后端与 Vite；等待 `/health` 为 `UP` 且 Vite 就绪；执行 `npx playwright test`；结束后终止进程、删除临时库/上传目录、清空 Valkey。

| 用例 | PC | 手机 | 对应 TC |
|---|---|---|---|
| 首页、本季新番、搜索、详情、无横向溢出；手机端抽屉按钮/导航 | 通过 | 通过 | TC-28、TC-29，同时覆盖 TC-09/10/11/05 的 UI 层 |
| 注册自动登录、刷新恢复会话、详情追番、发表评论、点赞、我的追番进度 +1、个人中心；手机端触控高度 ≥44px | 通过 | 通过 | TC-01、06、12、13、16、18、28、29 |
| 管理仪表盘真实统计与 API 总数一致、无虚假指标 | 通过 | 通过 | TC-32 |
| 手机端管理后台应急操作：禁用/启用用户、隐藏/删除评论、卡片布局无溢出 | 按设计跳过 | 通过 | TC-30 |

执行结果（原始摘要见 `docs/testing/results/playwright-e2e-summary.txt`，JSON 见 `docs/testing/results/playwright-e2e-results.json`）：

```text
Running 8 tests using 1 worker
  1 skipped
  7 passed (42.1s)
Playwright exit code: 0
E2E_EXIT=0
```

## 5. 构建与静态检查

| 检查 | 结果 |
|---|---|
| `npm run build`（含测试与配置类型检查） | **BUILD_EXIT=0**，3084 模块，JS 1257.90 kB / gzip 401.76 kB，CSS 13.53 kB |
| `npm run lint` | **LINT_EXIT=0**（0 errors / 0 warnings） |

## 6. TC-01～TC-34 自动化覆盖情况

| TC | 目标 10 自动化证据 | 状态 |
|---|---|---|
| TC-01 | `AuthApiTest.tc01` + E2E 注册 | 已覆盖 |
| TC-02 | `AuthApiTest.tc02` | 已覆盖 |
| TC-03 | `AuthApiTest.tc03` + E2E 登录 | 已覆盖 |
| TC-04 | `AuthApiTest.tc04` | 已覆盖 |
| TC-05 | `AuthApiTest.tc05` | 已覆盖 |
| TC-06 | `AuthApiTest.tc06` + E2E 刷新恢复会话 | 已覆盖 |
| TC-07 | `AuthApiTest.tc07`（资料+合法上传，含静态访问）+ 目标 11 新增 E2E 个人中心头像上传并持久化（pc/mobile） | 已覆盖（接口 + 双端 UI） |
| TC-08 | `AuthApiTest.tc08` | 已覆盖 |
| TC-09 | `AnimeApiTest.tc09` + E2E 首页 | 已覆盖 |
| TC-10 | `AnimeApiTest.tc10` + E2E 搜索 | 已覆盖 |
| TC-11 | `AnimeApiTest.tc11` + E2E 详情 | 已覆盖 |
| TC-12 | `CollectionApiTest.tc12` + E2E 追番 | 已覆盖 |
| TC-13 | `CollectionApiTest.tc13` + E2E 进度 +1 | 已覆盖 |
| TC-14 | `CollectionApiTest.tc14` | 已覆盖 |
| TC-15 | `CollectionApiTest.tc15` | 已覆盖 |
| TC-16 | `CommentApiTest.tc16` + E2E 评论 | 已覆盖 |
| TC-17 | `CommentApiTest.tc17` | 已覆盖 |
| TC-18 | `CommentApiTest.tc18` + E2E 点赞 | 已覆盖 |
| TC-19 | `CommentApiTest.tc19` | 已覆盖 |
| TC-20 | `AnimeApiTest.tc20` | 已覆盖 |
| TC-21 | `AnimeApiTest.tc21` | 已覆盖 |
| TC-22 | `AdminApiTest.tc22` + 目标 11 新增 E2E 重置密码/角色调整（pc/mobile）+ 手机端禁用/启用 E2E | 已覆盖（接口 + 双端 UI） |
| TC-23 | `CommentApiTest.tc23`；管理后台 UI 证据见目标 9 记录 | 接口已覆盖，UI 手工证据沿用目标 9 |
| TC-24 | `AuthApiTest.tc24`（+ 多处响应无 password 断言） | 已覆盖 |
| TC-25 | `AuthApiTest.tc07AndTc25_upload...` | 已覆盖 |
| TC-26 | `CacheAndHealthApiTest`（命中/TTL/写后失效/失败不误删）+ `AnimeCacheManagerTest` + `HealthControllerTest`；停 Valkey 降级实测见 `docs/records/redis-cache-verification.md` | 自动化 + 手工降级证据 |
| TC-27 | `CacheAndHealthApiTest.tc27` + `HealthControllerTest` | 已覆盖 |
| TC-28 | Playwright `pc` 项目（浏览 + 完整用户流程） | 已覆盖 |
| TC-29 | Playwright `mobile` 项目（抽屉、触控、追番/评论/点赞/进度） | 已覆盖 |
| TC-30 | Playwright `mobile` 项目管理后台应急操作 | 已覆盖 |
| TC-31 | 生产部署 8088 反向代理/深链/上传访问 | 待目标 12 部署完成后执行 |
| TC-32 | `AdminApiTest.tc32` + Dashboard Vitest + Playwright 双端 | 已覆盖 |
| TC-33 | `CollectionApiTest.tc33` | 已覆盖 |
| TC-34 | `DatabaseConstraintTest`（4 项） | 已覆盖 |

> 结论：TC-01～TC-30、TC-32～TC-34 已具备自动化测试覆盖（33/34）；TC-31 依赖目标 12 的 Compose 部署环境；TC-26 的“停 Redis 服务”场景沿用目标 7 实测记录并已由单元测试覆盖缓存异常吞掉逻辑。目标 11 将补齐 TC-07/TC-22/TC-23 的最终 UI 截图复核与正式测试文档。

## 7. 测试搭建过程中发现并修正的问题

均发生在测试脚本/测试环境层，业务接口与页面未发现新缺陷：

1. MySQL CHECK 约束违例被 Spring 翻译为 `UncategorizedSQLException` 而非 `DataIntegrityViolationException`：数据库约束测试改为断言 `DataAccessException` 且消息包含 `Check constraint`。
2. Mockito 严格模式下 `AnimeCacheManagerTest` 对空 ID 用例存在不必要 stub：`setUp` 改为 `lenient()`。
3. 种子数据排序受 `utf8mb4_unicode_ci` 中文排序影响：标签/公司断言改为 `containsExactlyInAnyOrder`；`voice_actors` 表无头像列，图片校验只覆盖番剧海报与角色头像。
4. `scripts/run-e2e.ps1` 中 PowerShell 字符串 `$dbName?useUnicode` 被解析为变量名，导致 `DB_URL` 缺少库名：改为 `${dbName}?`；同时健康检查增加 `data.status == UP` 断言并输出种子计数。
5. E2E 辅助函数：PC 端“个人中心”位于头像下拉菜单而非顶级导航；手机端用户状态断言与按钮文字存在竞态，改为等待按钮文案切换；Vitest 中 `+1 话` 按钮与外层卡片 button 角色重名，改用 `.progress-row button` 定位。

## 8. 数据清理与可复现命令

- 测试结束后已重置 `anicomgo_test` 为 2 用户 / 5 番剧 / 0 收藏 / 0 评论；正式库 `anicomgo` 保持 2 用户 / 5 番剧 / 0 收藏 / 0 评论；`anicomgo_e2e_test` 已删除；Valkey 已 `FLUSHALL`；8080/5173 端口已释放。
- 复现命令：

```powershell
# 后端 43 项（先确保 Valkey 运行；长跑时保持 WSL 会话）
Start-Process wsl.exe -ArgumentList '-d','Ubuntu-24.04','-u','root','--','sleep','infinity' -WindowStyle Hidden
wsl -d Ubuntu-24.04 -u root -- bash -lc "systemctl start valkey-server; valkey-cli ping"
cd backend
mvn -s .mvn\local-settings.xml test

# 前端 23 项 + 构建 + lint
cd ..\frontend
npm test
npm run lint
npm run build

# E2E（自动创建/清理临时库与临时服务，7 passed / 1 skipped）
cd ..
powershell -ExecutionPolicy Bypass -File .\scripts\run-e2e.ps1
```

## 9. 变更文件

- 后端测试（11 个文件）：`backend/src/test/resources/application-test.yml`、`backend/src/test/java/com/anicomgo/support/IntegrationTestSupport.java`、`api/{AuthApiTest,AnimeApiTest,CollectionApiTest,CommentApiTest,AdminApiTest,CacheAndHealthApiTest}.java`、`controller/HealthControllerTest.java`、`database/DatabaseConstraintTest.java`、`service/AnimeCacheManagerTest.java`、`AnicomgoBackendApplicationTests.java`（加 test profile）
- 前端测试：`frontend/vitest.config.ts`、`frontend/playwright.config.ts`、`frontend/src/test/setup.ts`、`src/**/*.test.{ts,tsx}`（10 个文件）、`frontend/e2e/{helpers,user-flows.spec,admin-flows.spec}.ts`
- 配置/脚本：`frontend/package.json`（新增脚本与 devDependencies）、`frontend/eslint.config.js`（config/e2e 的 Node 全局变量）、`scripts/run-e2e.ps1`
- 结果归档：`docs/testing/results/{backend-surefire-summary,frontend-vitest-summary,playwright-e2e-summary}.txt`、`docs/testing/results/playwright-e2e-results.json`
- 文档：`docs/records/automated-testing-verification.md`、`docs/handoff/{项目交接说明,设计基线与追溯表}.md`
