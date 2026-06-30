App({
  onLaunch() {
    wx.cloud.init({
      env: 'your-cloudbase-env-id',
      traceUser: true
    })
  },
  globalData: {
    cloudEnvId: 'your-cloudbase-env-id'
  }
})
