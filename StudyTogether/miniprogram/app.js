App({
  globalData: {
    user: null
  },

  onLaunch() {
    if (!wx.cloud) {
      wx.showModal({
        title: '提示',
        content: '当前微信版本过低，无法使用云开发能力，请升级微信。',
        showCancel: false
      })
      return
    }

    wx.cloud.init({
      env: 'cloud1-d1gph8xir4a42d417',
      traceUser: true
    })

    const user = wx.getStorageSync('user')
    if (user) {
      this.globalData.user = user
    }
  }
})
