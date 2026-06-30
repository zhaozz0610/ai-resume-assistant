# AI 简历助手

微信小程序「AI 简历助手」—— 帮助求职者快速生成专业简历、诊断简历通过率、模拟面试练习。

## 技术栈

- 前端：微信小程序（原生开发）
- 后端：CloudBase 云开发（云函数 + 云存储 + 云数据库）
- AI：小米 mimo 大模型 API（OpenAI 兼容协议）

## 核心功能

1. **AI 简历生成** — 填写表单，AI 生成结构化简历 + ATS 评分，禁止虚构
2. **PDF 简历 ATS 诊断** — 上传 PDF，分析关键词匹配度，给出诊断报告
3. **AI 模拟面试** — AI 出题，逐题评分并反馈

## 快速开始

### 1. 准备环境

- 下载 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- 注册微信小程序账号，获取 AppID
- 开通 [CloudBase 云开发](https://console.cloud.tencent.com/tcb)，获取环境 ID

### 2. 配置项目

修改以下文件中的占位符：

| 文件 | 占位符 | 替换为 |
|------|--------|--------|
| `project.config.json` | `your-appid-here` | 你的小程序 AppID |
| `project.config.json` | `your-cloudbase-env-id` | 你的云开发环境 ID |
| `miniprogram/app.js` | `your-cloudbase-env-id` | 你的云开发环境 ID |
| `cloudbaserc.json` | `your-cloudbase-env-id` | 你的云开发环境 ID |

### 3. 部署云函数

在微信开发者工具中，右键 `cloudfunctions/` 下的每个文件夹，选择「上传并部署：云端安装依赖」。

4 个云函数：

| 函数 | 超时 | 用途 |
|------|------|------|
| generateResume | 60s | AI 简历生成 + ATS 评分 |
| generateInterview | 60s | 模拟面试出题与评分 |
| parsePDF | 30s | PDF 简历文字解析 |
| generateResumePDF | 60s | A4 简历 PDF 导出 |

### 4. 配置 AI API 环境变量

在 CloudBase 控制台为每个云函数配置环境变量：

- `MIMO_API_KEY`：你的 mimo API Key
- `MIMO_API_URL`：`https://api.xiaomimimo.com/v1`
- `MIMO_MODEL`：mimo 后台支持的模型 ID

详见 [cloudfunctions/README.md](cloudfunctions/README.md)

### 5. 编译预览

在微信开发者工具中点击「编译」，即可预览小程序。

## 项目结构

```
ai-resume-assistant/
├── miniprogram/                # 小程序源码
│   ├── pages/
│   │   ├── index/             # 首页
│   │   ├── resume-form/       # 简历填写页
│   │   ├── resume-result/     # 简历结果展示页
│   │   ├── resume-diagnosis/  # ATS 诊断页
│   │   ├── interview/         # AI 模拟面试页
│   │   ├── delivery-list/     # 投递管理列表
│   │   ├── delivery-add/      # 添加投递记录
│   │   └── delivery-detail/   # 投递记录详情
│   ├── app.js
│   ├── app.json
│   └── app.wxss               # 全局设计系统
├── cloudfunctions/             # 云函数
│   ├── generateResume/
│   ├── generateInterview/
│   ├── parsePDF/
│   ├── generateResumePDF/
│   └── README.md              # 部署说明
├── memory-bank/                # 项目记忆库
├── AGENTS.md                   # AI 协作协议
├── cloudbaserc.json
└── project.config.json
```

## 开发说明

本项目使用 [TRAE IDE](https://www.trae.cn/) 协作开发，通过 `memory-bank/` 机制维护项目知识库。

## License

MIT
