Page({
  data: { items: [], loading: true, error: false, expiredMode: false },
  onLoad(options) {
    const expiredMode = options.mode === 'expired'
    this.setData({ expiredMode })
    wx.setNavigationBarTitle({ title: expiredMode ? '全部过期食材' : '全部临期食材' })
  },
  onShow() {
    const saved = wx.getStorageSync('reminderDays')
    const days = [1, 2, 3, 5, 7, 14, 30].includes(saved) ? saved : 3
    this.setData({ loading: true, error: false })
    wx.request({
      url: 'http://127.0.0.1:8000/foods', timeout: 5000,
      success: (res) => {
        if (res.statusCode !== 200 || !Array.isArray(res.data)) { this.setData({ error: true }); return }
        const now = new Date()
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const items = res.data.filter(item => item.expiry_date).map(item => {
          const parts = item.expiry_date.split('-').map(Number)
          const diff = Math.round((new Date(parts[0], parts[1] - 1, parts[2]) - today) / 86400000)
          return { ...item, daysLeft: diff, expiryStatus: diff < 0 ? `${item.expiry_date} 过期` : diff === 0 ? '今天到期' : `${diff} 天后到期` }
        }).filter(item => this.data.expiredMode ? item.daysLeft < 0 : item.daysLeft >= 0 && item.daysLeft <= days).sort((a, b) => this.data.expiredMode ? b.expiry_date.localeCompare(a.expiry_date) : a.expiry_date.localeCompare(b.expiry_date))
        this.setData({ items })
      },
      fail: () => this.setData({ error: true }),
      complete: () => this.setData({ loading: false })
    })
  },
  openFoods() { wx.switchTab({ url: '/pages/foods/foods' }) }
})
