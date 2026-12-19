-- AniComGo 数据库结构定义（MySQL 8.0，13 张表）
-- 说明：本脚本不创建/切换数据库，调用方需先选择目标库（如 anicomgo 或 anicomgo_test）。
-- 该脚本会重建全部表，仅用于初始化/重置环境，禁止直接对生产数据执行。

SET NAMES utf8mb4;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS comment_likes;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS collections;
DROP TABLE IF EXISTS character_voice_actors;
DROP TABLE IF EXISTS anime_characters;
DROP TABLE IF EXISTS anime_studios;
DROP TABLE IF EXISTS anime_tags;
DROP TABLE IF EXISTS voice_actors;
DROP TABLE IF EXISTS characters;
DROP TABLE IF EXISTS studios;
DROP TABLE IF EXISTS tags;
DROP TABLE IF EXISTS animes;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. 用户表
CREATE TABLE users (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '用户 ID',
    username VARCHAR(50) NOT NULL COMMENT '登录名，唯一',
    password VARCHAR(255) NOT NULL COMMENT 'BCrypt 口令哈希',
    avatar_url VARCHAR(255) NULL COMMENT '头像访问地址',
    bio VARCHAR(300) NULL COMMENT '个人简介',
    role TINYINT NOT NULL DEFAULT 0 COMMENT '0-普通用户 1-管理员',
    status TINYINT NOT NULL DEFAULT 1 COMMENT '0-禁用 1-正常',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_username (username),
    KEY idx_users_status (status),
    KEY idx_users_role (role),
    CONSTRAINT chk_users_role CHECK (role IN (0, 1)),
    CONSTRAINT chk_users_status CHECK (status IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户';

-- 2. 番剧表
CREATE TABLE animes (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '番剧 ID',
    title VARCHAR(100) NOT NULL COMMENT '番剧标题',
    poster_url VARCHAR(500) NULL COMMENT '海报访问地址',
    total_episodes INT NULL COMMENT '总集数',
    release_date DATE NULL COMMENT '首播日期',
    description VARCHAR(1000) NULL COMMENT '剧情简介',
    status TINYINT NOT NULL DEFAULT 1 COMMENT '1-连载中 2-已完结',
    rating DECIMAL(2,1) NULL COMMENT '综合评分（0.0~5.0）',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_animes_title (title),
    KEY idx_animes_status_created_at (status, created_at),
    KEY idx_animes_created_at (created_at),
    CONSTRAINT chk_animes_status CHECK (status IN (1, 2)),
    CONSTRAINT chk_animes_rating CHECK (rating IS NULL OR (rating >= 0.0 AND rating <= 5.0)),
    CONSTRAINT chk_animes_total_episodes CHECK (total_episodes IS NULL OR total_episodes >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='番剧';

-- 3. 标签字典表
CREATE TABLE tags (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '标签 ID',
    name VARCHAR(50) NOT NULL COMMENT '标签名，唯一',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_tags_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='番剧标签';

-- 4. 番剧-标签关联表（删除番剧时级联清理）
CREATE TABLE anime_tags (
    id BIGINT NOT NULL AUTO_INCREMENT,
    anime_id BIGINT NOT NULL,
    tag_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_anime_tags_anime_tag (anime_id, tag_id),
    KEY idx_anime_tags_tag_id (tag_id),
    CONSTRAINT fk_anime_tags_anime FOREIGN KEY (anime_id) REFERENCES animes (id) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_anime_tags_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='番剧-标签关联';

-- 5. 制作公司字典表
CREATE TABLE studios (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '制作公司 ID',
    name VARCHAR(100) NOT NULL COMMENT '制作公司名，唯一',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_studios_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='制作公司';

-- 6. 番剧-制作公司关联表（删除番剧时级联清理）
CREATE TABLE anime_studios (
    id BIGINT NOT NULL AUTO_INCREMENT,
    anime_id BIGINT NOT NULL,
    studio_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_anime_studios_anime_studio (anime_id, studio_id),
    KEY idx_anime_studios_studio_id (studio_id),
    CONSTRAINT fk_anime_studios_anime FOREIGN KEY (anime_id) REFERENCES animes (id) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_anime_studios_studio FOREIGN KEY (studio_id) REFERENCES studios (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='番剧-制作公司关联';

-- 7. 角色表
CREATE TABLE characters (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '角色 ID',
    name VARCHAR(100) NOT NULL COMMENT '角色名',
    description VARCHAR(500) NULL COMMENT '角色简介',
    avatar_url VARCHAR(255) NULL COMMENT '角色头像地址',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_characters_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色';

-- 8. 番剧-角色关联表（删除番剧时级联清理）
CREATE TABLE anime_characters (
    id BIGINT NOT NULL AUTO_INCREMENT,
    anime_id BIGINT NOT NULL,
    character_id BIGINT NOT NULL,
    role VARCHAR(50) NULL COMMENT '主角/配角等',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_anime_characters_anime_character (anime_id, character_id),
    KEY idx_anime_characters_character_id (character_id),
    CONSTRAINT fk_anime_characters_anime FOREIGN KEY (anime_id) REFERENCES animes (id) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_anime_characters_character FOREIGN KEY (character_id) REFERENCES characters (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='番剧-角色关联';

-- 9. 声优表
CREATE TABLE voice_actors (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '声优 ID',
    name VARCHAR(100) NOT NULL COMMENT '声优名',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_voice_actors_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='声优';

-- 10. 角色-声优-番剧关联表（同一角色可在不同番剧由不同声优出演）
CREATE TABLE character_voice_actors (
    id BIGINT NOT NULL AUTO_INCREMENT,
    character_id BIGINT NOT NULL,
    voice_actor_id BIGINT NOT NULL,
    anime_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_cva_character_voice_actor_anime (character_id, voice_actor_id, anime_id),
    KEY idx_cva_voice_actor_id (voice_actor_id),
    KEY idx_cva_anime_id (anime_id),
    CONSTRAINT fk_cva_anime FOREIGN KEY (anime_id) REFERENCES animes (id) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_cva_character FOREIGN KEY (character_id) REFERENCES characters (id) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_cva_voice_actor FOREIGN KEY (voice_actor_id) REFERENCES voice_actors (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色-声优-番剧关联';

-- 11. 追番收藏表（番剧被收藏时限制删除番剧）
CREATE TABLE collections (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '收藏 ID',
    user_id BIGINT NOT NULL,
    anime_id BIGINT NOT NULL,
    progress INT NOT NULL DEFAULT 0 COMMENT '观看到第几集',
    rating INT NULL COMMENT '个人评分（1~5）',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_collections_user_anime (user_id, anime_id),
    KEY idx_collections_anime_id (anime_id),
    CONSTRAINT fk_collections_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_collections_anime FOREIGN KEY (anime_id) REFERENCES animes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_collections_progress CHECK (progress >= 0),
    CONSTRAINT chk_collections_rating CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='追番收藏';

-- 12. 评论表（番剧存在评论时限制删除番剧；删除父评论时子回复的 parent_id 置空）
CREATE TABLE comments (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '评论 ID',
    user_id BIGINT NOT NULL,
    anime_id BIGINT NOT NULL,
    parent_id BIGINT NULL COMMENT '父评论 ID，NULL 表示顶级评论',
    content VARCHAR(1000) NOT NULL COMMENT '评论内容',
    likes_count INT NOT NULL DEFAULT 0 COMMENT '点赞数',
    status TINYINT NOT NULL DEFAULT 1 COMMENT '0-隐藏 1-正常',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_comments_user_id (user_id),
    KEY idx_comments_anime_id (anime_id),
    KEY idx_comments_parent_id (parent_id),
    KEY idx_comments_anime_status_created_at (anime_id, status, created_at),
    KEY idx_comments_status_created_at (status, created_at),
    CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_comments_anime FOREIGN KEY (anime_id) REFERENCES animes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_comments_parent FOREIGN KEY (parent_id) REFERENCES comments (id) ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_comments_likes CHECK (likes_count >= 0),
    CONSTRAINT chk_comments_status CHECK (status IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='评论';

-- 13. 评论点赞表（删除评论时级联清理）
CREATE TABLE comment_likes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    comment_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_comment_likes_user_comment (user_id, comment_id),
    KEY idx_comment_likes_comment_id (comment_id),
    CONSTRAINT fk_comment_likes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_comment_likes_comment FOREIGN KEY (comment_id) REFERENCES comments (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='评论点赞';
