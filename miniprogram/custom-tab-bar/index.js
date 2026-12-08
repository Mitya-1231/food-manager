Component({
  data: {
    selected: 0,
    tabs: [
      { path: '/pages/index/index', text: '首页', icon: '/assets/tab-icons/Bing-yuansu.png' },
      { path: '/pages/foods/foods', text: '食材', icon: '/assets/tab-icons/Feng-yuansu.png' },
      { path: '/pages/recipes/recipes', text: '菜谱', icon: '/assets/tab-icons/Yan-yuansu.png' },
      { path: '/pages/shopping/shopping', text: '采购', icon: '/assets/tab-icons/Shui-yuansu.png' },
      { path: '/pages/statistics/statistics', text: '统计', icon: '/assets/tab-icons/Huo-yuansu.png' }
    ]
  },
  methods: {
    switchTab(event) {
      const path = event.currentTarget.dataset.path
      wx.switchTab({ url: path, fail: () => wx.showToast({ title: '页面切换失败', icon: 'none' }) })
    }
  }
})
