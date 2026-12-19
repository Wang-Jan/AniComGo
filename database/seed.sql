-- AniComGo 演示数据（需先执行 schema.sql）
-- 演示账号：
--   admin / Admin@123456   （管理员，role=1）
--   demo  / Demo@123456    （普通用户，role=0）
-- 口令均以 BCrypt(cost=10) 哈希存储，禁止在数据库中保存明文口令。
-- 图片全部来自前端 public/gallery 下的本地资源，不再引用外部 frp 域名。

SET NAMES utf8mb4;

-- 用户（1 管理员 + 1 普通用户）
INSERT INTO users (id, username, password, avatar_url, bio, role, status) VALUES
(1, 'admin', '$2b$10$LLEenWxtMlXeKyrksxGv/u44GTgHD3JOECOH5pHbw54HcRTEqNnS2', NULL, '站点管理员', 1, 1),
(2, 'demo',  '$2b$10$U7k2O2T7965WK./SttNbtOz/ZBzSSxwRqwSqBd.5TfeSYYxnCIBnm', NULL, '喜欢追番的普通用户', 0, 1);

-- 番剧（5 部，对应图库中 5 张海报）
INSERT INTO animes (id, title, poster_url, total_episodes, release_date, description, status, rating) VALUES
(1, '孤独摇滚！', '/gallery/anime/bocchi_the_rock.jpg', 12, '2022-10-07', '社恐少女后藤一里加入结束乐队，与伙伴们一起在音乐中成长。', 2, 3.6),
(2, '药屋少女的呢喃', '/gallery/anime/the_apothecary_diaries.jpg', 24, '2023-10-21', '喜爱药物的少女猫猫凭借知识与好奇心，在后宫中破解一桩桩谜案。', 1, 4.0),
(3, '葬送的芙莉莲', '/gallery/anime/frieren.jpg', 28, '2023-09-29', '魔王讨伐后，精灵魔法使芙莉莲踏上重新认识人类与时间的旅程。', 2, 3.9),
(4, '进击的巨人', '/gallery/anime/attack_on_titan.jpg', 75, '2013-04-07', '高墙之内的人类与巨人抗争，少年艾伦在残酷世界中追寻自由与真相。', 2, 4.1),
(5, '鬼灭之刃', '/gallery/anime/demon_slayer.jpg', 26, '2019-04-06', '大正时代，少年灶门炭治郎为让变成鬼的妹妹恢复人类，踏上斩鬼之旅。', 2, 4.2);

-- 标签字典
INSERT INTO tags (id, name) VALUES
(1, '日常'),
(2, '音乐'),
(3, '宫廷悬疑'),
(4, '奇幻冒险'),
(5, '动作'),
(6, '史诗'),
(7, '战斗'),
(8, '魔法');

-- 番剧-标签关联
INSERT INTO anime_tags (id, anime_id, tag_id) VALUES
(1, 1, 1),
(2, 1, 2),
(3, 2, 3),
(4, 3, 4),
(5, 3, 8),
(6, 4, 5),
(7, 4, 6),
(8, 4, 7),
(9, 5, 4),
(10, 5, 5),
(11, 5, 7);

-- 制作公司字典
INSERT INTO studios (id, name) VALUES
(1, 'CloverWorks'),
(2, 'TOHO animation STUDIO'),
(3, 'OLM'),
(4, 'MADHOUSE'),
(5, 'WIT STUDIO'),
(6, 'MAPPA'),
(7, 'ufotable');

-- 番剧-制作公司关联
INSERT INTO anime_studios (id, anime_id, studio_id) VALUES
(1, 1, 1),
(2, 2, 2),
(3, 2, 3),
(4, 3, 4),
(5, 4, 5),
(6, 4, 6),
(7, 5, 7);

-- 角色（15 个，对应图库中 15 张角色头像）
INSERT INTO characters (id, name, description, avatar_url) VALUES
(1, '伊地知星歌', '结束乐队的鼓手，性格冷静可靠。', '/gallery/characters/ijichi.jpg'),
(2, '后藤一里', '结束乐队的主唱兼吉他手，极度社恐但热爱音乐。', '/gallery/characters/goto.jpg'),
(3, '山田凉', '结束乐队的贝斯手，寡言却对音乐十分执着。', '/gallery/characters/ryo_yamada.jpg'),
(4, '壬氏', '容貌出众的宦官，常与猫猫一起调查后宫事件。', '/gallery/characters/jinshi.jpg'),
(5, '猫猫', '痴迷药物的少女，以敏锐的观察力解开宫中谜团。', '/gallery/characters/maomao.jpg'),
(6, '玉葉妃', '深受皇帝宠爱的妃子，性格温柔端庄。', '/gallery/characters/gyokuyo.jpg'),
(7, '芙莉莲', '长寿的精灵魔法使，在旅途中重新理解人类的情感。', '/gallery/characters/frieren.jpg'),
(8, '修塔尔克', '芙莉莲旅途中的战士伙伴，胆小却十分可靠。', '/gallery/characters/stark.jpg'),
(9, '菲伦', '芙莉莲的弟子，认真严谨的人类魔法使。', '/gallery/characters/fern.jpg'),
(10, '三笠·阿克曼', '身手出众的调查兵团士兵，始终守护在艾伦身旁。', '/gallery/characters/mikasa_ackerman.jpg'),
(11, '艾伦·耶格尔', '渴望自由的少年，在巨人的威胁下立下驱逐誓言。', '/gallery/characters/eren_yeager.jpg'),
(12, '阿尔敏·阿尔雷特', '善于思考的少年，以智慧为同伴寻找生路。', '/gallery/characters/armin_arlert.jpg'),
(13, '炭治郎·灶门', '温柔坚韧的卖炭少年，为拯救妹妹加入鬼杀队。', '/gallery/characters/tanjiro_kamado.jpg'),
(14, '祢豆子·灶门', '炭治郎的妹妹，变成鬼后仍保有人性并守护人类。', '/gallery/characters/nezuko_kamado.jpg'),
(15, '我妻善逸', '炭治郎的同伴，平时胆小爱哭，睡着后却实力惊人。', '/gallery/characters/agatsuma_zenitsu.jpg');

-- 番剧-角色关联
INSERT INTO anime_characters (id, anime_id, character_id, role) VALUES
(1, 1, 1, '主角'),
(2, 1, 2, '主角'),
(3, 1, 3, '主角'),
(4, 2, 4, '主角'),
(5, 2, 5, '主角'),
(6, 2, 6, '主角'),
(7, 3, 7, '主角'),
(8, 3, 8, '主角'),
(9, 3, 9, '主角'),
(10, 4, 10, '主角'),
(11, 4, 11, '主角'),
(12, 4, 12, '主角'),
(13, 5, 13, '主角'),
(14, 5, 14, '主角'),
(15, 5, 15, '主角');

-- 声优（12 名）
INSERT INTO voice_actors (id, name) VALUES
(1, '青山吉能'),
(2, '铃代纱弓'),
(3, '水野朔'),
(4, '悠木碧'),
(5, '大冢刚央'),
(6, '种崎敦美'),
(7, '市ノ瀬加那'),
(8, '小林千晃'),
(9, '井上麻里奈'),
(10, '梶裕贵'),
(11, '石川由依'),
(12, '花江夏树');

-- 角色-声优-番剧关联
INSERT INTO character_voice_actors (id, character_id, voice_actor_id, anime_id) VALUES
(1, 1, 2, 1),
(2, 2, 1, 1),
(3, 3, 3, 1),
(4, 4, 5, 2),
(5, 5, 4, 2),
(6, 6, 6, 2),
(7, 7, 6, 3),
(8, 8, 8, 3),
(9, 9, 7, 3),
(10, 10, 11, 4),
(11, 11, 10, 4),
(12, 12, 9, 4),
(13, 13, 12, 5);
