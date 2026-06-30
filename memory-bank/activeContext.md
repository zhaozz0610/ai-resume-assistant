# activeContext.md - 当前断点

## 当前状态（2026-06-29）
- ✅ 全部核心功能已实现并测试通过
- ✅ UI 已升级到 v3.0 手绘温暖风
- ✅ 全局动效 80+ 项（淡入/缩放/滑入/弹性/浮动/呼吸/摆动/流光等）
- ✅ 历史故障已全部修复（详见全局 project_memory.md Lessons Learned）

## 当前可立即进行的工作
- [ ] 部署 generateResumePDF 云函数（云端安装依赖）
- [ ] 微信开发者工具中全流程回归测试
- [ ] 准备参赛作品提交（截止 2026-08-22）

## 最近一次操作
继续修复 ATS 诊断 PDF 上传后 parsePDF 调用失败问题：
1. 根据开发者工具截图确认最新失败原因是 `FUNCTIONS_TIME_LIMIT_EXCEEDED` / `Invoking task timed out after 3 seconds`
2. 前端 `wx.cloud.callFunction` 增加 `timeout: 30000`，调用 parsePDF 时传 `maxPages: 3`
3. `parsePDF` 云函数默认只解析前 3 页，最多 5 页，并限制 PDF 文件大小为 8MB
4. `parsePDF` 配置和 `cloudbaserc.json` 调整为 timeout 30s、memorySize 512MB
5. 前端新增 `PDF_TOO_LARGE` 提示，并强化 3 秒超时提示：需要更新云端函数配置
6. 本地 JS 语法和 JSON 校验通过；终端未找到微信开发者工具 CLI / miniprogram-ci，仍需在开发者工具或 CloudBase 控制台手动把云端 parsePDF 配置改到 30 秒并重新部署
