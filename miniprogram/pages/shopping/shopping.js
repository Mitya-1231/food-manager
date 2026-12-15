const baseUrl = 'http://127.0.0.1:8000'

Page({
  data: {
    categories: [ '蔬菜', '水果', '肉禽', '水产', '蛋奶', '主食', '调味品', '零食饮品', '其他' ],
    units: [ '个', '袋', '盒', '瓶', '克', '千克', '毫升', '升', '份', '根' ],
    shopping: [],
    shoppingName: '',
    shoppingQuantity: '',
    shoppingUnitIndex: 0,
    shoppingCategory: '',
    stockInId: null,
    stockInDate: '',
    stockInCategory: '',
    shoppingSubmitting: false,
    editingShoppingId: null,
    showShoppingForm: false,
    stockInPending: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 3 })
    this.loadShopping()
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
      url: this.data.editingShoppingId === null ? `${baseUrl}/shopping` : `${baseUrl}/shopping/${this.data.editingShoppingId}`,
      method: this.data.editingShoppingId === null ? 'POST' : 'PUT', timeout: 5000,
      data: { name, quantity, unit: this.data.units[this.data.shoppingUnitIndex], category: this.data.shoppingCategory },
      success: (res) => {
        if (res.statusCode === 201 || res.statusCode === 200) {
          this.cancelShoppingEdit()
          this.loadShopping()
          wx.showToast({ title: '保存成功' })
        } else wx.showToast({ title: '添加失败，请检查输入', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '连接失败，请刷新确认', icon: 'none' }),
      complete: () => this.setData({ shoppingSubmitting: false })
    })
  },

  editShopping(event) {
    const item = this.data.shopping.find(entry => entry.id === event.currentTarget.dataset.id)
    if (!item) return
    this.setData({ showShoppingForm: true, editingShoppingId: item.id, shoppingName: item.name, shoppingQuantity: String(item.quantity), shoppingUnitIndex: Math.max(0, this.data.units.indexOf(item.unit)), shoppingCategory: item.category || '' })
    wx.pageScrollTo({ scrollTop: 0, duration: 200 })
  },

  openShoppingForm() {
    this.cancelShoppingEdit()
    this.setData({ showShoppingForm: true })
    wx.pageScrollTo({ scrollTop: 0, duration: 200 })
  },

  cancelShoppingEdit() {
    this.setData({ showShoppingForm: false, editingShoppingId: null, shoppingName: '', shoppingQuantity: '', shoppingCategory: '', shoppingUnitIndex: 0 })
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
            if (res.statusCode === 200) { if (this.data.editingShoppingId === id) this.cancelShoppingEdit(); this.loadShopping() }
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
      complete: () => { this.setData({ stockInPending: false }); this.loadShopping() }
    })
  }
})
