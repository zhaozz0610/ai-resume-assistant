// 云函数入口文件
const cloud = require('wx-server-sdk')
const https = require('https')
const { URL } = require('url')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// mimo API 配置：URL 和 Key 都通过云函数环境变量配置，避免把不可用域名写死。
const MIMO_API_URL = process.env.MIMO_API_URL
const MIMO_API_KEY = process.env.MIMO_API_KEY
const MIMO_MODEL = process.env.MIMO_MODEL

exports.main = async (event, context) => {
  const {
    name,
    targetPosition,
    education,
    workExperience,
    projectExperience,
    skills,
    certificates,
    selfAssessment
  } = event

  try {
    // 构建 prompt
    const prompt = buildResumePrompt({
      name,
      targetPosition,
      education,
      workExperience,
      projectExperience,
      skills,
      certificates,
      selfAssessment
    })

    // 调用 mimo API
    const response = await callMimoAPI(prompt)

    // 解析 AI 返回的简历内容，并标记可能由模型补写的量化数据
    const resumeContent = markUnsupportedMetrics(parseAIResponse(response), {
      name,
      targetPosition,
      education,
      workExperience,
      projectExperience,
      skills,
      certificates,
      selfAssessment
    })

    // 计算 ATS 评分
    const atsScore = calculateATSScore(targetPosition, resumeContent)

    // 生成改进建议
    const suggestions = generateSuggestions(targetPosition, resumeContent)

    return {
      success: true,
      data: {
        name,
        targetPosition,
        basic: {
          phone: event.phone || '',
          email: event.email || ''
        },
        content: resumeContent,
        atsScore,
        suggestions,
        sections: formatResumeSections(resumeContent)
      }
    }
  } catch (error) {
    console.error('生成简历失败:', error)
    return {
      success: false,
      message: error.message || '生成失败，请稍后重试'
    }
  }
}

function buildResumePrompt(data) {
  return `你是一位专业的中文简历编辑。你的任务是“改写和整理用户已提供的信息”，不是创作候选人经历。

## 真实性硬规则
1. 只能使用下方用户填写的信息，不得虚构学校、公司、职位、项目名称、时间、证书、奖项、技术栈、业务结果、用户量、金额、百分比等事实。
2. 用户没有填写的字段，不要补默认示例；可省略该小节，或写“待补充：请填写……”。姓名和目标职位除外。
3. 只有用户原文出现了数字或明确结果时，才可以保留或轻微润色量化成果。不要编造“提升30%”“服务10万+”“99.9%”这类数据。
4. 可以把口语表达改成简历表达，但不得改变事实含义。
5. 不要使用“负责多个大型项目”“具备丰富经验”“精通全栈”等泛化夸张句，除非用户原文明确支持。
6. 输出要像真实投递简历：克制、短句、条目化、少形容词，不要像 AI 总结稿。

## 候选人基本信息
- 姓名：${data.name}
- 目标职位：${data.targetPosition}

## 教育背景
- 学历：${(data.education && data.education.level) || '未填写'}
- 学校：${(data.education && data.education.school) || '未填写'}
- 专业：${(data.education && data.education.major) || '未填写'}
- 毕业年份：${(data.education && data.education.graduationYear) || '未填写'}

## 工作/实习经历
${data.workExperience || '未填写'}

## 项目经验
${data.projectExperience || '未填写'}

## 专业技能
${data.skills || '未填写'}

## 证书奖项
${data.certificates || '未填写'}

## 自我评价
${data.selfAssessment || '未填写'}

## 编辑要求
1. 每条经历尽量压缩到 1-2 行，优先使用用户原文里的动词和事实。
2. 针对目标职位补充关键词时，只能补充“技能类别/岗位关键词”，不能补事实经历。
3. 如果工作经历或项目经验太少，请保留“待补充：建议补充职责、使用工具、结果”。
4. 不要输出解释、免责声明、Markdown 表格或代码块。

请生成一份完整的中文简历，格式如下：
---
【个人信息】
姓名：${data.name}
目标职位：${data.targetPosition}

【教育背景】
...

【工作经历】
...

【项目经验】
...

【专业技能】
...

【自我评价】
...
---`
}

async function callMimoAPI(prompt) {
  if (!MIMO_API_KEY) {
    throw new Error('缺少 MIMO_API_KEY 环境变量')
  }

  if (!MIMO_API_URL) {
    throw new Error('缺少 MIMO_API_URL 环境变量，请填写 mimo 官方 chat/completions 接口地址')
  }

  if (!MIMO_MODEL) {
    throw new Error('缺少 MIMO_MODEL 环境变量，请填写 mimo 后台支持的模型 ID')
  }

  const result = await postJson(normalizeChatCompletionsUrl(MIMO_API_URL), {
    model: MIMO_MODEL,
    messages: [
      {
        role: 'user',
        content: prompt
      }
    ],
    temperature: 0.2,
    max_tokens: 2000
  }, {
    Authorization: `Bearer ${MIMO_API_KEY}`
  })

  return getAIContent(result)
}

function postJson(url, data, extraHeaders) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url)
    const body = JSON.stringify(data)
    const req = https.request({
      method: 'POST',
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      port: parsedUrl.port || 443,
      headers: Object.assign({
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }, extraHeaders || {}),
      timeout: 55000
    }, (res) => {
      let raw = ''
      res.setEncoding('utf8')
      res.on('data', chunk => {
        raw += chunk
      })
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(formatApiError(res.statusCode, raw, parsedUrl)))
          return
        }
        try {
          resolve(JSON.parse(raw))
        } catch (error) {
          reject(new Error('API 返回内容不是有效 JSON'))
        }
      })
    })

    req.on('error', error => {
      if (error.code === 'ENOTFOUND') {
        reject(new Error(`MIMO_API_URL 域名无法解析：${parsedUrl.hostname}。请检查接口地址是否写错，当前不要使用 api.mimo.com`))
        return
      }
      reject(error)
    })
    req.on('timeout', () => {
      req.destroy(new Error('API 请求超时'))
    })
    req.write(body)
    req.end()
  })
}

function normalizeChatCompletionsUrl(url) {
  const parsedUrl = new URL(url)
  const pathname = parsedUrl.pathname.replace(/\/+$/, '')
  if (!pathname) {
    parsedUrl.pathname = '/v1/chat/completions'
  } else if (pathname === '/v1') {
    parsedUrl.pathname = '/v1/chat/completions'
  }
  return parsedUrl.toString()
}

function formatApiError(statusCode, raw, parsedUrl) {
  if (statusCode === 404) {
    return `API 请求失败: 404。当前接口路径 ${parsedUrl.pathname} 不存在，请检查 MIMO_API_URL 是否为官方 chat/completions 完整地址`
  }

  const body = String(raw || '').replace(/\s+/g, ' ').trim()
  const isHtml = body.indexOf('<html') !== -1 || body.indexOf('<!DOCTYPE') !== -1
  if (isHtml) {
    return `API 请求失败: ${statusCode}。服务端返回 HTML 页面，请检查 MIMO_API_URL 是否填成了网页地址或错误路径`
  }

  return `API 请求失败: ${statusCode} ${body.slice(0, 300)}`
}

function getAIContent(result) {
  if (
    result &&
    result.choices &&
    result.choices[0] &&
    result.choices[0].message &&
    result.choices[0].message.content
  ) {
    return result.choices[0].message.content
  }
  return ''
}

function parseAIResponse(content) {
  // 提取简历内容（去掉标记）
  let resumeContent = content
  if (content.includes('---')) {
    const parts = content.split('---')
    if (parts.length >= 3) {
      resumeContent = parts.slice(1, -1).join('---\n')
    }
  }
  return resumeContent.trim()
}

function markUnsupportedMetrics(content, sourceData) {
  const sourceText = [
    sourceData.name,
    sourceData.targetPosition,
    sourceData.workExperience,
    sourceData.projectExperience,
    sourceData.skills,
    sourceData.certificates,
    sourceData.selfAssessment,
    sourceData.education && sourceData.education.level,
    sourceData.education && sourceData.education.school,
    sourceData.education && sourceData.education.major,
    sourceData.education && sourceData.education.graduationYear
  ].filter(Boolean).join('\n')

  const sourceNumbers = extractNumberTokens(sourceText)
  return content.split('\n').map(line => {
    const numbers = extractNumberTokens(line)
    const hasMetricUnit = /\d[\d.,]*\s*(%|％|人|个|次|元|万|小时|天|月|年|k|K|\+)/.test(line)
    const hasUnsupportedNumber = numbers.some(number => sourceNumbers.indexOf(number) === -1)

    if (hasMetricUnit && hasUnsupportedNumber && !line.includes('待核实')) {
      return `${line}（待核实：该数字未在原始填写信息中出现）`
    }

    return line
  }).join('\n')
}

function extractNumberTokens(text) {
  const matches = String(text || '').match(/\d+(?:\.\d+)?/g)
  return matches || []
}

function calculateATSScore(targetPosition, content) {
  // 简单的 ATS 评分逻辑
  const positionKeywords = extractKeywords(targetPosition)
  const contentLower = content.toLowerCase()
  
  let matchedKeywords = 0
  positionKeywords.forEach(keyword => {
    if (contentLower.includes(keyword.toLowerCase())) {
      matchedKeywords++
    }
  })

  // 基础分 + 关键词匹配分
  const baseScore = 60
  const keywordScore = Math.min(30, (matchedKeywords / Math.max(positionKeywords.length, 1)) * 30)
  const lengthScore = content.length > 500 ? 10 : Math.round((content.length / 500) * 10)

  return Math.min(100, Math.round(baseScore + keywordScore + lengthScore))
}

function extractKeywords(position) {
  // 提取职位关键词
  const keywords = position
    .replace(/[工程师|开发|设计|经理|主管|专员|助理]/g, '')
    .split(/[,，\s]+/)
    .filter(k => k.length > 1)
  
  // 添加原始职位词
  keywords.push(position)
  return keywords
}

function generateSuggestions(targetPosition, content) {
  const suggestions = []

  // 检查简历长度
  if (content.length < 300) {
    suggestions.push({
      text: '简历内容较少，建议补充真实的职责、工具、项目背景和结果'
    })
  }

  // 检查是否有数据量化
  if (!/\d+[%℃人个次元]/.test(content)) {
    suggestions.push({
      text: '如果你有真实数据，可以补充人数、次数、金额、周期或提升幅度；没有数据就不要硬写'
    })
  }

  // 检查技能匹配
  const hasSkills = content.includes('技能') || content.includes('掌握')
  if (!hasSkills) {
    suggestions.push({
      text: '建议补充与目标职位相关的真实技能、工具或证书'
    })
  }

  // 默认建议
  if (suggestions.length === 0) {
    suggestions.push({
      text: '简历结构已基本完整，投递前可按具体岗位补充真实关键词'
    })
  }

  return suggestions
}

function formatResumeSections(content) {
  // 简单解析简历内容为结构化 sections
  const sections = []
  const sectionTitles = ['教育背景', '工作经历', '项目经验', '专业技能', '证书奖项', '自我评价']

  sectionTitles.forEach(title => {
    const regex = new RegExp(`【${title}】([\\s\\S]*?)(?=【|$)`, 'i')
    const match = content.match(regex)
    if (match && match[1] && match[1].trim()) {
      sections.push({
        title,
        content: match[1].trim()
      })
    }
  })

  return sections
}
