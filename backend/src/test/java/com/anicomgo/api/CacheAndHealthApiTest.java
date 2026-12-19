package com.anicomgo.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.anicomgo.common.config.CacheConfig;
import com.anicomgo.support.IntegrationTestSupport;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class CacheAndHealthApiTest extends IntegrationTestSupport {

    @Test
    void tc27_healthEndpointReportsRealDatabaseAndRedisStatus() throws Exception {
        JsonNode health = get("/health", null);
        assertThat(health.path("code").asInt()).isEqualTo(200);
        JsonNode data = health.path("data");
        assertThat(data.path("status").asText()).isEqualTo("UP");
        assertThat(data.path("service").asText()).isEqualTo("AniComGo backend");
        assertThat(data.path("database").asText()).isEqualTo("UP");
        assertThat(data.path("redis").asText()).isEqualTo("UP");

        JsonNode root = get("/", null);
        assertThat(root.path("data").path("status").asText()).isEqualTo("UP");
    }

    @Test
    void tc26_detailAndListQueriesHitCacheWithTenMinuteTtl() throws Exception {
        JsonNode first = get("/animes/3", null);
        assertThat(first.path("data").path("title").asText()).isEqualTo("葬送的芙莉莲");

        String detailKey = CacheConfig.DETAIL_KEY_PREFIX + "3";
        assertThat(stringRedisTemplate.hasKey(detailKey)).isTrue();
        Long detailTtl = stringRedisTemplate.getExpire(detailKey, TimeUnit.SECONDS);
        assertThat(detailTtl).isNotNull().isBetween(1L, 600L);

        // Change the database directly without evicting the cache: the second read must still come from cache.
        jdbcTemplate.update("UPDATE animes SET title = ? WHERE id = 3", "缓存命中的旧标题");
        JsonNode cached = get("/animes/3", null);
        assertThat(cached.path("data").path("title").asText()).isEqualTo("葬送的芙莉莲");

        JsonNode list = get("/animes?page=1&size=2", null);
        assertThat(list.path("data").path("records")).hasSize(2);
        String listKey = CacheConfig.LIST_KEY_PREFIX + "1:2:all:all";
        assertThat(stringRedisTemplate.hasKey(listKey)).isTrue();
        Long listTtl = stringRedisTemplate.getExpire(listKey, TimeUnit.SECONDS);
        assertThat(listTtl).isNotNull().isBetween(1L, 600L);
    }

    @Test
    void tc26_writeEvictsCacheAfterCommitAndFailedDeleteKeepsCache() throws Exception {
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);

        get("/animes/3", null);
        get("/animes?page=1&size=2", null);
        assertThat(stringRedisTemplate.keys("anicomgo:cache:anime:*")).isNotEmpty();

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("title", "葬送的芙莉莲（缓存更新）");
        payload.put("posterUrl", "/gallery/anime/frieren.jpg");
        payload.put("tags", "奇幻冒险,魔法");
        payload.put("studios", "MADHOUSE");
        payload.put("rating", 4.8);
        payload.put("totalEpisodes", 28);
        payload.put("releaseDate", "2023-09-29");
        payload.put("description", "缓存更新测试");
        payload.put("status", 2);
        JsonNode updated = put("/animes/3", adminToken, payload);
        assertThat(updated.path("code").asInt()).isEqualTo(200);

        assertThat(stringRedisTemplate.keys("anicomgo:cache:anime:*")).isEmpty();

        JsonNode fresh = get("/animes/3", null);
        assertThat(fresh.path("data").path("title").asText()).isEqualTo("葬送的芙莉莲（缓存更新）");
        assertThat(fresh.path("data").path("rating").decimalValue()).isEqualByComparingTo("4.8");
        assertThat(stringRedisTemplate.hasKey(CacheConfig.DETAIL_KEY_PREFIX + "3")).isTrue();

        JsonNode search = get("/animes?page=1&size=10&title=缓存更新", null);
        assertThat(search.path("data").path("total").asLong()).isEqualTo(1);

        // Failed delete must not evict the cache or alter data.
        assertThat(post("/collections", demoToken, Map.of("animeId", 3)).path("code").asInt()).isEqualTo(200);
        JsonNode rejectedDelete = delete("/animes/3", adminToken);
        assertThat(rejectedDelete.path("code").asInt()).isEqualTo(400);
        assertThat(stringRedisTemplate.hasKey(CacheConfig.DETAIL_KEY_PREFIX + "3")).isTrue();
        JsonNode stillThere = get("/animes/3", null);
        assertThat(stillThere.path("data").path("title").asText()).isEqualTo("葬送的芙莉莲（缓存更新）");
    }
}
