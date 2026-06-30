// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

let pdfParse = null
let pdfParseLoadError = null

const ERROR_CODES = {
  MISSING_FILE_ID: 'MISSING_FILE_ID',
  DOWNLOAD_FAILED: 'DOWNLOAD_FAILED',
  PARSE_FAILED: 'PARSE_FAILED',
  PDF_NO_TEXT: 'PDF_NO_TEXT',
  PDF_TEXT_TOO_SHORT: 'PDF_TEXT_TOO_SHORT',
  DEPENDENCY_MISSING: 'DEPENDENCY_MISSING',
  PDF_TOO_LARGE: 'PDF_TOO_LARGE'
}

const DEFAULT_MAX_PAGES = 3
const MAX_ALLOWED_PAGES = 5
const MAX_FILE_SIZE = 8 * 1024 * 1024

exports.main = async (event, context) => {
  const { fileID } = event || {}
  const maxPages = getMaxPages(event && event.maxPages)

  if (!fileID) {
    return {
      success: false,
      errorCode: ERROR_CODES.MISSING_FILE_ID,
      message: '缺少文件ID'
    }
  }

  try {
    const parser = getPdfParser()
    if (!parser) {
      return {
        success: false,
        errorCode: ERROR_CODES.DEPENDENCY_MISSING,
        message: 'parsePDF 云函数缺少 pdf-parse 依赖，请使用“上传并部署：云端安装依赖”重新部署',
        debugInfo: {
          errorMessage: pdfParseLoadError ? pdfParseLoadError.message : 'pdf-parse not loaded',
          errorStack: pdfParseLoadError && pdfParseLoadError.stack ? pdfParseLoadError.stack.slice(0, 500) : ''
        }
      }
    }

    const downloadStartTime = Date.now()
    const res = await downloadPdfFile(fileID)
    const downloadTime = Date.now() - downloadStartTime

    const pdfBuffer = res.fileContent
    const byteLength = pdfBuffer.byteLength
    if (byteLength > MAX_FILE_SIZE) {
      return {
        success: false,
        errorCode: ERROR_CODES.PDF_TOO_LARGE,
        message: 'PDF 文件过大，请压缩到 8MB 以内后重试，或直接粘贴简历内容',
        debugInfo: {
          byteLength,
          maxFileSize: MAX_FILE_SIZE
        }
      }
    }

    const parseStartTime = Date.now()
    const data = await parser(pdfBuffer, {
      max: maxPages
    })
    const parseTime = Date.now() - parseStartTime

    const rawText = String(data.text || '')
    const normalizedText = normalizePdfText(rawText)
    
    const debugInfo = {
      byteLength,
      rawTextLength: rawText.length,
      normalizedTextLength: normalizedText.length,
      downloadTimeMs: downloadTime,
      parseTimeMs: parseTime,
      numPages: data.numpages || 0,
      parsedMaxPages: maxPages,
      hasInfo: !!data.info,
      rawTextPreview: rawText.slice(0, 200),
      nonEmptyLines: rawText.split('\n').filter(line => line.trim()).length
    }

    console.log('PDF解析调试信息:', JSON.stringify(debugInfo))

    const { warnings, errorCode } = buildParseWarningsAndErrors(normalizedText, debugInfo)

    if (errorCode) {
      return {
        success: false,
        errorCode,
        message: warnings[0] || '解析失败',
        debugInfo
      }
    }

    return {
      success: true,
      data: {
        text: normalizedText,
        numPages: data.numpages,
        info: data.info,
        textLength: normalizedText.length,
        warnings,
        debugInfo
      }
    }
  } catch (error) {
    console.error('PDF解析失败:', error)
    const errorCode = error.code === ERROR_CODES.DOWNLOAD_FAILED ? ERROR_CODES.DOWNLOAD_FAILED : ERROR_CODES.PARSE_FAILED

    return {
      success: false,
      errorCode,
      message: 'PDF解析失败：' + error.message,
      debugInfo: {
        errorMessage: error.message,
        errorStack: error.stack ? error.stack.slice(0, 500) : ''
      }
    }
  }
}

function getMaxPages(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MAX_PAGES
  }

  return Math.min(MAX_ALLOWED_PAGES, Math.max(1, Math.floor(parsed)))
}

function getPdfParser() {
  if (pdfParse) {
    return pdfParse
  }

  try {
    pdfParse = require('pdf-parse')
    return pdfParse
  } catch (error) {
    pdfParseLoadError = error
    console.error('加载 pdf-parse 依赖失败:', error)
    return null
  }
}

async function downloadPdfFile(fileID) {
  try {
    return await cloud.downloadFile({
      fileID: fileID
    })
  } catch (error) {
    const wrappedError = new Error('下载 PDF 文件失败：' + error.message)
    wrappedError.code = ERROR_CODES.DOWNLOAD_FAILED
    wrappedError.originalError = error
    throw wrappedError
  }
}

function normalizePdfText(text) {
  return String(text || '')
    .replace(/\u0000/g, '')
    .replace(/\u0001/g, '')
    .replace(/\u0002/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map(line => line.replace(/[ \t\f\v]+/g, ' ').trim())
    .filter(line => line.length > 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function buildParseWarningsAndErrors(text, debugInfo) {
  const warnings = []
  let errorCode = null

  if (!text || text.length === 0) {
    warnings.push('未识别到可复制文字，可能是扫描版PDF或图片型简历')
    errorCode = ERROR_CODES.PDF_NO_TEXT
    return { warnings, errorCode }
  }

  if (debugInfo.numPages > 0 && text.length < debugInfo.numPages * 50) {
    warnings.push('识别文字偏少，可能是扫描版PDF或受复制限制，请尝试手动粘贴')
    if (text.length < 100) {
      errorCode = ERROR_CODES.PDF_TEXT_TOO_SHORT
    }
  }

  if (debugInfo.rawTextLength > 0 && debugInfo.normalizedTextLength === 0) {
    warnings.push('检测到原始内容但过滤后为空，可能是编码或字体映射问题')
  }

  if (debugInfo.nonEmptyLines < 2 && text.length < 50) {
    warnings.push('有效内容极少，建议使用可复制文字的PDF或手动输入')
  }

  return { warnings, errorCode }
}
