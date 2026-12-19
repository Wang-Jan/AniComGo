# 目标 11：测试文档收口、补充 UI 复核与最终回归验证记录

- 日期：2026-12-20
- 范围：补齐 TC-07（个人中心头像上传）与 TC-22（管理员重置密码/角色调整）正式 E2E 覆盖；输出正式《TC 用例表》《BUG 清单》《测试报告》；执行 NFR-01 性能测试与全量回归；修复测试中发现的 BUG-12
- 结论：**TC 33/33 已执行用例通过（TC-31 待目标 12 部署）、0 失败、1 待执行；产品缺陷 12 项全部关闭、0 项未关闭；后端 43/43、前端 23/23、Playwright 11 passed/1 skipped、构建与 lint 通过、缓存详情 P95 11.58ms**

## 1. 补充 E2E 用例与发现的问题

### 1.1 新增正式 E2E（`frontend/e2e/`）

| 用例 | 项目 | 覆盖 TC | 说明 |
|---|---|---|---|
| 个人中心上传头像并持久化 | pc、mobile | TC-07 UI | 注册临时用户 → 进入个人中心 → 上传 `public/gallery/anime/frieren.jpg` → 断言头像 URL 变为 `/uploads/avatar/...`、出现成功提示 → 刷新页面后头像仍保持且无横向溢出 |
| 管理员重置用户密码并调整角色 | pc、mobile | TC-22 UI | 注册临时目标用户 → admin 登录 → 进入用户管理（PC 表格 / 手机卡片）→ 重置密码弹窗提交新密码 → 提示成功且新密码可登录 → 角色切换为管理员（确认弹窗）→ API 校验 role=1 且页面标签更新 |

### 1.2 目标 11 发现的缺陷（BUG-12）

- **现象**：新增 TC-22 UI 用例在手机端运行时捕获 console error：
  `Warning: Instance created by useForm is not connected to any Form element. Forget to pass form prop?`
- **根因**：`frontend/src/pages/admin/UserMgt.tsx` 的重置密码 Modal 使用 `destroyOnHidden`，关闭后表单卸载；`openResetPassword` 在打开前调用 `passwordForm.resetFields()`，此时 `useForm` 实例尚未连接 Form。
- **修复**：重置密码 Modal 改为 `forceRender` 保持表单连接，并移除 `destroyOnHidden`（每次打开前仍调用 `resetFields()` 清空输入）。
- **回归**：修复后 E2E TC-22 UI 在 pc 与 mobile 均通过且 `errors=[]`；后端 43/43、Vitest 23/23、构建、lint 全部通过。
- 已登记到 `docs/testing/BUG清单.md` BUG-12（低，已关闭）。

### 1.3 E2E 测试脚本修正（非产品缺陷）

- TC-07 上传图片路径由 `testInfo.config.rootDir`（E2E 目录）改为 `process.cwd()/public/gallery/anime/frieren.jpg`。
- 头像上传成功提示断言由 `.ant-message-success` 改为 `.ant-message-success` + `hasText: '头像上传'`，避免快速 PC 运行同时匹配“注册成功”和“头像上传成功”两个提示。

## 2. 最终 E2E 结果（`docs/testing/results/playwright-e2e-summary.txt`）

```text
Running 12 tests using 1 worker
  ok  1 [pc]    管理后台 › 仪表盘展示真实统计且无虚假指标（TC-32）
  -   2 [pc]    管理后台 › 手机端管理后台应急操作（TC-30 仅手机执行）
  ok  3 [pc]    管理后台 › 管理员重置用户密码并调整角色（TC-22 UI）
  ok  4 [pc]    用户端核心流程 › 首页、本季新番、搜索与详情（TC-28/TC-29）
  ok  5 [pc]    用户端核心流程 › 注册、会话、追番、进度、评论、点赞、个人中心
  ok  6 [pc]    用户端核心流程 › 个人中心上传头像并持久化（TC-07 UI）
  ok  7 [mobile] 管理后台 › 仪表盘真实统计（TC-32）
  ok  8 [mobile] 管理后台 › 手机端应急操作：禁用/启用用户、隐藏/删除评论（TC-30）
  ok  9 [mobile] 管理后台 › 管理员重置用户密码并调整角色（TC-22 UI）
  ok 10 [mobile] 用户端核心流程 › 首页、本季新番、搜索与详情（TC-29）
  ok 11 [mobile] 用户端核心流程 › 注册、会话、追番、进度、评论、点赞、个人中心
  ok 12 [mobile] 用户端核心流程 › 个人中心上传头像并持久化（TC-07 UI）
  1 skipped
  11 passed (1.1m)
E2E_EXIT=0
```

- 脚本：`powershell -ExecutionPolicy Bypass -File .\scripts\run-e2e.ps1 -SkipBackendBuild`
- 运行过程自动创建临时库 `anicomgo_e2e_test`（种子：users=2, animes=5），校验 `Valkey PONG`、后端 `/health` 为 `UP`、Vite 就绪，结束后清理进程、临时库、上传目录与 Valkey。
- 全部用例通过 `collectBrowserErrors` 断言无 console error / pageerror；双端页面断言无横向溢出；手机端关键按钮高度 ≥44px。

## 3. NFR-01 性能测试

- 结果归档：`docs/testing/results/performance-summary.txt`（时间 2026-12-20 01:13 +08，Node v24.24.0）。
- 方法：启动本地后端（`anicomgo_test` + Valkey），预热 5 次后顺序请求：详情 `/animes/3` 60 次，列表 `/animes?page=1&size=5` 40 次。

| 接口（缓存命中） | 平均 | P50 | P95 | 最大 | 最小 |
|---|---|---|---|---|---|
| `GET /animes/3`（60 次） | 8.83 ms | 8.55 ms | **11.58 ms** | 12.61 ms | 6.24 ms |
| `GET /animes?page=1&size=5`（40 次） | 7.90 ms | 7.16 ms | **10.96 ms** | 17.13 ms | 5.05 ms |

- 结论：缓存命中详情 P95 11.58ms，远低于 NFR-01 目标 ≤200ms。

## 4. 最终全量回归（2026-12-20 01:14 +08）

| 回归项 | 结果 | 证据 |
|---|---|---|
| 后端 JUnit 5 + MockMvc + Mockito | **43/43 通过**，`BUILD SUCCESS`，`MVN_EXIT=0` | `docs/testing/results/backend-surefire-summary.txt` |
| 前端 Vitest + RTL | **10 文件 / 23 项通过**，`TEST_EXIT=0` | `docs/testing/results/frontend-vitest-summary.txt` |
| Playwright E2E（pc + mobile） | **11 passed / 1 skipped**，`E2E_EXIT=0` | `docs/testing/results/playwright-e2e-summary.txt`、`playwright-e2e-results.json` |
| `npm run build` | `BUILD_EXIT=0`（3084 模块，JS 1257.90 kB / gzip 401.76 kB，CSS 13.53 kB） | 构建日志（本机） |
| `npm run lint` | `LINT_EXIT=0`（0 errors / 0 warnings） | lint 日志（本机） |

## 5. 正式测试文档产出

| 文档 | 内容 |
|---|---|
| `docs/testing/TC用例表.md` | TC-01～TC-34 共 34 条：模块/FR、层级/端别、前置条件与步骤、预期结果、实际结果、结论、证据与关联 BUG；汇总 33 通过 / 0 失败 / 1 待执行（TC-31） |
| `docs/testing/BUG清单.md` | 12 项产品缺陷（高 3 / 中 5 / 低 4）全部关闭，含发现阶段、根因、修复提交、回归证据；另列 6 项测试脚本/环境类问题；未关闭产品缺陷 0 |
| `docs/testing/测试报告.md` | 测试目的/依据/范围/环境/策略、执行结果汇总、FR-01～FR-20 与 NFR-01～NFR-05 覆盖、缺陷统计、性能测试、兼容性/安全结论、风险与测试结论、证据索引与复现命令 |
| `docs/testing/results/*` | 最终回归的后端/Vitest/Playwright 摘要与 JSON、性能测试结果 |

## 6. 数据清理与状态

- 回归后 `anicomgo_test` 已用 `database/schema.sql` + `database/seed.sql` 重置为 2 用户 / 5 番剧 / 0 收藏 / 0 评论；正式库 `anicomgo` 保持 2 用户 / 5 番剧 / 0 收藏 / 0 评论。
- `anicomgo_e2e_test` 已删除；Valkey 已 `FLUSHALL`；后端/Vite 端口 8080/5173 已释放；WSL keepalive 已结束。
- 未执行 TC-31 依赖目标 12 的 Compose + Nginx 部署；已在测试报告中标记为“待执行”，目标 12 完成后补录并执行部署后全量回归。

## 7. 变更文件

- 测试代码：`frontend/e2e/helpers.ts`（新增 `openAdminNav`）、`frontend/e2e/user-flows.spec.ts`（新增 TC-07 UI 用例）、`frontend/e2e/admin-flows.spec.ts`（新增 TC-22 UI 用例）
- 产品修复：`frontend/src/pages/admin/UserMgt.tsx`（重置密码 Modal 使用 `forceRender`，修复 BUG-12）
- 正式测试文档：`docs/testing/TC用例表.md`、`docs/testing/BUG清单.md`、`docs/testing/测试报告.md`
- 结果归档：`docs/testing/results/{backend-surefire-summary.txt,frontend-vitest-summary.txt,playwright-e2e-summary.txt,playwright-e2e-results.json,performance-summary.txt}`
- 记录与交接：`docs/records/goal11-test-closure-verification.md`、`docs/records/automated-testing-verification.md`（增补说明）、`docs/handoff/{项目交接说明.md,设计基线与追溯表.md}`
