const app = getApp()

Page({
  data: {
    deliveries: [],
    statusFilters: [
      { key: 'all', label: '全部', active: true },
      { key: 'applied', label: '已投递', active: false },
      { key: 'interview', label: '面试中', active: false },
      { key: 'offer', label: '已录用', active: false },
      { key: 'rejected', label: '已拒绝', active: false }
    ],
    currentFilter: 'all',
    deliveryStats: {
      total: 0,
      applied: 0,
      interview: 0,
      offer: 0,
      rejected: 0
    }
  },

  onLoad() {
    this.loadDeliveries()
  },

  onShow() {
    this.loadDeliveries()
  },

  goBack() {
    wx.navigateBack()
  },

  loadDeliveries() {
    const deliveries = wx.getStorageSync('deliveries') || []
    
    const stats = {
      total: deliveries.length,
      applied: deliveries.filter(d => d.status === 'applied').length,
      interview: deliveries.filter(d => d.status === 'interview').length,
      offer: deliveries.filter(d => d.status === 'offer').length,
      rejected: deliveries.filter(d => d.status === 'rejected').length
    }

    this.setData({
      deliveries: this.filterDeliveries(deliveries),
      deliveryStats: stats
    })
  },

  filterDeliveries(deliveries) {
    if (this.data.currentFilter === 'all') {
      return deliveries
    }
    return deliveries.filter(d => d.status === this.data.currentFilter)
  },

  setFilter(e) {
    const key = e.currentTarget.dataset.key
    this.setData({
      currentFilter: key,
      statusFilters: this.data.statusFilters.map(f => ({
        ...f,
        active: f.key === key
      }))
    })
    this.loadDeliveries()
  },

  goToAdd() {
    wx.navigateTo({
      url: '/pages/delivery-add/delivery-add'
    })
  },

  viewDelivery(e) {
    const delivery = e.currentTarget.dataset.delivery
    wx.navigateTo({
      url: `/pages/delivery-detail/delivery-detail?id=${delivery.id}`
    })
  },

  deleteDelivery(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条投递记录吗？',
      success: (res) => {
        if (res.confirm) {
          const deliveries = wx.getStorageSync('deliveries') || []
          const newDeliveries = deliveries.filter(d => d.id !== id)
          wx.setStorageSync('deliveries', newDeliveries)
          this.loadDeliveries()
          wx.showToast({
            title: '已删除',
            icon: 'success'
          })
        }
      }
    })
  }
})
