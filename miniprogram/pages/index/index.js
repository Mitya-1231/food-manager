const baseUrl = 'http://127.0.0.1:8000'
const { recipeImage } = require('../../utils/food-images')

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
    categories: [
      '蔬菜', '水果', '肉禽', '水产', '蛋奶',
      '主食', '调味品', '零食饮品', '其他'
    ],
    units: ['个', '袋', '盒', '瓶', '克', '千克', '毫升', '升', '份', '根'],

    name: '',
    category: '',
    quantity: '',
    unitIndex: 0,
    expiryDate: '',
    editingId: null,
    foods: [],
    urgentFoods: [],
    urgentPreview: [],
    expiredFoods: [],
    expiredPreview: [],
    foodOverviewLoaded: false,
    shoppingOverviewLoaded: false,
    reminderOptions: [1, 2, 3, 5, 7, 14, 30],
    reminderIndex: 2,
    history: [],
    recipes: [],
    homeRecommendations: [],
    recipeOverviewLoaded: false,
    newRecipeName: '', recipeIngredientName: '', recipeIngredientQuantity: '', recipeUnitIndex: 0, editingRecipeId: null,
    recipeIngredients: [], recipeSeasonings: '', recipeSteps: '', recipeSaving: false,
    shopping: [],
    shoppingName: '',
    shoppingQuantity: '',
    shoppingUnitIndex: 0,
    shoppingCategory: '',
    stockInId: null,
    stockInDate: '',
    stockInCategory: '',
    shoppingSubmitting: false,
    stockInPending: false,
    favoritePending: false,
    stats: { usedCount: 0, discardedCount: 0, reasons: [] },
    changingStock: false,
    filteredFoods: [],
    searchText: '',
    filterCategory: '全部',
    filterStatus: '全部',
    statusOptions: ['全部', '临期', '今天到期', '已过期', '未设置日期'],
    submitting: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 0 })
    const savedDays = wx.getStorageSync('reminderDays')
    const index = this.data.reminderOptions.indexOf(savedDays)
    this.setData({ reminderIndex: index < 0 ? 2 : index })
    this.loadFoods()
    this.loadHistory()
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

  openStatistics() {
    wx.navigateTo({ url: '/pages/statistics/statistics' })
  },

  onNameInput(event) {
    this.setData({ name: event.detail.value })
  },

  onCategorySelect(event) {
    this.setData({ category: event.currentTarget.dataset.category })
  },

  onQuantityInput(event) {
    this.setData({ quantity: event.detail.value })
  },

  onUnitChange(event) {
    this.setData({ unitIndex: Number(event.detail.value) })
  },

  onExpiryChange(event) {
    this.setData({ expiryDate: event.detail.value })
  },

  clearExpiry() {
    this.setData({ expiryDate: '' })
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
          this.setData({ foods, urgentFoods, urgentPreview: urgentFoods.slice(0, 4), expiredFoods, expiredPreview: expiredFoods.slice(0, 2), foodOverviewLoaded: true }, () => this.applyFilters())
        } else {
          this.setData({ foodOverviewLoaded: false }); wx.showToast({ title: '获取列表失败', icon: 'none' })
        }
      },
      fail: () => {
        this.setData({ foodOverviewLoaded: false }); wx.showToast({ title: '无法连接后端', icon: 'none' })
      }
    })
  },
    // 输入搜索文字
    onSearchInput(event) {
      this.setData(
        { searchText: event.detail.value },
        () => this.applyFilters()
      )
    },
  
    // 选择分类
    onFilterCategory(event) {
      this.setData(
        { filterCategory: event.currentTarget.dataset.category },
        () => this.applyFilters()
      )
    },
  
    // 选择到期状态
    onFilterStatus(event) {
      this.setData(
        { filterStatus: event.currentTarget.dataset.status },
        () => this.applyFilters()
      )
    },
  
    // 根据搜索文字、分类和状态筛选
    applyFilters() {
      const keyword = this.data.searchText.trim().toLowerCase()
  
      const filteredFoods = this.data.foods.filter((food) => {
        const nameMatches = food.name.toLowerCase().includes(keyword)
  
        const categoryMatches =
          this.data.filterCategory === '全部' ||
          food.category === this.data.filterCategory
  
        let statusMatches = true
        const selectedStatus = this.data.filterStatus
  
        if (selectedStatus === '临期') {
          statusMatches = food.expiryStatus.includes('临期')
        } else if (selectedStatus !== '全部') {
          statusMatches = food.expiryStatus === selectedStatus
        }
  
        return nameMatches && categoryMatches && statusMatches
      })
  
      this.setData({ filteredFoods })
    },
  
    // 获取使用和丢弃历史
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
    },
  
    // 记录食材使用或丢弃
    changeStock(event) {
      if (this.data.changingStock) return
  
      const id = event.currentTarget.dataset.id
      const action = event.currentTarget.dataset.action
      const food = this.data.foods.find((item) => item.id === id)
      if (!food) return
  
      wx.showModal({
        title: `${action} ${food.name}`,
        content: `请输入数量，当前剩余 ${food.quantity} ${food.unit}`,
        editable: true,
        placeholderText: '请输入数量',
        success: (result) => {
          if (!result.confirm) return
  
          const text = (result.content || '').trim()
          const quantity = Number(text)
  
          if (!text || !Number.isFinite(quantity) ||
              quantity <= 0 || quantity > food.quantity) {
            wx.showToast({ title: '数量无效或超过库存', icon: 'none' })
            return
          }
  
          const submit = (reason) => {
            if (this.data.changingStock) return
            this.setData({ changingStock: true })
  
            wx.request({
              url: `${baseUrl}/foods/${id}/changes`,
              method: 'POST',
              timeout: 5000,
              data: { action, quantity, reason },
              success: (res) => {
                if (res.statusCode === 201) {
                  // 避免编辑表单保留变动前的旧数量
                  if (this.data.editingId === id) this.resetForm()
                  this.loadFoods()
                  this.loadHistory()
                  this.loadRecipes()
                  wx.showToast({ title: '记录成功' })
                } else {
                  const message = res.data && res.data.detail
                  wx.showToast({
                    title: typeof message === 'string' ? message : '记录失败',
                    icon: 'none'
                  })
                }
              },
              fail: () => {
                wx.showToast({ title: '连接失败，请先刷新确认', icon: 'none' })
              },
              complete: () => {
                this.setData({ changingStock: false })
              }
            })
          }
  
          if (action === '丢弃') {
            const reasons = ['忘记使用', '购买过多', '保存不当', '不喜欢', '其他']
  
            wx.showActionSheet({
              itemList: reasons,
              success: (selection) => {
                const reason = reasons[selection.tapIndex]
  
                if (reason !== '其他') {
                  submit(reason)
                  return
                }
  
                wx.showModal({
                  title: '其他丢弃原因',
                  editable: true,
                  placeholderText: '请填写原因，最多 100 字',
                  success: (result) => {
                    if (!result.confirm) return
  
                    const customReason = (result.content || '').trim()
                    if (!customReason || customReason.length > 100) {
                      wx.showToast({
                        title: '请填写 1 至 100 字的原因',
                        icon: 'none'
                      })
                      return
                    }
                    submit(customReason)
                  }
                })
              }
            })
          } else {
            submit('')
          }
        }
      })
    },

  recipeField(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value }) },
  recipeUnitChange(e) { this.setData({ recipeUnitIndex: Number(e.detail.value) }) },
  addRecipeIngredient() {
    const name = this.data.recipeIngredientName.trim(), quantity = Number(this.data.recipeIngredientQuantity)
    if (!name || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) { wx.showToast({ title: '请填写有效食材和数量', icon: 'none' }); return }
    this.setData({ recipeIngredients: [...this.data.recipeIngredients, {name, quantity, unit: this.data.units[this.data.recipeUnitIndex]}], recipeIngredientName: '', recipeIngredientQuantity: '' })
  },
  removeRecipeIngredient(e) { this.setData({ recipeIngredients: this.data.recipeIngredients.filter((_, i) => i !== e.currentTarget.dataset.index) }) },
  saveRecipe() {
    if (this.data.recipeSaving) return
    const name = this.data.newRecipeName.trim()
    const steps = this.data.recipeSteps.split('\n').map(s => s.trim()).filter(Boolean)
    const seasonings = this.data.recipeSeasonings.split(/[,，、]/).map(s => s.trim()).filter(Boolean)
    if (!name || !this.data.recipeIngredients.length || !steps.length) { wx.showToast({ title: '请填写菜名、食材和步骤', icon: 'none' }); return }
    this.setData({ recipeSaving: true })
    const editingId = this.data.editingRecipeId
    wx.request({ url: editingId === null ? `${baseUrl}/recipes` : `${baseUrl}/recipes/${editingId}`, method: editingId === null ? 'POST' : 'PUT', timeout: 5000,
      data: { name, required: this.data.recipeIngredients, seasonings, steps },
      success: res => { if (res.statusCode === 201 || res.statusCode === 200) { this.cancelRecipeEdit(); this.loadRecipes(); wx.showToast({title: '保存成功'}) } else wx.showToast({title: '保存失败，请检查内容', icon: 'none'}) },
      fail: () => wx.showToast({title: '连接失败，请刷新确认', icon: 'none'}),
      complete: () => this.setData({recipeSaving: false})
    })
  },

  cancelRecipeEdit() { this.setData({editingRecipeId: null, newRecipeName: '', recipeIngredients: [], recipeIngredientName: '', recipeIngredientQuantity: '', recipeSeasonings: '', recipeSteps: ''}) },
  editRecipe(e) {
    const recipe = this.data.recipes.find(item => item.id === e.currentTarget.dataset.id)
    if (!recipe || recipe.id >= 0) return
    this.setData({editingRecipeId: recipe.id, newRecipeName: recipe.name, recipeIngredients: recipe.required.map(item => ({...item})), recipeSeasonings: recipe.seasonings.join('，'), recipeSteps: recipe.steps.join('\n'), recipeIngredientName: '', recipeIngredientQuantity: ''})
    wx.pageScrollTo({selector: '#recipe-form', duration: 200})
  },
  deleteRecipe(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({title: '删除菜谱', content: '确定删除这道自定义菜谱及其收藏状态吗？', success: result => {
      if (!result.confirm) return
      wx.request({url: `${baseUrl}/recipes/${id}`, method: 'DELETE', timeout: 5000, success: res => {
        if (res.statusCode === 200) { if (this.data.editingRecipeId === id) this.cancelRecipeEdit(); this.loadRecipes(); wx.showToast({title: '删除成功'}) }
        else wx.showToast({title: '删除失败', icon: 'none'})
      }, fail: () => wx.showToast({title: '连接失败，请刷新确认', icon: 'none'})})
    }})
  },

  changeHomeRecommendations() {
    const all = this.data.recipes.slice()
    const current = this.data.homeRecommendations.map(item => item.id)
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    if (all.length > 2 && current.length) {
      all.sort((a, b) => Number(current.includes(a.id)) - Number(current.includes(b.id)))
    }
    this.setData({ homeRecommendations: all.slice(0, 2) })
  },

  openHomeRecipe(event) {
    wx.navigateTo({ url: `/pages/recipe-detail/recipe-detail?id=${event.currentTarget.dataset.id}` })
  },

  loadRecipes() {
    wx.request({
      url: `${baseUrl}/recipes`, method: 'GET', timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200 && Array.isArray(res.data)) this.setData({ recipes: res.data.map(item => ({ ...item, image: item.image_data || recipeImage(item.name) })), recipeOverviewLoaded: true }, () => this.changeHomeRecommendations())
        else { this.setData({ recipeOverviewLoaded: false }); wx.showToast({ title: '获取菜谱失败', icon: 'none' }) }
      },
      fail: () => { this.setData({ recipeOverviewLoaded: false }); wx.showToast({ title: '无法连接后端', icon: 'none' }) }
    })
  },

  toggleFavorite(event) {
    if (this.data.favoritePending) return
    const id = event.currentTarget.dataset.id
    const recipe = this.data.recipes.find((item) => item.id === id)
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
  },

  onShoppingNameInput(event) {
    this.setData({ shoppingName: event.detail.value })
  },

  onShoppingQuantityInput(event) {
    this.setData({ shoppingQuantity: event.detail.value })
  },

  onShoppingUnitChange(event) {
    this.setData({ shoppingUnitIndex: Number(event.detail.value) })
  },

  onShoppingCategory(event) {
    this.setData({ shoppingCategory: event.currentTarget.dataset.category })
  },

  loadShopping() {
    wx.request({
      url: `${baseUrl}/shopping`, method: 'GET', timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200) this.setData({ shopping: res.data, shoppingOverviewLoaded: true })
        else { this.setData({ shoppingOverviewLoaded: false }); wx.showToast({ title: '获取采购清单失败', icon: 'none' }) }
      },
      fail: () => { this.setData({ shoppingOverviewLoaded: false }); wx.showToast({ title: '无法连接后端', icon: 'none' }) }
    })
  },

  addShopping() {
    if (this.data.shoppingSubmitting) return
    const name = this.data.shoppingName.trim()
    const quantity = Number(this.data.shoppingQuantity)
    if (!name || !this.data.shoppingCategory || !this.data.shoppingQuantity || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) {
      wx.showToast({ title: '请填写名称和有效数量', icon: 'none' })
      return
    }
    this.setData({ shoppingSubmitting: true })
    wx.request({
      url: `${baseUrl}/shopping`, method: 'POST', timeout: 5000,
      data: { name, quantity, unit: this.data.units[this.data.shoppingUnitIndex], category: this.data.shoppingCategory },
      success: (res) => {
        if (res.statusCode === 201) {
          this.setData({ shoppingName: '', shoppingQuantity: '', shoppingCategory: '' })
          this.loadShopping()
          wx.showToast({ title: '已加入清单' })
        } else wx.showToast({ title: '添加失败，请检查输入', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' }),
      complete: () => this.setData({ shoppingSubmitting: false })
    })
  },

  togglePurchased(event) {
    const id = event.currentTarget.dataset.id
    const item = this.data.shopping.find((entry) => entry.id === id)
    if (!item) return
    wx.request({
      url: `${baseUrl}/shopping/${id}/purchased`, method: 'PUT', timeout: 5000,
      data: { purchased: !item.purchased },
      success: (res) => {
        if (res.statusCode === 200) this.loadShopping()
        else wx.showToast({ title: '更新失败', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' })
    })
  },

  deleteShopping(event) {
    const id = event.currentTarget.dataset.id
    wx.showModal({
      title: '删除采购项', content: '确定从采购清单中删除吗？',
      success: (result) => {
        if (!result.confirm) return
        wx.request({
          url: `${baseUrl}/shopping/${id}`, method: 'DELETE', timeout: 5000,
          success: (res) => {
            if (res.statusCode === 200) this.loadShopping()
            else wx.showToast({ title: '删除失败', icon: 'none' })
          },
          fail: () => wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' })
        })
      }
    })
  },
  stockInShopping(event) {
    const item = this.data.shopping.find(entry => entry.id === event.currentTarget.dataset.id)
    if (!item || this.data.stockInPending) return
    this.setData({ stockInId: item.id, stockInDate: '', stockInCategory: item.category || '' })
  },

  onStockInDate(event) { this.setData({ stockInDate: event.detail.value }) },
  cancelStockIn() { this.setData({ stockInId: null, stockInDate: '', stockInCategory: '' }) },
  chooseStockInCategory(event) { this.setData({ stockInCategory: event.currentTarget.dataset.category }) },
  confirmStockIn() {
    if (this.data.stockInPending) return
    if (!this.data.stockInCategory) { wx.showToast({ title: '请选择分类', icon: 'none' }); return }
    this.setData({ stockInPending: true })
    wx.request({
      url: `${baseUrl}/shopping/${this.data.stockInId}/stock-in`, method: 'POST', timeout: 5000,
      data: { category: this.data.stockInCategory, expiry_date: this.data.stockInDate || null },
      success: (res) => {
        if (res.statusCode === 201) { this.cancelStockIn(); wx.showToast({ title: '入库成功' }) }
        else wx.showToast({ title: typeof res.data?.detail === 'string' ? res.data.detail : '入库失败', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' }),
      complete: () => { this.setData({ stockInPending: false }); this.loadShopping(); this.loadFoods(); this.loadRecipes() }
    })
  },

  legacyStockInShopping(event) {
    if (this.data.stockInPending) return
    const id = event.currentTarget.dataset.id
    const item = this.data.shopping.find((entry) => entry.id === id)
    if (!item || item.stocked_in) return
    wx.showActionSheet({
      itemList: this.data.categories,
      success: (selection) => {
        const category = this.data.categories[selection.tapIndex]
        wx.showModal({
          title: '确认入库',
          content: `${item.name} ${item.quantity} ${item.unit}\n分类：${category}\n到期日期可稍后编辑`,
          success: (confirmation) => {
            if (!confirmation.confirm || this.data.stockInPending) return
            this.setData({ stockInPending: true })
            const finish = () => { this.setData({ stockInPending: false }); this.loadShopping(); this.loadFoods(); this.loadRecipes() }
            const submit = () => wx.request({
              url: `${baseUrl}/shopping/${id}/stock-in`, method: 'POST', timeout: 5000,
              data: { category, expiry_date: null },
              success: (res) => {
                if (res.statusCode === 201) wx.showToast({ title: '入库成功' })
                else wx.showToast({ title: typeof res.data?.detail === 'string' ? res.data.detail : '入库失败', icon: 'none' })
              },
              fail: () => wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' }),
              complete: finish
            })
            if (item.purchased) { submit(); return }
            wx.request({
              url: `${baseUrl}/shopping/${id}/purchased`, method: 'PUT', timeout: 5000,
              data: { purchased: true },
              success: (res) => {
                if (res.statusCode === 200) submit()
                else { wx.showToast({ title: '标记购买失败', icon: 'none' }); finish() }
              },
              fail: () => { wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' }); finish() }
            })
          }
        })
      }
    })
  },

  resetForm() {
    this.setData({
      name: '',
      category: '',
      quantity: '',
      unitIndex: 0,
      expiryDate: '',
      editingId: null
    })
  },

  saveFood() {
    if (this.data.submitting) return

    const name = this.data.name.trim()
    const quantity = Number(this.data.quantity)

    if (!name || !this.data.category) {
      wx.showToast({ title: '请填写名称并选择分类', icon: 'none' })
      return
    }

    if (!this.data.quantity || !Number.isFinite(quantity) ||
        quantity <= 0 || quantity > 1000000) {
      wx.showToast({ title: '请输入有效数量', icon: 'none' })
      return
    }

    const editing = this.data.editingId !== null
    this.setData({ submitting: true })

    wx.request({
      url: editing
        ? `${baseUrl}/foods/${this.data.editingId}`
        : `${baseUrl}/foods`,
      method: editing ? 'PUT' : 'POST',
      timeout: 5000,
      data: {
        name,
        category: this.data.category,
        quantity,
        unit: this.data.units[this.data.unitIndex],
        expiry_date: this.data.expiryDate || null
      },
      success: (res) => {
        if (res.statusCode === 200 || res.statusCode === 201) {
          this.resetForm()
          this.loadFoods()
          this.loadRecipes()
          wx.showToast({ title: editing ? '修改成功' : '添加成功' })
        } else {
          wx.showToast({ title: '保存失败，请检查输入', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '无法连接后端', icon: 'none' })
      },
      complete: () => {
        this.setData({ submitting: false })
      }
    })
  },

  editFood(event) {
    const id = event.currentTarget.dataset.id
    const food = this.data.foods.find((item) => item.id === id)
    if (!food) return

    this.setData({
      editingId: food.id,
      name: food.name,
      category: food.category,
      quantity: String(food.quantity),
      unitIndex: Math.max(0, this.data.units.indexOf(food.unit)),
      expiryDate: food.expiry_date || ''
    })
    wx.pageScrollTo({ scrollTop: 0, duration: 200 })
  },

  deleteFood(event) {
    const id = event.currentTarget.dataset.id
    wx.showModal({
      title: '删除食材',
      content: '确定删除这条食材吗？',
      success: (result) => {
        if (!result.confirm) return

        wx.request({
          url: `${baseUrl}/foods/${id}`,
          method: 'DELETE',
          timeout: 5000,
          success: (res) => {
            if (res.statusCode === 200) {
              if (this.data.editingId === id) this.resetForm()
              this.loadFoods()
              this.loadRecipes()
              wx.showToast({ title: '删除成功' })
            } else {
              wx.showToast({ title: '删除失败', icon: 'none' })
            }
          },
          fail: () => {
            wx.showToast({ title: '无法连接后端', icon: 'none' })
          }
        })
      }
    })
  }
})
