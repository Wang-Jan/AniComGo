package com.anicomgo.controller;

import com.anicomgo.common.result.Result;
import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {

    private static final Logger log = LoggerFactory.getLogger(HealthController.class);

    private final DataSource dataSource;
    private final StringRedisTemplate redisTemplate;

    public HealthController(DataSource dataSource, StringRedisTemplate redisTemplate) {
        this.dataSource = dataSource;
        this.redisTemplate = redisTemplate;
    }

    @GetMapping({"/", "/health"})
    public Result<Map<String, Object>> health() {
        String databaseStatus = checkDatabase();
        String redisStatus = checkRedis();
        String status = "UP".equals(databaseStatus) && "UP".equals(redisStatus) ? "UP" : "DEGRADED";

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("status", status);
        data.put("service", "AniComGo backend");
        data.put("database", databaseStatus);
        data.put("redis", redisStatus);
        return Result.success(data);
    }

    private String checkDatabase() {
        try (Connection connection = dataSource.getConnection()) {
            return connection.isValid(2) ? "UP" : "DOWN";
        } catch (Exception exception) {
            log.warn("Database health check failed: {}", exception.getMessage());
            return "DOWN";
        }
    }

    private String checkRedis() {
        try {
            String pong = redisTemplate.execute((RedisCallback<String>) RedisConnection::ping);
            return "PONG".equalsIgnoreCase(pong) ? "UP" : "DOWN";
        } catch (Exception exception) {
            log.warn("Redis health check failed: {}", exception.getMessage());
            return "DOWN";
        }
    }
}
