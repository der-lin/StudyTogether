const { callStudyApi } = require('../../utils/api')

Page({
  async onLogin() {
    try {
      const { userInfo } = await wx.getUserProfile({ desc: '用于展示房间成员信息' })
      const res = await callStudyApi({
        type: 'login',
        nickName: userInfo.nickName || '自习用户',
        avatarUrl: userInfo.avatarUrl || ''
      })
      this.saveUserAndGoHome(res.user)
    } catch (err) {
      wx.showToast({ title: '获取微信信息失败，请使用调试模式登录', icon: 'none', duration: 2500 })
    }
  },

  async onDemoLogin() {
    const res = await callStudyApi({
      type: 'login',
      nickName: '自习用户',
      avatarUrl: ''
    })
    this.saveUserAndGoHome(res.user)
  },

  saveUserAndGoHome(user) {
    getApp().globalData.user = user
    wx.setStorageSync('user', user)
    wx.switchTab({ url: '/pages/home/index' })
  }
})
