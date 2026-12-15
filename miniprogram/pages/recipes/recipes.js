const baseUrl = 'http://127.0.0.1:8000'
const { showRecipeCards } = require('../../utils/recipe-cards')

Page({
  data: {
    units: [ '个', '袋', '盒', '瓶', '克', '千克', '毫升', '升', '份', '根' ],
    recipes: [],
    newRecipeName: '',
    recipeIngredientName: '',
    recipeIngredientQuantity: '',
    recipeUnitIndex: 0,
    editingRecipeId: null,
    showRecipeForm: false,
    recipeIngredients: [],
    recipeSeasonings: '',
    recipeSteps: '',
    recipeSaving: false,
    recipeImageData: '',
    recipePhotoLoading: false,
    favoritePending: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) this.getTabBar().setData({ selected: 2 })
    this.loadRecipes()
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
    const recipe = this.recipePool.find(item => item.id === e.currentTarget.dataset.id)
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

  openRecipeDetail(event) {
    wx.navigateTo({ url: `/pages/recipe-detail/recipe-detail?id=${event.currentTarget.dataset.id}` })
  },

  loadRecipes() {
    wx.request({
      url: `${baseUrl}/recipes`, method: 'GET', timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200) {
          this.recipePool = res.data
          showRecipeCards(this, 'recipes', res.data)
        }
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
  }
})
