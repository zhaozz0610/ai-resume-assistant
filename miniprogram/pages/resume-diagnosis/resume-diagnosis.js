const app = getApp()

const JOB_KEYWORD_GROUPS = [
  {
    aliases: ['前端', 'web', 'h5', '小程序'],
    keywords: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'Vue', 'React', '小程序', '组件化', '工程化', '性能优化', 'Webpack', 'Vite']
  },
  {
    aliases: ['后端', '服务端', 'java', 'python', 'go'],
    keywords: ['Java', 'Python', 'Go', 'Spring', 'MySQL', 'Redis', '微服务', '接口设计', '数据库', '缓存', '消息队列', '高并发']
  },
  {
    aliases: ['产品', '产品经理', 'pm'],
    keywords: ['需求分析', '用户研究', '竞品分析', '原型设计', '数据分析', 'PRD', '项目推进', '用户体验', 'A/B测试']
  },
  {
    aliases: ['测试', '测试工程师', 'qa'],
    keywords: ['功能测试', '自动化测试', '接口测试', '性能测试', '测试用例', '缺陷管理', 'Postman', 'JMeter', 'JUnit']
  },
  {
    aliases: ['设计', 'ui', 'ux', '交互'],
    keywords: ['Figma', 'Sketch', 'UI设计', '交互设计', '用户体验', '设计规范', '原型设计', '可用性测试']
  },
  {
    aliases: ['运营', '新媒体', '内容'],
    keywords: ['用户运营', '内容运营', '活动策划', '数据分析', '增长', '转化率', '社群', '复盘']
  }
]

const GENERAL_KEYWORDS = ['项目经验', '工作经历', '实习经历', '教育经历', '专业技能', '成果', '职责']
const KEYWORD_ALIASES = {
  项目经验: ['项目经历', '项目'],
  工作经历: ['工作经验', '任职', '岗位'],
  实习经历: ['实习经验', '实习'],
  教育经历: ['教育背景', '学历', '院校', '专业'],
  专业技能: ['技能', '技术栈', '工具'],
  成果: ['业绩', '提升', '优化', '增长', '降低', '完成'],
  职责: ['负责', '主导', '参与', '推进', '协作']
}
const ACTION_WORDS = ['负责', '主导', '参与', '独立', '协作', '搭建', '优化', '设计', '开发', '推进', '落地', '维护']
const METRIC_PATTERN = /\d+(\.\d+)?\s*(%|人|个|次|万|千|元|天|周|月|年|小时|h|k|w)/i

Page({
  data: {
    resume: null,
    diagnosis: null,
    isAnalyzing: true,
    keywords: [],
    suggestions: [],
    targetPosition: '',
    resumeContent: '',
    isUploading: false,
    fileName: '',
    parsedMeta: null
  },

  onLoad(options) {
    if (options.resume) {
      try {
        const resumeData = JSON.parse(decodeURIComponent(options.resume))
        this.setData({
          resume: resumeData
        })
        this.analyzeResume(resumeData)
      } catch (e) {
        console.error('解析简历数据失败', e)
        this.showInputForm()
      }
    } else {
      this.showInputForm()
    }
  },

  showInputForm() {
    this.setData({
      isAnalyzing: false,
      diagnosis: null
    })
  },

  onPositionInput(e) {
    this.setData({
      targetPosition: e.detail.value
    })
  },

  onContentInput(e) {
    this.setData({
      resumeContent: e.detail.value
    })
  },

  choosePDF() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['pdf'],
      success: (res) => {
        const file = res.tempFiles[0]
        this.uploadPDF(file)
      },
      fail: () => {
        wx.showToast({
          title: '选择文件失败',
          icon: 'none'
        })
      }
    })
  },

  async uploadPDF(file) {
    this.setData({
      isUploading: true,
      fileName: file.name,
      uploadError: null
    })

    wx.showLoading({
      title: '正在上传...',
      mask: true
    })

    try {
      const safeFileName = String(file.name || 'resume.pdf').replace(/[\\/:*?"<>|]/g, '_')
      const cloudPath = `resumes/${Date.now()}-${safeFileName}`
      
      let uploadRes
      try {
        uploadRes = await wx.cloud.uploadFile({
          config: this.getCloudConfig(),
          cloudPath: cloudPath,
          filePath: file.path
        })
      } catch (uploadErr) {
        console.error('文件上传失败:', uploadErr)
        this.handleUploadError(uploadErr)
        return
      }

      wx.showLoading({
        title: '正在解析PDF...',
        mask: true
      })

      let parseRes
      try {
        parseRes = await wx.cloud.callFunction({
          config: this.getCloudConfig(),
          name: 'parsePDF',
          timeout: 30000,
          data: {
            fileID: uploadRes.fileID,
            maxPages: 3
          }
        })
      } catch (callErr) {
        console.error('云函数调用失败:', callErr)
        this.handleCallFunctionError(callErr)
        return
      }

      if (parseRes.result && parseRes.result.success) {
        const parsedData = parseRes.result.data || {}
        const text = parsedData.text || ''
        const warnings = parsedData.warnings || []
        
        this.setData({
          resumeContent: text,
          uploadError: null,
          parsedMeta: {
            numPages: parsedData.numPages || 0,
            textLength: parsedData.textLength || text.length,
            warnings: warnings
          }
        })
        
        if (text.trim()) {
          if (warnings.length > 0) {
            wx.showModal({
              title: '解析完成',
              content: warnings.join('\n\n'),
              showCancel: false,
              confirmText: '知道了'
            })
          } else {
            wx.showToast({
              title: '解析成功',
              icon: 'success'
            })
          }
        } else {
          this.handleParseEmpty()
        }
      } else {
        const errorCode = (parseRes.result && parseRes.result.errorCode) || ''
        const message = (parseRes.result && parseRes.result.message) || '解析失败'
        const debugInfo = parseRes.result && parseRes.result.debugInfo
        this.handleParseError(errorCode, message, debugInfo)
      }
    } catch (err) {
      console.error('未知错误:', err)
      this.handleParseError('UNKNOWN', '操作失败，请重试')
    } finally {
      wx.hideLoading()
      this.setData({ isUploading: false })
    }
  },

  handleUploadError(err) {
    const errMsg = err.errMsg || err.message || ''
    let title = '上传失败'
    let content = '文件上传失败，请检查网络后重试。\n\n也可以直接粘贴简历内容到下方输入框。'

    if (errMsg.includes('auth') || errMsg.includes('permission') || errMsg.includes('denied')) {
      title = '权限不足'
      content = '云存储权限不足，请检查云开发环境配置。\n\n临时方案：直接粘贴简历内容到下方输入框。'
    } else if (errMsg.includes('file size')) {
      title = '文件过大'
      content = 'PDF文件大小超出限制，请压缩后重试。\n\n也可以直接粘贴简历内容到下方输入框。'
    } else if (errMsg.includes('network') || errMsg.includes('timeout')) {
      title = '网络异常'
      content = '网络连接不稳定，请检查网络后重试。\n\n也可以直接粘贴简历内容到下方输入框。'
    }

    wx.showModal({
      title,
      content: this.appendErrorDetail(content, err),
      confirmText: '知道了',
      showCancel: false,
      success: () => {
        this.setData({
          uploadError: {
            type: 'UPLOAD_FAILED',
            message: title
          }
        })
      }
    })
  },

  handleCallFunctionError(err) {
    const errMsg = err.errMsg || err.message || ''
    let title = '云函数调用失败'
    let content = 'parsePDF 云函数调用失败，请检查：\n\n1. 云函数 parsePDF 是否已部署\n2. 云开发环境是否正确\n3. 网络连接是否正常\n\n临时方案：直接粘贴简历内容到下方输入框。'

    if (errMsg.includes('not found') || errMsg.includes('NotFound') || errMsg.includes('不存在')) {
      title = '云函数未部署'
      content = 'parsePDF 云函数未找到，请在云开发控制台部署该云函数（需安装 pdf-parse 依赖）。\n\n临时方案：直接粘贴简历内容到下方输入框。'
    } else if (errMsg.includes('timeout') || errMsg.includes('超时') || errMsg.includes('FUNCTIONS_TIME_LIMIT_EXCEEDED')) {
      title = '云函数超时'
      content = 'parsePDF 云函数仍在 3 秒后被平台终止。请在云开发控制台把 parsePDF 的超时时间改为 30 秒，并重新上传部署。\n\n临时方案：直接粘贴简历内容到下方输入框。'
    } else if (errMsg.includes('network') || errMsg.includes('ENOTFOUND')) {
      title = '网络异常'
      content = '网络连接不稳定，无法调用云函数。\n\n临时方案：直接粘贴简历内容到下方输入框。'
    }

    wx.showModal({
      title,
      content: this.appendErrorDetail(content, err),
      confirmText: '知道了',
      showCancel: false,
      success: () => {
        this.setData({
          uploadError: {
            type: 'CALL_FUNCTION_FAILED',
            message: title
          }
        })
      }
    })
  },

  handleParseEmpty() {
    wx.showModal({
      title: '无法提取文字',
      content: '当前PDF未识别到可复制文字，可能是以下原因：\n\n• 扫描件或图片型PDF\n• PDF设置了复制限制\n• 特殊字体导致无法提取\n\n建议：\n1. 使用可复制文字的PDF版本\n2. 手动粘贴简历内容到下方输入框\n3. 将图片转文字后再上传',
      confirmText: '知道了',
      showCancel: false,
      success: () => {
        this.setData({
          uploadError: {
            type: 'no_text',
            message: '无法识别文字，请手动输入'
          }
        })
      }
    })
  },

  handleParseError(errorCode, message, debugInfo) {
    let title = '解析失败'
    let content = message
    
    switch (errorCode) {
      case 'PDF_NO_TEXT':
        title = '无法提取文字'
        content = '当前PDF未识别到可复制文字，可能是扫描件、图片型PDF或受复制限制。\n\n建议：\n1. 使用可复制文字的PDF版本\n2. 将简历内容复制粘贴到下方输入框\n3. 确认PDF没有加密或权限限制'
        break
      case 'PDF_TEXT_TOO_SHORT':
        title = '内容过少'
        content = '识别到的文字内容极少，可能是扫描件或字体映射问题。\n\n建议：\n1. 检查PDF是否为可复制文字版本\n2. 手动粘贴简历内容\n3. 尝试导出为Word后再转换为PDF'
        break
      case 'PARSE_FAILED':
        title = '解析异常'
        content = 'PDF解析过程中出现异常，请尝试其他PDF文件，或直接粘贴简历内容到下方输入框。'
        break
      case 'DEPENDENCY_MISSING':
        title = '云函数依赖缺失'
        content = 'parsePDF 云函数缺少 pdf-parse 依赖，请重新上传并部署：云端安装依赖。\n\n临时方案：直接粘贴简历内容到下方输入框。'
        break
      case 'DOWNLOAD_FAILED':
        title = '文件读取失败'
        content = 'PDF 已上传，但云函数读取文件失败，请检查云存储文件权限或重新上传。\n\n临时方案：直接粘贴简历内容到下方输入框。'
        break
      case 'PDF_TOO_LARGE':
        title = '文件过大'
        content = 'PDF 文件过大，请压缩到 8MB 以内后重试，或直接粘贴简历内容到下方输入框。'
        break
      default:
        content = message + '\n\n建议尝试其他PDF文件，或直接粘贴简历内容。'
    }

    wx.showModal({
      title,
      content: this.appendDebugDetail(content, debugInfo),
      confirmText: '知道了',
      showCancel: false,
      success: () => {
        this.setData({
          uploadError: {
            type: errorCode,
            message: title
          }
        })
      }
    })
  },

  getCloudEnvId() {
    return (app.globalData && app.globalData.cloudEnvId) || 'your-cloudbase-env-id'
  },

  getCloudConfig() {
    return {
      env: this.getCloudEnvId()
    }
  },

  getErrorDetail(err) {
    if (!err) {
      return ''
    }

    const parts = []
    if (err.errCode !== undefined) {
      parts.push(`errCode: ${err.errCode}`)
    }
    if (err.errMsg) {
      parts.push(`errMsg: ${err.errMsg}`)
    } else if (err.message) {
      parts.push(`message: ${err.message}`)
    }
    if (err.requestID || err.requestId) {
      parts.push(`requestID: ${err.requestID || err.requestId}`)
    }

    return parts.join('\n')
  },

  appendErrorDetail(content, err) {
    const detail = this.getErrorDetail(err)
    return detail ? `${content}\n\n调试信息：\n${detail.slice(0, 300)}` : content
  },

  appendDebugDetail(content, debugInfo) {
    if (!debugInfo) {
      return content
    }

    const detail = []
    if (debugInfo.errorMessage) {
      detail.push(`error: ${debugInfo.errorMessage}`)
    }
    if (debugInfo.byteLength !== undefined) {
      detail.push(`fileSize: ${debugInfo.byteLength}`)
    }
    if (debugInfo.numPages !== undefined) {
      detail.push(`pages: ${debugInfo.numPages}`)
    }
    if (debugInfo.parsedMaxPages !== undefined) {
      detail.push(`parsedMaxPages: ${debugInfo.parsedMaxPages}`)
    }

    return detail.length > 0 ? `${content}\n\n调试信息：\n${detail.join('\n').slice(0, 300)}` : content
  },

  startDiagnosis() {
    const { targetPosition, resumeContent } = this.data

    if (!targetPosition.trim()) {
      wx.showToast({
        title: '请输入目标职位',
        icon: 'none'
      })
      return
    }

    if (!resumeContent.trim()) {
      wx.showToast({
        title: '请输入简历内容',
        icon: 'none'
      })
      return
    }

    this.setData({ isAnalyzing: true })

    const mockResume = {
      targetPosition,
      content: resumeContent
    }

    setTimeout(() => {
      this.analyzeResume(mockResume)
    }, 800)
  },

  analyzeResume(resume) {
    const content = this.normalizeContent(resume.content || JSON.stringify(resume))
    const targetPosition = (resume.targetPosition || '').trim()

    const keywords = this.extractKeywords(targetPosition, content)
    const matchedKeywords = keywords.filter(keyword => this.hasKeyword(content, keyword))
    const unmatchedKeywords = keywords.filter(keyword => !this.hasKeyword(content, keyword))
    const sectionAnalysis = this.analyzeSections(content)
    const evidenceAnalysis = this.analyzeEvidence(content)
    const score = this.calculateScore({
      matchedCount: matchedKeywords.length,
      totalKeywords: keywords.length,
      sectionAnalysis,
      evidenceAnalysis,
      contentLength: content.length
    })

    const diagnosis = {
      score,
      totalKeywords: keywords.length,
      matchedCount: matchedKeywords.length,
      unmatchedCount: unmatchedKeywords.length,
      contentLength: content.length,
      sectionCount: sectionAnalysis.present.length,
      metricCount: evidenceAnalysis.metricCount
    }

    const suggestions = this.generateSuggestions(targetPosition, content, unmatchedKeywords, sectionAnalysis, evidenceAnalysis)

    this.setData({
      diagnosis,
      keywords: {
        matched: matchedKeywords,
        unmatched: unmatchedKeywords
      },
      suggestions,
      isAnalyzing: false
    })
  },

  normalizeContent(content) {
    return String(content || '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/[ \t\f\v]+/g, ' ')
      .trim()
  },

  extractKeywords(position, content) {
    const lowerPosition = position.toLowerCase()
    const matchedGroups = JOB_KEYWORD_GROUPS.filter(group =>
      group.aliases.some(alias => lowerPosition.includes(alias.toLowerCase()))
    )
    const keywordSet = new Set()

    matchedGroups.forEach(group => {
      group.keywords.forEach(keyword => keywordSet.add(keyword))
    })

    this.extractPositionTokens(position).forEach(keyword => keywordSet.add(keyword))
    GENERAL_KEYWORDS.forEach(keyword => keywordSet.add(keyword))

    if (matchedGroups.length === 0 && content) {
      JOB_KEYWORD_GROUPS.forEach(group => {
        group.keywords.forEach(keyword => {
          if (this.hasKeyword(content, keyword)) {
            keywordSet.add(keyword)
          }
        })
      })
    }

    return Array.from(keywordSet).filter(Boolean).slice(0, 22)
  },

  extractPositionTokens(position) {
    return String(position || '')
      .split(/[\s,，/|｜、\-—_]+/)
      .map(token => token.trim())
      .filter(token => token.length >= 2 && !/工程师|专员|岗位|职位|招聘/.test(token))
  },

  hasKeyword(content, keyword) {
    const lowerContent = content.toLowerCase()
    const candidates = [keyword, ...(KEYWORD_ALIASES[keyword] || [])]
    return candidates.some(candidate => lowerContent.includes(String(candidate || '').toLowerCase()))
  },

  analyzeSections(content) {
    const sections = [
      { name: '基础信息', pattern: /电话|邮箱|微信|手机号|联系方式|Email/i },
      { name: '教育经历', pattern: /教育|学历|本科|硕士|博士|大专|院校|专业/ },
      { name: '技能清单', pattern: /技能|技术栈|工具|证书|语言/ },
      { name: '经历描述', pattern: /工作经历|实习经历|项目经历|项目经验|校园经历/ },
      { name: '成果贡献', pattern: /成果|业绩|提升|优化|增长|降低|完成|负责|主导/ }
    ]
    const present = sections.filter(section => section.pattern.test(content)).map(section => section.name)
    const missing = sections.filter(section => !section.pattern.test(content)).map(section => section.name)
    return { present, missing, total: sections.length }
  },

  analyzeEvidence(content) {
    const metricMatches = content.match(new RegExp(METRIC_PATTERN.source, 'ig')) || []
    const actionMatches = ACTION_WORDS.filter(word => content.includes(word))
    return {
      metricCount: metricMatches.length,
      actionCount: actionMatches.length,
      actionWords: actionMatches
    }
  },

  calculateScore({ matchedCount, totalKeywords, sectionAnalysis, evidenceAnalysis, contentLength }) {
    const keywordScore = (matchedCount / Math.max(totalKeywords, 1)) * 45
    const sectionScore = (sectionAnalysis.present.length / Math.max(sectionAnalysis.total, 1)) * 25
    const actionScore = Math.min(10, evidenceAnalysis.actionCount * 2)
    const metricScore = Math.min(10, evidenceAnalysis.metricCount * 4)
    const lengthScore = contentLength >= 1200 ? 10 : contentLength >= 800 ? 8 : contentLength >= 500 ? 5 : 2

    return Math.min(100, Math.round(keywordScore + sectionScore + actionScore + metricScore + lengthScore))
  },

  generateSuggestions(position, content, unmatchedKeywords, sectionAnalysis, evidenceAnalysis) {
    const suggestions = []

    if (unmatchedKeywords.length > 0) {
      const displayKeywords = unmatchedKeywords.slice(0, 8)
      suggestions.push({
        type: 'warning',
        title: '关键词缺失',
        content: `优先补充与“${position}”真实相关的技能或岗位词：${displayKeywords.join('、')}。只写你确实掌握或经历过的内容。`
      })
    }

    if (sectionAnalysis.missing.length > 0) {
      suggestions.push({
        type: 'info',
        title: '结构不完整',
        content: `建议补齐这些模块：${sectionAnalysis.missing.join('、')}，方便 ATS 识别简历层次。`
      })
    }

    if (content.length < 800) {
      suggestions.push({
        type: 'info',
        title: '内容较短',
        content: '当前可分析文本偏少，建议补充真实的项目背景、职责、工具、动作和结果。'
      })
    }

    if (evidenceAnalysis.metricCount === 0) {
      suggestions.push({
        type: 'tip',
        title: '缺乏数据量化',
        content: '如有真实数据，建议补充人数、次数、金额、周期或提升幅度；没有数据不要硬写'
      })
    }

    if (evidenceAnalysis.actionCount < 3) {
      suggestions.push({
        type: 'tip',
        title: '动作表达不足',
        content: `建议用动作词描述贡献，例如：${ACTION_WORDS.slice(0, 8).join('、')}，避免只罗列名词。`
      })
    }

    if (suggestions.length === 0) {
      suggestions.push({
        type: 'success',
        title: '简历优秀',
        content: '简历结构、关键词和证据表达较完整，投递前可按具体 JD 微调排序。'
      })
    }

    return suggestions.slice(0, 5)
  },

  goBack() {
    wx.navigateBack()
  },

  optimizeResume() {
    wx.showToast({
      title: 'AI优化功能开发中',
      icon: 'none'
    })
  }
})
