<div align="center">

# vork-tool

Vork 生态开发者在线工具站 · Vue 3 + `vork-ui` + `@vorkkit/core`

[在线使用](https://tools.vorkweb.cn) · [快速上手](#快速上手) · [架构与脚本](#架构与开发脚本)

<br />

<img alt="vork-tool 架构图" src="./docs/architecture.svg" width="100%" />

<sub>通用纯函数复用 `@vorkkit/core` · 内置浏览器端 Pyodide Python 运行时与 AI 助手</sub>

</div>

<br />

## 核心特性

- **高频开发工具集**：基于 `@vorkkit/core` 与专业解析库（`cron-parser`、`sql-formatter`、`yaml`、`smol-toml`、`marked`、`qrcode-generator`、`bcryptjs`、`libphonenumber-js`、`ibantools`、`@scure/bip39`、`pdf-signature-reader` 等），提供编解码、格式化、校验、网络与密码学工具。
- **浏览器端 Python 运行时**：集成 `pyodide`（由 `build/pyodide-assets` 插件预构建并在 Web Worker 中运行）。
- **收藏、最近使用与专项面板**：支持常用工具收藏（`favorites`）、最近访问记录（`recent`）及交互式专项面板。
- **AI 助手与访问统计**：内置 `agent-dialog.vue` 对话入口，并通过 `src/features/api.ts` 接入统计上报。

## 快速上手

```bash
pnpm install
pnpm dev
```

> 运行要求：Node.js `>= 22` / pnpm `10.33.3`。本地开发服务器在 [`vite.config.ts`](./vite.config.ts) 中默认将 `/api` 代理至 `https://api.vorkweb.cn`，无需额外配置 `.env`。

## 架构与开发脚本

<details>
<summary>查看目录结构与技术栈</summary>

<br />

```text
vork-tool/
├── build/                # Vite 构建插件（mac-vendor-assets、pyodide-assets）
├── deploy/
│   ├── automation/       # 发布、接收、校验与测试脚本
│   └── nginx/            # 站点配置说明（vork-tool.conf）
├── docs/
│   └── architecture.svg  # 项目架构图
└── src/
    ├── browser/          # 浏览器端专用能力封装
    ├── components/       # 通用界面组件
    ├── features/         # 业务模块（api / agent / favorites / recent / http / network / jev）
    ├── catalog.ts        # 工具目录注册表
    ├── panels.ts         # 面板注册配置
    ├── analytics.ts      # 访问统计上报
    └── main.ts           # 应用入口
```

- **技术栈**：Vue 3、Vue Router 4、Pinia 3、TypeScript ~5.9、`vork-ui`、`@vorkkit/core`、Tailwind CSS v4、`@vueuse/core`、Axios、DOMPurify、Vite 7、Vitest 3。

</details>

<details>
<summary>常用脚本与部署说明</summary>

<br />

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动本地开发服务器（`127.0.0.1`） |
| `pnpm build` | 执行 `vue-tsc --noEmit` 类型检查并构建生产产物（`dist/`） |
| `pnpm typecheck` | 运行 TypeScript / Vue 类型检查 |
| `pnpm lint` | 运行 ESLint 代码检查 |
| `pnpm test` | 运行 Vitest 单元测试 |

由 `.github/workflows/deploy.yml` 自动构建并发布静态产物到 `/srv/vork-tool/current/tool`，Nginx 配置见 [`deploy/nginx/vork-tool.conf`](./deploy/nginx/vork-tool.conf)。

</details>

## 关联项目

- `vork-core` · `vork-ui` · `vork-server`
