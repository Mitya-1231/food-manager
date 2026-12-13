const baseUrl = 'http://127.0.0.1:8000'
const { recipeImage } = require('../../utils/food-images')

// 根据日期判断状态；目前临期范围暂定为 3 天
function getExpiryStatus(expiryDate) {
  if (!expiryDate) return '未设置日期'

  const parts = expiryDate.split('-').map(Number)
  const expiry = new Date(parts[0], parts[1] - 1, parts[2])
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((expiry - today) / 86400000)

  if (days < 0) return '已过期'
  if (days === 0) return '今天到期'
  if (days <= 3) return `${days} 天后到期 · 临期`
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
    history: [],
    recipes: [],
    addingMissing: false,
    newRecipeName: '', recipeIngredientName: '', recipeIngredientQuantity: '', recipeUnitIndex: 0, editingRecipeId: null, showRecipeForm: false,
    recipeIngredients: [], recipeSeasonings: '', recipeSteps: '', recipeSaving: false, recipeImageData: '', recipePhotoLoading: false,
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
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 2 })
    this.loadFoods()
    this.loadHistory()
    this.loadRecipes()
    this.loadShopping()
  },

  openShopping() {
    wx.navigateTo({ url: '/pages/shopping/shopping' })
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
            expiryStatus: getExpiryStatus(food.expiry_date)
          }))
          this.setData({ foods }, () => this.applyFilters())
        } else {
          wx.showToast({ title: '获取列表失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '无法连接后端', icon: 'none' })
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
  chooseRecipePhoto() {
    if (this.data.recipePhotoLoading) return
    wx.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['compressed'], sourceType: ['album', 'camera'], success: result => {
      const file = result.tempFiles && result.tempFiles[0]
      if (!file) return
      this.setData({recipePhotoLoading: true})
      const readPhoto = (path) => wx.getFileSystemManager().readFile({filePath: path, encoding: 'base64', success: data => {
        const bytes = data.data
        const mime = bytes.startsWith('/9j/') ? 'image/jpeg' : bytes.startsWith('iVBORw0KGgo') ? 'image/png' : ''
        if (!mime) { wx.showToast({title: '请选择 JPG 或 PNG', icon: 'none'}); return }
        this.setData({recipeImageData: `data:${mime};base64,${bytes}`})
      }, fail: () => wx.showToast({title: '读取图片失败', icon: 'none'}), complete: () => this.setData({recipePhotoLoading: false})})
      if (file.size <= 500 * 1024) { readPhoto(file.tempFilePath); return }
      const qualities = [70, 45, 25]
      const compress = (index) => {
        if (index >= qualities.length) { this.setData({recipePhotoLoading: false}); wx.showToast({title: '图片仍过大，请换一张', icon: 'none'}); return }
        wx.compressImage({src: file.tempFilePath, quality: qualities[index], success: result => {
          wx.getFileSystemManager().getFileInfo({filePath: result.tempFilePath, success: info => {
            if (info.size <= 500 * 1024) readPhoto(result.tempFilePath)
            else compress(index + 1)
          }, fail: () => { this.setData({recipePhotoLoading: false}); wx.showToast({title: '检查图片大小失败', icon: 'none'}) }})
        }, fail: () => { this.setData({recipePhotoLoading: false}); wx.showToast({title: '压缩失败，请换一张', icon: 'none'}) }})
      }
      compress(0)
    }})
  },

  removeRecipePhoto() { this.setData({recipeImageData: ''}) },
  saveRecipe() {
    if (this.data.recipeSaving || this.data.recipePhotoLoading) return
    const name = this.data.newRecipeName.trim()
    const steps = this.data.recipeSteps.split('\n').map(s => s.trim()).filter(Boolean)
    const seasonings = this.data.recipeSeasonings.split(/[,，、]/).map(s => s.trim()).filter(Boolean)
    if (!name || !this.data.recipeIngredients.length || !steps.length) { wx.showToast({ title: '请填写菜名、食材和步骤', icon: 'none' }); return }
    this.setData({ recipeSaving: true })
    const editingId = this.data.editingRecipeId
    wx.request({ url: editingId === null ? `${baseUrl}/recipes` : `${baseUrl}/recipes/${editingId}`, method: editingId === null ? 'POST' : 'PUT', timeout: 5000,
      data: { name, required: this.data.recipeIngredients, seasonings, steps, image_data: this.data.recipeImageData || null },
      success: res => { if (res.statusCode === 201 || res.statusCode === 200) { this.cancelRecipeEdit(); this.loadRecipes(); wx.showToast({title: '保存成功'}) } else wx.showToast({title: '保存失败，请检查内容', icon: 'none'}) },
      fail: () => wx.showToast({title: '连接失败，请刷新确认', icon: 'none'}),
      complete: () => this.setData({recipeSaving: false})
    })
  },

  openRecipeForm() { this.cancelRecipeEdit(); this.setData({showRecipeForm: true}); wx.pageScrollTo({scrollTop: 0, duration: 200}) },
  cancelRecipeEdit() { this.setData({showRecipeForm: false, editingRecipeId: null, newRecipeName: '', recipeIngredients: [], recipeIngredientName: '', recipeIngredientQuantity: '', recipeSeasonings: '', recipeSteps: '', recipeImageData: ''}) },
  editRecipe(e) {
    const recipe = this.data.recipes.find(item => item.id === e.currentTarget.dataset.id)
    if (!recipe) return
    this.setData({showRecipeForm: true, editingRecipeId: recipe.id, newRecipeName: recipe.name, recipeIngredients: recipe.required.map(item => ({...item})), recipeSeasonings: recipe.seasonings.join('，'), recipeSteps: recipe.steps.join('\n'), recipeIngredientName: '', recipeIngredientQuantity: '', recipeImageData: recipe.image_data || ''})
    wx.pageScrollTo({scrollTop: 0, duration: 200})
  },
  deleteRecipe(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({title: '删除菜谱', content: '确定删除这道菜谱及其收藏状态吗？', success: result => {
      if (!result.confirm) return
      wx.request({url: `${baseUrl}/recipes/${id}`, method: 'DELETE', timeout: 5000, success: res => {
        if (res.statusCode === 200) { if (this.data.editingRecipeId === id) this.cancelRecipeEdit(); this.loadRecipes(); wx.showToast({title: '删除成功'}) }
        else wx.showToast({title: '删除失败', icon: 'none'})
      }, fail: () => wx.showToast({title: '连接失败，请刷新确认', icon: 'none'})})
    }})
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

  openRecipeDetail(event) {
    wx.navigateTo({ url: `/pages/recipe-detail/recipe-detail?id=${event.currentTarget.dataset.id}` })
  },

  loadRecipes() {
    wx.request({
      url: `${baseUrl}/recipes`, method: 'GET', timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200) this.setData({ recipes: res.data.map(item => ({ ...item, image: item.image_data || recipeImage(item.name) })) })
        else wx.showToast({ title: '获取菜谱失败', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '无法连接后端', icon: 'none' })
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
        if (res.statusCode === 200) this.setData({ shopping: res.data })
        else wx.showToast({ title: '获取采购清单失败', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '无法连接后端', icon: 'none' })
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
