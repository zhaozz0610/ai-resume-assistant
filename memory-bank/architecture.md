# architecture.md - 架构与重要决策

## 页面流程
```
首页
  ├── 简历填写页 → AI 生成 → 简历结果展示页 → 导出 PDF
  ├── ATS 诊断详情页（支持上传 PDF 解析）
  ├── AI 模拟面试页（5 道题，逐题评分）
  └── 投递管理（列表 → 添加 → 详情）
```

## 核心模块
| 模块 | 入口页面 | 后端 |
|------|---------|------|
| AI 简历生成 | resume-form | generateResume 云函数 |
| 简历结果展示 | resume-result | 本地 wx.storage（savedResumes + currentResume） |
| ATS 诊断 | resume-diagnosis | generateResume（评分）+ parsePDF（PDF 解析） |
| 模拟面试 | interview | generateInterview 云函数 |
| 投递管理 | delivery-list / add / detail | 本地 wx.storage |
| PDF 导出 | resume-result（导出按钮） | generateResumePDF 云函数 |

## 设计系统（v3.0 手绘温暖风）
详见全局 project_memory.md → Design System。
关键决策：
- 抛弃 v1.0 紫蓝渐变（AI 感太重）
- 抛弃 v2.0 Impeccable 深青绿（用户反馈仍偏冷）
- 采用手绘温暖风：奶油底 + 焦糖橙 + 圆角 + 硬投影 + 胶带/虚线装饰
- 导航栏统一为 `position: fixed` 配 `backdrop-filter: blur(20rpx)`，内容区加 `padding-top: 320rpx`

## 数据持久化
- 简历数据：`wx.storage` 键 `savedResumes`（列表）+ `currentResume`（当前编辑）
- 投递记录：`wx.storage` 键 `deliveryRecords`
- 面试答题进度：内存态（页面销毁即清空）

## AI 生成逻辑
1. 用户填写表单 → 调用 generateResume 云函数
2. 云函数调用 mimo API（温度 0.2，禁止虚构事实）
3. 后处理：检测原文未出现的量化数字 → 追加「待核实」标记
4. 返回结构化 sections + ATS 评分到结果页
5. 结果页可保存到 savedResumes，并写入 currentResume 供后续模块读取

## PDF 导出流程
1. 用户点击「导出 PDF」按钮
2. 调用 generateResumePDF 云函数
3. 云函数使用 pdfkit 加载中文字体生成 A4 PDF
4. 上传至云存储 `resumes/`，返回 fileID
5. 小程序下载并调用 `wx.openDocument` 预览

## 关键技术决策
- AI 提示词明确禁止虚构（学校/公司/时间/证书/奖项/技术栈/业务数据）
- ATS 评分算法：base(60) + 关键词匹配(0-30) + 内容长度(0-10)
- ATS 关键词：岗位词库 + 通用结构关键词 + 同义词 + 动作词 + 量化证据
- 模拟面试评分：多种正则提取分数（"评分：8分" / "得分 8" / "8/10"）

## 历史架构演进
- v1.0：单一简历生成 → 单页面展示
- v2.0：增加 ATS 诊断 / 模拟面试 / 投递管理
- v3.0：增加 PDF 解析与导出，UI 全量重构为手绘温暖风