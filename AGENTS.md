# 工具站前端约定

- Vue 3 + TypeScript + Pinia + Vue Router；业务组件使用 kebab-case 文件名。
- UI 与图标统一使用 `vork-ui`（`packages/ui`，零第三方 UI/图标运行时依赖）；遵循 Warm Studio 亮色 × Obsidian 暗色双主题及十字交点 `0px` 可折叠侧栏（`VAppShell` + `VSidebar` + `VTopbar`）。
- 首页支持网格布局（居中搜索）和分类布局（顶部搜索），通过 `vork-ui` 按钮切换，使用 `shrimp:layout` 本地保存；共享搜索、分类和收藏状态。默认网格布局。
- 交互控件复用 `vork-ui`（`VButton` / `VInput` / `VTextarea` / `VSelect` / `VCheckbox` / `VModal` / `VCollapsible` / `VFileDropzone` / `VIcon`）；不直接编写原生表单控件，保持语义化 HTML 结构与键盘可访问性。
- 工具规范地址为 `/:slug`；旧 `/tools/:slug` 跳转时保留 query/hash。
- 交付前验证桌面/手机、图标、键盘焦点、弹层主题/滚动、横向溢出，并运行相关测试、lint、类型检查与构建。
- 未经用户明确要求，不提交、不推送、不部署。
