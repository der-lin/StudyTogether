# 一起自习小房间微信小程序 Description

## 1. 项目名称

**StudyTogether：一起自习小房间微信小程序**

## 2. 项目定位

本项目是一个基于微信小程序与微信云开发的在线自习房间系统。用户可以创建或加入自习房间，在房间内设置学习目标、开始/暂停学习计时、查看房间成员、发送留言，并根据累计学习时长生成房间排行榜。系统重点体现数据库应用系统的需求分析、数据建模、数据库操作以及小程序前端与云函数、云数据库之间的交互过程。

## 3. 技术路线

```text
Windows 宿主机
  └─ 微信开发者工具

微信小程序前端
  ├─ 登录页面
  ├─ 首页 / 房间入口页
  ├─ 房间页面
  ├─ 学习记录页面
  ├─ 收藏房间页面
  └─ 排行榜页面

微信云开发后端
  ├─ 云函数 studyApi
  └─ 云数据库 Collections
      ├─ users
      ├─ study_rooms
      ├─ room_members
      ├─ study_goals
      ├─ study_sessions
      ├─ room_messages
      ├─ favorite_rooms
      └─ room_rankings / 或动态聚合生成
```

## 4. 核心功能设计

### 4.1 用户登录

用户首次进入小程序时，通过微信登录获取用户唯一标识 `openid`，并创建或更新用户信息。

#### 功能流程

```text
用户进入小程序
  ↓
调用云函数 login
  ↓
云函数获取 openid
  ↓
查询 users 集合中是否已存在该用户
  ↓
不存在则创建用户记录，存在则更新最近登录时间
  ↓
返回用户基础信息
```

#### 数据操作

- 查询 `users` 集合。
- 新用户插入用户记录。
- 老用户更新 `lastLoginAt`。

---

### 4.2 创建自习房间

用户可以创建一个自习房间，系统自动生成房间编号。创建者成为房主。

#### 房间信息

包括：

- 房间名称；
- 房间编号；
- 房主 openid；
- 房间简介；
- 当前状态；
- 创建时间。

#### 功能流程

```text
用户填写房间名称和简介
  ↓
调用 createRoom 云函数
  ↓
创建 study_rooms 记录
  ↓
创建 room_members 记录，role = host
  ↓
返回房间 ID 和房间编号
```

#### 数据操作

- 向 `study_rooms` 插入房间记录。
- 向 `room_members` 插入房主成员记录。

---

### 4.3 加入自习房间

用户可以通过房间编号加入已有房间。

#### 功能流程

```text
用户输入房间编号
  ↓
调用 joinRoom 云函数
  ↓
查询 study_rooms 是否存在且状态为 active
  ↓
检查用户是否已经加入该房间
  ↓
未加入则向 room_members 添加成员记录
  ↓
返回房间信息
```

#### 数据操作

- 查询 `study_rooms`。
- 查询 `room_members`。
- 插入或更新 `room_members`。

---

### 4.4 查看房间成员

进入房间后，用户可以查看当前房间成员，包括房主和普通成员。

#### 展示内容

- 用户昵称；
- 用户头像；
- 房间角色：房主 / 成员；
- 加入时间；
- 当前累计学习时长。

#### 实现方式

调用 `getRoomInfo` 云函数，返回房间信息、成员列表、当前用户状态、房间学习目标和排行榜摘要。

#### 数据操作

- 查询 `room_members`。
- 根据成员 openid 查询 `users`。
- 根据 `study_sessions` 统计用户在该房间内的累计学习时长。

---

### 4.5 设置学习目标

用户可以在房间内设置自己的学习目标，例如“今天完成数据库实验报告”或“专注学习 60 分钟”。

#### 目标类型

- 文本目标：如“完成实验四数据库设计”。
- 时长目标：如“学习 90 分钟”。
- 可选状态：进行中、已完成、已取消。

#### 功能流程

```text
用户输入学习目标
  ↓
调用 setStudyGoal 云函数
  ↓
云函数检查用户是否为房间成员
  ↓
插入或更新 study_goals
  ↓
返回最新目标
```

#### 数据操作

- 查询 `room_members` 验证房间成员身份。
- 插入或更新 `study_goals`。

---

### 4.6 开始 / 暂停学习计时

用户可以在房间内开始学习计时，也可以暂停计时。系统以学习会话 `study_sessions` 的方式记录学习时间。

#### 设计原则

不直接在用户表中只保存一个总时长，而是记录每一次学习会话，便于生成学习记录、排行榜和历史统计。

#### 开始计时流程

```text
用户点击“开始学习”
  ↓
调用 startStudy 云函数
  ↓
检查是否已有未结束 session
  ↓
若无，则创建一条 study_sessions 记录
  ↓
记录 startAt，status = studying
```

#### 暂停计时流程

```text
用户点击“暂停学习”
  ↓
调用 pauseStudy 云函数
  ↓
查询当前未结束 session
  ↓
写入 endAt
  ↓
计算 durationSeconds = endAt - startAt
  ↓
status = paused / finished
```

#### 重要规则

- 用户退出房间或关闭小程序，不影响之前已经累计的学习时间。
- 排行榜以该房间内所有已完成或已暂停 session 的累计 `durationSeconds` 计算。
- 如果用户正在学习但尚未暂停，展示时可以临时加上 `当前时间 - startAt` 作为实时显示值。

#### 数据操作

- 查询 `study_sessions` 中当前用户在当前房间是否存在 `status = studying` 的记录。
- 插入新的学习会话。
- 更新学习会话结束时间和学习时长。

---

### 4.7 房间留言

房间成员可以发送留言，用于交流学习状态或互相提醒。

#### 功能流程

```text
用户输入留言
  ↓
调用 sendMessage 云函数
  ↓
检查用户是否为房间成员
  ↓
插入 room_messages 记录
  ↓
房间页刷新或定时获取留言列表
```

#### 展示内容

- 留言用户昵称；
- 用户头像；
- 留言内容；
- 发送时间。

#### 数据操作

- 查询 `room_members` 进行权限验证。
- 插入 `room_messages`。
- 查询最近若干条 `room_messages`。

---

### 4.8 学习记录

用户可以查看自己的学习记录，包括每次学习所在房间、学习目标、开始时间、结束时间和学习时长。

#### 展示内容

- 房间名称；
- 学习目标；
- 开始时间；
- 结束时间；
- 本次学习时长；
- 当日累计学习时长。

#### 数据操作

- 查询 `study_sessions` 中当前用户的所有学习会话。
- 可按日期、房间、时长排序。
- 可根据 `roomId` 查询房间名称。

---

### 4.9 收藏常用房间

用户可以收藏常用自习房间，方便下次快速进入。

#### 功能流程

```text
用户点击收藏按钮
  ↓
调用 toggleFavoriteRoom 云函数
  ↓
查询 favorite_rooms 是否已有记录
  ↓
有则取消收藏，无则新增收藏
```

#### 数据操作

- 查询 `favorite_rooms`。
- 插入或删除收藏记录。
- 查询我的收藏房间列表。

---

### 4.10 学习排行榜

每个房间都有一个学习排行榜，按照用户在该房间内累计学习时间排序。

#### 排行榜规则

- 排行范围：当前房间内的所有成员。
- 排名依据：用户在该房间内累计学习时间。
- 用户退出房间后，之前积累的学习时间仍然保留。
- 用户再次加入房间后，继续在原累计时长基础上增加。
- 正在学习中的用户，页面展示时可临时叠加当前进行中的学习时长。

#### 计算方式

基础计算逻辑：

```text
对 study_sessions 按 roomId 和 openid 分组
累计 durationSeconds
按累计时长降序排序
```

#### 实现方案一：动态计算

每次进入排行榜页面时，调用 `getRoomRanking` 云函数，实时统计 `study_sessions`。

优点：数据准确，不需要维护冗余表。

缺点：数据量大时查询较慢。

#### 实现方案二：维护 room_rankings 集合

每次用户暂停学习时，更新 `room_rankings` 中对应用户在该房间的累计时长。

优点：排行榜查询快。

缺点：需要维护冗余数据。

#### 推荐方案

课程实验阶段推荐使用方案二：维护 `room_rankings` 集合。这样便于展示排行榜，也便于体现数据库更新操作。

---

## 5. 云数据库 Collections 设计

### 5.1 users 用户集合

```json
{
  "_id": "自动生成",
  "openid": "用户唯一标识",
  "nickName": "用户昵称",
  "avatarUrl": "头像地址",
  "createdAt": 1710000000000,
  "lastLoginAt": 1710000000000
}
```

### 5.2 study_rooms 自习房间集合

```json
{
  "_id": "自动生成",
  "roomCode": "836251",
  "roomName": "数据库实验自习室",
  "description": "一起完成实验四",
  "ownerOpenid": "房主 openid",
  "status": "active",
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

### 5.3 room_members 房间成员集合

```json
{
  "_id": "自动生成",
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "role": "host/member",
  "joinedAt": 1710000000000,
  "lastActiveAt": 1710000000000,
  "isActive": true
}
```

说明：`isActive` 表示当前是否仍在房间成员列表中展示。即使用户退出，历史学习时间仍保留。

### 5.4 study_goals 学习目标集合

```json
{
  "_id": "自动生成",
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "goalText": "完成数据库实验报告",
  "targetMinutes": 90,
  "status": "active/completed/cancelled",
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

### 5.5 study_sessions 学习会话集合

```json
{
  "_id": "自动生成",
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "goalId": "学习目标 ID，可为空",
  "startAt": 1710000000000,
  "endAt": 1710003600000,
  "durationSeconds": 3600,
  "status": "studying/paused/finished"
}
```

### 5.6 room_messages 房间留言集合

```json
{
  "_id": "自动生成",
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "nickName": "用户昵称",
  "avatarUrl": "头像地址",
  "content": "今天目标是完成实验四",
  "createdAt": 1710000000000
}
```

### 5.7 favorite_rooms 收藏房间集合

```json
{
  "_id": "自动生成",
  "openid": "用户 openid",
  "roomId": "房间 ID",
  "createdAt": 1710000000000
}
```

### 5.8 room_rankings 房间排行榜集合

```json
{
  "_id": "自动生成",
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "nickName": "用户昵称",
  "avatarUrl": "头像地址",
  "totalSeconds": 7200,
  "updatedAt": 1710000000000
}
```

---

## 6. 云函数接口设计

建议使用一个统一云函数 `studyApi`，通过 `type` 参数区分具体操作。

### 6.1 login

输入：

```json
{
  "type": "login",
  "nickName": "用户昵称",
  "avatarUrl": "头像地址"
}
```

输出：

```json
{
  "success": true,
  "user": {}
}
```

### 6.2 createRoom

输入：

```json
{
  "type": "createRoom",
  "roomName": "数据库自习室",
  "description": "一起完成实验四"
}
```

### 6.3 joinRoom

输入：

```json
{
  "type": "joinRoom",
  "roomCode": "836251"
}
```

### 6.4 getRoomInfo

输入：

```json
{
  "type": "getRoomInfo",
  "roomId": "xxx"
}
```

返回：

```json
{
  "room": {},
  "members": [],
  "currentGoal": {},
  "messages": [],
  "ranking": []
}
```

### 6.5 setStudyGoal

输入：

```json
{
  "type": "setStudyGoal",
  "roomId": "xxx",
  "goalText": "完成数据库实验报告",
  "targetMinutes": 90
}
```

### 6.6 startStudy

输入：

```json
{
  "type": "startStudy",
  "roomId": "xxx",
  "goalId": "xxx"
}
```

### 6.7 pauseStudy

输入：

```json
{
  "type": "pauseStudy",
  "roomId": "xxx"
}
```

### 6.8 sendMessage

输入：

```json
{
  "type": "sendMessage",
  "roomId": "xxx",
  "content": "大家加油"
}
```

### 6.9 getStudyHistory

输入：

```json
{
  "type": "getStudyHistory"
}
```

### 6.10 toggleFavoriteRoom

输入：

```json
{
  "type": "toggleFavoriteRoom",
  "roomId": "xxx"
}
```

### 6.11 getFavoriteRooms

输入：

```json
{
  "type": "getFavoriteRooms"
}
```

### 6.12 getRoomRanking

输入：

```json
{
  "type": "getRoomRanking",
  "roomId": "xxx"
}
```

---

## 7. 页面设计

### 7.1 pages/login/index

功能：

- 获取用户昵称和头像；
- 调用 `login` 云函数；
- 登录成功后跳转首页。

### 7.2 pages/home/index

功能：

- 创建房间入口；
- 输入房间编号加入房间；
- 查看收藏房间；
- 查看学习记录。

### 7.3 pages/room/index

功能：

- 展示房间信息；
- 展示成员列表；
- 设置学习目标；
- 开始/暂停学习；
- 展示当前计时；
- 展示房间留言；
- 收藏房间；
- 进入排行榜。

### 7.4 pages/history/index

功能：

- 展示用户所有学习记录；
- 按日期、房间展示学习时长。

### 7.5 pages/favorites/index

功能：

- 展示用户收藏的常用房间；
- 点击进入房间。

### 7.6 pages/ranking/index

功能：

- 展示当前房间学习排行榜；
- 按累计学习时间降序排列。

---

## 8. 排行榜与学习时间计算细节

### 8.1 已暂停会话

若某条学习会话状态为 `paused` 或 `finished`，则直接使用：

```text
durationSeconds
```

### 8.2 正在学习会话

若状态为 `studying`，则页面展示时临时计算：

```text
当前时间 - startAt
```

但只有用户点击暂停后，才正式写入 `durationSeconds` 并更新 `room_rankings`。

### 8.3 用户退出房间

用户退出房间时：

- 可以将 `room_members.isActive` 设置为 `false`；
- 不删除 `study_sessions`；
- 不清空 `room_rankings.totalSeconds`。

因此，用户退出不会影响之前积累的学习时间。

---

## 9. 权限与约束设计

1. 只有登录用户可以创建或加入房间。
2. 只有房间成员可以设置目标、计时和留言。
3. 房主可以管理房间基础信息。
4. 每个用户在同一房间同一时刻只能有一个 `studying` 状态的学习会话。
5. 同一用户不能重复收藏同一个房间。
6. 排行榜按房间隔离，不同房间之间的学习时间不混合。

---

## 10. 实验报告可体现的数据库操作

本项目可以展示以下数据库操作：

- 用户登录时的查询与插入；
- 创建房间时的多集合写入；
- 加入房间时的唯一性检查；
- 学习目标的插入与更新；
- 学习计时的开始、暂停与时长计算；
- 留言记录的插入与查询；
- 收藏房间的插入、删除和查询；
- 学习历史的按用户查询；
- 排行榜的按房间聚合与排序。

## 11. 项目开发阶段规划

### 第一阶段：基础框架

- 创建微信小程序项目；
- 配置云开发环境；
- 创建 Collections；
- 实现登录。

### 第二阶段：房间功能

- 创建房间；
- 加入房间；
- 查看房间信息和成员。

### 第三阶段：自习核心功能

- 设置学习目标；
- 开始学习；
- 暂停学习；
- 生成学习记录。

### 第四阶段：互动与统计功能

- 房间留言；
- 收藏房间；
- 学习历史；
- 房间排行榜。

### 第五阶段：界面优化与实验报告

- 优化页面样式；
- 补充测试数据；
- 编写需求分析、E-R 图、数据字典和范式分析；
- 完成实验报告。

## 12. 项目总结

本项目以“一起自习小房间”为主题，围绕用户、房间、成员、学习目标、学习会话、留言、收藏和排行榜等实体设计数据库结构。系统既能体现微信小程序的前端交互，又能体现云函数与云数据库之间的增删改查操作，符合数据库应用系统设计与实现的实验目标。
