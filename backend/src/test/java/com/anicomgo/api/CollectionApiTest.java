package com.anicomgo.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.anicomgo.support.IntegrationTestSupport;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

class CollectionApiTest extends IntegrationTestSupport {

    @Test
    void tc12_followAndUnfollowWorkAndDuplicateFollowIsRejected() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);

        Map<String, Object> body = Map.of("animeId", 1);
        JsonNode created = post("/collections", demoToken, body);
        assertThat(created.path("code").asInt()).isEqualTo(200);

        JsonNode duplicate = post("/collections", demoToken, body);
        assertThat(duplicate.path("code").asInt()).isEqualTo(400);

        Long collectionId = jdbcTemplate.queryForObject(
                "SELECT id FROM collections WHERE user_id = 2 AND anime_id = 1", Long.class);
        assertThat(collectionId).isNotNull();

        JsonNode mine = get("/collections?page=1&size=10", demoToken);
        assertThat(mine.path("code").asInt()).isEqualTo(200);
        assertThat(mine.path("data").path("total").asLong()).isEqualTo(1);
        JsonNode record = mine.path("data").path("records").get(0);
        assertThat(record.path("id").asLong()).isEqualTo(collectionId);
        assertThat(record.path("animeId").asLong()).isEqualTo(1);
        assertThat(record.path("userId").asLong()).isEqualTo(2);
        assertThat(record.path("progress").asInt()).isZero();

        JsonNode byAnime = get("/collections/anime/1", demoToken);
        assertThat(byAnime.path("data").path("id").asLong()).isEqualTo(collectionId);

        JsonNode deleted = delete("/collections/" + collectionId, demoToken);
        assertThat(deleted.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM collections", Integer.class)).isZero();

        JsonNode missing = delete("/collections/" + collectionId, demoToken);
        assertThat(missing.path("code").asInt()).isEqualTo(404);

        JsonNode nonexistentAnime = post("/collections", demoToken, Map.of("animeId", 999));
        assertThat(nonexistentAnime.path("code").asInt()).isEqualTo(404);

        JsonNode anonymous = json(request(HttpMethod.POST, "/collections", null, body), 401);
        assertThat(anonymous.path("code").asInt()).isEqualTo(401);
    }

    @Test
    void tc13_progressBoundariesAreEnforced() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        assertThat(post("/collections", demoToken, Map.of("animeId", 3)).path("code").asInt()).isEqualTo(200);

        JsonNode zero = patch("/collections/anime/3/progress", demoToken, Map.of("progress", 0));
        assertThat(zero.path("code").asInt()).isEqualTo(200);
        assertThat(zero.path("data").path("progress").asInt()).isZero();

        JsonNode full = patch("/collections/anime/3/progress", demoToken, Map.of("progress", 28));
        assertThat(full.path("code").asInt()).isEqualTo(200);
        assertThat(full.path("data").path("progress").asInt()).isEqualTo(28);

        JsonNode tooLarge = patch("/collections/anime/3/progress", demoToken, Map.of("progress", 29));
        assertThat(tooLarge.path("code").asInt()).isEqualTo(400);

        JsonNode negative = patch("/collections/anime/3/progress", demoToken, Map.of("progress", -1));
        assertThat(negative.path("code").asInt()).isEqualTo(400);

        JsonNode notCollected = patch("/collections/anime/2/progress", demoToken, Map.of("progress", 1));
        assertThat(notCollected.path("code").asInt()).isEqualTo(404);

        JsonNode stored = get("/collections/anime/3", demoToken);
        assertThat(stored.path("data").path("progress").asInt()).isEqualTo(28);
    }

    @Test
    void tc14_ratingUpdateKeepsCollectionIdAndRejectsOutOfRangeValues() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        Long collectionId = jdbcTemplate.queryForObject(
                "SELECT id FROM collections WHERE user_id = 2 AND anime_id = 1", Long.class);

        JsonNode rated = put("/collections/anime/1", demoToken, Map.of("rating", 5, "progress", 3));
        assertThat(rated.path("code").asInt()).isEqualTo(200);
        assertThat(rated.path("data").path("id").asLong()).isEqualTo(collectionId);
        assertThat(rated.path("data").path("rating").asInt()).isEqualTo(5);
        assertThat(rated.path("data").path("progress").asInt()).isEqualTo(3);

        JsonNode ratingOnly = put("/collections/anime/1", demoToken, Map.of("rating", 4));
        assertThat(ratingOnly.path("data").path("id").asLong()).isEqualTo(collectionId);
        assertThat(ratingOnly.path("data").path("rating").asInt()).isEqualTo(4);
        assertThat(ratingOnly.path("data").path("progress").asInt()).isEqualTo(3);

        JsonNode tooHigh = put("/collections/anime/1", demoToken, Map.of("rating", 6));
        assertThat(tooHigh.path("code").asInt()).isEqualTo(400);
        JsonNode tooLow = put("/collections/anime/1", demoToken, Map.of("rating", 0));
        assertThat(tooLow.path("code").asInt()).isEqualTo(400);
        JsonNode bothEmpty = put("/collections/anime/1", demoToken, Map.of());
        assertThat(bothEmpty.path("code").asInt()).isEqualTo(400);
        JsonNode notCollected = put("/collections/anime/2", demoToken, Map.of("rating", 4));
        assertThat(notCollected.path("code").asInt()).isEqualTo(404);

        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM collections", Integer.class)).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("SELECT rating FROM collections WHERE id = ?", Integer.class, collectionId)).isEqualTo(4);
    }

    @Test
    void tc15_collectionDataIsIsolatedBetweenUsers() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);

        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/collections", adminToken, Map.of("animeId", 2)).path("code").asInt()).isEqualTo(200);

        JsonNode demoList = get("/collections?page=1&size=10", demoToken);
        assertThat(demoList.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(demoList.path("data").path("records").get(0).path("animeId").asLong()).isEqualTo(1);
        assertThat(demoList.path("data").path("records").get(0).path("userId").asLong()).isEqualTo(2);

        JsonNode adminList = get("/collections?page=1&size=10", adminToken);
        assertThat(adminList.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(adminList.path("data").path("records").get(0).path("animeId").asLong()).isEqualTo(2);

        JsonNode demoFilterOtherAnime = get("/collections?page=1&size=10&animeId=2", demoToken);
        assertThat(demoFilterOtherAnime.path("data").path("total").asLong()).isZero();

        Long adminCollectionId = jdbcTemplate.queryForObject(
                "SELECT id FROM collections WHERE user_id = 1 AND anime_id = 2", Long.class);
        JsonNode forbiddenDelete = delete("/collections/" + adminCollectionId, demoToken);
        assertThat(forbiddenDelete.path("code").asInt()).isEqualTo(403);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM collections", Integer.class)).isEqualTo(2);

        JsonNode anonymous = json(request(HttpMethod.GET, "/collections", null, null), 401);
        assertThat(anonymous.path("code").asInt()).isEqualTo(401);
    }

    @Test
    void tc33_adminCollectionApiSupportsQueryFilterDeleteAndBatchDelete() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);

        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        assertThat(put("/collections/anime/1", demoToken, Map.of("rating", 4)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/collections", demoToken, Map.of("animeId", 3)).path("code").asInt()).isEqualTo(200);
        assertThat(put("/collections/anime/3", demoToken, Map.of("rating", 2)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/collections", adminToken, Map.of("animeId", 2)).path("code").asInt()).isEqualTo(200);

        JsonNode forbidden = json(request(HttpMethod.GET, "/admin/collections", demoToken, null), 403);
        assertThat(forbidden.path("code").asInt()).isEqualTo(403);

        JsonNode all = get("/admin/collections?page=1&size=10", adminToken);
        assertThat(all.path("code").asInt()).isEqualTo(200);
        assertThat(all.path("data").path("total").asLong()).isEqualTo(3);

        JsonNode demoOnly = get("/admin/collections?page=1&size=10&userId=2", adminToken);
        assertThat(demoOnly.path("data").path("total").asLong()).isEqualTo(2);

        JsonNode filtered = get("/admin/collections?page=1&size=10&minRating=3&maxRating=5", adminToken);
        assertThat(filtered.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(filtered.path("data").path("records").get(0).path("rating").asInt()).isEqualTo(4);

        JsonNode invalidRange = get("/admin/collections?minRating=4&maxRating=2", adminToken);
        assertThat(invalidRange.path("code").asInt()).isEqualTo(400);
        JsonNode invalidMin = get("/admin/collections?minRating=6", adminToken);
        assertThat(invalidMin.path("code").asInt()).isEqualTo(400);

        Long firstId = jdbcTemplate.queryForObject(
                "SELECT id FROM collections WHERE user_id = 2 AND anime_id = 1", Long.class);
        JsonNode deleted = delete("/admin/collections/" + firstId, adminToken);
        assertThat(deleted.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM collections WHERE id = ?", Integer.class, firstId)).isZero();

        List<Long> remainingIds = jdbcTemplate.queryForList("SELECT id FROM collections ORDER BY id", Long.class);
        assertThat(remainingIds).hasSize(2);
        JsonNode batchDeleted = json(request(
                HttpMethod.DELETE, "/admin/collections/batch", adminToken, Map.of("ids", remainingIds)), 200);
        assertThat(batchDeleted.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM collections", Integer.class)).isZero();

        JsonNode missing = delete("/admin/collections/" + firstId, adminToken);
        assertThat(missing.path("code").asInt()).isEqualTo(404);
        JsonNode missingBatch = json(request(
                HttpMethod.DELETE, "/admin/collections/batch", adminToken, Map.of("ids", List.of(9999L))), 200);
        assertThat(missingBatch.path("code").asInt()).isEqualTo(404);
    }
}
