const app = getApp()

Page({
  data: {
    motto: '让每一次投递\n都精准出击',
    userInfo: {},
    hasUserInfo: false,
    canIUse: wx.canIUse('button.open-type.getUserInfo'),
    features: [
      {
        icon: '✨',
        title: '智能生成',
        desc: 'AI 一键生成专业简历',
        color: '#667eea',
        action: 'goToResumeForm'
      },
      {
        icon: '🔍',
        title: 'ATS 诊断',
        desc: '模拟系统检测通过率',
        color: '#f5576c',
        action: 'goToDiagnosis'
      },
      {
        icon: '📋',
        title: '投递管理',
        desc: '追踪记录每一个机会',
        color: '#4facfe',
        action: 'goToDeliveryList'
      },
      {
        icon: '🎤',
        title: '模拟面试',
        desc: 'AI 陪练自信上场',
        color: '#00f2fe',
        action: 'goToInterview'
      }
    ]
  },

  onLoad() {
    if (app.globalData.userInfo) {
      this.setData({
        userInfo: app.globalData.userInfo,
        hasUserInfo: true
      })
    } else if (this.data.canIUse) {
      app.userInfoReadyCallback = res => {
        this.setData({
          userInfo: res.userInfo,
          hasUserInfo: true
        })
      }
    } else {
      wx.getUserInfo({
        success: res => {
          app.globalData.userInfo = res.userInfo
          this.setData({
            userInfo: res.userInfo,
            hasUserInfo: true
          })
        }
      })
    }
  },

  getUserInfo(e) {
    app.globalData.userInfo = e.detail.userInfo
    this.setData({
      userInfo: e.detail.userInfo,
      hasUserInfo: true
    })
  },

  goToResumeForm() {
    wx.navigateTo({
      url: '/pages/resume-form/resume-form'
    })
  },

  goToDeliveryList() {
    wx.navigateTo({
      url: '/pages/delivery-list/delivery-list'
    })
  },

  goToDiagnosis() {
    wx.navigateTo({
      url: '/pages/resume-diagnosis/resume-diagnosis'
    })
  },

  goToInterview() {
    wx.navigateTo({
      url: '/pages/interview/interview'
    })
  }
})
