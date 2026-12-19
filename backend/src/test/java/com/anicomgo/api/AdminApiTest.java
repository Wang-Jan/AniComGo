package com.anicomgo.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.anicomgo.support.IntegrationTestSupport;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

class AdminApiTest extends IntegrationTestSupport {

    @Test
    void tc22_adminCanDisableEnableResetPasswordAndChangeRole() throws Exception {
        Map<String, Object> register = new LinkedHashMap<>();
        register.put("username", "target_user");
        register.put("password", "Target@123456");
        JsonNode registered = post("/auth/register", null, register);
        assertThat(registered.path("code").asInt()).isEqualTo(200);
        String targetToken = registered.path("data").path("token").asText();
        Long targetId = jdbcTemplate.queryForObject(
                "SELECT id FROM users WHERE username = ?", Long.class, "target_user");

        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        JsonNode forbidden = json(request(
                HttpMethod.PATCH, "/admin/users/" + targetId + "/status", demoToken, Map.of("status", 0)), 403);
        assertThat(forbidden.path("code").asInt()).isEqualTo(403);

        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);

        JsonNode disabled = patch("/admin/users/" + targetId + "/status", adminToken, Map.of("status", 0));
        assertThat(disabled.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM users WHERE id = ?", Integer.class, targetId)).isZero();

        JsonNode disabledLogin = post("/auth/login", null, credentials("target_user", "Target@123456"));
        assertThat(disabledLogin.path("code").asInt()).isEqualTo(403);
        JsonNode oldToken = json(request(HttpMethod.GET, "/auth/me", targetToken, null), 401);
        assertThat(oldToken.path("code").asInt()).isEqualTo(401);

        JsonNode enabled = patch("/admin/users/" + targetId + "/status", adminToken, Map.of("status", 1));
        assertThat(enabled.path("code").asInt()).isEqualTo(200);
        assertThat(post("/auth/login", null, credentials("target_user", "Target@123456")).path("code").asInt())
                .isEqualTo(200);

        Map<String, Object> shortPassword = Map.of("newPassword", "123");
        assertThat(patch("/admin/users/" + targetId + "/password/reset", adminToken, shortPassword).path("code").asInt())
                .isEqualTo(400);

        JsonNode reset = patch("/admin/users/" + targetId + "/password/reset", adminToken,
                Map.of("newPassword", "Reset@123456"));
        assertThat(reset.path("code").asInt()).isEqualTo(200);
        assertThat(post("/auth/login", null, credentials("target_user", "Target@123456")).path("code").asInt())
                .isEqualTo(401);
        JsonNode newLogin = post("/auth/login", null, credentials("target_user", "Reset@123456"));
        assertThat(newLogin.path("code").asInt()).isEqualTo(200);
        String newToken = newLogin.path("data").path("token").asText();

        JsonNode promoted = patch("/admin/users/" + targetId + "/role", adminToken, Map.of("role", 1));
        assertThat(promoted.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT role FROM users WHERE id = ?", Integer.class, targetId)).isEqualTo(1);
        assertThat(get("/admin/users?page=1&size=1", newToken).path("code").asInt()).isEqualTo(200);

        JsonNode demoted = patch("/admin/users/" + targetId + "/role", adminToken, Map.of("role", 0));
        assertThat(demoted.path("code").asInt()).isEqualTo(200);
        JsonNode forbiddenAfterDemote = json(request(HttpMethod.GET, "/admin/users", newToken, null), 403);
        assertThat(forbiddenAfterDemote.path("code").asInt()).isEqualTo(403);

        JsonNode missing = patch("/admin/users/99999/status", adminToken, Map.of("status", 0));
        assertThat(missing.path("code").asInt()).isEqualTo(404);
    }

    @Test
    void tc32_adminStatisticsMatchDatabaseCounts() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);

        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/comments", demoToken, Map.of("animeId", 1, "content", "统计评论")).path("code").asInt()).isEqualTo(200);

        int totalAnimes = queryCount("SELECT COUNT(*) FROM animes");
        int ongoing = queryCount("SELECT COUNT(*) FROM animes WHERE status = 1");
        int completed = queryCount("SELECT COUNT(*) FROM animes WHERE status = 2");
        int totalUsers = queryCount("SELECT COUNT(*) FROM users");
        int activeUsers = queryCount("SELECT COUNT(*) FROM users WHERE status = 1");
        int disabledUsers = queryCount("SELECT COUNT(*) FROM users WHERE status = 0");
        int totalComments = queryCount("SELECT COUNT(*) FROM comments");

        assertThat(get("/animes?page=1&size=1", null).path("data").path("total").asInt()).isEqualTo(totalAnimes);
        assertThat(get("/animes?page=1&size=1&status=1", null).path("data").path("total").asInt()).isEqualTo(ongoing);
        assertThat(get("/animes?page=1&size=1&status=2", null).path("data").path("total").asInt()).isEqualTo(completed);
        assertThat(get("/admin/users?page=1&size=1", adminToken).path("data").path("total").asInt()).isEqualTo(totalUsers);
        assertThat(get("/admin/users?page=1&size=1&status=1", adminToken).path("data").path("total").asInt()).isEqualTo(activeUsers);
        assertThat(get("/admin/users?page=1&size=1&status=0", adminToken).path("data").path("total").asInt()).isEqualTo(disabledUsers);
        assertThat(get("/admin/comments?page=1&size=1", adminToken).path("data").path("total").asInt()).isEqualTo(totalComments);

        assertThat(totalAnimes).isEqualTo(5);
        assertThat(ongoing).isEqualTo(1);
        assertThat(completed).isEqualTo(4);
        assertThat(totalUsers).isEqualTo(2);
        assertThat(totalComments).isEqualTo(1);
    }

    private int queryCount(String sql) {
        Integer value = jdbcTemplate.queryForObject(sql, Integer.class);
        return value == null ? 0 : value;
    }
}
