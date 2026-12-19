# 目标 6：番剧关系模型与详情契约重构验证记录

- 日期：2026-12-19
- 范围：番剧列表/详情 DTO、标签/制作公司/角色/声优关联查询、管理员新增/修改/删除与关系同步、前端映射与详情页展示、OpenAPI 重写、旧 Apifox 文档删除
- 数据隔离：从 `anicomgo_test` 克隆临时库 `anicomgo_goal6_test` 执行写操作测试；详情页只读验证使用 `anicomgo_test`。原 `anicomgo`（旧结构）全程未改动，测试结束后临时库已删除。

## 1. 构建与检查

| 检查 | 结果 |
|---|---|
| 后端 `mvn -s .mvn\local-settings.xml -DskipTests package` | **BUILD SUCCESS**，79 个源文件编译通过 |
| 后端基线 `mvn -s .mvn\local-settings.xml test` | **BUILD SUCCESS**，`Tests run: 1, Failures: 0, Errors: 0` |
| 前端 `npm run build` | **BUILD EXIT=0**，3081 模块，JS 1247.21 kB / gzip 397.59 kB |
| 前端 `npm run lint` | 52 errors / 1 warning（目标 5 为 60 errors，animeService 等重构后减少 8 条） |
| OpenAPI 校验（PyYAML） | `YAML_OK openapi=3.0.3 paths=29 operations=38 schemas=42`，所有 `$ref` 可解析 |

## 2. 番剧接口实测（临时库 `anicomgo_goal6_test`）

### 2.1 列表与详情

```text
GET /animes?page=1&size=10
HTTP=200 code=200 total=5 current=1 size=10 pages=1 records=5
record1: title=孤独摇滚！ poster=/gallery/anime/bocchi_the_rock.jpg
         tags=日常,音乐 studios=CloverWorks chars=3 vas=3

GET /animes/1
tags=1:日常, 2:音乐
studios=CloverWorks
characters=伊地知星歌(主角;VA=铃代纱弓);avatar=/gallery/characters/ijichi.jpg
         | 后藤一里(主角;VA=青山吉能);avatar=/gallery/characters/goto.jpg
         | 山田凉(主角;VA=水野朔);avatar=/gallery/characters/ryo_yamada.jpg
voiceActors=铃代纱弓, 青山吉能, 水野朔
detail 999: code=404 番剧不存在
```

### 2.2 搜索与筛选

```text
GET /animes?title=芙莉莲      -> code=200 total=1 title=葬送的芙莉莲
GET /animes?status=1          -> total=1 titles=药屋少女的呢喃
GET /animes?status=3          -> code=400 番剧状态不合法
```

### 2.3 管理员新增/修改/删除与关系同步

演示管理员账号 `admin / Admin@123456` 登录成功（验证 BCrypt 种子口令可用）。

```text
POST /animes {"title":"契约测试番剧","tags":"热血, 奇幻冒险, 热血, ","studios":"MAPPA，ufotable","rating":4.5,...}
create: code=200 新增番剧成功，created id=100
detail: rating=4.5 tags=奇幻冒险,热血 studios=MAPPA,ufotable
DB: anime_tags=2（"热血"去重） anime_studios=2（中文逗号正确拆分）

PUT /animes/100 {"title":"契约测试番剧（改）","tags":"日常, 治愈","studios":"京都动画","rating":4.8,"totalEpisodes":13,"status":1,...}
update: code=200 修改番剧成功
detail: title=契约测试番剧（改） rating=4.8 total=13 status=1 tags=日常,治愈 studios=京都动画
DB: anime_tags=2 anime_studios=1（旧关联已删除并重建）

DELETE /animes/100 -> code=200 删除番剧成功
GET /animes/100    -> code=404 番剧不存在
DB: anime_tags=0 anime_studios=0（关系表级联清理）
```

### 2.4 有依赖时禁止删除番剧

```text
demo 用户收藏番剧 1 -> code=200 新增收藏成功
demo 用户评论番剧 1 -> code=200 发表评论成功
管理员 DELETE /animes/1 -> code=400 该番剧存在追番或评论记录，无法删除
GET /animes/1 -> code=200 title=孤独摇滚！ （数据保留）
```

## 3. 前端详情页实测（Playwright + 本机 Edge，1440×900）

后端连接 `anicomgo_test`，Vite 开发服务器代理 `/api`，打开 `http://127.0.0.1:5173/anime/1`：

```text
HAS_TITLE=true
HAS_TAGS=true
HAS_STUDIO=true
HAS_CHARACTERS=true            # 伊地知星歌、后藤一里、山田凉
HAS_VOICE_ACTORS=true          # 青山吉能、铃代纱弓、水野朔
HAS_SIMULATED_TEXT=false       # "模拟的更多剧情文本"占位段已删除
HAS_DESCRIPTION=true           # 展示 seed 中真实简介
CHARACTER_AVATAR_LOCAL=3       # 3 张角色头像均来自 /gallery/characters/
ERRORS=[]                      # 无 pageerror / console error
BODY_EXCERPT=... 角色 伊地知星歌 结束乐队的鼓手... 声优 铃代纱弓 CV 青山吉能 CV 水野朔 CV ...
```

- 同时修正了 `animeService` 对角色/声优驼峰字段的映射、评论列表 `createdAt/userId` 映射及日期空值保护。
- 管理端 `AnimeMgt` 的标签/制作公司改为名称输入（`Select mode="tags"`），状态仅保留 1/2，评分范围改为 0～5，编辑时保留原首播日期，提交 payload 补齐 `rating` 并正确拼接 tags/studios。

## 4. 数据保护与清理

- 临时库 `anicomgo_goal6_test` 已删除。
- `anicomgo_test`（新 13 表库）保持种子干净状态：`animes=5, collections=0, comments=0, users=2`。
- 旧库 `anicomgo` 未改动：`users=3, animes=4, collections=3, comments=3`。
- 临时上传目录、临时 SQL 文件已清理。

## 5. 交付文件

**后端**
- 删除：`backend/docs/` 下旧 Apifox 资料与 release-checklist；`Animes` 实体的 `tags/studios` 字符串字段。
- 新增：`dto/common/PageResponse.java`、`dto/anime/{AnimeResponse,TagResponse,StudioResponse,CharacterResponse,VoiceActorResponse,AnimeTagRow,AnimeStudioRow,AnimeCharacterRow,AnimeVoiceActorRow}.java`、`mapper/AnimeRelationMapper.java`、`resources/mapper/AnimeRelationMapper.xml`。
- 重写：`service/AnimesService.java`、`service/impl/AnimesServiceImpl.java`、`controller/AnimesController.java`（列表/详情返回 DTO；创建/更新同步关系表；删除前检查收藏/评论依赖）。

**前端**
- `services/animeService.ts`：强类型映射、角色/声优/标签解析、rating 提交、tags/studios 拼接。
- `data/Model.ts`：Character/VoiceActor 补充 role、voiceActors 与可选时间字段。
- `pages/AnimeDetailPage.tsx`：删除模拟文本、年份空值保护、声优头像回退图标、评论日期保护。
- `pages/admin/AnimeMgt.tsx`：标签/公司名称输入、状态/评分范围对齐后端、保留 release_date。
- `services/commentService.ts`：评论字段驼峰/下划线兼容映射。

**文档**
- 新增 `docs/api/openapi.yaml`（OpenAPI 3.0.3，29 个路径 / 38 个操作 / 42 个 schema）。
- 更新交接文档状态、运行说明与证据索引。

## 6. 数据库切换说明

目标 6 后后端**必须连接已导入 `database/schema.sql` + `database/seed.sql` 的 13 表数据库**。现有旧库 `anicomgo` 仍保持旧结构且未重置；本地开发请用环境变量将 `DB_URL` 指向 `anicomgo_test`（或经确认后按 `database/README.md` 重置 `anicomgo`）；目标 12 的 Docker Compose 会自动用新脚本初始化 `anicomgo`。
