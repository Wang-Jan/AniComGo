package com.anicomgo.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.support.EncodedResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class IntegrationTestSupport {

    protected static final String DEMO_USERNAME = "demo";
    protected static final String DEMO_PASSWORD = "Demo@123456";
    protected static final String ADMIN_USERNAME = "admin";
    protected static final String ADMIN_PASSWORD = "Admin@123456";

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected JdbcTemplate jdbcTemplate;

    @Autowired
    protected DataSource dataSource;

    @Autowired
    protected CacheManager cacheManager;

    @Autowired
    protected StringRedisTemplate stringRedisTemplate;

    @BeforeEach
    void resetDatabaseAndCaches() throws Exception {
        resetDatabase();
        clearCaches();
    }

    protected void resetDatabase() throws Exception {
        Path schema = locateDatabaseScript("schema.sql");
        Path seed = locateDatabaseScript("seed.sql");
        try (Connection connection = dataSource.getConnection()) {
            ScriptUtils.executeSqlScript(connection, new EncodedResource(new FileSystemResource(schema), StandardCharsets.UTF_8));
            ScriptUtils.executeSqlScript(connection, new EncodedResource(new FileSystemResource(seed), StandardCharsets.UTF_8));
        }
    }

    protected void clearCaches() {
        for (String name : cacheManager.getCacheNames()) {
            Cache cache = cacheManager.getCache(name);
            if (cache != null) {
                cache.clear();
            }
        }
        var keys = stringRedisTemplate.keys("anicomgo:cache:*");
        if (keys != null && !keys.isEmpty()) {
            stringRedisTemplate.delete(keys);
        }
    }

    private Path locateDatabaseScript(String fileName) {
        List<Path> candidates = List.of(
                Path.of("..", "database", fileName),
                Path.of("database", fileName),
                Path.of("..", "..", "database", fileName)
        );
        return candidates.stream()
                .map(path -> path.toAbsolutePath().normalize())
                .filter(Files::exists)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Cannot locate database script: " + fileName));
    }

    protected String login(String username, String password) throws Exception {
        JsonNode node = post("/auth/login", null, credentials(username, password));
        assertThat(node.path("code").asInt()).isEqualTo(200);
        String token = node.path("data").path("token").asText();
        assertThat(token).isNotBlank();
        return token;
    }

    protected Map<String, Object> credentials(String username, String password) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("username", username);
        payload.put("password", password);
        return payload;
    }

    protected JsonNode get(String path, String token) throws Exception {
        return json(request(HttpMethod.GET, path, token, null), 200);
    }

    protected JsonNode post(String path, String token, Object body) throws Exception {
        return json(request(HttpMethod.POST, path, token, body), 200);
    }

    protected JsonNode put(String path, String token, Object body) throws Exception {
        return json(request(HttpMethod.PUT, path, token, body), 200);
    }

    protected JsonNode patch(String path, String token, Object body) throws Exception {
        return json(request(HttpMethod.PATCH, path, token, body), 200);
    }

    protected JsonNode delete(String path, String token) throws Exception {
        return json(request(HttpMethod.DELETE, path, token, null), 200);
    }

    protected ResultActions request(HttpMethod method, String path, String token, Object body) throws Exception {
        MockHttpServletRequestBuilder builder = MockMvcRequestBuilders.request(method, path);
        if (token != null) {
            builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        if (body != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(body));
        }
        return mockMvc.perform(builder);
    }

    protected JsonNode json(ResultActions actions, int expectedHttpStatus) throws Exception {
        MvcResult result = actions.andExpect(status().is(expectedHttpStatus)).andReturn();
        String content = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        return content.isEmpty() ? objectMapper.createObjectNode() : objectMapper.readTree(content);
    }

    protected Path resolveUploadFile(String url) {
        String relative = url.startsWith("/uploads/") ? url.substring("/uploads/".length()) : url;
        return Path.of("target", "test-uploads").resolve(relative).toAbsolutePath().normalize();
    }
}
