const cloud = require('wx-server-sdk')
const PDFDocument = require('pdfkit')
const fs = require('fs')
const path = require('path')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const FONT_FILE_ID = process.env.PDF_FONT_FILE_ID || ''

exports.main = async (event, context) => {
  const {
    name,
    targetPosition,
    basic,
    sections,
    content,
    atsScore
  } = event

  try {
    const resumeData = {
      name: name || '姓名',
      targetPosition: targetPosition || '目标职位',
      phone: (basic && basic.phone) || '',
      email: (basic && basic.email) || '',
      sections: sections || [],
      content: content || '',
      atsScore: atsScore || 0
    }

    const pdfBuffer = await generatePDF(resumeData)

    const fileName = `resume_${Date.now()}_${name || 'user'}.pdf`
    const cloudPath = `resumes/${fileName}`

    const uploadResult = await cloud.uploadFile({
      cloudPath: cloudPath,
      fileContent: pdfBuffer
    })

    return {
      success: true,
      data: {
        fileID: uploadResult.fileID,
        fileName: fileName
      }
    }
  } catch (error) {
    console.error('生成PDF失败:', error)
    return {
      success: false,
      message: error.message || '生成PDF失败，请稍后重试',
      error: error.message
    }
  }
}

async function generatePDF(resumeData) {
  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: {
          top: 50,
          bottom: 50,
          left: 50,
          right: 50
        },
        bufferPages: true
      })

      const chunks = []
      doc.on('data', (chunk) => chunks.push(chunk))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      const fontPath = await resolveChineseFont()
      doc.registerFont('Chinese', fontPath)
      doc.font('Chinese')

      const primaryColor = '#0d7377'
      const secondaryColor = '#1f2937'
      const textColor = '#1f2937'
      const subTextColor = '#6b7280'
      const lightBgColor = '#f4efe4'

      renderHeader(doc, resumeData, primaryColor, secondaryColor, textColor, subTextColor)

      let yPosition = 150

      if (resumeData.sections && resumeData.sections.length > 0) {
        resumeData.sections.forEach((section) => {
          if (yPosition > 750) {
            doc.addPage()
            yPosition = 50
          }
          yPosition = renderSection(doc, section, yPosition, primaryColor, textColor, subTextColor, lightBgColor)
          yPosition += 15
        })
      } else if (resumeData.content) {
        yPosition = renderRawContent(doc, resumeData.content, yPosition, primaryColor, textColor, subTextColor, lightBgColor)
      }

      doc.end()
    } catch (error) {
      reject(error)
    }
  })
}

async function resolveChineseFont() {
  const localFontPath = path.join(__dirname, 'fonts', 'NotoSansSC-Regular.ttf')
  if (fs.existsSync(localFontPath)) {
    return localFontPath
  }

  if (FONT_FILE_ID) {
    try {
      const fontFile = await cloud.downloadFile({
        fileID: FONT_FILE_ID
      })
      const tempFontPath = path.join('/tmp', 'NotoSansSC-Regular.ttf')
      fs.writeFileSync(tempFontPath, fontFile.fileContent)
      return tempFontPath
    } catch (error) {
      throw new Error(`中文字体下载失败：${error.message}`)
    }
  }

  throw new Error('缺少中文字体：请在云函数环境变量 PDF_FONT_FILE_ID 配置字体 fileID，或将 fonts/NotoSansSC-Regular.ttf 随函数上传')
}

function renderHeader(doc, data, primaryColor, secondaryColor, textColor, subTextColor) {
  doc.rect(0, 0, doc.page.width, 124)
    .fill('#ffffff')

  doc.moveTo(50, 112)
    .lineTo(doc.page.width - 50, 112)
    .lineWidth(1.5)
    .stroke(secondaryColor)

  doc.fillColor(textColor)
    .fontSize(26)
    .text(data.name, 50, 40, {
      width: doc.page.width - 100,
      align: 'left'
    })

  doc.fillColor(primaryColor)
    .fontSize(14)
    .text(data.targetPosition, 50, 80, {
      width: doc.page.width - 100,
      align: 'left'
    })

  const contactInfo = []
  if (data.phone) contactInfo.push(`电话：${data.phone}`)
  if (data.email) contactInfo.push(`邮箱：${data.email}`)

  if (contactInfo.length > 0) {
    doc.fillColor(subTextColor)
      .fontSize(10)
      .text(contactInfo.join('    '), 50, 96, {
        width: doc.page.width - 100,
        align: 'left'
      })
  }
}

function renderSection(doc, section, y, primaryColor, textColor, subTextColor, lightBgColor) {
  const sectionTitle = section.title || '未命名'
  const sectionContent = section.content || ''

  doc.fillColor(primaryColor)
    .fontSize(13)
    .text(sectionTitle, 50, y, {
      width: doc.page.width - 100
    })

  y += 8

  doc.rect(50, y, doc.page.width - 100, 2)
    .fill('#d8d3ca')

  y += 12

  doc.fillColor(textColor)
    .fontSize(11)

  const lines = sectionContent.split('\n').filter(line => line.trim())
  
  lines.forEach((line) => {
    if (y > 780) {
      doc.addPage()
      y = 50
    }

    const trimmedLine = line.trim()
    
    if (trimmedLine.match(/^[-•·]\s*/) || trimmedLine.match(/^\d+[.、]\s*/)) {
      const bulletText = trimmedLine.replace(/^[-•·]\s*/, '').replace(/^\d+[.、]\s*/, '')
      doc.text('•', 60, y, {
        width: 20
      })
      doc.text(bulletText, 75, y, {
        width: doc.page.width - 135,
        lineGap: 4
      })
      const textHeight = doc.heightOfString(bulletText, {
        width: doc.page.width - 135,
        lineGap: 4
      })
      y += textHeight + 6
    } else if (trimmedLine.match(/^[【\[]/) && trimmedLine.match(/[】\]]$/)) {
      doc.fontSize(12)
        .fillColor(primaryColor)
        .text(trimmedLine.replace(/^[【\[]/, '').replace(/[】\]]$/, ''), 50, y, {
          width: doc.page.width - 100
        })
      y += 20
      doc.fontSize(11)
        .fillColor(textColor)
    } else {
      doc.text(trimmedLine, 50, y, {
        width: doc.page.width - 100,
        lineGap: 4
      })
      const textHeight = doc.heightOfString(trimmedLine, {
        width: doc.page.width - 100,
        lineGap: 4
      })
      y += textHeight + 6
    }
  })

  return y
}

function renderRawContent(doc, content, y, primaryColor, textColor, subTextColor, lightBgColor) {
  const lines = content.split('\n').filter(line => line.trim())

  lines.forEach((line) => {
    if (y > 780) {
      doc.addPage()
      y = 50
    }

    const trimmedLine = line.trim()

    if (trimmedLine.match(/^【.*】$/) || trimmedLine.match(/^\[.*\]$/)) {
      const title = trimmedLine.replace(/^[【\[]/, '').replace(/[】\]]$/, '')
      
      doc.fillColor(primaryColor)
        .fontSize(14)
        .text(title, 50, y, {
          width: doc.page.width - 100
        })
      
      y += 8
      
      doc.rect(50, y, doc.page.width - 100, 2)
        .fill(primaryColor)
      
      y += 15
      
      doc.fillColor(textColor)
        .fontSize(11)
    } else if (trimmedLine.match(/^[-•·]\s*/) || trimmedLine.match(/^\d+[.、]\s*/)) {
      const bulletText = trimmedLine.replace(/^[-•·]\s*/, '').replace(/^\d+[.、]\s*/, '')
      doc.text('•', 60, y, {
        width: 20
      })
      doc.text(bulletText, 75, y, {
        width: doc.page.width - 135,
        lineGap: 4
      })
      const textHeight = doc.heightOfString(bulletText, {
        width: doc.page.width - 135,
        lineGap: 4
      })
      y += textHeight + 6
    } else {
      doc.text(trimmedLine, 50, y, {
        width: doc.page.width - 100,
        lineGap: 4
      })
      const textHeight = doc.heightOfString(trimmedLine, {
        width: doc.page.width - 100,
        lineGap: 4
      })
      y += textHeight + 6
    }
  })

  return y
}
