const { callStudyApi } = require('../../utils/api')
const { formatDuration, formatDate } = require('../../utils/format')

Page({
  data: {
    roomId: '',
    room: null,
    members: [],
    ranking: [],
    messages: [],
    currentGoal: null,
    isHost: false,
    isFavorite: false,
    isStudying: false,
    studyingStartAt: 0,
    displaySeconds: 0,
    displaySecondsText: '0秒',
    goalText: '',
    targetMinutes: '',
    messageContent: '',
    showManage: false
  },

  timer: null,
  _msgWatcher: null,

  onLoad(options) {
    this.setData({ roomId: options.roomId || '' })
    this.loadRoomInfo()
  },

  onShow() {
    if (this.data.roomId) this.loadRoomInfo(false)
  },

  onUnload() {
    this.stopLocalTimer()
    this.stopMsgWatcher()
  },

  // ========================
  // 实时消息监听 (改进4: 使用 watch 替代轮询)
  // ========================
  startMsgWatcher() {
    this.stopMsgWatcher()
    const db = wx.cloud.database()
    this._msgWatcher = db.collection('room_messages')
      .where({ roomId: this.data.roomId })
      .orderBy('createdAt', 'asc')
      .watch({
        onChange: (snapshot) => {
          const messages = (snapshot.docs || []).map(msg => ({
            ...msg,
            createdAtText: formatDate(msg.createdAt)
          }))
          this.setData({ messages })
        },
        onError: () => {
          this.stopMsgWatcher()
        }
      })
  },

  stopMsgWatcher() {
    if (this._msgWatcher) {
      this._msgWatcher.close()
      this._msgWatcher = null
    }
  },

  onPullDownRefresh() {
    this.loadRoomInfo(false).finally(() => wx.stopPullDownRefresh())
  },

  async loadRoomInfo(showLoading = true) {
    if (!this.data.roomId) return
    const res = await callStudyApi({ type: 'getRoomInfo', roomId: this.data.roomId }, showLoading)
    const members = (res.members || []).map(m => ({
      ...m,
      totalSecondsText: formatDuration(m.totalSeconds || 0)
    }))
    const ranking = (res.ranking || []).slice(0, 5).map(r => ({
      ...r,
      totalSecondsText: formatDuration(r.totalSeconds || 0)
    }))
    // 第一次加载时初始化消息并启动实时监听，后续仅更新非消息字段
    const isFirstLoad = !this._msgWatcher
    // 始终从服务端刷新消息，watch 作为实时补充（watch 可能因权限/版本静默失败）
    const messages = (res.messages || []).map(msg => ({
      ...msg,
      createdAtText: formatDate(msg.createdAt)
    }))

    const isStudying = !!res.myStudyingSession
    const studyingStartAt = isStudying ? res.myStudyingSession.startAt : 0
    const baseSeconds = isStudying ? Math.floor((Date.now() - studyingStartAt) / 1000) : 0

    this.setData({
      room: res.room,
      members,
      ranking,
      messages,
      currentGoal: res.currentGoal || null,
      isHost: !!res.isHost,
      isFavorite: !!res.isFavorite,
      isStudying,
      studyingStartAt,
      displaySeconds: baseSeconds,
      displaySecondsText: formatDuration(baseSeconds),
      goalText: res.currentGoal ? res.currentGoal.goalText : this.data.goalText,
      targetMinutes: res.currentGoal ? String(res.currentGoal.targetMinutes || '') : this.data.targetMinutes
    })

    if (isStudying) this.startLocalTimer()
    else this.stopLocalTimer()

    if (isFirstLoad) this.startMsgWatcher()
  },

  startLocalTimer() {
    this.stopLocalTimer()
    this.timer = setInterval(() => {
      const seconds = Math.floor((Date.now() - this.data.studyingStartAt) / 1000)
      this.setData({
        displaySeconds: seconds,
        displaySecondsText: formatDuration(seconds)
      })
    }, 1000)
  },

  stopLocalTimer() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  },

  onGoalTextInput(e) {
    this.setData({ goalText: e.detail.value })
  },

  onTargetMinutesInput(e) {
    const val = e.detail.value
    this.setData({ targetMinutes: val.replace(/\D/g, '') })
  },

  // ========================
  // 目标管理 (改进3: 目标完成度追踪)
  // ========================
  async onSetGoal() {
    if (!this.data.goalText.trim()) {
      wx.showToast({ title: '请输入学习目标', icon: 'none' })
      return
    }
    await callStudyApi({
      type: 'setStudyGoal',
      roomId: this.data.roomId,
      goalText: this.data.goalText.trim(),
      targetMinutes: Number(this.data.targetMinutes || 0)
    })
    wx.showToast({ title: '目标已保存' })
    this.loadRoomInfo(false)
  },

  async onCompleteGoal() {
    await callStudyApi({ type: 'updateGoalStatus', roomId: this.data.roomId, status: 'completed' })
    wx.showToast({ title: '目标已完成' })
    this.loadRoomInfo(false)
  },

  async onCancelGoal() {
    await callStudyApi({ type: 'updateGoalStatus', roomId: this.data.roomId, status: 'cancelled' })
    wx.showToast({ title: '目标已取消' })
    this.loadRoomInfo(false)
  },

  // ========================
  // 计时
  // ========================
  async onStartStudy() {
    await callStudyApi({
      type: 'startStudy',
      roomId: this.data.roomId,
      goalId: this.data.currentGoal ? this.data.currentGoal._id : ''
    })
    wx.showToast({ title: '开始学习' })
    this.loadRoomInfo(false)
  },

  async onPauseStudy() {
    await callStudyApi({ type: 'pauseStudy', roomId: this.data.roomId })
    wx.showToast({ title: '已暂停' })
    this.loadRoomInfo(false)
  },

  // ========================
  // 留言
  // ========================
  onMessageInput(e) {
    this.setData({ messageContent: e.detail.value })
  },

  async onSendMessage() {
    if (!this.data.messageContent.trim()) {
      wx.showToast({ title: '请输入留言', icon: 'none' })
      return
    }
    await callStudyApi({
      type: 'sendMessage',
      roomId: this.data.roomId,
      content: this.data.messageContent.trim()
    })
    this.setData({ messageContent: '' })
    // 发送后拉取最新留言，避免仅依赖 watch（watch 可能因权限/版本问题静默失败）
    this.loadRoomInfo(false)
  },

  // ========================
  // 收藏
  // ========================
  async onToggleFavorite() {
    const res = await callStudyApi({ type: 'toggleFavoriteRoom', roomId: this.data.roomId })
    this.setData({ isFavorite: res.favorited })
    wx.showToast({ title: res.favorited ? '已收藏' : '已取消' })
  },

  // ========================
  // 切换管理面板
  // ========================
  onToggleManage() {
    this.setData({ showManage: !this.data.showManage })
  },

  // ========================
  // 退出/管理 (改进1: 退出房间, 改进2: 房主管理)
  // ========================
  async onLeaveRoom() {
    const res = await new Promise(resolve => {
      wx.showModal({
        title: '退出房间',
        content: '确定要退出该房间吗？退出后可在历史记录中查看之前的学习记录。',
        success: r => resolve(r.confirm)
      })
    })
    if (!res) return
    await callStudyApi({ type: 'leaveRoom', roomId: this.data.roomId })
    wx.showToast({ title: '已退出', icon: 'none' })
    setTimeout(() => wx.switchTab({ url: '/pages/home/index' }), 800)
  },

  async onDismissRoom() {
    const res = await new Promise(resolve => {
      wx.showModal({
        title: '解散房间',
        content: '确定要解散该房间吗？所有成员将被移出，正在学习中的计时将自动暂停并保存，收藏记录将被清理。此操作不可撤销。',
        success: r => resolve(r.confirm)
      })
    })
    if (!res) return
    const result = await callStudyApi({ type: 'dismissRoom', roomId: this.data.roomId })
    wx.showToast({ title: result.message, icon: 'none', duration: 2500 })
    setTimeout(() => wx.switchTab({ url: '/pages/home/index' }), 2600)
  },

  async onRemoveMember(e) {
    const target = e.currentTarget.dataset
    const res = await new Promise(resolve => {
      wx.showModal({
        title: '移除成员',
        content: `确定要移除「${target.name || '该用户'}」吗？其学习记录将保留。`,
        success: r => resolve(r.confirm)
      })
    })
    if (!res) return
    await callStudyApi({ type: 'removeMember', roomId: this.data.roomId, targetOpenid: target.openid })
    wx.showToast({ title: '已移除', icon: 'none' })
    this.loadRoomInfo(false)
  },

  goRanking() {
    wx.navigateTo({ url: `/pages/ranking/index?roomId=${this.data.roomId}` })
  }
})
