function callStudyApi(data, showLoading = true) {
  if (showLoading) wx.showLoading({ title: '加载中' })
  const tStart = Date.now()
  return wx.cloud.callFunction({
    name: 'studyApi',
    data
  }).then(res => {
    const result = res.result || {}
    if (!result.success) {
      throw new Error(result.message || '请求失败')
    }
    const elapsed = Date.now() - tStart
    if (elapsed > 2000) {
      console.warn(`[perf] callStudyApi ${data.type} took ${elapsed}ms (slow)`)
    }
    return result
  }).catch(err => {
    const elapsed = Date.now() - tStart
    console.error(`[perf] callStudyApi ${data.type} failed after ${elapsed}ms:`, err.message)
    wx.showToast({
      title: err.message || '请求失败',
      icon: 'none'
    })
    throw err
  }).finally(() => {
    if (showLoading) wx.hideLoading()
  })
}

module.exports = {
  callStudyApi
}
