# StudyTogether：一起自习小房间微信小程序

StudyTogether 是一个基于 **微信小程序 + 微信云开发 + 云数据库 Collections** 的在线自习房间系统。项目围绕“用户—自习房间—房间成员—学习目标—学习会话—留言—收藏—排行榜”等实体展开，重点展示数据库应用系统的需求分析、数据库设计、增删改查以及前后端交互。

## 1. 实现功能

本项目已实现以下基础功能：

1. 用户登录：获取用户昵称、头像，并在云数据库 `users` 中创建/更新用户信息。
2. 创建自习房间：创建者自动成为房主，系统生成 6 位房间编号。
3. 加入自习房间：用户通过房间编号加入房间。
4. 查看房间成员：展示成员头像、昵称、角色和累计学习时长。
5. 设置学习目标：用户可在房间中设置文本目标和目标学习时长。
6. 开始/暂停学习计时：使用 `study_sessions` 记录每一次学习会话。
7. 房间留言：房间成员可以留言交流。
8. 学习记录：用户可查看自己的学习历史记录。
9. 收藏常用房间：用户可收藏/取消收藏房间，并从收藏页快速进入。
10. 学习排行榜：每个房间拥有独立排行榜，按累计学习时间降序排列。
11. 个人中心（"我的"）：展示总学习时间、分房间累计时长，支持编辑昵称和上传头像。

## 2. 技术路线

```text
微信开发者工具（Windows 宿主机）
  ↓
微信小程序前端 miniprogram
  ↓ wx.cloud.callFunction
云函数 studyApi
  ↓
微信云数据库 Collections
```

## 3. 项目目录

```text
StudyTogether/
├─ README.md
├─ description.md
├─ project.config.json
├─ sitemap.json
├─ miniprogram/
│  ├─ app.js
│  ├─ app.json
│  ├─ app.wxss
│  ├─ utils/
│  │  ├─ api.js
│  │  └─ format.js
│  └─ pages/
│     ├─ login/
│     ├─ home/
│     ├─ room/
│     ├─ history/
│     ├─ favorites/
│     ├─ ranking/
│     └─ me/
├─ cloudfunctions/
│  └─ studyApi/
│     ├─ index.js
│     └─ package.json
└─ database/
   ├─ collections.md
   └─ seed_rooms.json
```

## 4. 云数据库 Collections

请在微信开发者工具的 **云开发 / CloudBase → 数据库** 中创建以下集合：

```text
users
study_rooms
room_members
study_goals
study_sessions
room_messages
favorite_rooms
room_rankings
```

建议数据库权限设置为：

```text
所有集合均通过云函数读写；前端不直接读写数据库。
```

如果开发阶段需要临时调试，也可以先使用较宽松权限；完成后建议改为仅云函数访问。

## 5. 云函数部署

1. 打开微信开发者工具，导入本项目。
2. 在 `miniprogram/app.js` 中替换云环境 ID：

```js
wx.cloud.init({
  env: '请替换为你的云环境ID',
  traceUser: true
})
```

3. 右键 `cloudfunctions/studyApi`，选择：

```text
上传并部署：云端安装依赖
```

4. 部署成功后，即可在小程序前端调用 `studyApi` 云函数。

## 6. 使用流程

### 6.1 首次登录

进入小程序后点击“微信登录”，授权昵称和头像，系统会调用：

```js
studyApi({ type: 'login' })
```

云函数会获取 `openid`，并写入 `users` 集合。

### 6.2 创建房间

在首页输入房间名称和简介，点击“创建房间”。系统会：

1. 创建 `study_rooms` 记录；
2. 创建 `room_members` 记录，角色为 `host`；
3. 创建者进入房间页面。

### 6.3 加入房间

输入 6 位房间编号，点击“加入房间”。系统会检查房间是否存在且处于 `active` 状态，然后插入或更新 `room_members`。

### 6.4 设置目标与计时

进入房间后，可以设置学习目标，并点击“开始学习”。系统会创建一条 `study_sessions` 记录：

```json
{
  "roomId": "房间ID",
  "openid": "用户openid",
  "startAt": 1710000000000,
  "status": "studying"
}
```

点击“暂停学习”后，系统会写入 `endAt`、`durationSeconds`，并更新 `room_rankings.totalSeconds`。

### 6.5 排行榜

排行榜按房间隔离，计算方式为：

```text
用户在当前房间中的累计学习时长 = room_rankings.totalSeconds + 正在学习中的临时秒数
```

用户退出或关闭小程序不会清除之前的累计学习时间。

## 7. 云函数接口

所有后端操作统一由 `studyApi` 云函数处理，通过 `type` 区分不同操作。

| type | 功能 |
|---|---|
| login | 用户登录 |
| getMe | 获取个人中心数据（总学习时间、分房间累计） |
| updateMe | 更新个人资料（昵称、头像） |
| createRoom | 创建房间 |
| joinRoom | 加入房间 |
| getRoomInfo | 获取房间信息、成员、目标、留言、排行榜 |
| setStudyGoal | 设置学习目标 |
| startStudy | 开始学习计时 |
| pauseStudy | 暂停学习计时 |
| sendMessage | 发送留言 |
| getStudyHistory | 获取学习记录 |
| toggleFavoriteRoom | 收藏/取消收藏房间 |
| getFavoriteRooms | 获取收藏房间 |
| getRoomRanking | 获取房间排行榜 |

## 8. 页面说明

### login

用户登录页面。调用微信用户信息接口和 `studyApi.login`。

### home

首页。支持创建房间、输入房间编号加入房间、跳转收藏和历史页面。

### room

房间主页面。展示房间信息、成员、学习目标、计时器、留言、排行榜入口、收藏按钮。

### history

学习记录页面。展示当前用户每次学习会话。

### favorites

收藏房间页面。展示用户收藏的常用房间。

### ranking

房间排行榜页面。展示当前房间成员累计学习时长排名。

### me

个人中心页面（"我的" tab）。展示总学习时间、加入房间数、分房间累计时长进度条，支持编辑昵称和上传头像。

### 底部 TabBar

4 个 tab：首页、记录、收藏、我的。通过 `app.json` 的 `tabBar` 配置实现页面切换。

## 9. 测试建议

建议按以下顺序测试：

1. 登录。
2. 创建房间。
3. 设置学习目标。
4. 开始学习。
5. 暂停学习。
6. 查看排行榜。
7. 发送留言。
8. 收藏房间。
9. 查看收藏房间。
10. 查看学习记录。
11. 进入"我的"页面，验证总学习时间和分房间累计正确。
12. 编辑昵称和头像，验证修改后房间成员列表同步更新。
13. 用另一个微信开发者工具或真机加入房间，验证成员列表和排行榜。

## 10. 实验报告可写内容

本项目可以支撑实验报告中的以下部分：

- 需求分析；
- 数据流分析；
- E-R 图；
- 数据字典；
- Collections / 表结构设计；
- 范式分析；
- 云函数接口设计；
- 前端页面设计；
- 数据库增删改查过程；
- 学习时间累计与排行榜实现；
- 系统测试与结果分析。

## 11. 注意事项

1. 请务必将 `miniprogram/app.js` 中的云环境 ID 替换成自己的环境 ID。
2. 请先创建所有集合后再测试功能。
3. 云函数部署时选择“云端安装依赖”。
4. 本项目不依赖本地 MySQL，关闭电脑后云数据库数据仍保留。
5. 开发阶段如果 `wx.getUserProfile` 表现异常，可临时使用默认昵称和头像调试。

## 12. 版本说明

当前版本为课程实验基础完整版本，重点实现数据库系统功能闭环。后续可扩展：

- 房主解散房间；
- 成员退出房间；
- 每日/每周排行榜；
- 学习目标完成状态；
- 自习房间公开列表；
- 消息提醒；
- 管理员审核房间。
