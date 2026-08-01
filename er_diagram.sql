-- ============================================================
-- StudyTogether 数据库 ER 图 SQL
-- 用途：复制到 MySQL Workbench → Database → Reverse Engineer
--       或直接执行以生成 ER 图
-- 引擎：InnoDB（支持外键关系，MySQL Workbench ER 导出必要条件）
-- ============================================================

CREATE DATABASE IF NOT EXISTS StudyTogether
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE StudyTogether;

-- ============================================================
-- 1. users — 用户信息
-- ============================================================
CREATE TABLE users (
  id          INT           AUTO_INCREMENT PRIMARY KEY,
  openid      VARCHAR(64)   NOT NULL UNIQUE  COMMENT '微信 openid，全局唯一标识',
  nick_name   VARCHAR(32)   DEFAULT '自习用户' COMMENT '用户昵称',
  avatar_url  VARCHAR(512)  DEFAULT ''       COMMENT '头像地址',
  created_at  BIGINT        NOT NULL         COMMENT '创建时间戳(ms)',
  last_login_at BIGINT      NOT NULL         COMMENT '最后登录时间戳(ms)'
) ENGINE=InnoDB COMMENT='用户信息表';

-- ============================================================
-- 2. study_rooms — 自习房间
-- ============================================================
CREATE TABLE study_rooms (
  id            INT           AUTO_INCREMENT PRIMARY KEY,
  room_code     CHAR(6)       NOT NULL         COMMENT '6 位房间编号',
  room_name     VARCHAR(64)   NOT NULL         COMMENT '房间名称',
  description   VARCHAR(256)  DEFAULT ''       COMMENT '房间简介',
  owner_openid  VARCHAR(64)   NOT NULL         COMMENT '房主 openid',
  status        ENUM('active','closed') DEFAULT 'active' COMMENT '房间状态',
  created_at    BIGINT        NOT NULL         COMMENT '创建时间戳(ms)',
  updated_at    BIGINT        NOT NULL         COMMENT '更新时间戳(ms)',

  INDEX idx_room_code (room_code),
  CONSTRAINT fk_rooms_owner
    FOREIGN KEY (owner_openid) REFERENCES users (openid)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='自习房间表';

-- ============================================================
-- 3. room_members — 房间成员
-- ============================================================
CREATE TABLE room_members (
  id             INT           AUTO_INCREMENT PRIMARY KEY,
  room_id        INT           NOT NULL         COMMENT '房间 ID',
  openid         VARCHAR(64)   NOT NULL         COMMENT '用户 openid',
  nick_name      VARCHAR(32)   DEFAULT '自习用户' COMMENT '成员昵称（冗余，便于展示）',
  avatar_url     VARCHAR(512)  DEFAULT ''       COMMENT '成员头像（冗余，便于展示）',
  role           ENUM('host','member') DEFAULT 'member' COMMENT '角色：host=房主，member=普通成员',
  joined_at      BIGINT        NOT NULL         COMMENT '加入时间戳(ms)',
  last_active_at BIGINT        NOT NULL         COMMENT '最后活跃时间戳(ms)',
  is_active      TINYINT(1)    DEFAULT 1        COMMENT '是否仍在房间中',

  CONSTRAINT fk_members_room
    FOREIGN KEY (room_id) REFERENCES study_rooms (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_members_user
    FOREIGN KEY (openid) REFERENCES users (openid)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='房间成员表，记录用户与房间的多对多关系';

-- ============================================================
-- 4. study_goals — 学习目标
-- ============================================================
CREATE TABLE study_goals (
  id             INT           AUTO_INCREMENT PRIMARY KEY,
  room_id        INT           NOT NULL         COMMENT '房间 ID',
  openid         VARCHAR(64)   NOT NULL         COMMENT '用户 openid',
  goal_text      VARCHAR(256)  NOT NULL         COMMENT '学习目标内容',
  target_minutes INT           DEFAULT 0        COMMENT '目标学习时长（分钟）',
  status         ENUM('active','completed','cancelled') DEFAULT 'active' COMMENT '目标状态',
  created_at     BIGINT        NOT NULL         COMMENT '创建时间戳(ms)',
  updated_at     BIGINT        NOT NULL         COMMENT '更新时间戳(ms)',

  CONSTRAINT fk_goals_room
    FOREIGN KEY (room_id) REFERENCES study_rooms (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_goals_user
    FOREIGN KEY (openid) REFERENCES users (openid)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='学习目标表，用户在房间中设置的学习目标';

-- ============================================================
-- 5. study_sessions — 学习会话（计时记录）
-- ============================================================
CREATE TABLE study_sessions (
  id              INT           AUTO_INCREMENT PRIMARY KEY,
  room_id         INT           NOT NULL         COMMENT '房间 ID',
  openid          VARCHAR(64)   NOT NULL         COMMENT '用户 openid',
  goal_id         INT           DEFAULT NULL     COMMENT '关联的学习目标 ID（可为空）',
  start_at        BIGINT        NOT NULL         COMMENT '开始时间戳(ms)',
  end_at          BIGINT        DEFAULT NULL     COMMENT '结束时间戳(ms)',
  duration_seconds INT          DEFAULT 0        COMMENT '本次学习时长（秒）',
  status          ENUM('studying','paused','finished') DEFAULT 'studying' COMMENT '会话状态',

  CONSTRAINT fk_sessions_room
    FOREIGN KEY (room_id) REFERENCES study_rooms (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (openid) REFERENCES users (openid)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_sessions_goal
    FOREIGN KEY (goal_id) REFERENCES study_goals (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='学习会话表，记录每一次计时的开始、结束与时长';

-- ============================================================
-- 6. room_messages — 房间留言
-- ============================================================
CREATE TABLE room_messages (
  id          INT           AUTO_INCREMENT PRIMARY KEY,
  room_id     INT           NOT NULL         COMMENT '房间 ID',
  openid      VARCHAR(64)   NOT NULL         COMMENT '留言用户 openid',
  nick_name   VARCHAR(32)   DEFAULT '自习用户' COMMENT '留言时昵称（快照，不随用户改名而变）',
  avatar_url  VARCHAR(512)  DEFAULT ''       COMMENT '留言时头像（快照）',
  content     VARCHAR(256)  NOT NULL         COMMENT '留言内容',
  created_at  BIGINT        NOT NULL         COMMENT '留言时间戳(ms)',

  CONSTRAINT fk_messages_room
    FOREIGN KEY (room_id) REFERENCES study_rooms (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_messages_user
    FOREIGN KEY (openid) REFERENCES users (openid)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='房间留言表，记录成员在房间中的交流内容';

-- ============================================================
-- 7. favorite_rooms — 收藏房间
-- ============================================================
CREATE TABLE favorite_rooms (
  id          INT           AUTO_INCREMENT PRIMARY KEY,
  openid      VARCHAR(64)   NOT NULL         COMMENT '用户 openid',
  room_id     INT           NOT NULL         COMMENT '收藏的房间 ID',
  created_at  BIGINT        NOT NULL         COMMENT '收藏时间戳(ms)',

  CONSTRAINT fk_favorites_user
    FOREIGN KEY (openid) REFERENCES users (openid)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_favorites_room
    FOREIGN KEY (room_id) REFERENCES study_rooms (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='收藏房间表，记录用户收藏的常用房间';

-- ============================================================
-- 8. room_rankings — 房间排行榜（按房间隔离）
-- ============================================================
CREATE TABLE room_rankings (
  id            INT           AUTO_INCREMENT PRIMARY KEY,
  room_id       INT           NOT NULL         COMMENT '房间 ID',
  openid        VARCHAR(64)   NOT NULL         COMMENT '用户 openid',
  nick_name     VARCHAR(32)   DEFAULT '自习用户' COMMENT '用户昵称（冗余）',
  avatar_url    VARCHAR(512)  DEFAULT ''       COMMENT '用户头像（冗余）',
  total_seconds INT           DEFAULT 0        COMMENT '累计学习时长（秒）',
  updated_at    BIGINT        NOT NULL         COMMENT '最后更新时间戳(ms)',

  UNIQUE KEY uk_room_user (room_id, openid),
  CONSTRAINT fk_rankings_room
    FOREIGN KEY (room_id) REFERENCES study_rooms (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_rankings_user
    FOREIGN KEY (openid) REFERENCES users (openid)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='房间排行榜表，按房间隔离统计成员累计学习时长';

-- ============================================================
-- 关系汇总
-- ============================================================
-- users        1 ──── N room_members      (用户可加入多个房间)
-- users        1 ──── N study_goals       (用户可设置多个目标)
-- users        1 ──── N study_sessions    (用户可有多次学习会话)
-- users        1 ──── N room_messages     (用户可发多条留言)
-- users        1 ──── N favorite_rooms    (用户可收藏多个房间)
-- users        1 ──── N room_rankings     (用户在每个房间有一条排行记录)
-- study_rooms  1 ──── N room_members      (房间有多个成员)
-- study_rooms  1 ──── N study_goals       (房间可有多个目标)
-- study_rooms  1 ──── N study_sessions    (房间可有多次学习会话)
-- study_rooms  1 ──── N room_messages     (房间可有多条留言)
-- study_rooms  1 ──── N favorite_rooms    (房间可被多个用户收藏)
-- study_rooms  1 ──── N room_rankings     (房间可有多个成员的排行)
-- study_goals  1 ──── N study_sessions    (一个目标可关联多次学习会话)
-- ============================================================
