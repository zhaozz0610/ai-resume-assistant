const app = getApp()

Page({
  data: {
    currentQuestion: '',
    questions: [],
    currentIndex: 0,
    userAnswer: '',
    hasAnswer: false,
    aiFeedback: '',
    isGenerating: false,
    isAnswering: false,
    chatHistory: [],
    targetPosition: '',
    totalQuestions: 5,
    score: 0
  },

  onLoad() {
    const storedResume = wx.getStorageSync('currentResume')
    if (storedResume) {
      this.setData({
        targetPosition: storedResume.targetPosition || '软件工程师'
      })
    }
    this.startInterview()
  },

  startInterview() {
    this.setData({
      isGenerating: true,
      questions: [],
      currentIndex: 0,
      chatHistory: [],
      score: 0
    })

    this.generateQuestions()
  },

  async generateQuestions() {
    const prompt = `请为应聘${this.data.targetPosition}岗位的候选人生成5个常见面试问题。问题应该涵盖：
1. 自我介绍
2. 项目经验
3. 技术能力
4. 职业规划
5. 行为面试

请只返回问题列表，每行一个问题，不要包含编号和其他内容。`

    try {
      const res = await wx.cloud.callFunction({
        name: 'generateInterview',
        data: {
          prompt,
          targetPosition: this.data.targetPosition
        }
      })

      const result = res.result || {}
      if (result.success === false) {
        this.showAIError(result.message)
        this.setDefaultQuestions()
        return
      }

      const content = (result.data && result.data.content) || result.content || ''
      const questions = content.split('\n').filter(q => q.trim())
      
      if (questions.length > 0) {
        this.setData({
          questions: questions.slice(0, 5),
          currentQuestion: questions[0],
          isGenerating: false
        })
      } else {
        this.setDefaultQuestions()
      }
    } catch (e) {
      console.error('生成问题失败', e)
      this.setDefaultQuestions()
    }
  },

  setDefaultQuestions() {
    const defaultQuestions = [
      '请简单介绍一下你自己。',
      '请说说你做过最成功的项目是什么？',
      '你为什么想来我们公司？',
      '你的职业规划是什么？',
      '你遇到过最大的挑战是什么？'
    ]
    this.setData({
      questions: defaultQuestions,
      currentQuestion: defaultQuestions[0],
      isGenerating: false
    })
  },

  onAnswerInput(e) {
    const value = e.detail.value || ''
    this.setData({
      userAnswer: value,
      hasAnswer: value.trim().length > 0
    })
  },

  async submitAnswer() {
    if (!this.data.userAnswer.trim()) {
      wx.showToast({
        title: '请先输入回答',
        icon: 'none'
      })
      return
    }

    const alreadyAnswered = this.data.chatHistory.some(
      item => item.question === this.data.currentQuestion
    )
    if (alreadyAnswered) {
      wx.showToast({
        title: '本题已回答，请点击下一题',
        icon: 'none'
      })
      return
    }

    this.setData({
      isAnswering: true
    })

    const question = this.data.currentQuestion
    const answer = this.data.userAnswer

    const prompt = `我正在准备${this.data.targetPosition}岗位的面试，请作为面试官对我的回答进行点评和评分（1-10分）。

问题：${question}

我的回答：${answer}

请给出：
1. 评分（1-10分）
2. 优点
3. 改进建议
4. 参考答案（可选）

请用简洁的语言回答。`

    try {
      const res = await wx.cloud.callFunction({
        name: 'generateInterview',
        data: {
          prompt,
          targetPosition: this.data.targetPosition
        }
      })

      const result = res.result || {}
      if (result.success === false) {
        this.showAIError(result.message)
        this.setData({
          aiFeedback: '评价失败，请检查云函数配置后重试',
          isAnswering: false,
          userAnswer: '',
          hasAnswer: false
        })
        return
      }

      const feedback = (result.data && result.data.content) || result.content || ''
      
      const historyItem = {
        question,
        answer,
        feedback,
        score: this.extractScore(feedback)
      }

      const newHistory = [...this.data.chatHistory, historyItem]
      const totalScore = this.data.score + (historyItem.score || 0)

      this.setData({
        chatHistory: newHistory,
        aiFeedback: feedback,
        isAnswering: false,
        score: totalScore,
        userAnswer: '',
        hasAnswer: false
      })

    } catch (e) {
      console.error('获取反馈失败', e)
      this.setData({
        aiFeedback: '评价失败，请稍后重试',
        isAnswering: false,
        userAnswer: '',
        hasAnswer: false
      })
    }
  },

  extractScore(feedback) {
    const patterns = [
      /评分[:：\s]*(\d+)[\/\/分]?/,
      /得分[:：\s]*(\d+)/,
      /(\d+)\s*分/,
      /(\d+)[\/\/]10/,
      /评分[:：\s]*.*?(\d+)/
    ]
    for (const pattern of patterns) {
      const match = feedback.match(pattern)
      if (match) {
        const score = parseInt(match[1])
        if (score >= 1 && score <= 10) return score
      }
    }
    return 0
  },

  nextQuestion() {
    const nextIndex = this.data.currentIndex + 1
    if (nextIndex < this.data.questions.length) {
      this.setData({
        currentIndex: nextIndex,
        currentQuestion: this.data.questions[nextIndex],
        aiFeedback: ''
      })
    } else {
      this.showResult()
    }
  },

  showResult() {
    const avgScore = Math.round(this.data.score / this.data.chatHistory.length) || 0
    wx.showModal({
      title: '面试结束',
      content: `本次面试平均得分：${avgScore}分\n\n继续练习吗？`,
      success: (res) => {
        if (res.confirm) {
          this.startInterview()
        } else {
          wx.navigateBack()
        }
      }
    })
  },

  goBack() {
    wx.navigateBack()
  },

  showAIError(message) {
    if (message && message.indexOf('MIMO_API_KEY') !== -1) {
      wx.showToast({
        title: '缺少 MIMO_API_KEY',
        icon: 'none',
        duration: 3000
      })
    } else if (message && (message.indexOf('MIMO_API_URL') !== -1 || message.indexOf('ENOTFOUND') !== -1)) {
      wx.showToast({
        title: 'MIMO_API_URL 不可用',
        icon: 'none',
        duration: 3000
      })
    } else if (message && (message.indexOf('MIMO_MODEL') !== -1 || message.indexOf('Not supported model') !== -1)) {
      wx.showToast({
        title: 'MIMO_MODEL 不支持',
        icon: 'none',
        duration: 3000
      })
    }
  }
})
