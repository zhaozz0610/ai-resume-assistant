const app = getApp()

Page({
  data: {
    delivery: null,
    statusOptions: [
      { value: 'applied', label: '已投递', color: '#667eea' },
      { value: 'interview', label: '面试中', color: '#f59e0b' },
      { value: 'offer', label: '已录用', color: '#10b981' },
      { value: 'rejected', label: '已拒绝', color: '#ef4444' }
    ]
  },

  onLoad(options) {
    if (options.id) {
      this.loadDelivery(options.id)
    }
  },

  loadDelivery(id) {
    const deliveries = wx.getStorageSync('deliveries') || []
    const delivery = deliveries.find(d => d.id === id)
    
    if (delivery) {
      this.setData({
        delivery: delivery
      })
    }
  },

  goBack() {
    wx.navigateBack()
  },

  goToEdit() {
    wx.showToast({
      title: '编辑功能开发中',
      icon: 'none'
    })
  },

  updateStatus(e) {
    const newStatus = e.currentTarget.dataset.value
    const deliveries = wx.getStorageSync('deliveries') || []
    const index = deliveries.findIndex(d => d.id === this.data.delivery.id)
    
    if (index !== -1) {
      const statusOption = this.data.statusOptions.find(s => s.value === newStatus)
      deliveries[index].status = newStatus
      deliveries[index].statusText = (statusOption && statusOption.label) || ''
      deliveries[index].statusColor = (statusOption && statusOption.color) || '#667eea'
      
      wx.setStorageSync('deliveries', deliveries)
      this.setData({
        delivery: deliveries[index]
      })
      
      wx.showToast({
        title: '状态已更新',
        icon: 'success'
      })
    }
  }
})
