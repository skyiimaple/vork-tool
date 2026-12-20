# Shrimp 工具站 Vue 迁移清单

源：`repo/shrimp/web/src/tools/registry.ts`，目标：`apps/tool`（不是 apps/web）。92 项原 slug 和路径保持不变。

## 实现与验证边界

- Vue 3 + TypeScript + Vite + Vue Router + Pinia，业务代码无 React。
- 76 项通过 schema 驱动的 Vue 面板执行原 TypeScript 算法，16 项使用专用 Vue 交互。所有 92 项有执行入口，覆盖测试会检查缺项。
- `packages/browser` 保存原算法与 167 项原单测；Vue 面板适配、API envelope、异步路由隔离、摄像头资源生命周期另有测试。
- 官方 shadcn-vue Button/Input/Textarea/Select/Checkbox/Label/Card/Dialog/Collapsible；优先复用 blog/admin 已生成源码，缺少组件取官方 unovue/shadcn-vue registry。仅 file input、富文本 contenteditable 与媒体元素使用浏览器原生能力。
- 搜索、分类、收藏、主题（包括系统变化监听）保留。原 `shrimp:*` localStorage key 和 `shrimp-agent` IndexedDB 保留，不自动读取或迁移其他域名存储。
- Agent 复用原模型请求、SSE、工具调用与持久化算法；设置与聊天 UI 改用 Vue。实际外部模型连通性需有效用户凭据，当前未使用用户密钥实测。
- Jev 保留文本/JSON state、图片校验、questions 构建、API Key 可选保存、取消与原响应全部字段；结果以 JSON 展示，未重造源 React 概率表格。
- HTTP 保留方法、URL、请求头、请求体与响应全部数据；输出为 JSON；网络查询统一服务端接口。
- 摄像头保留拍照、下载、录像、30 秒自动停止、卸载停止轨道。未请求用户真实摄像头权限；生命周期已用模拟媒体测试。
- 表格/结构化结果主要以可复制 JSON 展示；字符串属性提供独立复制，列表、UUID 和 CIDR 结果保留纯换行文本；颜色有色块、二维码有 SVG 预览/下载。
- Python/PDF/MAC 数据库等可选能力携带源依赖与构建资源；构建成功不能替代所有实际文件/设备/第三方服务验收。

## API

全部消费 `@telosia/vork-sdk` 再导出的 `ApiResult<T>`，读取 `success/data/message`，内层业务数据保留源形状。

| 接口                                                                         | 用途             |
| ---------------------------------------------------------------------------- | ---------------- |
| GET `/api/v1/http/status`                                                    | 代理状态         |
| POST `/api/v1/http/send`                                                     | 受保护 HTTP 代理 |
| POST `/api/v1/jev/evaluate`                                                  | Jev，Bearer key  |
| GET `/api/v1/network/lookup?mode=ip\|dns&input=...&type=A`                   | IP/DNS           |
| GET `/api/v1/network/public-tools?mode=github\|npm\|rdap\|headers&input=...` | 公开信息查询     |

Vite `/api` 代理默认为本机 3000；部署由根 API 提供统一前缀，不单独部署或提交。

## 92 项逐项实现清单

“已实现”表示存在执行面板并保留对应核心处理逻辑，不表示已对该项做真实外部服务或硬件验收。

| 工具                    | 原 slug              | Vue 面板     | 状态                   |
| ----------------------- | -------------------- | ------------ | ---------------------- |
| JSON                    | `json`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| JSON 差异对比           | `json-diff`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| CSV/TSV ⇄ JSON          | `csv-json`           | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Base64                  | `base64`             | 算法字段面板 | 已实现；已纳入覆盖检查 |
| YAML ⇄ JSON             | `yaml-json`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| JSON ⇄ TOML             | `json-toml`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| URL 编解码              | `url`                | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 文本大小写              | `text-case`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 列表处理                | `list`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 进制转换                | `radix`              | 算法字段面板 | 已实现；已纳入覆盖检查 |
| JWT 解码                | `jwt`                | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 文本哈希                | `hash`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 时间戳                  | `timestamp`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| UUID                    | `uuid`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Cron                    | `cron`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 正则表达式              | `regex`              | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 周报生成                | `weekly-report`      | 专用交互     | 已实现；已纳入覆盖检查 |
| Markdown 转 HTML        | `markdown`           | 算法字段面板 | 已实现；已纳入覆盖检查 |
| SQL 格式化              | `sql`                | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 密码生成                | `password`           | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 运行环境试炼场          | `runtime-playground` | 专用交互     | 已实现；已纳入覆盖检查 |
| Jev 调用试炼场          | `jev`                | 专用交互     | 已实现；已纳入覆盖检查 |
| 颜色转换                | `color`              | 算法字段面板 | 已实现；已纳入覆盖检查 |
| HTTP 请求               | `http`               | 专用交互     | 已实现；已纳入覆盖检查 |
| User-Agent 解析         | `user-agent`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| HTML 实体编解码         | `html-entities`      | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 文本差异对比            | `text-diff`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| HMAC 生成               | `hmac`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Basic Auth 请求头       | `basic-auth`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Chmod 权限计算          | `chmod`              | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 罗马数字转换            | `roman-numeral`      | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 文本统计                | `text-stats`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 数字缩写                | `numeronym`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| ULID 生成               | `ulid`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 随机端口                | `random-port`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 二进制文本转换          | `binary-text`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Unicode 码点转换        | `unicode-text`       | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Slug 生成               | `slugify`            | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 温度转换                | `temperature`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| YAML ⇄ TOML             | `yaml-toml`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| YAML 格式化             | `yaml-format`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Open Graph 标签         | `og-meta`            | 算法字段面板 | 已实现；已纳入覆盖检查 |
| SVG 占位图              | `svg-placeholder`    | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 百分比计算              | `percentage`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 文本加密与解密          | `text-encryption`    | 算法字段面板 | 已实现；已纳入覆盖检查 |
| TOTP 验证码             | `totp`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| RSA 密钥对              | `rsa-key-pair`       | 算法字段面板 | 已实现；已纳入覆盖检查 |
| XML 格式化              | `xml-format`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| XML 转 JSON             | `xml-to-json`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| JSON 转 XML             | `json-to-xml`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| IPv4 子网计算           | `ipv4-subnet`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| IPv4 地址转换           | `ipv4-address`       | 算法字段面板 | 已实现；已纳入覆盖检查 |
| MAC 地址生成            | `mac-address`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| MIME 类型查询           | `mime-types`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| HTTP 状态码             | `http-status`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 设备信息                | `device-info`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Keycode 信息            | `keycode`            | 专用交互     | 已实现；已纳入覆盖检查 |
| Lorem Ipsum 生成        | `lorem-ipsum`        | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 文本脱敏                | `text-mask`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Email 标准化            | `email-normalizer`   | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 正则速查                | `regex-cheatsheet`   | 算法字段面板 | 已实现；已纳入覆盖检查 |
| IPv4 范围展开           | `ipv4-range`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| IPv6 ULA 前缀           | `ipv6-ula`           | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Base64 文件转换         | `base64-file`        | 专用交互     | 已实现；已纳入覆盖检查 |
| 二维码生成              | `qr-code`            | 算法字段面板 | 已实现；已纳入覆盖检查 |
| WiFi 二维码             | `wifi-qr-code`       | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 数学表达式计算          | `math-expression`    | 算法字段面板 | 已实现；已纳入覆盖检查 |
| ETA 计算                | `eta`                | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 秒表                    | `stopwatch`          | 专用交互     | 已实现；已纳入覆盖检查 |
| 基准测试                | `benchmark`          | 算法字段面板 | 已实现；已纳入覆盖检查 |
| NATO 字母表             | `nato-alphabet`      | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Outlook Safe Links 解码 | `outlook-safe-link`  | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Git 命令速查            | `git-commands`       | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Emoji 选择器            | `emoji-picker`       | 算法字段面板 | 已实现；已纳入覆盖检查 |
| IBAN 校验               | `iban`               | 算法字段面板 | 已实现；已纳入覆盖检查 |
| Bcrypt 哈希             | `bcrypt`             | 算法字段面板 | 已实现；已纳入覆盖检查 |
| BIP39 助记词            | `bip39-mnemonic`     | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 摄像头拍照与录像        | `camera-recorder`    | 专用交互     | 已实现；已纳入覆盖检查 |
| Docker Run 转 Compose   | `docker-compose`     | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 电话号码解析与格式化    | `phone-number`       | 算法字段面板 | 已实现；已纳入覆盖检查 |
| HTML 编辑与预览         | `html-editor`        | 专用交互     | 已实现；已纳入覆盖检查 |
| 令牌生成                | `token-generator`    | 算法字段面板 | 已实现；已纳入覆盖检查 |
| 密码强度提示            | `password-strength`  | 算法字段面板 | 已实现；已纳入覆盖检查 |
| ASCII 字画              | `ascii-text`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| MAC 厂商查询            | `mac-vendor`         | 算法字段面板 | 已实现；已纳入覆盖检查 |
| PDF 签名证书查看        | `pdf-signature`      | 专用交互     | 已实现；已纳入覆盖检查 |
| IP 查询                 | `ip-lookup`          | 专用交互     | 已实现；已纳入覆盖检查 |
| DNS 查询                | `dns-lookup`         | 专用交互     | 已实现；已纳入覆盖检查 |
| RDAP / WHOIS 查询       | `rdap-lookup`        | 专用交互     | 已实现；已纳入覆盖检查 |
| HTTP 响应头             | `http-headers`       | 专用交互     | 已实现；已纳入覆盖检查 |
| GitHub 仓库查询         | `github-lookup`      | 专用交互     | 已实现；已纳入覆盖检查 |
| npm 包查询              | `npm-lookup`         | 专用交互     | 已实现；已纳入覆盖检查 |
