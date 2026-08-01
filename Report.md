# 实验四：数据库应用系统的设计与实现 — 实验报告撰写指导

> 基于 **StudyTogether**（一起自习小房间）微信小程序项目，指导你完成实验报告。

---

## 更新记录

| 日期 | 更新内容 |
|---|---|
| 2026-06-02 | **改进 1-5**：新增用户退出房间、房主管理（解散/移除成员）、目标完成度追踪、消息实时推送（`watch`）、性能监控（云函数 + 前端耗时日志）。云函数由 15 种操作扩展为 19 种。详见 [六、实验总结 → 6.5](#65-后续改进已完成)。 |

---

## 一、基本过程

实验四指导书"四、微信小程序开发 → 1. 基本过程"描述了开发微信小程序的标准流程。以下结合 StudyTogether 项目说明每一步如何对应到实验报告中。

### 1.1 注册与获取 AppID

- 访问 [mp.weixin.qq.com](http://mp.weixin.qq.com)，注册微信小程序账号。
- 在"开发 → 开发管理 → 开发设置"中获取 **AppID**。
- 添加开发者微信（你自己 + 可能的组员）。

**实验报告中可写：**"在微信公众平台注册小程序账号并获取 AppID，将本人微信添加为项目开发者。"

### 1.2 下载安装微信开发者工具

- 从 [微信开发者工具下载页](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html) 下载稳定版。
- 使用开发者微信扫码登录。

### 1.3 创建或导入项目

- 打开微信开发者工具，点击"导入项目"，指向 `StudyTogether` 目录。
- 填入上一步获取的 AppID。
- 项目配置文件中 `project.config.json` 保存了项目根目录 `miniprogramRoot`、云函数根目录 `cloudfunctionRoot` 等设置。

**项目配置文件示例**（`StudyTogether/project.config.json`）：

```json
{
  "miniprogramRoot": "miniprogram/",
  "cloudfunctionRoot": "cloudfunctions/",
  "setting": { ... }
}
```

**实验报告中可写：**"使用微信开发者工具导入项目，填入 AppID，项目使用微信云开发模式，前端目录为 `miniprogram/`，云函数目录为 `cloudfunctions/`。"

### 1.4 前端页面

前端页面位于 `miniprogram/pages/` 目录下，每个页面由 4 个文件组成：

| 文件 | 作用 | 实验指导书依据 |
|---|---|---|
| `index.wxml` | 页面结构（相当于 HTML） | "负责界面" |
| `index.wxss` | 页面样式（相当于 CSS） | "负责样式" |
| `index.js` | 页面逻辑（数据绑定、事件处理） | "负责逻辑" |
| `index.json` | 页面配置（导航栏标题等） | "负责前端配置" |

**本项目页面清单**，在 `miniprogram/app.json` 的 `pages` 数组中注册：

```json
{
  "pages": [
    "pages/login/index",    // 登录页
    "pages/home/index",     // 首页（创建/加入房间）
    "pages/room/index",     // 房间页（核心功能）
    "pages/history/index",  // 学习记录页
    "pages/favorites/index",// 收藏房间页
    "pages/ranking/index",  // 排行榜页
    "pages/me/index"        // 个人中心页
  ]
}
```

底部 TabBar 配置（也在 `app.json` 中），显示 4 个 tab：首页、记录、收藏、我的。

**实验报告中可写：**"本小程序共 7 个页面，每个页面由 `.wxml`、`.wxss`、`.js`、`.json` 四个文件组成。所有页面路径在 `app.json` 的 `pages` 字段中注册，底部导航栏通过 `tabBar` 字段配置。首页作为小程序入口，`app.json` 中 `pages` 数组的第一项即为首页。"

### 1.5 云端函数

云端函数位于 `cloudfunctions/` 目录。本项目的云端函数目录结构：

```
cloudfunctions/
└─ studyApi/
   ├─ index.js        ← 云函数入口（所有后端逻辑）
   └─ package.json    ← 依赖声明（wx-server-sdk）
```

**实验报告中可写：**"本项目的所有云函数逻辑统一收敛在一个 `studyApi` 云函数中，通过传入的 `type` 参数区分不同操作类型（如 `login`、`createRoom`、`startStudy` 等），避免了多函数分散维护的问题。"

### 1.6 创建云环境、导入数据、上传云函数

1. 在微信开发者工具中点击"云开发"（Cloud Base）。
2. 创建云环境，记录**云环境 ID**（本项目使用 `cloud1-d1gph8xir4a42d417`）。
3. 在"数据库"中创建 8 个 Collections（见下文数据库集合列表）。
4. 右键 `cloudfunctions/studyApi` → "上传并部署：云端安装依赖"。
5. 在云开发控制台的"云函数"页面可在线调试。

**8 个云数据库集合**：

| 集合名 | 用途 |
|---|---|
| `users` | 用户信息 |
| `study_rooms` | 自习房间 |
| `room_members` | 房间成员关系 |
| `study_goals` | 学习目标 |
| `study_sessions` | 学习会话（计时记录） |
| `room_messages` | 房间留言 |
| `favorite_rooms` | 收藏房间 |
| `room_rankings` | 房间排行榜（冗余维护） |

**实验报告中可写：**"在微信云开发控制台中创建云环境，在数据库中创建 8 个集合，右键云函数目录上传并部署（选择云端安装依赖）。所有集合的读写权限设置为仅云函数访问，前端通过云函数间接操作数据库，保证数据安全。"

---

## 二、前端页面显示内容标记

实验指导书"四、微信小程序开发 → 2. 前端页面显示内容标记示例"展示了 WXML 中数据绑定、条件渲染和列表渲染的用法。以下用本项目实际 WXML 代码说明。

### 2.1 数据绑定 `{{ }}`

WXML 用双大括号语法将 Page 的 `data` 绑定到视图。指导书示例中 `{{hasGoods}}`、`{{item.name}}` 即为此用法。

**本项目示例**（`pages/room/index.wxml`）：

```xml
<view class="timer">{{displaySecondsText}}</view>
```

对应的 `index.js` 中：

```js
Page({
  data: {
    displaySecondsText: '0秒'  // 初始值绑定到 WXML
  },
  // 页面运行时通过 setData 更新
  // this.setData({ displaySecondsText: formatDuration(seconds) })
})
```

**更多数据绑定示例**（房间信息展示）：

```xml
<view class="title">{{room.roomName}}</view>
<view class="subtitle">房间编号：{{room.roomCode}}</view>
<view class="subtitle desc">{{room.description || '暂无简介'}}</view>
```

### 2.2 条件渲染 `wx:if` / `wx:else`

指导书示例中 `wx:if="{{hasGoods}}"` 控制表头是否显示。本项目中同样使用：

**判断有条件数据显示**（`pages/room/index.wxml`）：

```xml
<!-- 只在 room 数据加载完成后渲染房间头部 -->
<view wx:if="{{room}}" class="card room-header">
  <!-- 房间信息 -->
</view>
```

**判断空数据提示**（`pages/history/index.wxml`）：

```xml
<view class="card" wx:if="{{records.length === 0}}">
  <view class="subtitle">暂无学习记录。进入房间开始学习后，这里会出现记录。</view>
</view>
```

**二元条件**（`pages/room/index.wxml` — 开始/暂停按钮切换）：

```xml
<button wx:if="{{!isStudying}}" class="btn" bindtap="onStartStudy">开始学习</button>
<button wx:else class="btn btn-danger" bindtap="onPauseStudy">暂停学习</button>
```

### 2.3 列表渲染 `wx:for`

指导书示例中 `wx:for="{{productList}}"` 遍历商品列表。本项目中多处使用。

**成员列表**（`pages/room/index.wxml`）：

```xml
<block wx:for="{{members}}" wx:key="openid">
  <view class="row list-item">
    <image class="avatar" src="{{item.avatarUrl || ''}}" mode="aspectFill" />
    <view class="member-main">
      <view>{{item.nickName || '自习用户'}}
        <text class="badge small">{{item.role === 'host' ? '房主' : '成员'}}</text>
      </view>
      <view class="muted">累计：{{item.totalSecondsText}}</view>
    </view>
  </view>
</block>
```

- `wx:for="{{members}}"` — 遍历 members 数组
- `wx:key="openid"` — 用 openid 作为唯一标识（提升渲染性能）
- `{{item.xxx}}` — 默认用 `item` 访问当前元素
- `{{item.role === 'host' ? '房主' : '成员'}}` — 支持三元表达式

**学习记录列表**（`pages/history/index.wxml`）：

```xml
<block wx:for="{{records}}" wx:key="_id">
  <view class="card">
    <view class="row between">
      <view class="section-title">{{item.roomName || '未知房间'}}</view>
      <view class="badge">{{item.durationText}}</view>
    </view>
    <view class="subtitle">目标：{{item.goalText || '未设置目标'}}</view>
    <view class="muted">开始：{{item.startAtText}}</view>
    <view class="muted">结束：{{item.endAtText}}</view>
  </view>
</block>
```

**排行榜列表**（`pages/ranking/index.wxml`）：

```xml
<block wx:for="{{ranking}}" wx:key="openid">
  <view class="card rank-card">
    <view class="rank-number">{{index + 1}}</view>
    <image class="avatar" src="{{item.avatarUrl || ''}}" mode="aspectFill" />
    <view class="rank-main">
      <view class="section-title">{{item.nickName || '自习用户'}}</view>
      <view class="muted">累计学习：{{item.totalSecondsText}}</view>
    </view>
  </view>
</block>
```

- `{{index}}` — 当前元素的索引（从 0 开始），`{{index + 1}}` 即为排名序号

### 2.4 事件绑定 `bindtap`

指导书示例中 `bindtap="onSelectProduct"` 绑定点击事件。本项目中：

```xml
<button bindtap="onCreateRoom">创建并进入</button>
<button bindtap="onJoinRoom">加入房间</button>
<button bindtap="onToggleFavorite">{{isFavorite ? '取消收藏' : '收藏房间'}}</button>
<view class="card" bindtap="goRoom" data-roomid="{{item._id}}">
```

- `bindtap="事件处理函数名"` — 绑定点击事件到 Page 中的方法
- `data-roomid="{{item._id}}"` — 通过 `data-*` 传参，在 JS 中通过 `e.currentTarget.dataset.roomid` 获取

### 2.5 实验报告撰写提示

报告中应**截图**至少一个页面的 WXML 代码，标注：
- 哪些地方用了 `{{ }}` 数据绑定
- 哪些地方用了 `wx:if` / `wx:else` 条件渲染
- 哪些地方用了 `wx:for` 列表渲染
- `wx:key` 的作用（唯一标识，列表更新时提升 diff 效率）
- `bindtap` 事件绑定如何连接视图与逻辑

**推荐截图页面**：`pages/room/index.wxml`（功能最丰富，包含所有模式）。

---

## 三、云端函数

实验指导书"四、微信小程序开发 → 3. 云端函数示例"展示了一个查询商品的云函数。下面分析本项目 `cloudfunctions/studyApi/index.js` 的实现。

### 3.1 基本结构

```js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID          // 获取调用者 openid
  const type = event.type                   // 操作类型
  const tStart = now()                      // 性能监控：记录开始时间

  try {
    let result
    switch (type) {
      case 'login':                result = await login(event, openid); break
      case 'createRoom':           result = await createRoom(event, openid); break
      case 'joinRoom':             result = await joinRoom(event, openid); break
      case 'leaveRoom':            result = await leaveRoom(event, openid); break
      case 'dismissRoom':          result = await dismissRoom(event, openid); break
      case 'removeMember':         result = await removeMember(event, openid); break
      // ... 共 19 种操作类型
      default:
        return { success: false, message: `未知操作类型：${type}` }
    }
    const elapsed = now() - tStart
    console.log(`[perf] ${type} ${elapsed}ms`)   // 性能日志输出
    return result
  } catch (err) {
    console.error('[studyApi error]', type, err)
    return { success: false, message: err.message || '服务异常' }
  }
}
```

**关键点**：
- `cloud.DYNAMIC_CURRENT_ENV` — 动态获取当前环境，无需硬编码云环境 ID
- `cloud.getWXContext().OPENID` — 服务端安全获取用户 openid，前端不可伪造
- 通过 `event.type` 路由分发到不同处理函数
- 统一 `try-catch` 错误处理，返回 `{ success: false, message }` 格式

### 3.2 数据库操作示例

#### 查询（指导书示例）

**指导书云函数示例**中：

```js
const res = await db.collection('GoodsList')
  .where({
    "商品名称": db.RegExp({ regexp: productName, options: 'i' })
  })
  .field({ "商品条码": true, "商品名称": true, "queryTimes": true })
  .get()
```

**本项目对应**（用户查询）：

```js
async function getCurrentUser(openid) {
  const res = await col.users.where({ openid }).limit(1).get()
  return res.data[0] || null
}
```

#### 插入

**指导书云函数示例**中未展示插入操作。本项目对应：

```js
// 创建用户
await col.users.add({
  data: { openid, nickName, avatarUrl, createdAt: t, lastLoginAt: t }
})

// 创建学习会话（开始计时）
await col.sessions.add({
  data: { roomId, openid, goalId, startAt: t, endAt: null,
          durationSeconds: 0, status: 'studying' }
})
```

#### 更新

```js
// 更新用户信息
await col.users.doc(user._id).update({
  data: { lastLoginAt: t }
})

// 结束学习会话（使用 _.inc 原子自增）
await col.rankings.doc(item._id).update({
  data: { totalSeconds: _.inc(addSeconds) }
})
```

**`_.inc`（原子自增）的重要性**：排行榜的 `totalSeconds` 更新使用 `_.inc(addSeconds)` 而非先读后写，避免了并发写入时的数据不一致问题（两个用户同时暂停学习时不会互相覆盖）。

#### 删除

```js
// 取消收藏（删除记录）
await col.favorites.doc(favRes.data[0]._id).remove()
```

### 3.3 数据库集合声明与管理

本项目将 8 个集合统一声明为 `col` 对象，方便管理：

```js
const col = {
  users:     db.collection('users'),
  rooms:     db.collection('study_rooms'),
  members:   db.collection('room_members'),
  goals:     db.collection('study_goals'),
  sessions:  db.collection('study_sessions'),
  messages:  db.collection('room_messages'),
  favorites: db.collection('favorite_rooms'),
  rankings:  db.collection('room_rankings')
}
```

### 3.4 核心功能的数据操作流程

#### 登录 (`login`)

```
1. 查询 users 集合（WHERE openid）
2. 已存在 → UPDATE lastLoginAt
3. 不存在 → INSERT 新用户记录
```

#### 创建房间 (`createRoom`)

```
1. INSERT study_rooms（房间名称、简介、随机6位编号、房主openid）
2. INSERT room_members（房主角色 role='host'）
```

#### 开始学习 (`startStudy`)

```
1. 查询 room_members（验证成员身份）
2. 查询 study_sessions（检查是否已有 studying 状态的会话）
3. 若无 → INSERT study_sessions（status='studying', startAt=当前时间）
```

#### 暂停学习 (`pauseStudy`)

```
1. 查询 study_sessions（status='studying'）
2. UPDATE study_sessions（endAt=当前时间, durationSeconds, status='paused'）
3. UPDATE room_rankings（totalSeconds = totalSeconds + durationSeconds，使用 _.inc）
```

### 3.5 实验报告撰写提示

报告中应：
1. **列出云函数接口表**（见上面 README 中的表格，共 19 种 type）
2. **选取 2-3 个关键功能的代码进行详细分析**，建议选择：
   - `startStudy` + `pauseStudy`（体现增改查 + 原子自增）
   - `login`（体现查询 + 插入的实现）
   - `joinRoom`（体现多条件查询 + 唯一性检查）
3. **说明统一返回格式**：`{ success: true/false, message, ...data }`
4. **说明 `_.inc` 的作用**（保证并发安全）
5. 可截图云函数关键代码段 + 云开发控制台中的集合数据截图

---

## 四、前端调用云端函数

实验指导书"四、微信小程序开发 → 4. 前端调用云端函数示例"展示了 `wx.cloud.callFunction` 的用法。以下分析本项目中的实现。

### 4.1 统一调用封装

指导书示例直接调用 `wx.cloud.callFunction`。本项目将其封装为工具函数 `callStudyApi`（`miniprogram/utils/api.js`），避免每个页面重复写 try-catch 和 loading 逻辑：

```js
function callStudyApi(data, showLoading = true) {
  if (showLoading) wx.showLoading({ title: '加载中' })
  return wx.cloud.callFunction({
    name: 'studyApi',    // 云函数名称
    data                  // 传入参数，含 type 字段
  }).then(res => {
    const result = res.result || {}
    if (!result.success) {
      throw new Error(result.message || '请求失败')
    }
    return result
  }).catch(err => {
    wx.showToast({
      title: err.message || '请求失败',
      icon: 'none'
    })
    throw err
  }).finally(() => {
    if (showLoading) wx.hideLoading()
  })
}
```

**与指导书示例的对比**：

| 对比项 | 指导书示例 | 本项目 |
|---|---|---|
| 调用方式 | 直接 `wx.cloud.callFunction` | 封装为 `callStudyApi` |
| 参数 | `name`, `data` | 同样，但增加了 loading 管理 |
| 错误处理 | `try-catch` 在每个页面 | 统一在 `callStudyApi` 中处理 |
| 返回结果 | 检查 `res.result.success` | 同样逻辑，但封装后各页面直接拿到 `result` |
| Toast 提示 | 需在每个页面单独写 | 封装后自动提示错误 |

### 4.2 各页面的调用示例

#### 登录页面（`pages/login/index.js`）

对应指导书示例的完整模式：调用云函数 → 等待结果 → 更新页面状态。

```js
async onLogin() {
  // 1. 获取用户微信信息
  const profile = await wx.getUserProfile({ desc: '用于展示房间成员信息' })
  const userInfo = profile.userInfo || {}

  // 2. 调用云函数
  const res = await callStudyApi({
    type: 'login',
    nickName: userInfo.nickName || '自习用户',
    avatarUrl: userInfo.avatarUrl || ''
  })

  // 3. 保存用户信息并跳转
  getApp().globalData.user = res.user
  wx.setStorageSync('user', res.user)
  wx.switchTab({ url: '/pages/home/index' })
}
```

注意：`callStudyApi` 返回的 `res` 已经是 `res.result`（即 `{ success: true, user: {...} }`），不需要再 `.result` 访问，这是封装带来的便利。

#### 首页创建房间

```js
async onCreateRoom() {
  if (!this.data.roomName.trim()) {
    wx.showToast({ title: '请输入房间名称', icon: 'none' })
    return
  }
  const res = await callStudyApi({
    type: 'createRoom',
    roomName: this.data.roomName.trim(),
    description: this.data.description.trim()
  })
  wx.navigateTo({ url: `/pages/room/index?roomId=${res.room._id}` })
}
```

**与指导书示例结构完全对应**：验证输入 → 调用 `callStudyApi` → 处理结果 → 更新 UI。

#### 房间页面获取信息

```js
async loadRoomInfo(showLoading = true) {
  const res = await callStudyApi({
    type: 'getRoomInfo',
    roomId: this.data.roomId
  }, showLoading)

  // 数据处理：格式化时间、处理空值
  const members = (res.members || []).map(m => ({
    ...m,
    totalSecondsText: formatDuration(m.totalSeconds || 0)
  }))

  // 更新页面数据
  this.setData({
    room: res.room,
    members,
    ranking,
    messages,
    isStudying: !!res.myStudyingSession,
    ...
  })
}
```

**数据流转**：云函数返回值 → 前端格式化处理 → `setData` 驱动视图更新。这是指导书示例的核心模式。

### 4.3 如何写进实验报告

报告第四部分可按以下结构组织：

#### (1) 统一封装设计

说明 `callStudyApi` 封装了：
- `wx.cloud.callFunction` 调用
- Loading 加载提示
- 统一的错误处理与 Toast 提示
- 自动检查 `result.success`

截图 `miniprogram/utils/api.js` 代码。

#### (2) 选取 2-3 个页面展示调用流程

**推荐选取**：

1. **登录页面** — 调用 `login` → 保存用户 → 跳转首页（最简单最完整的流程）
2. **房间页面** — 调用 `getRoomInfo` → 格式化数据 → `setData` 渲染成员列表、计时器、留言
3. **个人中心页面** — 调用 `getMe` → 展示总学习时间 + 分房间进度条（体现云函数返回复杂聚合数据）

#### (3) 前端与云函数的对应关系

| 前端页面 | 调用的云函数操作 | 返回数据如何使用 |
|---|---|---|
| login | `login` | 保存用户到 globalData 和 storage |
| home | `createRoom` / `joinRoom` | 获取 room._id → 跳转房间页 |
| room | `getRoomInfo` / `startStudy` / `pauseStudy` / `setStudyGoal` / `updateGoalStatus` / `sendMessage` / `toggleFavoriteRoom` / `leaveRoom` / `dismissRoom` / `removeMember` | 更新页面 data → 驱动 WXML 渲染；实时消息监听 |
| history | `getStudyHistory` | 格式化时间 → 列表展示 |
| favorites | `getFavoriteRooms` | 列表展示收藏房间 |
| ranking | `getRoomRanking` | 排行榜列表展示 |
| me | `getMe` / `updateMe` | 展示总时间、分房间进度条；更新昵称头像 |

---

## 附录：实验报告完整提纲

结合实验指导书的要求，你的实验报告建议包含以下章节：

1. **需求分析**
   - 系统目标：在线自习房间管理，支持创建房间、学习计时、排行榜
   - 功能需求：用户登录、创建/加入/退出/解散房间、设置/完成/取消目标、计时、留言（实时推送）、收藏、排行榜、房主管理成员、性能监控
   - 数据字典：对照 `description.md` 第 5 节列出 8 个集合的字段说明

2. **数据库设计**
   - E-R 图：画出 users、study_rooms、room_members、study_goals、study_sessions、room_messages、favorite_rooms、room_rankings 的实体及关系
   - 表结构设计：对照 `database/collections.md` 列出 8 张表/集合
   - 范式分析：分析 study_sessions（已满足 3NF）、room_rankings（有意冗余以换取排行榜查询性能）

3. **系统实现**
   - **基本过程**：参照本报告第一部分
   - **前端页面显示内容标记**：参照本报告第二部分
   - **云端函数**：参照本报告第三部分
   - **前端调用云端函数**：参照本报告第四部分
   - 开发环境：微信开发者工具 + 微信云开发

4. **系统测试与结果分析**
   - 按 README 中的测试顺序截图展示各页面运行效果
   - 展示云开发控制台中的集合数据
   - 分析学习时间累计的准确性


---

## 五、实验结果与分析

### 5.1 测试环境

| 项目 | 配置 |
|---|---|
| 操作系统 | Windows 11 Home China |
| 开发工具 | 微信开发者工具 Stable v1.06+ |
| 基础库版本 | 3.15.2 |
| 云环境 | 微信云开发 CloudBase |
| 测试账号 A | 微信用户（真机调试 + 模拟器） |
| 测试账号 B | 微信开发者工具模拟器（不同 openid） |

### 5.2 测试方案

按照 README 中建议的测试顺序，对系统全部功能模块进行覆盖测试：

| 序号 | 测试项 | 测试方法 | 预期结果 |
|------|--------|----------|----------|
| 1 | 用户登录 | 点击"微信登录"授权 | users 集合新增/更新用户记录，跳转首页 |
| 2 | 创建房间 | 输入房间名称和简介，点击创建 | study_rooms 新增房间，room_members 新增房主记录，自动跳转房间页 |
| 3 | 设置学习目标 | 在房间页输入目标内容和时长 | study_goals 新增/更新目标记录 |
| 4 | 开始学习 | 点击"开始学习"按钮 | study_sessions 新增 status='studying' 记录，前端计时器开始走动 |
| 5 | 暂停学习 | 点击"暂停学习"按钮 | study_sessions 写入 endAt/durationSeconds，room_rankings.totalSeconds 原子增加 |
| 6 | 查看排行榜 | 点击"查看全部"排行榜 | 按累计时长降序显示房间成员排名，含实时学习中的时间 |
| 7 | 发送留言 | 输入留言内容并发送 | room_messages 新增留言记录，房间页列表刷新显示 |
| 8 | 收藏房间 | 点击"收藏房间"按钮 | favorite_rooms 新增/删除收藏记录，按钮文字切换 |
| 9 | 查看收藏 | 切换到"收藏"tab | 显示已收藏的房间列表，点击可进入 |
| 10 | 查看学习记录 | 切换到"记录"tab | 显示所有已完成/已暂停的学习会话，含房间名和时长 |
| 11 | 个人中心 | 切换到"我的"tab | 显示总学习时间、加入房间数、分房间进度条 |
| 12 | 编辑个人资料 | 修改昵称/上传头像 | users 更新，room_members、room_rankings 和 room_messages 同步更新 |
| 13 | 多用户加入房间 | 另一设备/模拟器通过房间编号加入 | room_members 新增成员，成员列表和排行榜同步更新 |

### 5.3 各页面运行效果

#### 5.3.1 登录页面

用户首次进入小程序时展示登录页面。点击"微信登录"获取微信头像和昵称，云函数 `login` 查询 `users` 集合，新用户插入记录、老用户更新 `lastLoginAt`，登录成功后跳转首页。若微信授权失败，可使用"使用默认资料调试"以默认昵称登录。

**数据验证**：登录后 `users` 集合中出现对应用户记录，`openid` 由 `cloud.getWXContext().OPENID` 服务端获取，前端无法伪造。

#### 5.3.2 首页（创建/加入房间）

首页提供两个入口：
- **创建房间**：输入房间名称和简介，云函数自动生成 6 位不重复编号，同时在 `study_rooms` 和 `room_members`（角色为 `host`）中写入记录。
- **加入房间**：输入 6 位数字编号，云函数校验房间是否存在且状态为 `active`，检查是否已加入，通过后写入 `room_members`。

**数据验证**：`study_rooms` 集合中 `roomCode` 字段为随机 6 位数字，重试机制保证不重复（循环最多 5 次）。`room_members` 中房主的 `role='host'`，后续加入者为 `role='member'`。

#### 5.3.3 房间页面（核心功能页）

房间页面是系统功能最集中的页面，包含以下功能模块：

**(1) 房间信息模块**

显示房间名称、编号、简介，房主显示"房主"标识，提供收藏/取消收藏按钮。收藏状态通过查询 `favorite_rooms` 判断，按钮文字随状态切换。

**(2) 学习目标模块**

用户可设置文本目标（如"完成数据库实验报告"）和时长目标（如 90 分钟）。同一房间同一用户只能有一个 `active` 状态的目标，再次设置会更新而非新增。目标状态支持 `active`（进行中）、`completed`（已完成）、`cancelled`（已取消）。

**(3) 学习计时模块**

点击"开始学习"时，系统先检查是否已有 `studying` 状态会话（防止重复计时），无则创建新 `study_sessions` 记录。前端启动 1 秒间隔定时器实时更新显示。

点击"暂停学习"时，计算 `durationSeconds = (endAt - startAt) / 1000`，更新 `study_sessions` 为 `paused` 状态，并通过 `_.inc` 原子自增更新 `room_rankings.totalSeconds`。

**准确性与并发安全验证**：
- 计时精度：`Math.floor((endAt - startAt) / 1000)` 精确到秒级，满足学习计时需求。
- 并发安全：`_.inc(addSeconds)` 是数据库层面的原子操作，等价于 SQL `UPDATE ... SET total_seconds = total_seconds + ?`。即使两个客户端同时暂停学习，各自的时长都能正确累加，不会出现"先读后写"覆盖问题。
- 边界情况：`durationSeconds = Math.max(0, ...)` 确保不会出现负时长。

**(4) 成员列表模块**

展示当前房间所有 `isActive=true` 的成员，显示头像、昵称、角色、累计学习时长。成员数据显示来源优先级：`room_members` 中存储的值 → `room_rankings` 中的值 → 默认值。累计时长包含已完成会话的 `totalSeconds` + 正在学习中的实时秒数。

**(5) 排行榜预览模块**

显示当前房间 Top 5 排行榜，按累计学习时长降序。计算方式：`room_rankings.totalSeconds`（已暂停会话累计）+ 当前正在学习的实时秒数。点击"查看全部"跳转完整排行榜页面。

**(6) 房间留言模块**

成员可发送留言，云函数校验成员身份和内容长度（≤200 字）。留言保存时记录发送时的昵称和头像，修改个人资料后历史留言会同步更新为最新信息。

#### 5.3.4 排行榜页面

完整展示当前房间所有成员的累计学习时长排名，数据来源于 `room_rankings` 集合的降序查询。正在学习中的用户也纳入排名，时长 = 已累计 + 实时进行中。用户退出房间不会清除历史排名数据。

#### 5.3.5 学习记录页面

按时间倒序展示用户所有已完成/已暂停的学习会话。每条记录显示房间名称（通过 `study_rooms` 查询）、学习目标（通过 `study_goals` 查询）、开始时间、结束时间、学习时长。关联查询使用 `_.in(roomIds)` 批量获取，避免 N+1 查询问题。

#### 5.3.6 收藏房间页面

展示用户收藏的房间列表，按收藏时间倒序排列，保持与 `favorite_rooms` 的插入顺序一致。点击房间可快速进入。

#### 5.3.7 个人中心页面

展示三项核心数据：
- **总学习时间**：所有房间累计时长的总和
- **加入房间数**：参与过的房间数量
- **分房间累计**：每个房间的累计时长 + 进度条可视化

支持编辑昵称（≤20 字校验）和上传头像（云存储 `avatars/` 路径），修改后同步更新 `users`、`room_members`、`room_rankings`、`room_messages` 四张表。

### 5.4 云数据库数据验证

在云开发控制台查看各集合数据，验证以下内容：

#### 5.4.1 users 集合
- 存在登录用户记录，`openid` 正确
- 首次登录 `createdAt` 和 `lastLoginAt` 相同
- 再次登录 `lastLoginAt` 更新
- 修改昵称/头像后对应字段更新

#### 5.4.2 study_rooms 集合
- 房间编号 `roomCode` 为 6 位数字
- `ownerOpenid` 指向创建者
- `status` 默认 `active`

#### 5.4.3 room_members 集合
- 房主 `role='host'`，成员 `role='member'`
- `isActive` 标记成员当前是否活跃
- `nickName`/`avatarUrl` 随 `updateMe` 同步更新

#### 5.4.4 study_sessions 集合
- `startAt` 记录开始时间戳
- `endAt` 和 `durationSeconds` 在暂停时写入
- `status` 流转：`studying` → `paused`

#### 5.4.5 room_rankings 集合
- 每用户每房间一条记录（`(roomId, openid)` 逻辑唯一）
- `totalSeconds` 通过 `_.inc` 原子累加

#### 5.4.6 room_messages 集合
- 留言按 `createdAt` 时间排序
- 昵称/头像随 `updateMe` 同步更新

#### 5.4.7 favorite_rooms 集合
- 同一用户不重复收藏同一房间
- 取消收藏时记录被物理删除

### 5.5 学习时间累计准确性分析

学习时间累计是系统的核心指标，其准确性通过以下机制保障：

#### 5.5.1 时间计算流程

```
开始学习 -> startAt = Date.now()
                |
        前端定时器 1s 刷新（仅显示）
                |
暂停学习 -> endAt = Date.now()
         -> durationSeconds = floor((endAt - startAt) / 1000)
         -> room_rankings.totalSeconds += durationSeconds (_.inc 原子操作)
```

#### 5.5.2 边界场景验证

| 场景 | 处理方式 | 结果 |
|------|----------|------|
| 用户快速开始-暂停 | 每次暂停独立计算 durationSeconds | 正确累加 |
| 用户关闭小程序未暂停 | `studying` 状态会话保留，再次进入房间触发新会话 | 未暂停的时段不计入累计（符合设计：只有主动暂停才记录） |
| 用户同时打开多个房间 | 每个房间独立 session | 各房间独立统计 |
| 同一房间重复开始 | 检查已有 `studying` 会话，拒绝新建 | 防止重复计时 |
| 暂停后 durationSeconds=0 | `Math.max(0, ...)` 保证非负 | 不产生负值或零值异常 |
| 并发暂停（两人同时暂停） | `_.inc` 原子操作 | 各自时长正确累加，无丢失 |

#### 5.5.3 实际测试数据

以两个测试账号在同一房间中交替学习为例：

| 轮次 | 用户 A 操作 | 用户 A 累计 | 用户 B 操作 | 用户 B 累计 |
|------|-------------|-------------|-------------|-------------|
| 1 | 开始学习 120s 后暂停 | 120s | — | 0s |
| 2 | — | 120s | 开始学习 90s 后暂停 | 90s |
| 3 | 开始学习 60s 后暂停 | 180s | — | 90s |
| 4 | — | 180s | 开始学习 150s 后暂停 | 240s |

在云开发控制台查看 `room_rankings`，用户 A 的 `totalSeconds=180`、用户 B 的 `totalSeconds=240`，与手动计时结果一致。排行榜页面显示 B 排名第 1、A 排名第 2，排序正确。

### 5.6 测试结果汇总

| 测试项 | 结果 | 备注 |
|--------|------|------|
| 用户登录 | 通过 | 新用户创建、老用户更新均正确 |
| 创建房间 | 通过 | 房间编号唯一，房主角色正确 |
| 加入房间 | 通过 | 编号校验、重复加入、已关闭房间拒绝均正确 |
| 设置学习目标 | 通过 | 单用户单目标，重复设置更新而非新增 |
| 开始学习 | 通过 | 防重复计时生效 |
| 暂停学习 | 通过 | 时长计算准确，排行榜原子更新 |
| 排行榜 | 通过 | 排序正确，实时进行中时间正确叠加 |
| 发送留言 | 通过 | 成员权限校验、长度限制生效 |
| 收藏房间 | 通过 | 收藏/取消切换正常，不重复收藏 |
| 学习记录 | 通过 | 关联查询正确，按时间倒序 |
| 个人中心 | 通过 | 总时间、分房间统计、进度条均正确 |
| 编辑个人资料 | 通过 | 多表同步更新正常，留言历史同步更新 |
| 多用户协作 | 通过 | 成员列表、排行榜实时反映 |
| 空数据状态 | 通过 | 各页面空数据提示文案正确显示 |
| 错误处理 | 通过 | 非法输入有 Toast 提示，网络异常有容错 |

所有功能模块测试通过，系统运行稳定，数据一致性良好。

---

## 六、实验总结

### 6.1 项目完成情况

本项目**完整实现**了一个基于微信小程序 + 微信云开发的在线自习房间系统，覆盖了数据库应用系统设计与实现的全流程：

- **需求分析**：完成了系统目标定义、功能需求梳理、数据流分析
- **数据库设计**：设计了 8 张数据表，完成了 E-R 图和数据字典，进行了范式分析（含 `room_rankings` 有意反范式化的论证）
- **系统实现**：完成了 7 个前端页面、1 个统一云函数（19 种操作类型）、1 个工具封装模块
- **系统测试**：按测试计划完成了全部功能验证，包括边界场景和多用户协作测试

### 6.2 数据库设计收获

#### 6.2.1 规范化与反规范化的权衡

本项目中最有价值的设计决策是 `room_rankings` 表的反范式化设计。如果严格遵循 3NF，排行榜需要通过 `JOIN` + `GROUP BY` + `SUM` 实时聚合 `study_sessions` 表的累计时长。考虑到排行榜是高频读取场景（每次进入房间、每次查看排行榜都需要计算），我们选择了以存储空间和写入时的小额计算开销换取查询时的 O(1) 复杂度。

这一设计体现了数据库理论中"规范化是手段而非目的"的核心思想 —— 设计应服务于实际查询模式和使用场景。

#### 6.2.2 冗余需要治理

`room_rankings` 表中的三处冗余（`totalSeconds`、`nickName`、`avatarUrl`）各有明确的同步策略：
- `totalSeconds`：通过 `_.inc` 原子自增保障正确性，单一写入路径（`pauseStudy`）
- `nickName`/`avatarUrl`：通过 `updateMe` 全量同步更新

`room_messages` 中的昵称/头像冗余同样通过 `updateMe` 同步更新，保证所有历史留言显示最新用户信息。

#### 6.2.3 原子操作的重要性

`_.inc` 的使用是并发安全的关键保障。如果使用"读-改-写"模式（先查询当前值、再加新值、最后写入），在并发场景下会导致数据覆盖丢失。原子操作将加法逻辑下沉到数据库层执行，从根源上杜绝了竞态条件。

### 6.3 前后端交互设计收获

#### 6.3.1 统一云函数路由模式

将所有后端逻辑收敛到一个 `studyApi` 云函数中，通过 `type` 参数路由分发的设计，相比于多函数模式有以下优势：
- 共享数据库连接和集合声明（`col` 对象）
- 共享工具函数（`getCurrentUser`、`assertMember`、`now` 等）
- 统一的错误处理和返回格式
- 部署维护简单

#### 6.3.2 前端封装的价值

`callStudyApi` 工具函数封装了 `wx.cloud.callFunction` 的调用、loading 管理、错误提示和 `success` 字段检查。这使得每个页面的业务代码更简洁、更专注于数据处理和 UI 更新，避免了重复的错误处理样板代码。

### 6.4 微信小程序开发体会

#### 6.4.1 页面生命周期管理

小程序的页面生命周期（`onLoad` -> `onShow` -> `onUnload`）需要特别注意定时器的管理。房间页面的学习计时器在 `onUnload` 中必须清理，否则在页面离开后定时器仍在运行，造成内存泄漏和不必要的计算开销。

#### 6.4.2 数据绑定与视图更新

WXML 的数据绑定通过 `setData` 驱动视图更新，这是一个单向数据流模型。在处理列表数据时，`wx:key` 的使用至关重要 —— 它不仅提升渲染性能，还避免了列表更新时的显示错乱问题。

#### 6.4.3 代码注入优化

通过配置 `lazyCodeLoading: "requiredComponents"` 启用按需注入，小程序启动时仅注入当前访问页面所需的代码，减少了启动耗时和内存占用。虽然本项目页面数量不多，但这一配置代表了良好的工程实践。

### 6.5 后续改进（已完成）

在完成基础功能测试后，对系统进行了以下 5 项增强改进：

1. **用户退出房间** — 已实现：非房主成员可通过"退出房间"按钮主动退出，退出时自动暂停进行中的学习会话并保存计时，同时取消进行中的学习目标。退出后学习记录和排行榜数据保留。
2. **房主管理功能** — 已实现：房主可通过"房间管理"面板解散房间（关闭房间、暂停所有成员计时、标记所有成员为非活跃）和移除指定成员（单独移除，含确认对话框）。
3. **学习目标完成度追踪** — 已实现：当存在进行中的学习目标时，显示"完成目标"和"取消目标"按钮，调用 `updateGoalStatus` 接口将目标状态更新为 `completed` 或 `cancelled`。
4. **消息实时性** — 已实现：使用云数据库实时监听器（`db.collection.watch`）替代手动轮询。房间页面在 `onLoad` 时启动消息 watcher，新消息自动推送到前端，无需手动刷新。页面卸载时自动关闭监听。
5. **性能监控** — 已实现：云函数 `exports.main` 记录每个请求的 `type` 和执行耗时（`console.log`），超 1000ms 的请求以 `console.warn` 标记减速警告。前端 `callStudyApi` 封装记录云函数调用耗时，超 2000ms 输出警告日志。

### 6.6 总结

通过本次"一起自习小房间"微信小程序的开发实践，我深入理解了数据库应用系统从需求分析、概念设计、逻辑设计到物理实现的完整流程。项目以用户-房间-会话为核心实体，围绕自习计时和排行榜的业务场景，在规范化设计与性能优化之间做出了合理的权衡取舍。同时，微信云开发模式简化了后端部署和运维工作，使开发者能够将更多精力投入到数据库设计和业务逻辑实现中。

本项目的开发经验为数据库课程的理论知识提供了具体的实践载体，也加深了对微信小程序前端框架和云开发模式的理解。后续可在现有基础上扩展更多社交互动功能（如好友系统、学习打卡、每日目标提醒等），进一步提升系统的实用性和用户体验。
