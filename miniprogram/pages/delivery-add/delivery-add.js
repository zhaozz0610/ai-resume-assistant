const app = getApp()

Page({
  data: {
    formData: {
      company: '',
      position: '',
      date: '',
      location: '',
      salary: '',
      status: 'applied',
      notes: ''
    },
    statusOptions: [
      { value: 'applied', label: '已投递', color: '#667eea' },
      { value: 'interview', label: '面试中', color: '#f59e0b' },
      { value: 'offer', label: '已录用', color: '#10b981' },
      { value: 'rejected', label: '已拒绝', color: '#ef4444' }
    ],
    selectedStatus: 'applied'
  },

  onLoad() {
    const today = new Date()
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    this.setData({
      'formData.date': dateStr
    })
  },

  goBack() {
    wx.navigateBack()
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({
      [`formData.${field}`]: e.detail.value
    })
  },

  onStatusChange(e) {
    const value = e.currentTarget.dataset.value
    this.setData({
      'formData.status': value,
      selectedStatus: value
    })
  },

  saveDelivery() {
    const { company, position, date, status } = this.data.formData

    if (!company || !position || !date) {
      wx.showToast({
        title: '请填写必填项',
        icon: 'none'
      })
      return
    }

    const statusOption = this.data.statusOptions.find(s => s.value === status)
    const delivery = {
      id: Date.now().toString(),
      company,
      position,
      date,
      location: this.data.formData.location,
      salary: this.data.formData.salary,
      status,
      notes: this.data.formData.notes,
      statusText: (statusOption && statusOption.label) || '',
      statusColor: (statusOption && statusOption.color) || '#667eea',
      createdAt: Date.now()
    }

    const deliveries = wx.getStorageSync('deliveries') || []
    deliveries.unshift(delivery)
    wx.setStorageSync('deliveries', deliveries)

    wx.showToast({
      title: '保存成功',
      icon: 'success'
    })

    setTimeout(() => {
      wx.navigateBack()
    }, 1500)
  }
})
