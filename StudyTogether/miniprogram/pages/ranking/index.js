const { callStudyApi } = require('../../utils/api')
const { formatDuration } = require('../../utils/format')

Page({
  data: {
    roomId: '',
    ranking: []
  },

  onLoad(options) {
    this.setData({ roomId: options.roomId || '' })
    this.loadRanking()
  },

  async loadRanking() {
    const res = await callStudyApi({ type: 'getRoomRanking', roomId: this.data.roomId })
    const ranking = (res.ranking || []).map(r => ({
      ...r,
      totalSecondsText: formatDuration(r.totalSeconds || 0)
    }))
    this.setData({ ranking })
  }
})
