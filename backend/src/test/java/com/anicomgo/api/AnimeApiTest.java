package com.anicomgo.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.anicomgo.support.IntegrationTestSupport;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

class AnimeApiTest extends IntegrationTestSupport {

    @Test
    void tc09_listSupportsPaginationAndEmptyResult() throws Exception {
        JsonNode page1 = get("/animes?page=1&size=2", null);
        assertThat(page1.path("code").asInt()).isEqualTo(200);
        assertThat(page1.path("data").path("total").asLong()).isEqualTo(5);
        assertThat(page1.path("data").path("records")).hasSize(2);
        assertThat(page1.path("data").path("pages").asLong()).isEqualTo(3);
        assertThat(page1.path("data").path("current").asLong()).isEqualTo(1);

        JsonNode page3 = get("/animes?page=3&size=2", null);
        assertThat(page3.path("data").path("records")).hasSize(1);

        JsonNode empty = get("/animes?page=1&size=10&title=不存在的番剧", null);
        assertThat(empty.path("data").path("total").asLong()).isZero();
        assertThat(empty.path("data").path("records")).isEmpty();

        JsonNode invalidPage = get("/animes?page=0&size=10", null);
        assertThat(invalidPage.path("code").asInt()).isEqualTo(400);
        JsonNode invalidSize = get("/animes?page=1&size=0", null);
        assertThat(invalidSize.path("code").asInt()).isEqualTo(400);
    }

    @Test
    void tc10_titleSearchAndStatusFilterWorkAndInvalidStatusIsRejected() throws Exception {
        JsonNode search = get("/animes?page=1&size=10&title=芙莉莲", null);
        assertThat(search.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(search.path("data").path("records").get(0).path("title").asText()).isEqualTo("葬送的芙莉莲");

        JsonNode ongoing = get("/animes?page=1&size=10&status=1", null);
        assertThat(ongoing.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(ongoing.path("data").path("records").get(0).path("status").asInt()).isEqualTo(1);

        JsonNode completed = get("/animes?page=1&size=10&status=2", null);
        assertThat(completed.path("data").path("total").asLong()).isEqualTo(4);
        completed.path("data").path("records").forEach(record ->
                assertThat(record.path("status").asInt()).isEqualTo(2));

        JsonNode invalid = get("/animes?page=1&size=10&status=3", null);
        assertThat(invalid.path("code").asInt()).isEqualTo(400);
    }

    @Test
    void tc11_detailContainsTagsStudiosCharactersVoiceActorsAndLocalImages() throws Exception {
        JsonNode detail = get("/animes/3", null);
        assertThat(detail.path("code").asInt()).isEqualTo(200);
        JsonNode data = detail.path("data");
        assertThat(data.path("title").asText()).isEqualTo("葬送的芙莉莲");
        assertThat(data.path("posterUrl").asText()).startsWith("/gallery/anime/");
        assertThat(data.path("tags")).isNotEmpty();
        assertThat(data.path("studios")).isNotEmpty();
        assertThat(data.path("studios").toString()).contains("MADHOUSE");
        assertThat(data.path("characters")).isNotEmpty();

        boolean foundFrieren = false;
        for (JsonNode character : data.path("characters")) {
            assertThat(character.path("avatarUrl").asText()).startsWith("/gallery/characters/");
            if ("芙莉莲".equals(character.path("name").asText())) {
                foundFrieren = true;
                assertThat(character.path("voiceActors")).isNotEmpty();
                assertThat(character.path("voiceActors").toString()).contains("种崎敦美");
            }
        }
        assertThat(foundFrieren).isTrue();
        assertThat(data.path("voiceActors")).isNotEmpty();

        JsonNode missing = get("/animes/999", null);
        assertThat(missing.path("code").asInt()).isEqualTo(404);
        JsonNode invalid = get("/animes/0", null);
        assertThat(invalid.path("code").asInt()).isEqualTo(400);
    }

    @Test
    void tc20_adminCanCreateAndUpdateAnimeWithRelationSync() throws Exception {
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);

        JsonNode anonymous = json(request(HttpMethod.POST, "/animes", null, animePayload("匿名", 1)), 401);
        assertThat(anonymous.path("code").asInt()).isEqualTo(401);
        JsonNode forbidden = json(request(HttpMethod.POST, "/animes", demoToken, animePayload("越权", 1)), 403);
        assertThat(forbidden.path("code").asInt()).isEqualTo(403);

        Map<String, Object> payload = animePayload("测试新番", 1);
        payload.put("tags", "日常, 校园");
        payload.put("studios", "MAPPA, 新工作室");
        payload.put("rating", 4.5);
        payload.put("totalEpisodes", 12);
        payload.put("description", "测试简介");

        JsonNode created = post("/animes", adminToken, payload);
        assertThat(created.path("code").asInt()).isEqualTo(200);

        Long animeId = jdbcTemplate.queryForObject(
                "SELECT id FROM animes WHERE title = ?", Long.class, "测试新番");
        assertThat(animeId).isNotNull();

        assertThat(jdbcTemplate.queryForList(
                "SELECT t.name FROM anime_tags at JOIN tags t ON at.tag_id = t.id WHERE at.anime_id = ? ORDER BY t.name",
                String.class, animeId)).containsExactlyInAnyOrder("校园", "日常");
        assertThat(jdbcTemplate.queryForList(
                "SELECT s.name FROM anime_studios ast JOIN studios s ON ast.studio_id = s.id WHERE ast.anime_id = ? ORDER BY s.name",
                String.class, animeId)).containsExactlyInAnyOrder("MAPPA", "新工作室");

        JsonNode detail = get("/animes/" + animeId, null);
        assertThat(detail.path("data").path("rating").decimalValue()).isEqualByComparingTo("4.5");
        assertThat(detail.path("data").path("totalEpisodes").asInt()).isEqualTo(12);
        assertThat(detail.path("data").path("tags")).hasSize(2);
        assertThat(detail.path("data").path("studios")).hasSize(2);

        Map<String, Object> updatePayload = animePayload("测试新番-改", 2);
        updatePayload.put("tags", "魔法, 校园");
        updatePayload.put("studios", "MAPPA");
        updatePayload.put("rating", 4.8);
        updatePayload.put("totalEpisodes", 13);
        JsonNode updated = put("/animes/" + animeId, adminToken, updatePayload);
        assertThat(updated.path("code").asInt()).isEqualTo(200);

        assertThat(jdbcTemplate.queryForList(
                "SELECT t.name FROM anime_tags at JOIN tags t ON at.tag_id = t.id WHERE at.anime_id = ? ORDER BY t.name",
                String.class, animeId)).containsExactlyInAnyOrder("校园", "魔法");
        assertThat(jdbcTemplate.queryForList(
                "SELECT s.name FROM anime_studios ast JOIN studios s ON ast.studio_id = s.id WHERE ast.anime_id = ?",
                String.class, animeId)).containsExactly("MAPPA");

        JsonNode updatedDetail = get("/animes/" + animeId, null);
        assertThat(updatedDetail.path("data").path("title").asText()).isEqualTo("测试新番-改");
        assertThat(updatedDetail.path("data").path("rating").decimalValue()).isEqualByComparingTo("4.8");
        assertThat(updatedDetail.path("data").path("status").asInt()).isEqualTo(2);

        JsonNode search = get("/animes?page=1&size=10&title=测试新番-改", null);
        assertThat(search.path("data").path("total").asLong()).isEqualTo(1);

        Map<String, Object> invalidRating = animePayload("非法评分", 1);
        invalidRating.put("rating", 5.1);
        assertThat(post("/animes", adminToken, invalidRating).path("code").asInt()).isEqualTo(400);

        Map<String, Object> blankTitle = animePayload(" ", 1);
        assertThat(post("/animes", adminToken, blankTitle).path("code").asInt()).isEqualTo(400);
    }

    @Test
    void tc21_deleteAnimeWithCollectionOrCommentIsRejectedAndCleanAnimeCanBeDeleted() throws Exception {
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);

        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);

        JsonNode rejected = delete("/animes/1", adminToken);
        assertThat(rejected.path("code").asInt()).isEqualTo(400);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM animes WHERE id = 1", Integer.class)).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM collections WHERE anime_id = 1", Integer.class)).isEqualTo(1);

        Map<String, Object> payload = animePayload("待删除番剧", 2);
        payload.put("tags", "临时标签");
        payload.put("studios", "临时公司");
        assertThat(post("/animes", adminToken, payload).path("code").asInt()).isEqualTo(200);
        Long animeId = jdbcTemplate.queryForObject(
                "SELECT id FROM animes WHERE title = ?", Long.class, "待删除番剧");

        JsonNode deleted = delete("/animes/" + animeId, adminToken);
        assertThat(deleted.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM animes WHERE id = ?", Integer.class, animeId)).isZero();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM anime_tags WHERE anime_id = ?", Integer.class, animeId)).isZero();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM anime_studios WHERE anime_id = ?", Integer.class, animeId)).isZero();

        JsonNode missing = delete("/animes/999", adminToken);
        assertThat(missing.path("code").asInt()).isEqualTo(404);

        JsonNode forbidden = json(request(HttpMethod.DELETE, "/animes/2", demoToken, null), 403);
        assertThat(forbidden.path("code").asInt()).isEqualTo(403);
    }

    private Map<String, Object> animePayload(String title, int status) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("title", title);
        payload.put("posterUrl", "/gallery/anime/frieren.jpg");
        payload.put("tags", "日常");
        payload.put("studios", "MAPPA");
        payload.put("rating", 4.0);
        payload.put("totalEpisodes", 12);
        payload.put("releaseDate", "2026-01-01");
        payload.put("description", "简介");
        payload.put("status", status);
        return payload;
    }
}
