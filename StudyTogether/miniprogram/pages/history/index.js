const { callStudyApi } = require('../../utils/api')
const { formatDuration, formatDate } = require('../../utils/format')

Page({
  data: {
    records: []
  },

  onShow() {
    const user = wx.getStorageSync('user')
    if (!user) {
      wx.redirectTo({ url: '/pages/login/index' })
      return
    }
    this.loadHistory()
  },

  async loadHistory() {
    const res = await callStudyApi({ type: 'getStudyHistory' })
    const records = (res.records || []).map(r => ({
      ...r,
      durationText: formatDuration(r.durationSeconds || 0),
      startAtText: formatDate(r.startAt),
      endAtText: formatDate(r.endAt)
    }))
    this.setData({ records })
  }
})
