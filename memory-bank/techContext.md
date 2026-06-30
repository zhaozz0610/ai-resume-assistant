# techContext.md - 技术栈与依赖

## 前端
- 微信小程序（原生开发，WXML + WXSS + JavaScript）
- 基础库：3.4.6+

## 后端
- CloudBase 云开发（腾讯云）
- 环境 ID：your-cloudbase-env-id
- 云函数运行时：Nodejs16

## AI 能力
- 小米 mimo 大模型 API（OpenAI 兼容协议）
- Base URL：https://api.xiaomimimo.com/v1
- 应用场景：简历生成、ATS 诊断、模拟面试

## 云函数清单
| 函数 | 超时 | 用途 |
|------|------|------|
| generateResume | 60s | AI 简历生成 + ATS 评分 |
| generateInterview | 60s | 模拟面试出题与评分 |
| parsePDF | 30s | PDF 简历文字解析（pdf-parse） |
| generateResumePDF | 60s | A4 简历 PDF 导出（pdfkit + 中文字体） |

云函数环境变量（必填）：`MIMO_API_KEY`、`MIMO_API_URL`、`MIMO_MODEL`

## PDF 工具链
- pdfkit 生成 A4 格式
- 中文字体：NotoSansSC-Regular.ttf（已上传云存储 `cloud://resume-assets/fonts/` 或本地 fonts 目录）

## 项目配置
- AppID：your-appid-here

## 目录结构
```
miniprogram/             # 小程序源码
  pages/
    index/              # 首页
    resume-form/        # 简历填写页
    resume-result/      # 简历结果展示页
    resume-diagnosis/   # ATS 诊断详情页
    interview/          # AI 模拟面试页
    delivery-list/      # 投递管理列表
    delivery-add/       # 投递记录添加
    delivery-detail/    # 投递记录详情
  app.wxss              # 全局设计系统 v3.0
cloudfunctions/
  generateResume/
  generateInterview/
  parsePDF/
  generateResumePDF/
```

## 设计系统 v3.0（手绘温暖风）
- 背景 #fdf6ec / 主色 #e07a5f / 副色 #81b29a / 点缀 #f2cc8f / 文字 #3d405b
- 详见全局 project_memory.md → Design System