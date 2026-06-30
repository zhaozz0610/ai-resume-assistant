Page({
  data: {
    resume: null,
    atsScore: 0,
    suggestions: [],
    isGenerating: true,
    isExporting: false
  },

  onLoad(options) {
    if (options.resume) {
      try {
        const resumeData = JSON.parse(decodeURIComponent(options.resume))
        this.setData({
          resume: resumeData,
          atsScore: resumeData.atsScore || 85,
          suggestions: resumeData.suggestions || [],
          isGenerating: false
        })
        wx.setStorageSync('currentResume', resumeData)
      } catch (e) {
        console.error('解析简历数据失败', e)
        this.setData({ isGenerating: false })
      }
    }
  },

  goBack() {
    wx.navigateBack()
  },

  goHome() {
    wx.reLaunch({
      url: '/pages/index/index'
    })
  },

  copyResume() {
    if (this.data.resume) {
      wx.setClipboardData({
        data: this.data.resume.content || JSON.stringify(this.data.resume, null, 2),
        success: () => {
          wx.showToast({
            title: '已复制到剪贴板',
            icon: 'success'
          })
        }
      })
    }
  },

  saveResume() {
    if (!this.data.resume) {
      wx.showToast({
        title: '简历数据不存在',
        icon: 'none'
      })
      return
    }

    const savedResumes = wx.getStorageSync('savedResumes') || []
    const resume = Object.assign({}, this.data.resume, {
      id: this.data.resume.id || Date.now().toString(),
      savedAt: Date.now(),
      atsScore: this.data.atsScore
    })
    const filteredResumes = savedResumes.filter(item => item.id !== resume.id)
    filteredResumes.unshift(resume)
    wx.setStorageSync('savedResumes', filteredResumes)
    wx.setStorageSync('currentResume', resume)
    this.setData({ resume })

    wx.showToast({
      title: '简历已保存',
      icon: 'success'
    })
  },

  async diagnoseResume() {
    wx.navigateTo({
      url: '/pages/resume-diagnosis/resume-diagnosis'
    })
  },

  async exportPDF() {
    if (this.data.isExporting) return
    if (!this.data.resume) {
      wx.showToast({
        title: '简历数据不存在',
        icon: 'none'
      })
      return
    }

    this.setData({ isExporting: true })
    wx.showLoading({
      title: '正在生成PDF...',
      mask: true
    })

    try {
      const resume = this.data.resume
      const result = await wx.cloud.callFunction({
        name: 'generateResumePDF',
        data: {
          name: resume.name,
          targetPosition: resume.targetPosition,
          basic: resume.basic,
          sections: resume.sections,
          content: resume.content,
          atsScore: this.data.atsScore
        }
      })

      if (result.result && result.result.success) {
        const fileID = result.result.data.fileID
        wx.hideLoading()
        wx.showLoading({
          title: '正在下载...',
          mask: true
        })

        const downloadRes = await wx.cloud.downloadFile({
          fileID: fileID
        })

        wx.hideLoading()

        if (downloadRes.statusCode === 200) {
          wx.openDocument({
            filePath: downloadRes.tempFilePath,
            fileType: 'pdf',
            showMenu: true,
            success: () => {
              wx.showToast({
                title: 'PDF已生成',
                icon: 'success'
              })
            },
            fail: (err) => {
              console.error('打开文档失败:', err)
              wx.showToast({
                title: '打开PDF失败',
                icon: 'none'
              })
            }
          })
        } else {
          throw new Error('下载PDF失败')
        }
      } else {
        throw new Error((result.result && result.result.message) || '生成失败')
      }
    } catch (error) {
      console.error('导出PDF失败:', error)
      wx.hideLoading()
      wx.showToast({
        title: error.message || '导出失败',
        icon: 'none',
        duration: 3000
      })
    } finally {
      this.setData({ isExporting: false })
    }
  }
})
