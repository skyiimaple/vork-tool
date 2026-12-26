# vork-tool

Vue 3 工具站。通用算法来自已发布的 `@vorkkit/core`，浏览器专用能力放在 `src/browser`。

![vork-tool 架构图](./docs/architecture.svg)

```sh
pnpm install
pnpm dev
```

开发时 `/api` 代理到 `https://api.vorkweb.cn`。接口请求与类型由本仓库 `src/features/api.ts` 维护，页面访问统计由调用方传入 `site`、`path`、`title`、`visitorId` 后统一提交。
