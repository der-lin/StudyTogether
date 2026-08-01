const { callStudyApi } = require('../../utils/api')

function formatHours(seconds) {
  const h = Math.max(0, Number(seconds || 0)) / 3600
  return `${h.toFixed(2)}小时`
}

Page({
  data: {
    user: {},
    totalSeconds: 0,
    totalSecondsText: '0秒',
    roomCount: 0,
    rooms: [],
    isEditing: false,
    editNickName: ''
  },

  onShow() {
    const user = wx.getStorageSync('user')
    if (!user) {
      wx.redirectTo({ url: '/pages/login/index' })
      return
    }
    this.setData({ user })
    this.loadMe()
  },

  async loadMe() {
    try {
      const res = await callStudyApi({ type: 'getMe' })
      const rooms = res.rooms || []
      const maxSeconds = rooms.reduce((m, r) => Math.max(m, r.totalSeconds || 0), 0)
      const mappedRooms = rooms.map(r => {
        const seconds = r.totalSeconds || 0
        const percent = maxSeconds > 0 ? Math.round((seconds / maxSeconds) * 100) : 0
        return {
          ...r,
          totalSecondsText: formatHours(seconds),
          percent
        }
      })
      const totalSeconds = res.totalSeconds || 0
      const user = res.user || this.data.user
      this.saveUserLocal(user)
      this.setData({
        user,
        totalSeconds,
        totalSecondsText: formatHours(totalSeconds),
        rooms: mappedRooms,
        roomCount: mappedRooms.length
      })
    } catch (err) {
      return
    }
  },

  onToggleEdit() {
    const next = !this.data.isEditing
    this.setData({
      isEditing: next,
      editNickName: next ? (this.data.user.nickName || '') : this.data.editNickName
    })
  },

  onNickNameInput(e) {
    this.setData({ editNickName: e.detail.value })
  },

  async onChooseAvatar() {
    let loadingShown = false
    try {
      const filePath = await this.pickOneImage()
      if (!filePath) return

      wx.showLoading({ title: '上传中' })
      loadingShown = true
      const user = this.data.user || {}
      const cloudPath = `avatars/${user.openid || 'user'}_${Date.now()}.png`
      const uploadRes = await wx.cloud.uploadFile({ cloudPath, filePath })
      const avatarUrl = uploadRes.fileID
      const res = await callStudyApi({ type: 'updateMe', avatarUrl }, false)
      this.saveUserLocal(res.user)
      this.setData({ user: res.user })
      wx.showToast({ title: '头像已更新' })
    } catch (err) {
      return
    } finally {
      if (loadingShown) wx.hideLoading()
    }
  },

  async onSaveProfile() {
    const nickName = (this.data.editNickName || '').trim()
    if (!nickName) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' })
      return
    }
    let loadingShown = false
    try {
      wx.showLoading({ title: '保存中' })
      loadingShown = true
      const res = await callStudyApi({ type: 'updateMe', nickName }, false)
      this.saveUserLocal(res.user)
      this.setData({ user: res.user, isEditing: false })
      wx.showToast({ title: '已保存' })
    } catch (err) {
      return
    } finally {
      if (loadingShown) wx.hideLoading()
    }
  },

  saveUserLocal(user) {
    if (!user) return
    getApp().globalData.user = user
    wx.setStorageSync('user', user)
  },

  pickOneImage() {
    return new Promise((resolve, reject) => {
      if (wx.chooseMedia) {
        wx.chooseMedia({
          count: 1,
          mediaType: ['image'],
          sourceType: ['album', 'camera'],
          success: res => {
            const filePath = res.tempFiles && res.tempFiles[0] ? res.tempFiles[0].tempFilePath : ''
            resolve(filePath)
          },
          fail: err => reject(err)
        })
        return
      }

      wx.chooseImage({
        count: 1,
        sourceType: ['album', 'camera'],
        success: res => resolve(res.tempFilePaths && res.tempFilePaths[0]),
        fail: err => reject(err)
      })
    })
  }
})
