# 云数据库 Collections 说明

请在云开发数据库中创建以下集合：

## users

用户信息。

```json
{
  "openid": "用户唯一标识",
  "nickName": "用户昵称",
  "avatarUrl": "头像地址",
  "createdAt": 1710000000000,
  "lastLoginAt": 1710000000000
}
```

## study_rooms

自习房间。

```json
{
  "roomCode": "836251",
  "roomName": "数据库实验自习室",
  "description": "一起完成实验四",
  "ownerOpenid": "房主 openid",
  "status": "active",
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

## room_members

房间成员。

```json
{
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "role": "host/member",
  "joinedAt": 1710000000000,
  "lastActiveAt": 1710000000000,
  "isActive": true
}
```

## study_goals

学习目标。

```json
{
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "goalText": "完成数据库实验报告",
  "targetMinutes": 90,
  "status": "active/completed/cancelled",
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

## study_sessions

学习会话。

```json
{
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "goalId": "学习目标 ID，可为空",
  "startAt": 1710000000000,
  "endAt": 1710003600000,
  "durationSeconds": 3600,
  "status": "studying/paused/finished"
}
```

## room_messages

房间留言。

```json
{
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "nickName": "用户昵称",
  "avatarUrl": "头像地址",
  "content": "今天目标是完成实验四",
  "createdAt": 1710000000000
}
```

## favorite_rooms

收藏房间。

```json
{
  "openid": "用户 openid",
  "roomId": "房间 ID",
  "createdAt": 1710000000000
}
```

## room_rankings

房间排行榜。

```json
{
  "roomId": "房间 ID",
  "openid": "用户 openid",
  "nickName": "用户昵称",
  "avatarUrl": "头像地址",
  "totalSeconds": 7200,
  "updatedAt": 1710000000000
}
```
