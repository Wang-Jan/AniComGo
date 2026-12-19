# AniComGo 测试用例表（TC-01～TC-34）

- 版本：v1.0（目标 11 最终回归版）
- 日期：2026-12-20
- 依据：`docs/handoff/设计基线与追溯表.md` 第 9 节 TC 规划、`docs/api/openapi.yaml`、`database/schema.sql`
- 测试环境：Windows 11 + JDK 25（字节码 17）+ Maven 3.8.9 + MySQL 8.0.44 + Valkey 7.2.14（WSL2 Ubuntu 24.04）+ Node 24.24.0 + Microsoft Edge（最新版）+ Vite 8 / React 19 / Ant Design 6
- 层级说明：U=单元测试；I=接口/集成测试；E=端到端；V=双端页面验收（PC 1440×900 / 手机 390×844）
- 自动化位置：后端 `backend/src/test/`；前端单元/组件 `frontend/src/**/*.test.{ts,tsx}`；E2E `frontend/e2e/`；结果归档 `docs/testing/results/`
- 最终结论：**34 项通过 / 0 项失败 / 0 项待执行**（TC-31 已于目标 12 部署后完成验收）

| 编号 | 用例名称 | 模块/FR | 层级/端别 | 前置条件与主要步骤 | 预期结果 | 实际结果 | 结论 | 证据 / BUG |
|---|---|---|---|---|---|---|---|---|
| TC-01 | 注册成功并自动登录 | M-01 / FR-01 | I/E 双端 | 提交未注册用户名 + 合法密码注册；随后用返回 token 访问 `/auth/me`；E2E 注册后刷新页面 | 返回 token 与不含 password 的用户信息；DB 口令为 BCrypt；前端自动登录并保持会话 | `POST /auth/register` code=200、token 非空、user 无 `password`，DB 密码以 `$2` 开头且 ≠ 明文；E2E 注册后显示头像按钮，刷新后仍登录 | **Pass** | `AuthApiTest.tc01`；`e2e/user-flows.spec.ts` 注册/会话流程 |
| TC-02 | 重复用户名/非法参数注册失败 | M-01 / FR-01 | I 双端 | 用已存在用户名 `demo` 注册；用短用户名 `ab`；用短密码 `123` | code=400，不新增用户 | 三次均返回 code=400，`users` 保持 2 条 | **Pass** | `AuthApiTest.tc02` |
| TC-03 | 正确凭证登录 | M-01 / FR-02 | I/E 双端 | `demo/Demo@123456` 登录；E2E 管理员/普通用户 UI 登录 | 返回 token 与不含 password 的用户信息 | 登录接口 code=200，user 字段 id/username/role/status 正确；E2E PC/手机登录均成功 | **Pass** | `AuthApiTest.tc03`；`e2e/*` 登录辅助函数 |
| TC-04 | 错误密码与禁用账号登录 | M-01 / FR-02 | I PC | 错误密码登录；数据库将 demo 置为 status=0 后登录 | 错误密码 code=401；禁用账号 code=403 | 分别为 401 与 403 | **Pass** | `AuthApiTest.tc04` |
| TC-05 | 未登录访问受保护接口 | M-01 / FR-02、NFR-02 | I/E 双端 | 不带 token 访问 `/auth/me`、`/collections`、`/admin/users`；前端游客态检查 | HTTP 401 + 统一错误包 code=401；前端不展示受保护数据 | 三个接口均 HTTP 401 且 body code=401；游客首页显示登录入口 | **Pass** | `AuthApiTest.tc05`；E2E 首页/导航 |
| TC-06 | 刷新后恢复会话 | M-01 / FR-02 | E/V 双端 | 登录后刷新页面；`GET /auth/me`；禁用账号后用旧 token 访问 | `/auth/me` 返回当前用户；界面保持登录；禁用后旧 token 失效 | 刷新后头像按钮保留、登录按钮消失；`/auth/me` 200；禁用后旧 token HTTP 401 | **Pass** | `AuthApiTest.tc06`；`e2e/user-flows.spec.ts`；BUG-08 回归 |
| TC-07 | 修改资料并上传头像 | M-02、M-07 / FR-03、FR-19 | I/E 双端 | `PUT /users/me` 改用户名、头像 URL、简介；上传合法 PNG 并访问返回 URL；E2E 个人中心上传 `frieren.jpg` 后刷新 | 资料持久化；上传 URL 可访问；页面头像更新且刷新后保持 | 资料与 DB 更新一致；上传返回 `/uploads/avatar/...png`、文件存在且 GET 200；PC/手机 E2E 头像更新为 `/uploads/avatar/...` 且刷新保持，无横向溢出/console error | **Pass** | `AuthApiTest.tc07`、`tc07AndTc25`；`e2e/user-flows.spec.ts` TC-07 UI |
| TC-08 | 修改密码（旧密码错误/成功） | M-02 / FR-04 | I 双端 | 旧密码错误改密；正确旧密码改密；用旧/新密码分别登录 | 错误旧密码 400；修改成功；旧密码 401、新密码 200 | 全部符合 | **Pass** | `AuthApiTest.tc08` |
| TC-09 | 首页番剧列表与分页 | M-03 / FR-05 | I/V 双端 | `GET /animes` 分页（page/size）；搜索不存在标题；page=0、size=0；E2E 首页 | total=5、分页字段正确；空结果友好；非法分页 400 | page1/size2 返回 2 条、pages=3、total=5；page3 1 条；不存在标题 total=0；非法参数 400；E2E 首页 5 张卡片 | **Pass** | `AnimeApiTest.tc09`；E2E 首页 |
| TC-10 | 标题搜索与状态筛选 | M-03 / FR-06 | I/V 双端 | `title=芙莉莲`、`status=1`、`status=2`、`status=3`；E2E 搜索 | 关键字 1 条；连载中 1 部、已完结 4 部；非法状态 400 | 符合；E2E 搜索返回《葬送的芙莉莲》1 张卡片 | **Pass** | `AnimeApiTest.tc10`；E2E 搜索 |
| TC-11 | 番剧详情含标签/制作公司/角色/声优 | M-03 / FR-07 | I/E 双端 | `GET /animes/3`、`/animes/999`、`/animes/0`；E2E 详情页 | 嵌套 tags/studios/characters/voiceActors；图片为 `/gallery` 本地地址；不存在 404；非法 400；页面展示角色与声优且无模拟文本 | 详情含 MADHOUSE、3 个角色、芙莉莲声优种崎敦美、图片 `/gallery/...`；404/400 正确；E2E 页面展示伊地知星歌/青山吉能且无“模拟的更多剧情文本” | **Pass** | `AnimeApiTest.tc11`；E2E 详情；BUG-03 回归 |
| TC-12 | 追番与取消追番 | M-04 / FR-08 | I/E 双端 | demo 追番 anime1；重复追番；查询列表/按番剧查询；取消；重复取消；追不存在番剧；匿名追番；E2E 详情追番 | 成功/重复 400/列表正确/删除成功/再删 404/不存在 404/匿名 401；UI 显示“已追番”并出现在我的追番 | 全部符合；E2E 追番按钮切换为已追番且追番列表出现《孤独摇滚！》 | **Pass** | `CollectionApiTest.tc12`；E2E 用户流程 |
| TC-13 | 观看进度边界值 | M-04 / FR-09 | I/E 双端 | 追番 anime3（28 话），更新进度 0、28、29、-1、未收藏番剧；E2E 追番卡片点 `+1 话` | 0 与总集数保存成功；超总集数 400；负数 400；未收藏 404；UI 进度递增 | 接口符合，DB 最终保持 28；E2E 进度更新为 `1 / 12` | **Pass** | `CollectionApiTest.tc13`；E2E 用户流程 |
| TC-14 | 更新评分保持收藏记录 ID | M-04 / FR-09 | I/E 双端 | 追番 anime1 后 `PUT /collections/anime/1`：rating 5+progress 3；rating 4；rating 6/0/空对象；未收藏番剧评分 | 评分 1～5 生效、收藏 ID 不变、进度保留；越界/空对象 400；未收藏 404 | 符合，评分 4 与进度 3 保留、收藏记录仅 1 条且 ID 不变 | **Pass** | `CollectionApiTest.tc14` |
| TC-15 | 收藏数据隔离 | M-04 / FR-10、NFR-02 | I PC | demo 追番 anime1，admin 追番 anime2；各自查询列表；demo 过滤 anime2；demo 删 admin 收藏；匿名查询 | 只能看到自己的收藏；过滤他人为空；越权删除 403 且数据保留；匿名 401 | 全部符合，`collections` 保持 2 条 | **Pass** | `CollectionApiTest.tc15`；BUG-01 回归 |
| TC-16 | 未收藏不能评论、收藏后可评论/回复 | M-05 / FR-11 | I/E 双端 | demo 未追番评论；追番 anime1 后评论；回复；空内容；不存在番剧；E2E 发评论 | 未收藏 403；评论/回复成功且 parentId 正确；空内容 400；不存在番剧 404；UI 评论即时展示 | 全部符合；E2E 新评论卡片可见 | **Pass** | `CommentApiTest.tc16`；E2E 用户流程 |
| TC-17 | 跨番剧父评论回复被拒绝 | M-05 / FR-11 | I 双端 | 追番 anime1 与 anime3；在 anime1 评论；用其 parentId 回复 anime3；回复不存在父评论 | 跨番剧 code=400；不存在父评论 404 | 符合 | **Pass** | `CommentApiTest.tc17` |
| TC-18 | 评论点赞/取消与重复操作 | M-05 / FR-12 | I/E 双端 | admin 点赞 demo 评论；重复点赞；查询点赞状态；取消点赞；重复取消；DB 检查；匿名点赞；E2E 点赞 | 点赞计数 +1、liked=true；重复点赞 400；取消后 -1/false；重复取消 400；DB 计数一致；匿名 401；UI 计数 1 | 全部符合，最终 `comments.likes_count=0`、`comment_likes` 0 条 | **Pass** | `CommentApiTest.tc18`；E2E 用户流程 |
| TC-19 | 编辑/删除评论与越权 | M-05 / FR-13 | I 双端 | 注册 other；other 编辑/删除 demo 父评论；demo 编辑；admin 点赞子回复；demo 删除父评论；查看公开列表；admin 删除子回复；重复删除 | 他人 403；作者编辑成功；删父评论后子回复保留且 parent_id 为 NULL；删除子回复清空点赞；不存在 404 | 全部符合；父评论删除后公开列表保留 1 条子回复且 `parent_id IS NULL`；删除子回复后 `comment_likes` 0 条 | **Pass** | `CommentApiTest.tc19` |
| TC-20 | 管理员新增/编辑番剧及关系同步 | M-06 / FR-14 | I/E PC | 匿名/普通用户 POST；admin 新增（标签“日常, 校园”、公司“MAPPA, 新工作室”、评分 4.5）；编辑（改标签/公司/评分 4.8/状态 2）；非法评分、空标题 | 匿名 401、普通用户 403；新增/编辑成功；关联表同步（旧关系清理）；详情回读新值；非法参数 400 | 全部符合；关联表与详情回读正确；管理端 UI 新增/编辑/删除见目标 9 记录 | **Pass** | `AnimeApiTest.tc20`；`docs/records/admin-console-verification.md`；BUG-04 回归 |
| TC-21 | 删除含收藏/评论的番剧被拒绝 | M-06 / FR-14 | I/E PC | demo 追番 anime1 后 admin 删除；删除无关联新建番剧；删除不存在番剧；普通用户删除 | 有收藏/评论返回 400 且数据保留；干净番剧删除成功并清理关联；不存在 404；普通用户 403 | 符合，anime1 与收藏保留，新建番剧及其 anime_tags/anime_studios 关联清空 | **Pass** | `AnimeApiTest.tc21` |
| TC-22 | 管理员禁用/启用用户、重置密码 | M-06 / FR-15 | I/E/V PC/手机 | 注册目标用户；admin 禁用 → 目标登录/旧 token；启用；重置密码（短密码 400、合法密码成功、旧/新密码登录）；角色升降级；E2E PC 表格与手机卡片操作 | 禁用后登录 403、旧 token 401；启用恢复；密码校验与重置生效；角色权限即时生效；后台 UI 操作成功且无告警 | 后端全部符合；E2E PC/手机完成重置密码与设为管理员并校验 API，手机端另完成禁用/启用，无 console error | **Pass** | `AdminApiTest.tc22`；`e2e/admin-flows.spec.ts`；BUG-12 回归 |
| TC-23 | 管理员隐藏/显示/删除评论 | M-06 / FR-16 | I/E/V PC/手机 | 两条评论；普通用户调用管理接口；admin 隐藏/显示/关键词与状态筛选/批量显示/批量隐藏/删除；E2E 手机隐藏+删除，PC 另见目标 9 记录 | 普通用户 403；隐藏后公开列表消失且详情 404；筛选/批量生效；删除成功；非法状态 400/不存在 404；UI 操作生效 | 后端全部符合；E2E 手机端隐藏、删除成功；PC 端隐藏/显示/删除/批量隐藏见目标 9 记录 | **Pass** | `CommentApiTest.tc23`；`e2e/admin-flows.spec.ts`；`docs/records/admin-console-verification.md` |
| TC-24 | 普通用户访问管理接口与密码泄露检查 | M-06 / FR-15、NFR-02 | I PC | demo 访问 `/admin/users`；admin 查询用户列表/详情/筛选；检查登录、/auth/me、管理用户列表与详情响应 | 普通用户 403；筛选正确；所有响应不含 `password` 字段 | 403 正确；admin 列表 2 条、筛选/非法角色 400；所有响应 JSON 不含 `"password"` | **Pass** | `AuthApiTest.tc24`；BUG-01 回归 |
| TC-25 | 图片上传白名单/大小/魔数 | M-07 / FR-19 | I/E 双端 | 上传合法 PNG；文本伪造 `.jpg`；GIF；PNG 内容伪装 `.jpg` 扩展名；2MB+1 文件；匿名上传 | 合法成功且可访问；伪造/非法类型/扩展名不匹配/超限 400；匿名 401 | 全部符合；合法文件保存、URL 可 GET，其余 400，匿名 401 | **Pass** | `AuthApiTest.tc07AndTc25`；BUG-02 回归 |
| TC-26 | 缓存命中、写后失效与 Redis 降级 | M-08 / FR-07、FR-20、NFR-01/04 | I/E PC | 清缓存后 GET 详情与列表，查 Redis 键与 TTL；直接改库后再次 GET 验证命中；admin 修改后检查键清空并回读新值；删除含追番番剧失败检查缓存保留；停 Valkey 见目标 7 记录；单元测试缓存异常 | 详情/列表键存在且 TTL≈10 分钟；命中不查库；写后提交失效并返回新值；失败不误删；Redis 异常不破坏写操作；停 Valkey 时 `/health` DEGRADED 且接口回源成功 | 自动化全部通过：键存在、TTL 1～600s、改库后仍读缓存、写后键清空返回新值、删除失败缓存保留；Mockito 验证异常被吞；目标 7 手工实测降级/恢复通过 | **Pass** | `CacheAndHealthApiTest.tc26`；`AnimeCacheManagerTest`；`docs/records/redis-cache-verification.md` |
| TC-27 | 健康检查 MySQL/Redis 状态 | M-08 / FR-20 | I/U 双端 | `GET /health` 与 `/`；Mockito 模拟数据库故障、Redis 故障 | 正常返回 `status/service/database/redis` 且 UP；故障时 DEGRADED 且对应项 DOWN | 正常 UP/UP/UP；模拟 DB 故障得到 DEGRADED/DOWN/UP；模拟 Redis 故障得到 DEGRADED/UP/DOWN | **Pass** | `CacheAndHealthApiTest.tc27`；`HealthControllerTest` |
| TC-28 | PC 1440×900 核心流程与无横向溢出 | M-09 / NFR-03 | V PC | Playwright `pc` 项目：首页、本季新番、搜索、详情、注册/登录、刷新恢复、追番、评论、点赞、进度、个人中心、头像上传；检查 `scrollWidth ≤ clientWidth` 与 console/pageerror | 全部核心流程通过；无横向溢出；无浏览器错误 | 5 个 PC 用例全部通过；各页面 `scrollWidth=clientWidth=1440`；头像上传持久化；console error 0 | **Pass** | `e2e/user-flows.spec.ts`、`e2e/admin-flows.spec.ts`（pc）；`docs/testing/screenshots/*-pc.jpg`；BUG-06/07/08/09 回归 |
| TC-29 | 手机 390×844 核心流程、触控与抽屉导航 | M-09 / NFR-03 | V 手机 | Playwright `mobile` 项目：抽屉导航/搜索、详情、注册登录、追番、评论、点赞、进度、个人中心、头像上传、管理后台抽屉与卡片；检查触控 ≥44px、无溢出、无 console | 抽屉导航可用；核心流程通过；主要控件高度 ≥44px；无横向溢出；无浏览器错误 | 5 个手机用例全部通过；菜单按钮 44×44、追番/评论提交/点赞/进度/管理按钮 ≥44px；各页面 `scrollWidth=clientWidth=390`；无 console error | **Pass** | `e2e/*`（mobile）；`docs/testing/screenshots/*-mobile.jpg`；BUG-06/07 回归 |
| TC-30 | 手机端管理后台应急操作 | M-06、M-09 / FR-15、FR-16、NFR-03 | V 手机 | 手机端管理员登录 → 仪表盘 → 抽屉进入用户管理禁用/启用临时用户 → 抽屉进入评论审核隐藏/删除临时评论 | 用户禁用/启用与评论隐藏/删除生效；卡片布局无溢出；无 console error | 通过：禁用/启用、隐藏/删除均生效，卡片无横向溢出；PC 项目按设计跳过 | **Pass** | `e2e/admin-flows.spec.ts` 手机端用例；`docs/testing/screenshots/admin-*-mobile.jpg`；BUG-12 回归 |
| TC-31 | 生产部署：深链刷新、`/api` 反代、`/uploads` | M-08、M-09 / NFR-05 | E 双端 | Docker Compose 四容器部署（mysql/redis/backend/web，宿主 8088）；执行 `deploy/scripts/verify.ps1`：`/api/health`、`/`、`/anime/1`、`/season`、`/search?q=...`、`/admin/users`、`/profile` 深链、`/api/animes`、`/api/animes/3`、`/gallery` 静态图、`/api/auth/login`、`/api/upload` → Nginx `/uploads/` 读取、缺失上传 404；随后在 8088 部署栈运行全量 Playwright E2E | 深链刷新返回前端页面；`/api` 反代 200；上传文件可访问；部署环境核心流程正常 | **通过**：verify.ps1 16/16 PASS；`/api/health` `UP/UP/UP`；5 个深链返回 index.html；上传 309100 字节并可由 Nginx `/uploads/` 读取（缺失 404）；8088 部署栈全量 E2E 11 passed / 1 skipped（TC-30 仅手机）；reset 后恢复种子、down/up 生命周期正常 | **Pass** | `docs/records/deployment-verification.md`；`docs/testing/results/tc31-deployment-verification.txt`、`tc31-deployment-e2e-summary.txt`、`tc31-deployment-e2e-results.json`；`deployed-home-pc.jpg`、`deployed-detail-mobile.jpg` |
| TC-32 | 管理仪表盘真实统计 | M-06 / FR-18 | I/E/V PC/手机 | 后端对比数据库 COUNT；Vitest 验证真实服务数据渲染；Playwright 双端登录 admin 核对仪表盘与 API 总数、检查无虚假指标 | 卡片数字与数据库 COUNT 一致；无“总浏览量/系统健康 99.9%”等虚假数据 | 后端 seed 计数 5/1/4/2/2/0 与统计一致，新增评论后评论数 1；Vitest 通过；E2E 双端卡片数字与 API 完全一致，无虚假指标 | **Pass** | `AdminApiTest.tc32`；`Dashboard.test.tsx`；`e2e/admin-flows.spec.ts`；BUG-05 回归 |
| TC-33 | 管理员收藏管理 API | M-06 / FR-17 | I PC（API） | demo 追番并评分 4/2，admin 追番 1 部；普通用户访问 `/admin/collections`；admin 查询、按用户/评分筛选、非法区间、单删、批量删、不存在 ID | 普通用户 403；总数 3；筛选正确；非法区间 400；删除/批量删除生效；不存在 404 | 全部符合；删除后 `collections` 为 0；不存在单删/批量删返回 404 | **Pass** | `CollectionApiTest.tc33` |
| TC-34 | 数据库约束与种子数据校验 | 数据库 / NFR-04、NFR-06 | I — | 查询 13 表与种子行数；校验 BCrypt 口令、图片路径及本地文件；测试 CHECK/UNIQUE；测试外键 RESTRICT、父评论删除 SET NULL、点赞 CASCADE | 13 表齐全；种子数量符合基线；BCrypt 与本地图片存在；非法数据被约束拒绝；外键行为符合设计 | 全部符合：13 表、用户 2/番剧 5/标签 8/公司 7/角色 15/声优 12 等；CHECK/UNIQUE/FK 均生效 | **Pass** | `DatabaseConstraintTest`；BUG-04 回归 |

## 汇总统计

| 项目 | 数量 |
|---|---|
| 规划用例总数 | 34 |
| 通过 | 34（TC-01～TC-34） |
| 失败 | 0 |
| 待执行 | 0 |
| 自动化执行记录 | 后端 43/43；前端 Vitest 23/23；Playwright 12 次执行 11 passed / 1 skipped（TC-30 仅手机项目执行）；已执行用例通过率 100% |

> 备注：TC-28～TC-30 的补充 UI 截图见 `docs/testing/screenshots/`；TC-07/TC-22 的最终 UI 复核已由目标 11 新增 E2E 用例覆盖；TC-31 已于目标 12 在 Docker Compose + Nginx 8088 部署环境完成验收并留存结果与截图；部署后全量 E2E 11 passed / 1 skipped。
