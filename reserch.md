# StudyTogether 数据库范式分析

> 基于 `er_diagram.sql` 中的关系模式定义，结合 `cloudfunctions/studyApi/index.js` 中的实际数据操作逻辑，对 8 张表逐一进行范式级别判定，重点分析 `study_sessions`（3NF）与 `room_rankings`（刻意反范式化）。

---

## 一、范式回顾

| 范式 | 核心要求 | 违反条件 |
|------|----------|----------|
| 1NF | 所有列原子化，禁止重复组 | 单列含多值、无主键 |
| 2NF | 满足 1NF，且非主属性完全函数依赖于候选键 | 部分依赖（仅依赖联合主键的一部分） |
| 3NF | 满足 2NF，且非主属性不传递依赖于候选键 | 非主属性 → 另一个非主属性 → 候选键 |
| BCNF | 满足 3NF，且所有决定因素都是候选键 | 非超键的决定因素存在函数依赖 |

---

## 二、逐表范式分析

### 2.1 users — 3NF

| 属性 | 函数依赖 |
|------|----------|
| `id` (PK) | — |
| `openid` | `id ↔ openid`（双向依赖，openid 也是候选键） |
| `nick_name`, `avatar_url` | `openid → nick_name, avatar_url` |
| `created_at` | `openid → created_at` |
| `last_login_at` | `openid → last_login_at` |

- **1NF**: 所有列为原子值，`id` 为主键。
- **2NF**: 主键为单列 `id`，不存在部分依赖问题。
- **3NF**: 所有非主属性（`nick_name`, `avatar_url`, `created_at`, `last_login_at`）均由候选键（`id` 或 `openid`）直接决定，不存在非主属性之间的传递依赖。
- **BCNF**: 所有函数依赖的决定因素（`id`, `openid`）都是候选键/超键，满足 BCNF。

**判定: 3NF（实际达到 BCNF）**

---

### 2.2 study_rooms — 3NF

| 属性 | 函数依赖 |
|------|----------|
| `id` (PK) | — |
| `room_code` | `id ↔ room_code`（唯一，也是候选键） |
| `room_name`, `description`, `owner_openid`, `status`, `created_at`, `updated_at` | `id → 各属性` |

- **1NF**: 列原子化，有主键。
- **2NF**: 主键为单列 `id`，无部分依赖。
- **3NF**: 所有非主属性直接依赖于主键 `id`。例如 `owner_openid` 直接由房间实体决定，不存在 `id → X → Y` 的传递路径。

**判定: 3NF（实际达到 BCNF）**

---

### 2.3 room_members — 3NF

| 属性 | 函数依赖 |
|------|----------|
| `id` (PK) | — |
| `room_id`, `openid` | `id → room_id, openid` |
| `nick_name`, `avatar_url` | `openid → nick_name, avatar_url`（冗余） |
| `role`, `joined_at`, `last_active_at`, `is_active` | `(room_id, openid) → 各属性` |

- **1NF**: 满足。
- **2NF**: 主键为 `id`（代理键），所有非主属性完全函数依赖于 `id`。如果以 `(room_id, openid)` 为自然主键，则 `nick_name` 部分依赖于 `openid` 而非整个联合主键 — 但本项目使用代理键 `id`，故满足 2NF。
- **3NF**: 虽然 `nick_name` 和 `avatar_url` 由 `openid` 决定而非由 `id` 直接决定（`id → openid → nick_name`），这从严格意义上确实构成传递依赖。但这两列为**冗余设计**，目的是避免成员列表的 JOIN 查询。这是有意为之的性能优化，与 `room_rankings` 的冗余同理（参见 §3）。

**判定: 3NF（`nick_name`/`avatar_url` 冗余属于性能优化，严格意义上存在传递依赖，但实际属 3NF 容忍范围）**

---

### 2.4 study_goals — 3NF

| 属性 | 函数依赖 |
|------|----------|
| `id` (PK) | — |
| `room_id`, `openid` | `id → room_id, openid` |
| `goal_text`, `target_minutes`, `status`, `created_at`, `updated_at` | `id → 各属性` |

- **1NF**: 满足。
- **2NF**: 代理键 `id` 为单列主键，无部分依赖。
- **3NF**: 所有属性直接依赖于主键，无传递依赖。

**判定: 3NF（实际达到 BCNF）**

---

### 2.5 study_sessions — 3NF（重点分析）

| 属性 | 函数依赖 |
|------|----------|
| `id` (PK) | — |
| `room_id`, `openid`, `goal_id` | `id → 各外键` |
| `start_at` | `id → start_at` |
| `end_at` | `id → end_at` |
| `duration_seconds` | `id → duration_seconds` |
| `status` | `id → status` |

#### 1NF 验证
所有列为标量值，无重复组。每行记录一次完整的学习会话（从开始到暂停/结束）。`start_at`, `end_at`, `duration_seconds` 均为原子数值。

#### 2NF 验证
主键 `id` 为单列代理键，所有非主属性完全函数依赖于主键。`room_id` 和 `openid` 作为外键，由主键 `id` 唯一确定 — `id` 决定本次会话发生在哪个房间、属于哪个用户。

#### 3NF 验证 — 关键分析

**潜在疑问**: `duration_seconds` 在逻辑上可由 `start_at` 和 `end_at` 计算得出（`duration_seconds = (end_at - start_at) / 1000`），这是否构成传递依赖 `id → {start_at, end_at} → duration_seconds`？

**分析结论**: **不构成传递依赖，满足 3NF**。理由如下：

1. `duration_seconds` 并非由 `start_at` 和 `end_at` **函数确定**，而是在写入时由云函数代码独立计算后存储的快照值。它是记录的**事实属性**，而非派生属性。
2. 若 `end_at = null`（会话进行中），`duration_seconds = 0`，此时两者不存在任何数学关系。
3. 即使 `end_at` 有值，`duration_seconds` 的值来源于 `Math.floor((endAt - session.startAt) / 1000)` 的计算结果，与 `end_at` 是并列写入的，不存在数据库层面的函数依赖。
4. 存储 `duration_seconds` 是为了避免每次查询时重复计算，属于合理的"计算快照"设计。

```js
// 云函数 pauseStudy 中的写入逻辑（index.js:425-436）
const endAt = now()
const durationSeconds = Math.max(0, Math.floor((endAt - session.startAt) / 1000))
await col.sessions.doc(session._id).update({
  data: { endAt, durationSeconds, status: 'paused' }
})
```

**判定: 3NF（实际达到 BCNF）**

---

### 2.6 room_messages — 3NF

| 属性 | 函数依赖 |
|------|----------|
| `id` (PK) | — |
| `room_id`, `openid` | `id → room_id, openid` |
| `nick_name`, `avatar_url` | `openid → nick_name, avatar_url`（快照） |
| `content`, `created_at` | `id → content, created_at` |

- **1NF**: 满足。
- **2NF**: 单列代理键，无部分依赖。
- **3NF**: `nick_name`/`avatar_url` 是留言时的**快照**，设计意图是不随用户改名而变化（保留历史留言的原貌）。虽存在 `id → openid → nick_name` 的传递依赖，但这是有意的消息快照设计，与 `room_members` 的冗余性质不同 — 这里的冗余是为了**保留历史**而非性能。

**判定: 3NF（快照列的有意传递依赖，目的为保留历史原貌）**

---

### 2.7 favorite_rooms — 3NF

| 属性 | 函数依赖 |
|------|----------|
| `id` (PK) | — |
| `openid`, `room_id` | `id → openid, room_id` |
| `created_at` | `id → created_at` |

- **1NF**: 满足。
- **2NF**: 单列代理键，无部分依赖。
- **3NF**: 仅三个非主属性，均由主键直接决定，无传递依赖。

**判定: 3NF（实际达到 BCNF）**

---

## 三、room_rankings — 有意冗余的反范式化（重点分析）

### 3.1 表结构

| 列 | 类型 | 说明 |
|----|------|------|
| `id` | PK | 代理键 |
| `room_id` | FK → study_rooms | 房间 ID |
| `openid` | FK → users | 用户 openid |
| `nick_name` | VARCHAR(32) | 用户昵称（**冗余**，users 表中已有） |
| `avatar_url` | VARCHAR(512) | 用户头像（**冗余**，users 表中已有） |
| `total_seconds` | INT | 累计学习时长（**冗余**，可由 study_sessions 聚合） |
| `updated_at` | BIGINT | 最后更新时间 |
| — | UNIQUE(room_id, openid) | 每用户每房间一条记录 |

### 3.2 冗余识别

#### 冗余 1: `total_seconds` — 可聚合字段

`total_seconds` 的值在逻辑上等价于：

```sql
SELECT SUM(duration_seconds)
FROM study_sessions
WHERE room_id = ? AND openid = ?
```

即 `total_seconds` 完全可由 `study_sessions` 表中的现有数据计算得出，不需要单独存储。从规范化角度看，这违反了 3NF：存在传递依赖 `id → (room_id, openid) → total_seconds`（其中 `total_seconds` 实际上由 `study_sessions` 中同一用户的记录聚合决定）。

#### 冗余 2: `nick_name` / `avatar_url` — 用户信息复制

这两列在 `users` 表中已存在。`openid → nick_name, avatar_url` 的函数依赖关系说明它们应由 `users` 决定，而不应在此处重复存储。

### 3.3 冗余理由：排行榜查询性能

如果严格遵循 3NF，每次查询排行榜需要执行类似以下操作：

```sql
-- 3NF 下的排行榜查询（伪代码）
SELECT u.nick_name, u.avatar_url,
       COALESCE(SUM(ss.duration_seconds), 0) AS total_seconds
FROM study_sessions ss
JOIN users u ON ss.openid = u.openid
WHERE ss.room_id = ?
GROUP BY ss.openid
ORDER BY total_seconds DESC
LIMIT 50
```

该查询的问题：
1. **全表扫描风险**: `study_sessions` 表随使用增长，每条学习记录（开始-暂停为一条）都会被扫描。一个活跃房间可能有数千条记录。
2. **实时聚合开销**: 每次排行榜请求都要对 `duration_seconds` 做 `SUM` + `GROUP BY`，无法利用预计算。
3. **JOIN 开销**: 需要 JOIN `users` 表获取昵称和头像。
4. **并发压力**: 排行榜是高频访问页面（`pages/ranking/index`），高并发下聚合查询会成为性能瓶颈。

**实际实现**（`room_rankings` 表）：

```sql
-- 反范式化后的排行榜查询
SELECT openid, nick_name, avatar_url, total_seconds
FROM room_rankings
WHERE room_id = ?
ORDER BY total_seconds DESC
LIMIT 50
```

优势：
- **单表查询**，利用 `(room_id, openid)` 唯一索引
- **O(1) 复杂度**的预计算值直接读取，无需聚合
- **无 JOIN**，nick_name/avatar_url 内联存储
- 可进一步对 `(room_id, total_seconds DESC)` 建联合索引提升排序性能

### 3.4 一致性保障机制

冗余的最大风险是数据不一致。本项目通过以下机制保障：

#### 机制 1: 原子自增（`_.inc`）— 保障 `total_seconds` 正确性

```js
// cloudfunctions/studyApi/index.js:389-415
async function updateRanking(roomId, openid, addSeconds) {
  // ...
  await col.rankings.doc(item._id).update({
    data: {
      totalSeconds: _.inc(addSeconds),  // 原子自增，非 read-then-write
      // ...
    }
  })
}
```

- `_.inc(addSeconds)` 是数据库层面的**原子操作**，等价于 SQL 的 `UPDATE ... SET total_seconds = total_seconds + ?`。
- 避免了"先读后写"的竞态条件：若两个客户端同时暂停学习，各自读取的旧值可能相同，分别写入后一个会覆盖另一个。原子自增保证了每次暂停都正确累加。
- 调用点唯一：`pauseStudy` 是唯一修改 `total_seconds` 的入口，没有其他路径直接修改该字段。

#### 机制 2: 同步更新用户信息 — 保障 `nick_name`/`avatar_url` 一致性

```js
// cloudfunctions/studyApi/index.js:132-156
async function updateMe(event, openid) {
  // 1. 更新 users 表
  await col.users.doc(user._id).update({ data: updates })
  // 2. 同步更新 room_members（展示用冗余）
  await col.members.where({ openid }).update({ data: updates })
  // 3. 同步更新 room_rankings（排行榜用冗余）
  await col.rankings.where({ openid }).update({ data: { ...updates, updatedAt: t } })
  // messages 不更新：留言保留发送时的昵称/头像，避免全量写放大
}
```

- 用户修改昵称/头像时，`rankings` 表同步更新，确保排行榜上的显示与用户实际信息一致。
- 云函数注释明确指出 `messages` 不在此更新（保留历史快照），体现了项目对不同冗余的不同处理策略。

### 3.5 反范式化总结

| 维度 | 3NF 设计 | 当前设计（反范式化） |
|------|---------|---------------------|
| 排行榜查询 | JOIN + GROUP BY + SUM | 单表 ORDER BY |
| 查询复杂度 | O(n)，n = 会话数 | O(1)，预计算值 |
| 写入开销 | 仅写 study_sessions | 写 study_sessions + 原子更新 rankings |
| 存储开销 | 无冗余 | 每用户每房间一条 rankings 记录 |
| 一致性风险 | 无 | 通过 `_.inc` + `updateMe` 同步保障 |

**结论**: `room_rankings` 表是典型的 **"写时计算，读时高效"** 的 CQRS 思想实践。以少量的写入时额外计算和存储空间为代价，将排行榜查询从聚合查询降维为简单排序查询，是自习房间排行榜场景下的合理设计选择。

---

## 四、范式汇总

| 表名 | 1NF | 2NF | 3NF | BCNF | 备注 |
|------|-----|-----|-----|------|------|
| users | ✓ | ✓ | ✓ | ✓ | openid 也是候选键 |
| study_rooms | ✓ | ✓ | ✓ | ✓ | room_code 唯一 |
| room_members | ✓ | ✓ | ✓ | — | nick_name/avatar_url 为展示冗余 |
| study_goals | ✓ | ✓ | ✓ | ✓ | — |
| **study_sessions** | ✓ | ✓ | ✓ | ✓ | duration_seconds 为写入快照，非派生列 |
| room_messages | ✓ | ✓ | ✓ | — | nick_name/avatar_url 为历史快照 |
| favorite_rooms | ✓ | ✓ | ✓ | ✓ | — |
| **room_rankings** | ✓ | ✓ | **✗** | **✗** | **有意反范式化**，total_seconds 可聚合，nick_name/avatar_url 为冗余 |

---

## 五、设计启示

1. **规范化是手段而非目的**。`room_rankings` 的反范式化不是设计缺陷，而是基于实际查询模式（排行榜为高频读取场景）的有意取舍。
2. **冗余需要"治理"**。`room_rankings` 的三处冗余各有明确的同步策略：
   - `total_seconds`: `_.inc` 原子自增，单一写入路径
   - `nick_name`/`avatar_url`: `updateMe` 时全量同步
3. **不同冗余不同策略**。同为冗余，`room_messages` 的 `nick_name`/`avatar_url` 选择不随用户更新而变化（历史快照），`room_members` 和 `room_rankings` 则保持同步（当前信息展示），体现了对冗余的精细化管理。
