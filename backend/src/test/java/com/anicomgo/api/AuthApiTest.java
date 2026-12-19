package com.anicomgo.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.anicomgo.support.IntegrationTestSupport;
import com.fasterxml.jackson.databind.JsonNode;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

class AuthApiTest extends IntegrationTestSupport {

    private static final byte[] PNG_SIGNATURE = {
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x00
    };

    @Test
    void tc01_registerReturnsTokenAndBcryptPassword() throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("username", "new_user");
        body.put("password", "Test@123456");
        body.put("bio", "新用户");

        JsonNode node = post("/auth/register", null, body);

        assertThat(node.path("code").asInt()).isEqualTo(200);
        assertThat(node.path("data").path("token").asText()).isNotBlank();
        assertThat(node.path("data").path("user").path("username").asText()).isEqualTo("new_user");
        assertThat(node.path("data").path("user").has("password")).isFalse();
        assertThat(node.toString()).doesNotContain("\"password\"");

        String storedPassword = jdbcTemplate.queryForObject(
                "SELECT password FROM users WHERE username = ?", String.class, "new_user");
        assertThat(storedPassword).startsWith("$2").isNotEqualTo("Test@123456");

        String token = node.path("data").path("token").asText();
        JsonNode me = get("/auth/me", token);
        assertThat(me.path("code").asInt()).isEqualTo(200);
        assertThat(me.path("data").path("username").asText()).isEqualTo("new_user");
        assertThat(me.path("data").has("password")).isFalse();
    }

    @Test
    void tc02_duplicateUsernameAndInvalidRegisterAreRejected() throws Exception {
        JsonNode duplicate = post("/auth/register", null, credentials("demo", "Another@123"));
        assertThat(duplicate.path("code").asInt()).isEqualTo(400);

        JsonNode shortUsername = post("/auth/register", null, credentials("ab", "Another@123"));
        assertThat(shortUsername.path("code").asInt()).isEqualTo(400);

        JsonNode shortPassword = post("/auth/register", null, credentials("valid_name", "123"));
        assertThat(shortPassword.path("code").asInt()).isEqualTo(400);

        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users", Integer.class)).isEqualTo(2);
    }

    @Test
    void tc03_loginWithValidCredentialsReturnsTokenWithoutSensitiveFields() throws Exception {
        JsonNode node = post("/auth/login", null, credentials(DEMO_USERNAME, DEMO_PASSWORD));

        assertThat(node.path("code").asInt()).isEqualTo(200);
        assertThat(node.path("data").path("token").asText()).isNotBlank();
        JsonNode user = node.path("data").path("user");
        assertThat(user.path("id").asLong()).isPositive();
        assertThat(user.path("username").asText()).isEqualTo(DEMO_USERNAME);
        assertThat(user.path("role").asInt()).isZero();
        assertThat(user.path("status").asInt()).isEqualTo(1);
        assertThat(node.toString()).doesNotContain("\"password\"");
    }

    @Test
    void tc04_wrongPasswordAndDisabledAccountLoginAreRejected() throws Exception {
        JsonNode wrong = post("/auth/login", null, credentials(DEMO_USERNAME, "WrongPassword"));
        assertThat(wrong.path("code").asInt()).isEqualTo(401);

        jdbcTemplate.update("UPDATE users SET status = 0 WHERE username = ?", DEMO_USERNAME);

        JsonNode disabled = post("/auth/login", null, credentials(DEMO_USERNAME, DEMO_PASSWORD));
        assertThat(disabled.path("code").asInt()).isEqualTo(403);
    }

    @Test
    void tc05_anonymousAccessToProtectedApiReturns401() throws Exception {
        JsonNode me = json(request(org.springframework.http.HttpMethod.GET, "/auth/me", null, null), 401);
        assertThat(me.path("code").asInt()).isEqualTo(401);

        JsonNode collections = json(request(org.springframework.http.HttpMethod.GET, "/collections", null, null), 401);
        assertThat(collections.path("code").asInt()).isEqualTo(401);

        JsonNode adminUsers = json(request(org.springframework.http.HttpMethod.GET, "/admin/users", null, null), 401);
        assertThat(adminUsers.path("code").asInt()).isEqualTo(401);
    }

    @Test
    void tc06_meRestoresSessionAndRejectsDisabledToken() throws Exception {
        String token = login(DEMO_USERNAME, DEMO_PASSWORD);
        JsonNode me = get("/auth/me", token);
        assertThat(me.path("code").asInt()).isEqualTo(200);
        assertThat(me.path("data").path("username").asText()).isEqualTo(DEMO_USERNAME);

        jdbcTemplate.update("UPDATE users SET status = 0 WHERE username = ?", DEMO_USERNAME);
        JsonNode disabled = json(request(org.springframework.http.HttpMethod.GET, "/auth/me", token, null), 401);
        assertThat(disabled.path("code").asInt()).isEqualTo(401);
    }

    @Test
    void tc07_updateProfilePersistsChangesAndRejectsDuplicateUsername() throws Exception {
        String token = login(DEMO_USERNAME, DEMO_PASSWORD);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("username", "demo_new");
        body.put("avatarUrl", "/uploads/avatar/2026/test.png");
        body.put("bio", "更新后的简介");

        JsonNode updated = put("/users/me", token, body);
        assertThat(updated.path("code").asInt()).isEqualTo(200);
        assertThat(updated.path("data").path("username").asText()).isEqualTo("demo_new");
        assertThat(updated.path("data").path("avatarUrl").asText()).isEqualTo("/uploads/avatar/2026/test.png");
        assertThat(updated.path("data").path("bio").asText()).isEqualTo("更新后的简介");

        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT username, avatar_url, bio FROM users WHERE id = 2");
        assertThat(row.get("username")).isEqualTo("demo_new");
        assertThat(row.get("avatar_url")).isEqualTo("/uploads/avatar/2026/test.png");
        assertThat(row.get("bio")).isEqualTo("更新后的简介");

        JsonNode duplicate = put("/users/me", token, Map.of("username", ADMIN_USERNAME, "bio", "x"));
        assertThat(duplicate.path("code").asInt()).isEqualTo(400);

        JsonNode invalid = put("/users/me", token, Map.of("username", "", "bio", "x"));
        assertThat(invalid.path("code").asInt()).isEqualTo(400);
    }

    @Test
    void tc08_changePasswordRejectsWrongOldPasswordAndAllowsNewPasswordLogin() throws Exception {
        String token = login(DEMO_USERNAME, DEMO_PASSWORD);
        Map<String, Object> wrong = new LinkedHashMap<>();
        wrong.put("oldPassword", "WrongOld@123");
        wrong.put("newPassword", "NewDemo@123456");
        JsonNode wrongResult = patch("/users/me/password", token, wrong);
        assertThat(wrongResult.path("code").asInt()).isEqualTo(400);

        Map<String, Object> success = new LinkedHashMap<>();
        success.put("oldPassword", DEMO_PASSWORD);
        success.put("newPassword", "NewDemo@123456");
        JsonNode successResult = patch("/users/me/password", token, success);
        assertThat(successResult.path("code").asInt()).isEqualTo(200);

        JsonNode oldLogin = post("/auth/login", null, credentials(DEMO_USERNAME, DEMO_PASSWORD));
        assertThat(oldLogin.path("code").asInt()).isEqualTo(401);
        JsonNode newLogin = post("/auth/login", null, credentials(DEMO_USERNAME, "NewDemo@123456"));
        assertThat(newLogin.path("code").asInt()).isEqualTo(200);
    }

    @Test
    void tc07AndTc25_uploadValidatesImageMagicTypeAndSize() throws Exception {
        String token = login(DEMO_USERNAME, DEMO_PASSWORD);

        MockMultipartFile validPng = new MockMultipartFile(
                "file", "avatar.png", MediaType.IMAGE_PNG_VALUE, PNG_SIGNATURE);
        MvcResult validResult = mockMvc.perform(multipart("/upload")
                        .file(validPng)
                        .param("type", "avatar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode valid = objectMapper.readTree(validResult.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertThat(valid.path("code").asInt()).isEqualTo(200);
        String url = valid.path("data").asText();
        assertThat(url).startsWith("/uploads/avatar/").endsWith(".png");
        Path saved = resolveUploadFile(url);
        try {
            assertThat(saved).exists();
            mockMvc.perform(MockMvcRequestBuilders.get(url)).andExpect(status().isOk());
        } finally {
            Files.deleteIfExists(saved);
        }

        MockMultipartFile fakeJpg = new MockMultipartFile(
                "file", "fake.jpg", MediaType.IMAGE_JPEG_VALUE, "not-an-image".getBytes(StandardCharsets.UTF_8));
        JsonNode fake = upload(token, fakeJpg);
        assertThat(fake.path("code").asInt()).isEqualTo(400);

        MockMultipartFile gif = new MockMultipartFile(
                "file", "avatar.gif", MediaType.IMAGE_GIF_VALUE, "GIF89a".getBytes(StandardCharsets.UTF_8));
        JsonNode unsupported = upload(token, gif);
        assertThat(unsupported.path("code").asInt()).isEqualTo(400);

        MockMultipartFile mismatchedExtension = new MockMultipartFile(
                "file", "avatar.jpg", MediaType.IMAGE_JPEG_VALUE, PNG_SIGNATURE);
        JsonNode mismatch = upload(token, mismatchedExtension);
        assertThat(mismatch.path("code").asInt()).isEqualTo(400);

        byte[] oversizedBytes = Arrays.copyOf(new byte[2 * 1024 * 1024 + 1], 2 * 1024 * 1024 + 1);
        oversizedBytes[0] = (byte) 0xFF;
        oversizedBytes[1] = (byte) 0xD8;
        oversizedBytes[2] = (byte) 0xFF;
        MockMultipartFile oversized = new MockMultipartFile(
                "file", "big.jpg", MediaType.IMAGE_JPEG_VALUE, oversizedBytes);
        JsonNode tooLarge = upload(token, oversized);
        assertThat(tooLarge.path("code").asInt()).isEqualTo(400);

        JsonNode anonymous = json(mockMvc.perform(multipart("/upload").file(validPng).param("type", "avatar")), 401);
        assertThat(anonymous.path("code").asInt()).isEqualTo(401);
    }

    @Test
    void tc24_normalUserCannotAccessAdminAndResponsesNeverExposePassword() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        JsonNode forbidden = json(request(org.springframework.http.HttpMethod.GET, "/admin/users", demoToken, null), 403);
        assertThat(forbidden.path("code").asInt()).isEqualTo(403);

        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);
        JsonNode users = get("/admin/users?page=1&size=10", adminToken);
        assertThat(users.path("code").asInt()).isEqualTo(200);
        assertThat(users.path("data").path("records")).hasSize(2);
        assertThat(users.toString()).doesNotContain("\"password\"");

        JsonNode detail = get("/admin/users/2", adminToken);
        assertThat(detail.path("code").asInt()).isEqualTo(200);
        assertThat(detail.toString()).doesNotContain("\"password\"");

        JsonNode filtered = get("/admin/users?status=1&role=0", adminToken);
        assertThat(filtered.path("data").path("records")).hasSize(1);
        assertThat(filtered.path("data").path("records").get(0).path("username").asText()).isEqualTo("demo");

        JsonNode invalidRole = get("/admin/users?role=3", adminToken);
        assertThat(invalidRole.path("code").asInt()).isEqualTo(400);
    }

    private JsonNode upload(String token, MockMultipartFile file) throws Exception {
        MvcResult result = mockMvc.perform(multipart("/upload")
                        .file(file)
                        .param("type", "avatar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }
}
