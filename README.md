# vork-tool

Vue 3 工具站。通用算法来自已发布的 `@telosia/core`，浏览器专用能力放在 `src/browser`。

![vork-tool 架构图](./docs/architecture.svg)

```sh
pnpm install
pnpm dev
```

开发时 `/api` 代理到 `https://api.vorkweb.cn`。接口类型从 `@telosia/vork-sdk` 引入。页面访问统计由调用方传入 `site`、`path`、`title`、`visitorId`，再通过 `@telosia/vork-sdk` 的通用请求提交。
