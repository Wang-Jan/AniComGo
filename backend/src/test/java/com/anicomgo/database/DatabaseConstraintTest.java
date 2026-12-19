package com.anicomgo.database;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.anicomgo.support.IntegrationTestSupport;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;

class DatabaseConstraintTest extends IntegrationTestSupport {

    @Test
    void tc34_schemaContains13TablesAndSeedCountsMatchBaseline() {
        List<String> tables = jdbcTemplate.queryForList(
                "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME",
                String.class);
        assertThat(tables).containsExactly(
                "anime_characters", "anime_studios", "anime_tags", "animes",
                "character_voice_actors", "characters", "collections",
                "comment_likes", "comments", "studios", "tags", "users", "voice_actors"
        );

        Map<String, Integer> expectedCounts = Map.ofEntries(
                Map.entry("users", 2),
                Map.entry("animes", 5),
                Map.entry("tags", 8),
                Map.entry("anime_tags", 11),
                Map.entry("studios", 7),
                Map.entry("anime_studios", 7),
                Map.entry("characters", 15),
                Map.entry("anime_characters", 15),
                Map.entry("voice_actors", 12),
                Map.entry("character_voice_actors", 13),
                Map.entry("collections", 0),
                Map.entry("comments", 0),
                Map.entry("comment_likes", 0)
        );
        expectedCounts.forEach((table, expected) -> {
            Integer actual = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
            assertThat(actual).as("row count of " + table).isEqualTo(expected);
        });
    }

    @Test
    void tc34_seedPasswordsUseBcryptAndImagePathsPointToExistingLocalFiles() {
        List<String> passwords = jdbcTemplate.queryForList("SELECT password FROM users", String.class);
        assertThat(passwords).hasSize(2);
        assertThat(passwords).allSatisfy(password -> {
            assertThat(password).startsWith("$2");
            assertThat(password).hasSizeGreaterThan(50);
        });

        Path publicRoot = Path.of("..", "frontend", "public").toAbsolutePath().normalize();
        List<String> imageUrls = new java.util.ArrayList<>();
        imageUrls.addAll(jdbcTemplate.queryForList("SELECT poster_url FROM animes", String.class));
        imageUrls.addAll(jdbcTemplate.queryForList(
                "SELECT avatar_url FROM characters WHERE avatar_url IS NOT NULL AND avatar_url <> ''", String.class));

        assertThat(imageUrls).isNotEmpty();
        assertThat(imageUrls).allSatisfy(url -> {
            assertThat(url).startsWith("/gallery/");
            Path file = publicRoot.resolve(url.substring(1)).normalize();
            assertThat(Files.exists(file)).as("seed image exists: " + url).isTrue();
        });
    }

    @Test
    void tc34_checkAndUniqueConstraintsRejectInvalidData() {
        assertCheckViolation("INSERT INTO animes (title, status, total_episodes, rating) VALUES ('bad', 3, 1, 4.0)");
        assertCheckViolation("INSERT INTO animes (title, status, rating) VALUES ('bad-rating', 1, 6.0)");
        assertCheckViolation("INSERT INTO users (username, password, role, status) VALUES ('bad_role', 'x', 2, 1)");
        assertCheckViolation("INSERT INTO comments (user_id, anime_id, content, likes_count) VALUES (2, 1, 'bad', -1)");

        assertCheckViolation("INSERT INTO collections (user_id, anime_id, rating) VALUES (2, 3, 6)");

        jdbcTemplate.update("INSERT INTO collections (user_id, anime_id, rating) VALUES (2, 1, 5)");
        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO collections (user_id, anime_id, rating) VALUES (2, 1, 4)"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void tc34_foreignKeysRestrictAnimeDeleteAndHandleCommentParentAndLikes() {
        jdbcTemplate.update("INSERT INTO collections (user_id, anime_id) VALUES (2, 1)");
        assertThatThrownBy(() -> jdbcTemplate.update("DELETE FROM animes WHERE id = 1"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM animes WHERE id = 1", Integer.class)).isEqualTo(1);

        jdbcTemplate.update("INSERT INTO comments (user_id, anime_id, content) VALUES (2, 1, 'parent-comment')");
        Long parentId = jdbcTemplate.queryForObject(
                "SELECT id FROM comments WHERE content = 'parent-comment'", Long.class);
        jdbcTemplate.update(
                "INSERT INTO comments (user_id, anime_id, parent_id, content) VALUES (2, 1, ?, 'child-comment')", parentId);
        Long childId = jdbcTemplate.queryForObject(
                "SELECT id FROM comments WHERE content = 'child-comment'", Long.class);
        jdbcTemplate.update("INSERT INTO comment_likes (user_id, comment_id) VALUES (1, ?)", childId);

        jdbcTemplate.update("DELETE FROM comments WHERE id = ?", parentId);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comments WHERE id = ?", Integer.class, parentId)).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT parent_id FROM comments WHERE id = ?", Long.class, childId)).isNull();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM comment_likes WHERE comment_id = ?", Integer.class, childId)).isEqualTo(1);

        jdbcTemplate.update("DELETE FROM comments WHERE id = ?", childId);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comment_likes", Integer.class)).isZero();
    }

    private void assertCheckViolation(String sql) {
        assertThatThrownBy(() -> jdbcTemplate.update(sql))
                .isInstanceOf(DataAccessException.class)
                .hasMessageContaining("Check constraint");
    }
}
