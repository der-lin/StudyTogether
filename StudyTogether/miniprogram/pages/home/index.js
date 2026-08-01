const { callStudyApi } = require('../../utils/api')

Page({
  data: {
    roomName: '',
    description: '',
    roomCode: ''
  },

  onShow() {
    const user = wx.getStorageSync('user')
    if (!user) {
      wx.redirectTo({ url: '/pages/login/index' })
    }
  },

  onRoomNameInput(e) {
    this.setData({ roomName: e.detail.value })
  },

  onDescriptionInput(e) {
    this.setData({ description: e.detail.value })
  },

  onRoomCodeInput(e) {
    this.setData({ roomCode: e.detail.value })
  },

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
  },

  async onJoinRoom() {
    if (!/^\d{6}$/.test(this.data.roomCode)) {
      wx.showToast({ title: '请输入 6 位房间编号', icon: 'none' })
      return
    }
    const res = await callStudyApi({
      type: 'joinRoom',
      roomCode: this.data.roomCode
    })
    wx.navigateTo({ url: `/pages/room/index?roomId=${res.room._id}` })
  },

  goFavorites() {
    wx.switchTab({ url: '/pages/favorites/index' })
  },

  goHistory() {
    wx.switchTab({ url: '/pages/history/index' })
  }
})
