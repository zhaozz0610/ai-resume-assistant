const app = getApp()

Page({
  data: {
    formData: {
      name: '',
      gender: '',
      age: '',
      phone: '',
      email: '',
      education: '',
      school: '',
      major: '',
      graduationYear: '',
      targetPosition: '',
      workExperience: '',
      projectExperience: '',
      skills: '',
      certificates: '',
      selfAssessment: ''
    },
    isSubmitting: false,
    progress: 0
  },

  onLoad() {
    this.updateProgress()
  },

  goBack() {
    wx.navigateBack()
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    const value = e.currentTarget.dataset.value
    this.setData({
      [`formData.${field}`]: value || e.detail.value
    })
    this.updateProgress()
  },

  updateProgress() {
    const data = this.data.formData
    let filled = 0
    const total = 10

    if (data.name) filled++
    if (data.phone) filled++
    if (data.email) filled++
    if (data.targetPosition) filled++
    if (data.school) filled++
    if (data.education) filled++
    if (data.major) filled++
    if (data.workExperience) filled++
    if (data.skills) filled++
    if (data.selfAssessment) filled++

    this.setData({
      progress: Math.round((filled / total) * 100)
    })
  },

  async submitForm() {
    const data = this.data.formData

    // 基础验证
    if (!data.name || !data.targetPosition) {
      wx.showToast({
        title: '请填写姓名和目标职位',
        icon: 'none'
      })
      return
    }

    this.setData({ isSubmitting: true })

    wx.showLoading({
      title: 'AI 正在生成简历...',
      mask: true
    })

    try {
      const result = await this.callGenerateResume(data)

      wx.hideLoading()

      if (result.success) {
        wx.navigateTo({
          url: `/pages/resume-result/resume-result?resume=${encodeURIComponent(JSON.stringify(result.data))}`
        })
      } else {
        this.showGenerateFailModal(result.message || '生成失败，请稍后重试', data)
      }
    } catch (err) {
      wx.hideLoading()
      console.error(err)
      const errMsg = err.errMsg || err.message || ''
      this.showGenerateFailModal(errMsg || '网络错误，请重试', data)
    } finally {
      this.setData({ isSubmitting: false })
    }
  },

  showGenerateFailModal(message, data) {
    const isConfigError = message.indexOf('MIMO_API_KEY') !== -1
    const isApiUrlError = message.indexOf('MIMO_API_URL') !== -1 || message.indexOf('ENOTFOUND') !== -1
    const isNotFoundError = message.indexOf('API 请求失败: 404') !== -1
    const isModelError = message.indexOf('MIMO_MODEL') !== -1 || message.indexOf('Not supported model') !== -1
    const isFunctionTimeout = message.indexOf('FUNCTIONS_TIME_LIMIT_EXCEEDED') !== -1 || message.indexOf('timed out after 3 seconds') !== -1 || message.indexOf('Invoking task timed out') !== -1
    wx.showModal({
      title: (isConfigError || isApiUrlError || isNotFoundError || isModelError || isFunctionTimeout) ? '云函数配置错误' : '生成失败',
      content: isConfigError
        ? 'generateResume 云函数缺少 MIMO_API_KEY 环境变量。配置并重新部署后即可生成。是否先使用示例简历预览？'
        : (isApiUrlError || isNotFoundError)
          ? 'generateResume 云函数的 MIMO_API_URL 接口地址或路径不可用。请填写 mimo 官方 chat/completions 完整地址，并把超时时间调到 60 秒。是否先使用示例简历预览？'
          : isModelError
            ? 'generateResume 云函数的 MIMO_MODEL 模型名不受支持。请到 mimo 后台复制可用模型 ID 后重新部署。是否先使用示例简历预览？'
            : isFunctionTimeout
              ? 'generateResume 云函数仍在 3 秒后超时。请在云函数配置里把超时时间改为 60 秒，保存并重新部署。是否先使用示例简历预览？'
        : `${message}\n\n是否先使用示例简历预览？`,
      confirmText: '使用示例',
      cancelText: '知道了',
      success: (res) => {
        if (res.confirm) {
          const mockData = this.generateMockResume(data)
          wx.navigateTo({
            url: `/pages/resume-result/resume-result?resume=${encodeURIComponent(JSON.stringify(mockData))}`
          })
        }
      }
    })
  },

  async callGenerateResume(data) {
    const res = await wx.cloud.callFunction({
      name: 'generateResume',
      data: {
        name: data.name,
        targetPosition: data.targetPosition,
        education: {
          level: data.education,
          school: data.school,
          major: data.major,
          graduationYear: data.graduationYear
        },
        workExperience: data.workExperience,
        projectExperience: data.projectExperience,
        skills: data.skills,
        certificates: data.certificates,
        selfAssessment: data.selfAssessment,
        phone: data.phone,
        email: data.email
      }
    })
    return res.result || {}
  },

  generateMockResume(data) {
    const name = data.name || '张三'
    const position = data.targetPosition || '前端开发工程师'
    const schoolLine = data.school || data.major || data.education || data.graduationYear
      ? `${data.school || '待补充学校'} · ${data.major || '待补充专业'}\n${data.education || '待补充学历'} · ${data.graduationYear || '待补充毕业年份'}`
      : '待补充：请填写学校、专业、学历和毕业年份'
    const sections = [
      {
        title: '教育背景',
        content: schoolLine
      },
      {
        title: '工作经历',
        content: data.workExperience || '待补充：请填写真实的公司/岗位、时间、职责、工具和结果'
      },
      {
        title: '项目经验',
        content: data.projectExperience || '待补充：请填写真实项目名称、你的角色、使用技术和产出'
      },
      {
        title: '专业技能',
        content: data.skills || '待补充：请填写与目标职位相关的真实技能'
      },
      {
        title: '证书奖项',
        content: data.certificates || '待补充：如无相关证书奖项，可删除该小节'
      },
      {
        title: '自我评价',
        content: data.selfAssessment || `面向${position}持续补充岗位相关经历。建议用真实项目、课程、实习或作品说明能力。`
      }
    ]

    const content = `【个人信息】
姓名：${name}
目标职位：${position}
电话：${data.phone || '待补充'}
邮箱：${data.email || '待补充'}

【教育背景】
${schoolLine}

【工作经历】
${data.workExperience || '待补充：请填写真实的公司/岗位、时间、职责、工具和结果'}

【项目经验】
${data.projectExperience || '待补充：请填写真实项目名称、你的角色、使用技术和产出'}

【专业技能】
${data.skills || '待补充：请填写与目标职位相关的真实技能'}

【证书奖项】
${data.certificates || '待补充：如无相关证书奖项，可删除该小节'}

【自我评价】
${data.selfAssessment || `面向${position}持续补充岗位相关经历。建议用真实项目、课程、实习或作品说明能力。`}`

    return {
      name,
      targetPosition: position,
      basic: {
        phone: data.phone || '',
        email: data.email || ''
      },
      sections,
      content,
      atsScore: 68,
      suggestions: [
        { text: '这是按你已填写信息生成的兜底预览，未自动补任何公司、项目或数据' },
        { text: '建议补充真实经历后重新生成，尤其是工作/项目中的职责、工具和结果' },
        { text: '如没有量化数据，可以写清交付物和协作对象，不要硬写百分比' }
      ]
    }
  }
})
