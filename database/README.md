# 数据库说明

AniComGo 使用 MySQL 8.0，共 **13 张表**，字符集 `utf8mb4`、排序规则 `utf8mb4_unicode_ci`、存储引擎 InnoDB。

- `schema.sql`：完整建表 DDL（会先删除并重建 13 张表，仅用于初始化/重置环境）。
- `seed.sql`：演示数据（2 个演示账号、5 部番剧、8 个标签、7 家制作公司、15 个角色、12 名声优及关联关系）；执行前必须先执行 `schema.sql`。
- 两个脚本都不包含 `CREATE DATABASE` / `USE`，调用前请先选择目标库；这样同一份脚本可用于 `anicomgo`、`anicomgo_test` 和 Docker 初始化。

## 演示账号

| 用户名 | 密码 | 角色 | 说明 |
|---|---|---|---|
| `admin` | `Admin@123456` | 管理员（role=1） | 后台管理全流程 |
| `demo` | `Demo@123456` | 普通用户（role=0） | 浏览、追番、评分、评论、点赞 |

口令均以 BCrypt（cost=10）哈希保存，`seed.sql` 中不含明文口令。

## 本地初始化（Windows PowerShell 示例）

> 现有旧库 `anicomgo` 在未确认前不要重置；日常开发与自动化测试使用 `anicomgo_test`。

```powershell
$mysql = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe'
$env:MYSQL_PWD = '123456'

# 1. 创建并初始化测试库（可重复执行，会重建测试库中的 13 张表）
& $mysql -uroot -e "CREATE DATABASE IF NOT EXISTS anicomgo_test DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
Get-Content .\database\schema.sql -Raw -Encoding UTF8 | & $mysql -uroot --default-character-set=utf8mb4 -D anicomgo_test
Get-Content .\database\seed.sql   -Raw -Encoding UTF8 | & $mysql -uroot --default-character-set=utf8mb4 -D anicomgo_test

# 2. 检查
& $mysql -uroot -D anicomgo_test -e "SHOW TABLES; SELECT COUNT(*) AS animes FROM animes; SELECT COUNT(*) AS characters FROM characters; SELECT COUNT(*) AS voice_actors FROM voice_actors;"
```

重置正式库 `anicomgo`（**会清空现有业务数据，仅在确认后执行**）：

```powershell
& $mysql -uroot -e "CREATE DATABASE IF NOT EXISTS anicomgo DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
Get-Content .\database\schema.sql -Raw -Encoding UTF8 | & $mysql -uroot --default-character-set=utf8mb4 -D anicomgo
Get-Content .\database\seed.sql   -Raw -Encoding UTF8 | & $mysql -uroot --default-character-set=utf8mb4 -D anicomgo
```

后续 Docker Compose 部署时，`schema.sql` 与 `seed.sql` 会挂载到 MySQL 容器的 `/docker-entrypoint-initdb.d/` 自动初始化（目标 12 实现）。

## 表清单

| 序号 | 表名 | 职责 | 关键约束/索引 |
|---|---|---|---|
| 1 | `users` | 用户与管理员账号 | `uk_users_username`；role/status CHECK；status、role 索引 |
| 2 | `animes` | 番剧基础信息，不再保存 tags/studios 冗余字符串列 | title、status+created_at、created_at 索引；status/rating/total_episodes CHECK |
| 3 | `tags` | 标签字典 | `uk_tags_name` |
| 4 | `anime_tags` | 番剧-标签关联 | `(anime_id, tag_id)` 唯一；双向级联删除；tag_id 索引 |
| 5 | `studios` | 制作公司字典 | `uk_studios_name` |
| 6 | `anime_studios` | 番剧-制作公司关联 | `(anime_id, studio_id)` 唯一；双向级联删除；studio_id 索引 |
| 7 | `characters` | 角色字典 | name 索引 |
| 8 | `anime_characters` | 番剧-角色关联及定位（`role`） | `(anime_id, character_id)` 唯一；双向级联删除；character_id 索引 |
| 9 | `voice_actors` | 声优字典 | name 索引 |
| 10 | `character_voice_actors` | 角色-声优-番剧关联 | `(character_id, voice_actor_id, anime_id)` 唯一；voice_actor_id、anime_id 索引；级联删除 |
| 11 | `collections` | 追番收藏、观看进度、个人评分 | `(user_id, anime_id)` 唯一；progress>=0、rating 1~5 CHECK；user/anime 删除限制 |
| 12 | `comments` | 评论与回复（`parent_id` 自关联）、点赞计数、审核状态 | likes_count>=0、status 0/1 CHECK；`(anime_id, status, created_at)`、`(status, created_at)` 等索引；user/anime 删除限制；父评论删除时 `parent_id` 置空 |
| 13 | `comment_likes` | 用户对评论的点赞 | `(user_id, comment_id)` 唯一；删除评论级联清理；user 删除限制 |

## 删除与一致性规则

- 删除番剧：`anime_tags`、`anime_studios`、`anime_characters`、`character_voice_actors` 由外键 **ON DELETE CASCADE** 清理；`collections` 与 `comments` 对 `animes` 为 **ON DELETE RESTRICT**，因此存在追番或评论时删除番剧会被数据库拒绝，后端须提前检查并返回业务错误 400。
- 删除评论：`comment_likes` 级联删除；子回复的 `parent_id` 置为 `NULL`（`ON DELETE SET NULL`）。
- 删除用户：本系统不提供用户删除功能，`collections`、`comments`、`comment_likes` 对 `users` 使用 **RESTRICT** 防止误删业务数据。
- 标签、制作公司、角色、声优采用“字典表 + 关联表”规范化设计；`animes` 表不保存逗号分隔的 tags/studios 字符串，接口层的逗号字符串由后端在事务中拆分并同步到关联表。

## 关系说明（供 ER 图绘制）

- `users (1) ──< collections >── (1) animes`：一个用户可收藏多部番剧，一部番剧可被多个用户收藏；`(user_id, anime_id)` 唯一。
- `users (1) ──< comments >── (1) animes`：用户对番剧发表评论；`comments.parent_id` 自关联形成一级回复。
- `comments (1) ──< comment_likes >── (1) users`：点赞关系，`(user_id, comment_id)` 唯一；`comments.likes_count` 为冗余计数。
- `animes (N) ──< anime_tags >── (N) tags`：多对多。
- `animes (N) ──< anime_studios >── (N) studios`：多对多。
- `animes (N) ──< anime_characters >── (N) characters`：多对多，关联表带 `role` 属性。
- `characters (N) ──< character_voice_actors >── (N) voice_actors`，同时关联 `animes`：同一角色在不同番剧中可由不同声优出演。

## 演示数据概览

- 番剧：孤独摇滚！、药屋少女的呢喃、葬送的芙莉莲、进击的巨人、鬼灭之刃（5 部，海报均指向 `/gallery/anime/*.jpg`）。
- 角色：15 个（头像均指向 `/gallery/characters/*.jpg`）；声优 12 名；角色-声优关联 13 条。
- 标签 8 个：日常、音乐、宫廷悬疑、奇幻冒险、动作、史诗、战斗、魔法。
- 制作公司 7 家：CloverWorks、TOHO animation STUDIO、OLM、MADHOUSE、WIT STUDIO、MAPPA、ufotable。
- 初始不插入收藏、评论、点赞数据，保证测试与演示从干净状态开始。
- 已修正旧库中的明显错误数据：进击的巨人制作公司改为 WIT STUDIO/MAPPA、葬送的芙莉莲改为 MADHOUSE、药屋少女的呢喃改为 TOHO animation STUDIO/OLM；阿尔敏声优改为井上麻里奈、补充玉葉妃/修塔尔克/菲伦/炭治郎的声优关联；补齐《鬼灭之刃》及其 3 个角色。
