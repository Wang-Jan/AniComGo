package com.anicomgo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.anicomgo.common.result.Result;
import java.sql.Connection;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;

@ExtendWith(MockitoExtension.class)
class HealthControllerTest {

    @Mock
    private DataSource dataSource;

    @Mock
    private StringRedisTemplate redisTemplate;

    @Test
    void reportsUpWhenDatabaseAndRedisAreHealthy() throws Exception {
        Connection connection = mock(Connection.class);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.isValid(2)).thenReturn(true);
        when(redisTemplate.execute(any(RedisCallback.class))).thenReturn("PONG");

        Result<Map<String, Object>> result = new HealthController(dataSource, redisTemplate).health();

        assertThat(result.getCode()).isEqualTo(200);
        assertThat(result.getData().get("status")).isEqualTo("UP");
        assertThat(result.getData().get("database")).isEqualTo("UP");
        assertThat(result.getData().get("redis")).isEqualTo("UP");
    }

    @Test
    void reportsDegradedWhenDatabaseFails() throws Exception {
        when(dataSource.getConnection()).thenThrow(new RuntimeException("db down"));
        when(redisTemplate.execute(any(RedisCallback.class))).thenReturn("PONG");

        Result<Map<String, Object>> result = new HealthController(dataSource, redisTemplate).health();

        assertThat(result.getData().get("status")).isEqualTo("DEGRADED");
        assertThat(result.getData().get("database")).isEqualTo("DOWN");
        assertThat(result.getData().get("redis")).isEqualTo("UP");
    }

    @Test
    void reportsDegradedWhenRedisFails() throws Exception {
        Connection connection = mock(Connection.class);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.isValid(2)).thenReturn(true);
        when(redisTemplate.execute(any(RedisCallback.class))).thenThrow(new RuntimeException("redis down"));

        Result<Map<String, Object>> result = new HealthController(dataSource, redisTemplate).health();

        assertThat(result.getData().get("status")).isEqualTo("DEGRADED");
        assertThat(result.getData().get("database")).isEqualTo("UP");
        assertThat(result.getData().get("redis")).isEqualTo("DOWN");
    }
}
