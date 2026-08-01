const { callStudyApi } = require('../../utils/api')

Page({
  data: {
    rooms: []
  },

  onShow() {
    const user = wx.getStorageSync('user')
    if (!user) {
      wx.redirectTo({ url: '/pages/login/index' })
      return
    }
    this.loadFavorites()
  },

  async loadFavorites() {
    const res = await callStudyApi({ type: 'getFavoriteRooms' })
    this.setData({ rooms: res.rooms || [] })
  },

  goRoom(e) {
    wx.navigateTo({ url: `/pages/room/index?roomId=${e.currentTarget.dataset.roomid}` })
  }
})
