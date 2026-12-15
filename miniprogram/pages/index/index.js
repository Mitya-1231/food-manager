const baseUrl = 'http://127.0.0.1:8000'
const { showRecipeCards } = require('../../utils/recipe-cards')

// 根据本机保存的提醒天数判断到期状态
function getExpiryStatus(expiryDate, reminderDays) {
  if (!expiryDate) return '未设置日期'

  const parts = expiryDate.split('-').map(Number)
  const expiry = new Date(parts[0], parts[1] - 1, parts[2])
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((expiry - today) / 86400000)

  if (days < 0) return '已过期'
  if (days === 0) return '今天到期'
  if (days <= reminderDays) return `${days} 天后到期 · 临期`
  return `${days} 天后到期`
}

Page({
  data: {
    urgentPreview: [],
    expiredPreview: [],
    foodOverviewLoaded: false,
    shoppingOverviewLoaded: false,
    reminderOptions: [ 1, 2, 3, 5, 7, 14, 30 ],
    reminderIndex: 2,
    homeRecommendations: [],
    recipeOverviewLoaded: false,
    foodCount: 0,
    urgentCount: 0,
    shoppingCount: 0
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 0 })
    const savedDays = wx.getStorageSync('reminderDays')
    const index = this.data.reminderOptions.indexOf(savedDays)
    this.setData({ reminderIndex: index < 0 ? 2 : index })
    this.loadFoods()
    this.loadRecipes()
    this.loadShopping()
  },

  openShopping() {
    wx.switchTab({ url: '/pages/shopping/shopping' })
  },

  openRecipes() {
    wx.switchTab({ url: '/pages/recipes/recipes' })
  },

  openFoods() {
    wx.switchTab({ url: '/pages/foods/foods' })
  },

  openUrgent() {
    wx.navigateTo({ url: '/pages/urgent/urgent' })
  },

  openExpired() {
    wx.navigateTo({ url: '/pages/urgent/urgent?mode=expired' })
  },

  onReminderChange(event) {
    const index = Number(event.detail.value)
    const days = this.data.reminderOptions[index]
    if (days === undefined) return
    try {
      wx.setStorageSync('reminderDays', days)
      this.setData({ reminderIndex: index })
      this.loadFoods()
    } catch (error) {
      wx.showToast({ title: '保存设置失败', icon: 'none' })
    }
  },

  loadFoods() {
    wx.request({
      url: `${baseUrl}/foods`,
      method: 'GET',
      timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200) {
          const foods = res.data.map((food) => ({
            ...food,
            expiryStatus: getExpiryStatus(food.expiry_date, this.data.reminderOptions[this.data.reminderIndex])
          }))
          const urgentFoods = foods.filter(item => item.expiryStatus === '今天到期' || item.expiryStatus.includes('临期')).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
          const expiredFoods = foods.filter(item => item.expiryStatus === '已过期').sort((a, b) => b.expiry_date.localeCompare(a.expiry_date))
          this.setData({
            foodCount: foods.length,
            urgentCount: urgentFoods.length,
            urgentPreview: urgentFoods.slice(0, 4),
            expiredPreview: expiredFoods.slice(0, 2),
            foodOverviewLoaded: true
          })
        } else {
          this.setData({ foodOverviewLoaded: false }); wx.showToast({ title: '获取列表失败', icon: 'none' })
        }
      },
      fail: () => {
        this.setData({ foodOverviewLoaded: false }); wx.showToast({ title: '无法连接后端', icon: 'none' })
      }
    })
  },

  changeHomeRecommendations() {
    const all = (this.recipePool || []).slice()
    const current = this.data.homeRecommendations.map(item => item.id)
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    if (all.length > 2 && current.length) {
      all.sort((a, b) => Number(current.includes(a.id)) - Number(current.includes(b.id)))
    }
    showRecipeCards(this, 'homeRecommendations', all.slice(0, 2))
  },

  openHomeRecipe(event) {
    wx.navigateTo({ url: `/pages/recipe-detail/recipe-detail?id=${event.currentTarget.dataset.id}` })
  },

  loadRecipes() {
    wx.request({
      url: `${baseUrl}/recipes`, method: 'GET', timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200 && Array.isArray(res.data)) {
          this.recipePool = res.data
          this.setData({ recipeOverviewLoaded: true })
          this.changeHomeRecommendations()
        }
        else { this.setData({ recipeOverviewLoaded: false }); wx.showToast({ title: '获取菜谱失败', icon: 'none' }) }
      },
      fail: () => { this.setData({ recipeOverviewLoaded: false }); wx.showToast({ title: '无法连接后端', icon: 'none' }) }
    })
  },

  loadShopping() {
    wx.request({
      url: `${baseUrl}/shopping`, method: 'GET', timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200) this.setData({ shoppingCount: res.data.length, shoppingOverviewLoaded: true })
        else { this.setData({ shoppingOverviewLoaded: false }); wx.showToast({ title: '获取采购清单失败', icon: 'none' }) }
      },
      fail: () => { this.setData({ shoppingOverviewLoaded: false }); wx.showToast({ title: '无法连接后端', icon: 'none' }) }
    })
  }
})
