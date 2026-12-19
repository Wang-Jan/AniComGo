# 目标 7：Redis（Valkey 7.2）缓存与健康检查验证记录

- 日期：2026-12-20
- 缓存中间件：Ubuntu 24.04（WSL2）内 Valkey Server 7.2.14，Windows `localhost:6379` 访问
- 测试数据隔离：从新的 13 表库 `anicomgo` 克隆临时库 `anicomgo_goal7_test` / `anicomgo_goal7b_test` 执行写操作测试；测试后删除临时库并 `FLUSHALL` 清理缓存。正式库 `anicomgo` 与 `anicomgo_test` 均保持种子状态。

## 1. 实现内容

- 新增 Maven 依赖 `spring-boot-starter-data-redis`（Spring Data Redis + Lettuce）。
- 新增 `CacheConfig`：
  - `@EnableCaching`；`RedisCacheManager` + `GenericJackson2JsonRedisSerializer`（支持 `LocalDate`/`LocalDateTime`）。
  - 统一 TTL **10 分钟**，禁止缓存 null。
  - 详情缓存前缀 `anicomgo:cache:anime:detail::` → 键 `anicomgo:cache:anime:detail::{id}`。
  - 列表缓存前缀 `anicomgo:cache:anime:list::` → 键 `anicomgo:cache:anime:list::{page}:{size}:{title}:{status}`（空参数用 `all`）。
  - 自定义 `CacheErrorHandler`：缓存读写/清理异常只记录 WARN 并降级访问数据库，不向业务抛错。
- 新增 `AnimeCacheManager`：在事务中通过 `TransactionSynchronization#afterCommit` 注册回调，数据库事务提交后再删除详情键并清空列表缓存；事务回滚不触发失效；Redis 异常被捕获不影响写操作。
- `AnimesServiceImpl`：
  - `getAnimeResponse` 使用 `@Cacheable(cacheNames = "animeDetail", key = "#animeId")`。
  - `pageAnimeResponses` 使用 `@Cacheable(cacheNames = "animeList", key = "...")`。
  - `createAnime` / `updateAnime` / `deleteAnime` 提交后调用 `animeCacheManager.evictAfterCommit(...)`。
- `HealthController` 重写：`GET /` 与 `GET /health` 实际探测 MySQL（`Connection.isValid`）与 Redis（`PING`），返回：
  `{ status: UP|DEGRADED, service: "AniComGo backend", database: UP|DOWN, redis: UP|DOWN }`。
- `application.yml` / `backend/.env.example` 新增 `REDIS_HOST/PORT/PASSWORD/DATABASE/TIMEOUT/CONNECT_TIMEOUT` 配置（默认 `localhost:6379`、`2s` 超时）。

## 2. 构建与测试

| 检查 | 结果 |
|---|---|
| 首次 `mvn package` | 编译失败：`CacheConfig#cacheManager(RedisConnectionFactory)` 与 `CachingConfigurer#cacheManager()` 签名不一致；已改为构造注入 + 无参 `cacheManager()` 重写 |
| 修复后 `mvn -s .mvn\local-settings.xml -DskipTests package` | **BUILD SUCCESS**，81 个源文件，37.12s |
| `mvn -s .mvn\local-settings.xml test` | **BUILD SUCCESS**，现有上下文测试 `Tests run: 1, Failures: 0, Errors: 0` |

## 3. 实测结果（临时库 `anicomgo_goal7b_test`）

### 3.1 健康检查（正常）

```text
GET /health
{"code":200,"message":"成功","data":{"status":"UP","service":"AniComGo backend","database":"UP","redis":"UP"}}
```

### 3.2 缓存写入、键名与 TTL

```text
第 1 次 GET /animes/1 + GET /animes?page=1&size=10 后执行 valkey-cli KEYS 'anicomgo:cache:*'
anicomgo:cache:anime:list::1:10:all:all | anicomgo:cache:anime:detail::1

TTL anicomgo:cache:anime:detail::1            = 599 秒
TTL anicomgo:cache:anime:list::1:10:all:all   = 599 秒
```

### 3.3 缓存命中

```text
第 1 次详情+列表查询后：relationSqlCount = 2
第 2 次详情+列表查询后：relationSqlCount = 2（delta=0）
second detail+list: detailTitle=孤独摇滚！ listTotal=5 relationSqlDelta=0
```

- 两次查询返回的详情标题、标签、角色数量（3）与列表总数（5）一致，反序列化正常。
- 第二次查询未再执行 `anime_tags/anime_studios/anime_characters` 关联 SQL，确认由 Redis 命中返回。

### 3.4 更新后缓存失效（事务提交后删除）

```text
管理员 PUT /animes/1（rating 3.6 → 4.0）
update code=200 修改番剧成功
commit 后立即查询 KEYS anicomgo:cache:* -> 空（详情键与全部列表键均已删除）
随后 GET /animes/1 -> code=200 rating=4.0（读取到新值）
再次 KEYS -> anicomgo:cache:anime:detail::1（新值重新入缓存）
```

### 3.5 Redis 故障降级与恢复

```text
systemctl stop valkey-server
GET /health ->
{"code":200,"message":"成功","data":{"status":"DEGRADED","service":"AniComGo backend","database":"UP","redis":"DOWN"}}

GET /animes/1（Redis 停止）-> HTTP=200 code=200 title=孤独摇滚！ chars=3 elapsedMs≈4077（GET/PUT 各 2s 超时后降级查库）
GET /animes?page=1&size=10（Redis 停止）-> code=200 total=5 records=5

systemctl start valkey-server 后约 3 秒：
GET /health -> status=UP, database=UP, redis=UP
```

- 日志确认降级路径：`Redis cache GET failed, fallback to database. cache=animeDetail, key=1, error=Redis command timed out` 与 `Redis cache PUT failed...`，业务请求仍返回 200。
- 说明：故障降级时单次请求约 4 秒（读缓存超时 2s + 回填超时 2s）；正常缓存可用时无此开销。后续如需要可调小超时或异步回填。

## 4. 数据清理与状态

- 临时克隆库 `anicomgo_goal7_test`、`anicomgo_goal7b_test` 已删除；缓存已 `FLUSHALL`。
- `anicomgo`（5 部番剧 / 2 用户）与 `anicomgo_test`（5 部番剧 / 0 收藏 / 0 评论）保持种子状态。
- Valkey、Docker、Nginx 在 WSL Ubuntu 24.04 内均为 `active/enabled`；环境安装细节见 `docs/records/environment-setup.md`。

## 5. 变更文件

- `backend/pom.xml`：新增 `spring-boot-starter-data-redis`
- 新增：`backend/src/main/java/com/anicomgo/common/config/CacheConfig.java`、`backend/src/main/java/com/anicomgo/service/AnimeCacheManager.java`
- 修改：`backend/src/main/java/com/anicomgo/service/impl/AnimesServiceImpl.java`、`backend/src/main/java/com/anicomgo/controller/HealthController.java`、`backend/src/main/resources/application.yml`、`backend/.env.example`
- 文档：`docs/records/environment-setup.md`、`docs/records/redis-cache-verification.md`、交接文档与基线状态更新
