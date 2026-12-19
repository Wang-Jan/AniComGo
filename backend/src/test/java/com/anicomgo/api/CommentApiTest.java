package com.anicomgo.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.anicomgo.support.IntegrationTestSupport;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

class CommentApiTest extends IntegrationTestSupport {

    @Test
    void tc16_onlyCollectedUsersCanCommentAndReply() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);

        JsonNode notCollected = post("/comments", demoToken, Map.of("animeId", 1, "content", "还没追番"));
        assertThat(notCollected.path("code").asInt()).isEqualTo(403);

        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);

        JsonNode comment = post("/comments", demoToken, Map.of("animeId", 1, "content", "第一条评论"));
        assertThat(comment.path("code").asInt()).isEqualTo(200);

        Long parentId = jdbcTemplate.queryForObject(
                "SELECT id FROM comments WHERE content = ?", Long.class, "第一条评论");

        JsonNode reply = post("/comments", demoToken, Map.of("animeId", 1, "parentId", parentId, "content", "回复第一条"));
        assertThat(reply.path("code").asInt()).isEqualTo(200);

        JsonNode publicList = get("/comments?page=1&size=10&animeId=1", null);
        assertThat(publicList.path("data").path("total").asLong()).isEqualTo(2);
        boolean foundReply = false;
        for (JsonNode item : publicList.path("data").path("records")) {
            if ("回复第一条".equals(item.path("content").asText())) {
                foundReply = true;
                assertThat(item.path("parentId").asLong()).isEqualTo(parentId);
                assertThat(item.path("userId").asLong()).isEqualTo(2);
            }
        }
        assertThat(foundReply).isTrue();

        JsonNode blank = post("/comments", demoToken, Map.of("animeId", 1, "content", " "));
        assertThat(blank.path("code").asInt()).isEqualTo(400);
        JsonNode missingAnime = post("/comments", demoToken, Map.of("animeId", 999, "content", "不存在的番剧"));
        assertThat(missingAnime.path("code").asInt()).isEqualTo(404);
    }

    @Test
    void tc17_parentCommentFromAnotherAnimeIsRejected() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/collections", demoToken, Map.of("animeId", 3)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/comments", demoToken, Map.of("animeId", 1, "content", "番剧1评论")).path("code").asInt()).isEqualTo(200);
        Long parentId = jdbcTemplate.queryForObject(
                "SELECT id FROM comments WHERE content = ?", Long.class, "番剧1评论");

        JsonNode crossAnime = post("/comments", demoToken, Map.of("animeId", 3, "parentId", parentId, "content", "跨番剧回复"));
        assertThat(crossAnime.path("code").asInt()).isEqualTo(400);

        JsonNode missingParent = post("/comments", demoToken, Map.of("animeId", 1, "parentId", 99999, "content", "回复不存在"));
        assertThat(missingParent.path("code").asInt()).isEqualTo(404);
    }

    @Test
    void tc18_likeUnlikeAndDuplicateOperationsAreHandled() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);
        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/comments", demoToken, Map.of("animeId", 1, "content", "点赞测试评论")).path("code").asInt()).isEqualTo(200);
        Long commentId = jdbcTemplate.queryForObject(
                "SELECT id FROM comments WHERE content = ?", Long.class, "点赞测试评论");

        JsonNode liked = patch("/comments/" + commentId + "/like", adminToken, null);
        assertThat(liked.path("code").asInt()).isEqualTo(200);
        assertThat(liked.path("data").path("likesCount").asInt()).isEqualTo(1);
        assertThat(liked.path("data").path("liked").asBoolean()).isTrue();

        JsonNode duplicateLike = patch("/comments/" + commentId + "/like", adminToken, null);
        assertThat(duplicateLike.path("code").asInt()).isEqualTo(400);
        assertThat(jdbcTemplate.queryForObject("SELECT likes_count FROM comments WHERE id = ?", Integer.class, commentId)).isEqualTo(1);

        JsonNode status = get("/comments/" + commentId + "/like-status", adminToken);
        assertThat(status.path("data").path("liked").asBoolean()).isTrue();
        assertThat(status.path("data").path("likesCount").asInt()).isEqualTo(1);

        JsonNode unliked = delete("/comments/" + commentId + "/like", adminToken);
        assertThat(unliked.path("code").asInt()).isEqualTo(200);
        assertThat(unliked.path("data").path("likesCount").asInt()).isZero();
        assertThat(unliked.path("data").path("liked").asBoolean()).isFalse();

        JsonNode duplicateUnlike = delete("/comments/" + commentId + "/like", adminToken);
        assertThat(duplicateUnlike.path("code").asInt()).isEqualTo(400);
        assertThat(jdbcTemplate.queryForObject("SELECT likes_count FROM comments WHERE id = ?", Integer.class, commentId)).isZero();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comment_likes", Integer.class)).isZero();

        JsonNode anonymousLike = json(request(HttpMethod.PATCH, "/comments/" + commentId + "/like", null, null), 401);
        assertThat(anonymousLike.path("code").asInt()).isEqualTo(401);
    }

    @Test
    void tc19_editAndDeleteCommentEnforceOwnershipAndKeepChildReplies() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);
        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/comments", demoToken, Map.of("animeId", 1, "content", "父评论")).path("code").asInt()).isEqualTo(200);
        Long parentId = jdbcTemplate.queryForObject(
                "SELECT id FROM comments WHERE content = ?", Long.class, "父评论");
        assertThat(post("/comments", demoToken, Map.of("animeId", 1, "parentId", parentId, "content", "子回复")).path("code").asInt()).isEqualTo(200);
        Long childId = jdbcTemplate.queryForObject(
                "SELECT id FROM comments WHERE content = ?", Long.class, "子回复");

        Map<String, Object> registerOther = new LinkedHashMap<>();
        registerOther.put("username", "other_user");
        registerOther.put("password", "Other@123456");
        JsonNode otherRegister = post("/auth/register", null, registerOther);
        assertThat(otherRegister.path("code").asInt()).isEqualTo(200);
        String otherToken = otherRegister.path("data").path("token").asText();

        Map<String, Object> editBody = Map.of("content", "被他人篡改");
        JsonNode otherEdit = put("/comments/" + parentId, otherToken, editBody);
        assertThat(otherEdit.path("code").asInt()).isEqualTo(403);
        JsonNode otherDelete = delete("/comments/" + parentId, otherToken);
        assertThat(otherDelete.path("code").asInt()).isEqualTo(403);

        JsonNode ownerEdit = put("/comments/" + parentId, demoToken, Map.of("content", "父评论已编辑"));
        assertThat(ownerEdit.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT content FROM comments WHERE id = ?", String.class, parentId))
                .isEqualTo("父评论已编辑");

        JsonNode likeChild = patch("/comments/" + childId + "/like", adminToken, null);
        assertThat(likeChild.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comment_likes WHERE comment_id = ?", Integer.class, childId))
                .isEqualTo(1);

        JsonNode ownerDelete = delete("/comments/" + parentId, demoToken);
        assertThat(ownerDelete.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comments WHERE id = ?", Integer.class, parentId)).isZero();
        assertThat(jdbcTemplate.queryForObject("SELECT parent_id FROM comments WHERE id = ?", Long.class, childId)).isNull();

        JsonNode publicList = get("/comments?page=1&size=10&animeId=1", null);
        assertThat(publicList.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(publicList.path("data").path("records").get(0).path("id").asLong()).isEqualTo(childId);

        JsonNode adminDeleteChild = delete("/comments/" + childId, adminToken);
        assertThat(adminDeleteChild.path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comment_likes", Integer.class)).isZero();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comments", Integer.class)).isZero();

        JsonNode missingDelete = delete("/comments/" + childId, demoToken);
        assertThat(missingDelete.path("code").asInt()).isEqualTo(404);
    }

    @Test
    void tc23_adminAuditHidesShowsBatchesAndDeletesComments() throws Exception {
        String demoToken = login(DEMO_USERNAME, DEMO_PASSWORD);
        String adminToken = login(ADMIN_USERNAME, ADMIN_PASSWORD);
        assertThat(post("/collections", demoToken, Map.of("animeId", 1)).path("code").asInt()).isEqualTo(200);
        assertThat(post("/comments", demoToken, Map.of("animeId", 1, "content", "审核评论A")).path("code").asInt()).isEqualTo(200);
        assertThat(post("/comments", demoToken, Map.of("animeId", 1, "content", "审核评论B")).path("code").asInt()).isEqualTo(200);
        Long idA = jdbcTemplate.queryForObject("SELECT id FROM comments WHERE content = ?", Long.class, "审核评论A");
        Long idB = jdbcTemplate.queryForObject("SELECT id FROM comments WHERE content = ?", Long.class, "审核评论B");

        JsonNode forbiddenList = json(request(HttpMethod.GET, "/admin/comments", demoToken, null), 403);
        assertThat(forbiddenList.path("code").asInt()).isEqualTo(403);
        JsonNode forbiddenUpdate = json(request(
                HttpMethod.PATCH, "/admin/comments/" + idA + "/status", demoToken, Map.of("status", 0)), 403);
        assertThat(forbiddenUpdate.path("code").asInt()).isEqualTo(403);

        JsonNode adminAll = get("/admin/comments?page=1&size=10", adminToken);
        assertThat(adminAll.path("data").path("total").asLong()).isEqualTo(2);

        JsonNode hide = patch("/admin/comments/" + idA + "/status", adminToken, Map.of("status", 0));
        assertThat(hide.path("code").asInt()).isEqualTo(200);

        JsonNode publicList = get("/comments?page=1&size=10&animeId=1", null);
        assertThat(publicList.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(publicList.path("data").path("records").get(0).path("id").asLong()).isEqualTo(idB);
        assertThat(get("/comments/" + idA, null).path("code").asInt()).isEqualTo(404);

        JsonNode hiddenOnly = get("/admin/comments?page=1&size=10&status=0", adminToken);
        assertThat(hiddenOnly.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(hiddenOnly.path("data").path("records").get(0).path("id").asLong()).isEqualTo(idA);

        JsonNode keyword = get("/admin/comments?page=1&size=10&keyword=审核评论B", adminToken);
        assertThat(keyword.path("data").path("total").asLong()).isEqualTo(1);
        assertThat(keyword.path("data").path("records").get(0).path("id").asLong()).isEqualTo(idB);

        JsonNode batchShow = patch("/admin/comments/status/batch", adminToken, Map.of("ids", List.of(idA), "status", 1));
        assertThat(batchShow.path("code").asInt()).isEqualTo(200);
        assertThat(get("/comments?page=1&size=10&animeId=1", null).path("data").path("total").asLong()).isEqualTo(2);

        JsonNode batchHide = patch("/admin/comments/status/batch", adminToken, Map.of("ids", List.of(idA, idB), "status", 0));
        assertThat(batchHide.path("code").asInt()).isEqualTo(200);
        assertThat(get("/comments?page=1&size=10&animeId=1", null).path("data").path("total").asLong()).isZero();

        JsonNode invalidStatus = patch("/admin/comments/" + idA + "/status", adminToken, Map.of("status", 2));
        assertThat(invalidStatus.path("code").asInt()).isEqualTo(400);
        JsonNode missing = patch("/admin/comments/99999/status", adminToken, Map.of("status", 1));
        assertThat(missing.path("code").asInt()).isEqualTo(404);

        assertThat(delete("/admin/comments/" + idA, adminToken).path("code").asInt()).isEqualTo(200);
        assertThat(delete("/admin/comments/" + idB, adminToken).path("code").asInt()).isEqualTo(200);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM comments", Integer.class)).isZero();
        assertThat(delete("/admin/comments/" + idA, adminToken).path("code").asInt()).isEqualTo(404);
    }
}
