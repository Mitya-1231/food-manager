const baseUrl = 'http://127.0.0.1:8000'
const { ingredientImage } = require('../../utils/food-images')

// 使用首页设置的提醒天数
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
    categories: [ '蔬菜', '水果', '肉禽', '水产', '蛋奶', '主食', '调味品', '零食饮品', '其他' ],
    units: [ '个', '袋', '盒', '瓶', '克', '千克', '毫升', '升', '份', '根' ],
    name: '',
    category: '',
    quantity: '',
    unitIndex: 0,
    expiryDate: '',
    editingId: null,
    showFoodForm: false,
    foods: [],
    changingStock: false,
    filteredFoods: [],
    searchText: '',
    filterCategory: '全部',
    filterStatus: '全部',
    statusOptions: [ '全部', '临期', '今天到期', '已过期', '未设置日期' ],
    submitting: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 1 })
    const savedDays = wx.getStorageSync('reminderDays')
    this.reminderDays = [1, 2, 3, 5, 7, 14, 30].includes(savedDays) ? savedDays : 3
    this.loadFoods()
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
            image: ingredientImage(food.name),
            expiryStatus: getExpiryStatus(food.expiry_date, this.reminderDays || 3)
          })).sort((a, b) => Number(b.expiryStatus === '已过期') - Number(a.expiryStatus === '已过期') || b.id - a.id)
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

  onSearchInput(event) {
    this.setData(
      { searchText: event.detail.value },
      () => this.applyFilters()
    )
  },

  onFilterCategory(event) {
    this.setData(
      { filterCategory: event.currentTarget.dataset.category },
      () => this.applyFilters()
    )
  },

  onFilterStatus(event) {
    this.setData(
      { filterStatus: event.currentTarget.dataset.status },
      () => this.applyFilters()
    )
  },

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

  changeStock(event) {
    if (this.data.changingStock) return

    const id = event.currentTarget.dataset.id
    const action = event.currentTarget.dataset.action
    const food = this.data.foods.find((item) => item.id === id)
    if (!food) return

    wx.showModal({
      title: `${action} ${food.name}`,
      editable: true,
      placeholderText: `请输入数量（剩余 ${food.quantity} ${food.unit}）`,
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

  openFoodForm() {
    this.resetForm()
    this.setData({ showFoodForm: true })
    wx.pageScrollTo({ scrollTop: 0, duration: 200 })
  },

  resetForm() {
    this.setData({
      name: '',
      category: '',
      quantity: '',
      unitIndex: 0,
      expiryDate: '',
      editingId: null,
      showFoodForm: false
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
      showFoodForm: true,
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
