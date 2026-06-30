// 云函数入口文件
const cloud = require('wx-server-sdk')
const https = require('https')
const { URL } = require('url')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const MIMO_API_URL = process.env.MIMO_API_URL
const MIMO_API_KEY = process.env.MIMO_API_KEY
const MIMO_MODEL = process.env.MIMO_MODEL

exports.main = async (event, context) => {
  const { prompt, targetPosition } = event

  try {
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
      temperature: 0.7,
      max_tokens: 1500
    }, {
      Authorization: `Bearer ${MIMO_API_KEY}`
    })

    return {
      success: true,
      data: {
        content: getAIContent(result)
      }
    }
  } catch (error) {
    console.error('面试生成失败:', error)
    return {
      success: false,
      message: error.message || '生成失败，请稍后重试'
    }
  }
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
