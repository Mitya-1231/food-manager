const baseUrl = 'http://127.0.0.1:8000'

Page({
  data: {
    history: [],
    stats: { usedCount: 0, discardedCount: 0, reasons: [] }
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 4 })
    this.loadHistory()
  },

  loadHistory() {
    wx.request({
      url: `${baseUrl}/history`,
      method: 'GET',
      timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200) {
          const history = res.data
          const reasonCounts = Object.create(null)
          history.forEach((record) => {
            if (record.action === '丢弃' && record.reason) {
              reasonCounts[record.reason] = (reasonCounts[record.reason] || 0) + 1
            }
          })
          const reasons = Object.keys(reasonCounts)
            .map((name) => ({ name, count: reasonCounts[name] }))
            .sort((a, b) => b.count - a.count)
          this.setData({
            history,
            stats: {
              usedCount: history.filter((record) => record.action === '使用').length,
              discardedCount: history.filter((record) => record.action === '丢弃').length,
              reasons
            }
          })
        } else {
          wx.showToast({ title: '获取历史失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '无法连接后端', icon: 'none' })
      }
    })
  }
})
