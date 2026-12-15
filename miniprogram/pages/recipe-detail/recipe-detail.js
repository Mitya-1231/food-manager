const baseUrl = 'http://127.0.0.1:8000'
const { recipeImage } = require('../../utils/food-images')
const { recipeCard } = require('../../utils/recipe-cards')

Page({
  data: {
    categories: [ '蔬菜', '水果', '肉禽', '水产', '蛋奶', '主食', '调味品', '零食饮品', '其他' ],
    detail: null,
    detailId: null,
    addingMissing: false,
    favoritePending: false
  },

  onLoad(options) {
    const id = Number(options.id)
    if (Number.isInteger(id) && id !== 0) this.setData({ detailId: id })
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 2 })
    this.loadRecipes()
  },

  addMissingIngredient(event) {
    if (this.data.addingMissing) return
    const recipeId = event.currentTarget.dataset.recipeId
    const ingredientName = event.currentTarget.dataset.name
    const unit = event.currentTarget.dataset.unit
    this.setData({ addingMissing: true })
    const done = () => this.setData({ addingMissing: false })
    wx.request({ url: `${baseUrl}/recipes`, timeout: 5000,
      success: res => {
        if (res.statusCode !== 200) { wx.showToast({title: '无法更新库存信息', icon: 'none'}); done(); return }
        const recipe = res.data.find(item => item.id === recipeId)
        const ingredient = recipe && recipe.ingredients.find(item => item.name === ingredientName && item.unit === unit)
        if (!ingredient) { wx.showToast({title: '材料已变化，请刷新', icon: 'none'}); this.loadRecipes(); done(); return }
        const missing = Number((ingredient.quantity - ingredient.available).toFixed(6))
        if (missing <= 0) { wx.showToast({title: '库存已足够', icon: 'none'}); this.loadRecipes(); done(); return }
        const selectCategory = (category) => {
            wx.request({ url: `${baseUrl}/shopping`, timeout: 5000,
              success: list => {
                if (list.statusCode !== 200) { wx.showToast({title: '无法检查采购清单', icon: 'none'}); done(); return }
                const exists = list.data.some(item => item.name === ingredientName && item.unit === unit)
                wx.showModal({ title: '加入采购清单', content: `${ingredientName} 缺少 ${missing} ${unit}，分类：${category}${exists ? '\n清单中已有同名材料，仍要添加吗？' : ''}`,
                  success: confirm => {
                    if (!confirm.confirm) { done(); return }
                    wx.request({ url: `${baseUrl}/shopping`, method: 'POST', timeout: 5000, data: {name: ingredientName, quantity: missing, unit, category},
                      success: result => wx.showToast({title: result.statusCode === 201 ? '已加入清单' : '添加失败', icon: result.statusCode === 201 ? 'success' : 'none'}),
                      fail: () => wx.showToast({title: '连接失败，请到清单确认', icon: 'none'}), complete: done })
                  }, fail: done
                })
              }, fail: () => { wx.showToast({title: '连接失败', icon: 'none'}); done() }
            })
        }
        wx.showActionSheet({ itemList: ['蔬菜', '水果', '肉禽', '水产', '蛋奶', '更多分类'],
          success: choice => {
            if (choice.tapIndex < 5) { selectCategory(this.data.categories[choice.tapIndex]); return }
            wx.showActionSheet({ itemList: ['主食', '调味品', '零食饮品', '其他'],
              success: more => selectCategory(this.data.categories[more.tapIndex + 5]),
              fail: done })
          }, fail: done
        })
      }, fail: () => { wx.showToast({title: '连接失败', icon: 'none'}); done() }
    })
  },

  loadRecipes() {
    wx.request({
      url: `${baseUrl}/recipes`, method: 'GET', timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200) {
          const recipe = res.data.find(item => item.id === this.data.detailId)
          this.setData({ detail: recipe ? {
            ...recipeCard(recipe),
            image: recipe.image_data || recipeImage(recipe.name),
            ingredients: recipe.ingredients,
            steps: recipe.steps,
            seasoningText: recipe.seasonings.join('、')
          } : null })
        }
        else wx.showToast({ title: '获取菜谱失败', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '无法连接后端', icon: 'none' })
    })
  },

  toggleFavorite(event) {
    if (this.data.favoritePending) return
    const id = event.currentTarget.dataset.id
    const recipe = this.data.detail
    if (!recipe) return
    this.setData({ favoritePending: true })
    wx.request({
      url: `${baseUrl}/recipes/${id}/favorite`, method: 'PUT', timeout: 5000,
      data: { favorite: !recipe.favorite },
      success: (res) => {
        if (res.statusCode === 200) {
          this.loadRecipes()
          wx.showToast({ title: recipe.favorite ? '已取消喜欢' : '已加入喜欢', icon: 'none' })
        } else wx.showToast({ title: '操作失败', icon: 'none' })
      },
      fail: () => { wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' }); this.loadRecipes() },
      complete: () => this.setData({ favoritePending: false })
    })
  }
})
