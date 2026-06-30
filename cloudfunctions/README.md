# 云函数配置说明

## parsePDF

PDF 简历文字解析云函数，用于 ATS 诊断的 PDF 上传解析。

部署说明：
1. 在微信开发者工具中右键 `parsePDF` 文件夹 → 「上传并部署：云端安装依赖」
2. 在云开发控制台或开发者工具云函数详情中确认超时时间为 `30` 秒，内存建议 `512MB`
3. 依赖：`pdf-parse`（云端自动安装）
4. 不需要环境变量

也可以使用项目根目录的 `cloudbaserc.json` 作为 CLI 部署配置；该配置已开启 `installDependency`，并只声明 `parsePDF` 云函数，避免误改其他函数。

注意：
- `pdf-parse` 只能提取文本型 PDF 的文字，扫描件/图片型 PDF 无法提取
- 如果上传后提示「云函数未部署」，请检查是否已上传部署 parsePDF 云函数
- 如果提示「云函数依赖缺失」，请重新执行「上传并部署：云端安装依赖」，不要只上传代码
- 如果提示 `FUNCTIONS_TIME_LIMIT_EXCEEDED` 或 `Invoking task timed out after 3 seconds`，说明云端 `parsePDF` 函数配置仍是默认 `3` 秒；仅改本地 `config.json` 不会自动生效，需要更新云端函数配置并重新部署
- 小程序端默认只解析 PDF 前 3 页，避免 ATS 诊断因完整 PDF 解析过慢而超时

## generateResume / generateInterview

这两个云函数调用 mimo 大模型，需要在云函数环境变量中配置：

```text
MIMO_API_KEY=你的 mimo API Key
MIMO_API_URL=https://api.xiaomimimo.com/v1
MIMO_MODEL=后台支持的模型 ID
```

注意：

- 不要使用 `https://api.mimo.com/v1/chat/completions`，当前云函数报错显示该域名无法解析。
- 按 OpenAI 兼容协议使用时，填官方 `BASE_URL`：`https://api.xiaomimimo.com/v1`。代码会自动请求 `/v1/chat/completions`。
- 如果只填写 `https://某域名`，代码会自动补 `/v1/chat/completions`；如果填写 `https://某域名/v1`，代码会自动补 `/chat/completions`。
- 如果返回 `404 Not Found`，说明域名可访问但路径不对，重点检查 `MIMO_API_URL`。
- `MIMO_MODEL` 必填。不要使用 `mimo-pro`，接口已返回 `Not supported model mimo-pro`。
- 请把 `MIMO_MODEL` 改成 mimo 后台文档中展示的模型 ID。
- 云函数超时时间建议设置为 `60` 秒，不要使用 `3` 秒。
- 如果小程序报 `FUNCTIONS_TIME_LIMIT_EXCEEDED` 或 `Invoking task timed out after 3 seconds`，说明云端控制台里的函数超时时间仍是 `3` 秒；需要在 `generateResume` 和 `generateInterview` 的函数配置中手动改为 `60` 秒并重新部署。
- 修改环境变量或代码后，需要重新部署对应云函数。

## generateResumePDF

PDF 导出已随函数包放入本地中文字体：

```text
cloudfunctions/generateResumePDF/fonts/NotoSansSC-Regular.ttf
```

如果不想随包上传字体，也可以改用云存储字体，并配置：

```text
PDF_FONT_FILE_ID=云存储字体 fileID
```
