const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

const col = {
  users: db.collection('users'),
  rooms: db.collection('study_rooms'),
  members: db.collection('room_members'),
  goals: db.collection('study_goals'),
  sessions: db.collection('study_sessions'),
  messages: db.collection('room_messages'),
  favorites: db.collection('favorite_rooms'),
  rankings: db.collection('room_rankings')
}

function ok(data = {}) {
  return { success: true, ...data }
}

function fail(message, extra = {}) {
  return { success: false, message, ...extra }
}

function now() {
  return Date.now()
}

function generateRoomCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

async function getCurrentUser(openid) {
  const res = await col.users.where({ openid }).limit(1).get()
  return res.data[0] || null
}

async function assertMember(roomId, openid) {
  const res = await col.members.where({ roomId, openid }).limit(1).get()
  const member = res.data[0]
  if (!member) throw new Error('你不是该房间成员')
  if (member.isActive === false) throw new Error('你已不在该房间中')
  return member
}

async function getRoomById(roomId) {
  try {
    const res = await col.rooms.doc(roomId).get()
    return res.data
  } catch (err) {
    return null
  }
}

async function login(event, openid) {
  const t = now()
  const nickName = event.nickName || '自习用户'
  const avatarUrl = event.avatarUrl || ''
  const existing = await getCurrentUser(openid)

  if (existing) {
    const data = { lastLoginAt: t }
    if (!existing.nickName && nickName) data.nickName = nickName
    if (!existing.avatarUrl && avatarUrl) data.avatarUrl = avatarUrl
    await col.users.doc(existing._id).update({
      data
    })
    return ok({ user: { ...existing, ...data } })
  }

  const addRes = await col.users.add({
    data: { openid, nickName, avatarUrl, createdAt: t, lastLoginAt: t }
  })
  return ok({ user: { _id: addRes._id, openid, nickName, avatarUrl, createdAt: t, lastLoginAt: t } })
}

async function getMe(event, openid) {
  const user = await getCurrentUser(openid)
  if (!user) throw new Error('请先登录')

  const rankingRes = await col.rankings.where({ openid }).limit(100).get()
  const ranking = rankingRes.data || []

  const studyingRes = await col.sessions.where({ openid, status: 'studying' }).limit(100).get()
  const t = now()
  const ongoingByRoom = {}
  ;(studyingRes.data || []).forEach(s => {
    const roomId = s.roomId
    if (!roomId) return
    const add = Math.max(0, Math.floor((t - s.startAt) / 1000))
    ongoingByRoom[roomId] = (ongoingByRoom[roomId] || 0) + add
  })

  const baseMap = {}
  const roomIdSet = new Set()
  ranking.forEach(r => {
    if (!r.roomId) return
    baseMap[r.roomId] = r
    roomIdSet.add(r.roomId)
  })
  Object.keys(ongoingByRoom).forEach(roomId => roomIdSet.add(roomId))

  const roomIds = [...roomIdSet]
  const roomMap = {}
  if (roomIds.length > 0) {
    const roomsRes = await col.rooms.where({ _id: _.in(roomIds) }).limit(100).get()
    ;(roomsRes.data || []).forEach(r => {
      roomMap[r._id] = r
    })
  }

  const rooms = roomIds
    .map(roomId => {
      const base = baseMap[roomId] || {}
      const totalSeconds = (base.totalSeconds || 0) + (ongoingByRoom[roomId] || 0)
      return {
        roomId,
        roomName: roomMap[roomId] ? roomMap[roomId].roomName : '未知房间',
        totalSeconds
      }
    })
    .sort((a, b) => (b.totalSeconds || 0) - (a.totalSeconds || 0))

  const totalSeconds = rooms.reduce((sum, r) => sum + (r.totalSeconds || 0), 0)
  return ok({ user, totalSeconds, rooms })
}

async function updateMe(event, openid) {
  const user = await getCurrentUser(openid)
  if (!user) throw new Error('请先登录')

  const updates = {}
  if (typeof event.nickName === 'string') {
    const nickName = event.nickName.trim()
    if (!nickName) throw new Error('昵称不能为空')
    if (nickName.length > 20) throw new Error('昵称不能超过 20 字')
    updates.nickName = nickName
  }
  if (typeof event.avatarUrl === 'string') {
    updates.avatarUrl = event.avatarUrl
  }
  if (Object.keys(updates).length === 0) throw new Error('未提供更新内容')

  const t = now()
  await col.users.doc(user._id).update({ data: updates })
  await col.members.where({ openid }).update({ data: updates })
  await col.rankings.where({ openid }).update({ data: { ...updates, updatedAt: t } })
  await col.messages.where({ openid }).update({ data: updates })

  const latest = await getCurrentUser(openid)
  return ok({ user: latest || { ...user, ...updates } })
}

async function createRoom(event, openid) {
  const user = await getCurrentUser(openid)
  if (!user) throw new Error('请先登录')

  const roomName = (event.roomName || '').trim()
  if (!roomName) throw new Error('房间名称不能为空')

  const description = (event.description || '').trim()
  const t = now()
  let roomCode = generateRoomCode()

  for (let i = 0; i < 5; i++) {
    const found = await col.rooms.where({ roomCode, status: 'active' }).limit(1).get()
    if (found.data.length === 0) break
    roomCode = generateRoomCode()
  }

  const roomAdd = await col.rooms.add({
    data: {
      roomCode,
      roomName,
      description,
      ownerOpenid: openid,
      status: 'active',
      createdAt: t,
      updatedAt: t
    }
  })

  const roomId = roomAdd._id
  await col.members.add({
    data: {
      roomId,
      openid,
      nickName: user.nickName || '自习用户',
      avatarUrl: user.avatarUrl || '',
      role: 'host',
      joinedAt: t,
      lastActiveAt: t,
      isActive: true
    }
  })

  const room = await getRoomById(roomId)
  return ok({ room })
}

async function joinRoom(event, openid) {
  const user = await getCurrentUser(openid)
  if (!user) throw new Error('请先登录')

  const roomCode = (event.roomCode || '').trim()
  if (!/^\d{6}$/.test(roomCode)) throw new Error('房间编号应为 6 位数字')

  const roomRes = await col.rooms.where({ roomCode, status: 'active' }).limit(1).get()
  const room = roomRes.data[0]
  if (!room) throw new Error('房间不存在或已关闭')

  const memberRes = await col.members.where({ roomId: room._id, openid }).limit(1).get()
  if (memberRes.data.length > 0) {
    // 仅更新加入状态，不覆盖 nickName/avatarUrl
    // 用户资料由 updateMe 统一负责同步到各集合
    await col.members.doc(memberRes.data[0]._id).update({
      data: {
        isActive: true,
        lastActiveAt: now()
      }
    })
  } else {
    await col.members.add({
      data: {
        roomId: room._id,
        openid,
        nickName: user.nickName || '自习用户',
        avatarUrl: user.avatarUrl || '',
        role: room.ownerOpenid === openid ? 'host' : 'member',
        joinedAt: now(),
        lastActiveAt: now(),
        isActive: true
      }
    })
  }

  return ok({ room })
}

async function enrichMembersWithRanking(roomId, members) {
  const openids = members.map(m => m.openid)
  if (openids.length === 0) return []

  const rankingRes = await col.rankings.where({ roomId, openid: _.in(openids) }).limit(100).get()
  const rankingMap = {}
  rankingRes.data.forEach(r => { rankingMap[r.openid] = r })

  const studyingRes = await col.sessions.where({ roomId, openid: _.in(openids), status: 'studying' }).limit(100).get()
  const studyingMap = {}
  const t = now()
  studyingRes.data.forEach(s => {
    studyingMap[s.openid] = Math.floor((t - s.startAt) / 1000)
  })

  return members.map(m => {
    const ranking = rankingMap[m.openid] || {}
    const ongoing = studyingMap[m.openid] || 0
    return {
      ...m,
      nickName: m.nickName || ranking.nickName || '自习用户',
      avatarUrl: m.avatarUrl || ranking.avatarUrl || '',
      totalSeconds: (ranking.totalSeconds || 0) + ongoing
    }
  })
}

async function buildRanking(roomId, limit = 50) {
  const rankingRes = await col.rankings.where({ roomId }).orderBy('totalSeconds', 'desc').limit(100).get()
  const data = rankingRes.data || []

  const studyingRes = await col.sessions.where({ roomId, status: 'studying' }).limit(100).get()
  const ongoingMap = {}
  const t = now()
  studyingRes.data.forEach(s => {
    ongoingMap[s.openid] = Math.floor((t - s.startAt) / 1000)
  })

  // 收集所有需要查用户资料的 openid
  const openidSet = new Set(data.map(r => r.openid))
  studyingRes.data.forEach(s => openidSet.add(s.openid))
  const allOpenids = [...openidSet]

  // 批量获取用户资料，用于校正头像和昵称
  const userMap = {}
  if (allOpenids.length > 0) {
    const usersRes = await col.users.where({ openid: _.in(allOpenids) }).limit(200).get()
    ;(usersRes.data || []).forEach(u => { userMap[u.openid] = u })
  }

  const ranking = data.map(r => {
    const user = userMap[r.openid]
    return {
      ...r,
      nickName: user ? user.nickName : (r.nickName || '自习用户'),
      avatarUrl: user ? user.avatarUrl : (r.avatarUrl || ''),
      totalSeconds: (r.totalSeconds || 0) + (ongoingMap[r.openid] || 0)
    }
  })

  for (const s of studyingRes.data) {
    if (!data.some(r => r.openid === s.openid)) {
      const user = userMap[s.openid]
      ranking.push({
        roomId,
        openid: s.openid,
        nickName: user ? user.nickName : '自习用户',
        avatarUrl: user ? user.avatarUrl : '',
        totalSeconds: ongoingMap[s.openid] || 0,
        updatedAt: t
      })
    }
  }

  ranking.sort((a, b) => (b.totalSeconds || 0) - (a.totalSeconds || 0))
  return ranking.slice(0, limit)
}

async function getRoomInfo(event, openid) {
  const roomId = event.roomId
  const room = await getRoomById(roomId)
  if (!room) throw new Error('房间不存在')

  const myMember = await assertMember(roomId, openid)
  await col.members.doc(myMember._id).update({ data: { lastActiveAt: now() } })

  const memberRes = await col.members.where({ roomId, isActive: true }).limit(100).get()
  const members = await enrichMembersWithRanking(roomId, memberRes.data)

  const goalRes = await col.goals.where({ roomId, openid, status: 'active' }).orderBy('updatedAt', 'desc').limit(1).get()
  const currentGoal = goalRes.data[0] || null

  const sessionRes = await col.sessions.where({ roomId, openid, status: 'studying' }).orderBy('startAt', 'desc').limit(1).get()
  const myStudyingSession = sessionRes.data[0] || null

  const msgRes = await col.messages.where({ roomId }).orderBy('createdAt', 'desc').limit(20).get()
  const messages = (msgRes.data || []).reverse()

  const ranking = await buildRanking(roomId, 5)

  const favRes = await col.favorites.where({ roomId, openid }).limit(1).get()

  return ok({
    room,
    members,
    currentGoal,
    myStudyingSession,
    messages,
    ranking,
    isHost: room.ownerOpenid === openid || myMember.role === 'host',
    isFavorite: favRes.data.length > 0
  })
}

async function setStudyGoal(event, openid) {
  const roomId = event.roomId
  await assertMember(roomId, openid)
  const goalText = (event.goalText || '').trim()
  if (!goalText) throw new Error('学习目标不能为空')
  const targetMinutes = Number(event.targetMinutes || 0)
  const t = now()

  const active = await col.goals.where({ roomId, openid, status: 'active' }).limit(1).get()
  if (active.data.length > 0) {
    await col.goals.doc(active.data[0]._id).update({
      data: { goalText, targetMinutes, updatedAt: t }
    })
    return ok({ goal: { ...active.data[0], goalText, targetMinutes, updatedAt: t } })
  }

  const addRes = await col.goals.add({
    data: { roomId, openid, goalText, targetMinutes, status: 'active', createdAt: t, updatedAt: t }
  })
  return ok({ goal: { _id: addRes._id, roomId, openid, goalText, targetMinutes, status: 'active', createdAt: t, updatedAt: t } })
}

async function startStudy(event, openid) {
  const roomId = event.roomId
  await assertMember(roomId, openid)

  const existing = await col.sessions.where({ roomId, openid, status: 'studying' }).limit(1).get()
  if (existing.data.length > 0) {
    return ok({ session: existing.data[0], message: '已有正在进行的学习会话' })
  }

  const t = now()
  const goalId = event.goalId || ''
  const addRes = await col.sessions.add({
    data: {
      roomId,
      openid,
      goalId,
      startAt: t,
      endAt: null,
      durationSeconds: 0,
      status: 'studying'
    }
  })
  return ok({ session: { _id: addRes._id, roomId, openid, goalId, startAt: t, status: 'studying' } })
}

async function updateRanking(roomId, openid, addSeconds) {
  const user = await getCurrentUser(openid)
  const t = now()
  const rankingRes = await col.rankings.where({ roomId, openid }).limit(1).get()
  if (rankingRes.data.length > 0) {
    const item = rankingRes.data[0]
    await col.rankings.doc(item._id).update({
      data: {
        totalSeconds: _.inc(addSeconds),
        nickName: user ? user.nickName : item.nickName || '自习用户',
        avatarUrl: user ? user.avatarUrl : item.avatarUrl || '',
        updatedAt: t
      }
    })
  } else {
    await col.rankings.add({
      data: {
        roomId,
        openid,
        nickName: user ? user.nickName : '自习用户',
        avatarUrl: user ? user.avatarUrl : '',
        totalSeconds: addSeconds,
        updatedAt: t
      }
    })
  }
}

async function pauseStudy(event, openid) {
  const roomId = event.roomId
  await assertMember(roomId, openid)

  const sessionRes = await col.sessions.where({ roomId, openid, status: 'studying' }).orderBy('startAt', 'desc').limit(1).get()
  const session = sessionRes.data[0]
  if (!session) throw new Error('当前没有正在进行的学习会话')

  const endAt = now()
  const durationSeconds = Math.max(0, Math.floor((endAt - session.startAt) / 1000))

  await col.sessions.doc(session._id).update({
    data: { endAt, durationSeconds, status: 'paused' }
  })

  if (durationSeconds > 0) {
    await updateRanking(roomId, openid, durationSeconds)
  }

  return ok({ durationSeconds })
}

async function sendMessage(event, openid) {
  const roomId = event.roomId
  await assertMember(roomId, openid)
  const content = (event.content || '').trim()
  if (!content) throw new Error('留言不能为空')
  if (content.length > 200) throw new Error('留言不能超过 200 字')

  const user = await getCurrentUser(openid)
  const t = now()
  const addRes = await col.messages.add({
    data: {
      roomId,
      openid,
      nickName: user ? user.nickName : '自习用户',
      avatarUrl: user ? user.avatarUrl : '',
      content,
      createdAt: t
    }
  })
  return ok({ messageId: addRes._id })
}

async function getStudyHistory(event, openid) {
  const sessionRes = await col.sessions.where({ openid, status: _.neq('studying') }).orderBy('startAt', 'desc').limit(100).get()
  const sessions = sessionRes.data || []
  const roomIds = [...new Set(sessions.map(s => s.roomId).filter(Boolean))]
  const goalIds = [...new Set(sessions.map(s => s.goalId).filter(Boolean))]

  const roomMap = {}
  if (roomIds.length > 0) {
    const roomsRes = await col.rooms.where({ _id: _.in(roomIds) }).limit(100).get()
    roomsRes.data.forEach(r => { roomMap[r._id] = r })
  }

  const goalMap = {}
  if (goalIds.length > 0) {
    const goalsRes = await col.goals.where({ _id: _.in(goalIds) }).limit(100).get()
    goalsRes.data.forEach(g => { goalMap[g._id] = g })
  }

  const records = sessions.map(s => ({
    ...s,
    roomName: roomMap[s.roomId] ? roomMap[s.roomId].roomName : '未知房间',
    goalText: goalMap[s.goalId] ? goalMap[s.goalId].goalText : ''
  }))
  return ok({ records })
}

async function toggleFavoriteRoom(event, openid) {
  const roomId = event.roomId
  await assertMember(roomId, openid)

  const favRes = await col.favorites.where({ roomId, openid }).limit(1).get()
  if (favRes.data.length > 0) {
    await col.favorites.doc(favRes.data[0]._id).remove()
    return ok({ favorited: false })
  }

  await col.favorites.add({ data: { roomId, openid, createdAt: now() } })
  return ok({ favorited: true })
}

async function getFavoriteRooms(event, openid) {
  const favRes = await col.favorites.where({ openid }).orderBy('createdAt', 'desc').limit(100).get()
  const roomIds = favRes.data.map(f => f.roomId)
  if (roomIds.length === 0) return ok({ rooms: [] })

  const roomRes = await col.rooms.where({ _id: _.in(roomIds) }).limit(100).get()
  const rooms = roomRes.data || []
  const orderMap = {}
  roomIds.forEach((id, index) => { orderMap[id] = index })
  rooms.sort((a, b) => orderMap[a._id] - orderMap[b._id])
  return ok({ rooms })
}

async function getRoomRanking(event, openid) {
  const roomId = event.roomId
  await assertMember(roomId, openid)
  const ranking = await buildRanking(roomId, 100)
  return ok({ ranking })
}

async function leaveRoom(event, openid) {
  const roomId = event.roomId
  const member = await assertMember(roomId, openid)
  if (member.role === 'host') throw new Error('房主不能直接退出，请先解散房间')
  const t = now()
  // 若正在学习中则自动暂停
  const sessionRes = await col.sessions.where({ roomId, openid, status: 'studying' }).limit(1).get()
  if (sessionRes.data.length > 0) {
    const session = sessionRes.data[0]
    const endAt = t
    const durationSeconds = Math.max(0, Math.floor((endAt - session.startAt) / 1000))
    await col.sessions.doc(session._id).update({ data: { endAt, durationSeconds, status: 'paused' } })
    if (durationSeconds > 0) {
      await updateRanking(roomId, openid, durationSeconds)
    }
  }
  await col.goals.where({ roomId, openid, status: 'active' }).update({ data: { status: 'cancelled', updatedAt: t } })
  await col.members.doc(member._id).update({ data: { isActive: false, lastActiveAt: t } })
  return ok({ message: '已退出房间' })
}

async function dismissRoom(event, openid) {
  const roomId = event.roomId
  const memberRes = await col.members.where({ roomId, openid, role: 'host', isActive: true }).limit(1).get()
  if (memberRes.data.length === 0) throw new Error('只有房主可以解散房间')
  const room = await getRoomById(roomId)
  if (!room) throw new Error('房间不存在')
  const t = now()
  await col.rooms.doc(roomId).update({ data: { status: 'closed', updatedAt: t } })
  const studyingRes = await col.sessions.where({ roomId, status: 'studying' }).limit(200).get()
  for (const s of studyingRes.data) {
    const endAt = t
    const dur = Math.max(0, Math.floor((endAt - s.startAt) / 1000))
    await col.sessions.doc(s._id).update({ data: { endAt, durationSeconds: dur, status: 'paused' } })
    if (dur > 0) {
      await updateRanking(roomId, s.openid, dur)
    }
  }
  await col.members.where({ roomId, isActive: true }).update({ data: { isActive: false, lastActiveAt: t } })
  const favRes = await col.favorites.where({ roomId }).get()
  for (const f of favRes.data) {
    await col.favorites.doc(f._id).remove()
  }
  return ok({ message: `房间「${room.roomName}」(#${room.roomCode}) 已解散，相关收藏已清理` })
}

async function removeMember(event, openid) {
  const roomId = event.roomId
  const targetOpenid = event.targetOpenid
  if (!targetOpenid) throw new Error('请指定要移除的用户')
  const hostRes = await col.members.where({ roomId, openid, role: 'host', isActive: true }).limit(1).get()
  if (hostRes.data.length === 0) throw new Error('只有房主可以移除成员')
  const targetRes = await col.members.where({ roomId, openid: targetOpenid, isActive: true }).limit(1).get()
  if (targetRes.data.length === 0) throw new Error('该用户不在房间中')
  if (targetOpenid === openid) throw new Error('不能移除自己，请使用解散房间')
  const t = now()
  const sessionRes = await col.sessions.where({ roomId, openid: targetOpenid, status: 'studying' }).limit(1).get()
  if (sessionRes.data.length > 0) {
    const s = sessionRes.data[0]
    const dur = Math.max(0, Math.floor((t - s.startAt) / 1000))
    await col.sessions.doc(s._id).update({ data: { endAt: t, durationSeconds: dur, status: 'paused' } })
    if (dur > 0) await updateRanking(roomId, targetOpenid, dur)
  }
  await col.members.doc(targetRes.data[0]._id).update({ data: { isActive: false, lastActiveAt: t } })
  return ok({ message: '已移除成员' })
}

async function updateGoalStatus(event, openid) {
  const roomId = event.roomId
  const newStatus = event.status
  if (!['completed', 'cancelled'].includes(newStatus)) throw new Error('无效的目标状态')
  await assertMember(roomId, openid)
  const goalRes = await col.goals.where({ roomId, openid, status: 'active' }).orderBy('updatedAt', 'desc').limit(1).get()
  if (goalRes.data.length === 0) throw new Error('当前没有进行中的学习目标')
  const t = now()
  await col.goals.doc(goalRes.data[0]._id).update({ data: { status: newStatus, updatedAt: t } })
  return ok({ goal: { ...goalRes.data[0], status: newStatus, updatedAt: t } })
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const type = event.type
  const tStart = now()
  const reqId = `${openid}_${type}_${tStart}`

  try {
    let result
    switch (type) {
      case 'login':
        result = await login(event, openid); break
      case 'getMe':
        result = await getMe(event, openid); break
      case 'updateMe':
        result = await updateMe(event, openid); break
      case 'createRoom':
        result = await createRoom(event, openid); break
      case 'joinRoom':
        result = await joinRoom(event, openid); break
      case 'getRoomInfo':
        result = await getRoomInfo(event, openid); break
      case 'setStudyGoal':
        result = await setStudyGoal(event, openid); break
      case 'startStudy':
        result = await startStudy(event, openid); break
      case 'pauseStudy':
        result = await pauseStudy(event, openid); break
      case 'sendMessage':
        result = await sendMessage(event, openid); break
      case 'getStudyHistory':
        result = await getStudyHistory(event, openid); break
      case 'toggleFavoriteRoom':
        result = await toggleFavoriteRoom(event, openid); break
      case 'getFavoriteRooms':
        result = await getFavoriteRooms(event, openid); break
      case 'getRoomRanking':
        result = await getRoomRanking(event, openid); break
      case 'leaveRoom':
        result = await leaveRoom(event, openid); break
      case 'dismissRoom':
        result = await dismissRoom(event, openid); break
      case 'removeMember':
        result = await removeMember(event, openid); break
      case 'updateGoalStatus':
        result = await updateGoalStatus(event, openid); break
      default:
        return fail(`未知操作类型：${type}`)
    }
    const elapsed = now() - tStart
    if (elapsed > 1000) {
      console.warn(`[perf] ${type} took ${elapsed}ms, reqId=${reqId}`)
    } else {
      console.log(`[perf] ${type} ${elapsed}ms`)
    }
    return result
  } catch (err) {
    const elapsed = now() - tStart
    console.error(`[studyApi error] ${type} (${elapsed}ms) reqId=${reqId}`, err)
    return fail(err.message || '服务异常')
  }
}
