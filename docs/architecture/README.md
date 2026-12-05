---
title: 架构索引
type: index
status: active
updated: 2026-12-05
---

# 架构索引

> 架构文档回答「系统长什么样，哪些不能违反」。选型理由在 `docs/decisions/`，证据在 `docs/research/`。

## 文档清单

| 编号 | 文档 | 回答什么问题 | 状态 |
| --- | --- | --- | --- |
| A1 | [[A1-theme-token-contract]] | 主题 Token 契约、渲染管线和自定义主题注册表 | `draft-v1.5` |

## 阅读顺序

1. [[A1-theme-token-contract]] 的 §一至 §九记录内置主题约束，相关依据见 [[D3-theme-dual-channel]]、[[D4-token-schema-form]]、[[D5-layout-layering]]、[[02-official-theme-fields]]。
2. [[A1-theme-token-contract]] §十记录自定义主题校准，相关依据见 [[03-theme-build-integration]] 和 [[D8-theme-build-cli]]。
3. [[A1-theme-token-contract]] §十一和 §十二记录渲染模式、图表统计与布局校准。

## 依赖方向

```text
[[02-official-theme-fields]] / [[03-theme-build-integration]]（证据）
        ▼
[[D3-theme-dual-channel]] / [[D4-token-schema-form]] / [[D5-layout-layering]] / [[D8-theme-build-cli]]（取舍）
        ▼
[[A1-theme-token-contract]]（规格）
        ▼
[[M01-builtin-themes]] / [[M02-custom-themes]] / [[M03-render-control]]（范围与验收）
```

无循环引用。架构文档不反向依赖里程碑文档。

## 约束索引

| 约束 | 摘要 | 类型 | 出处 |
| --- | --- | --- | --- |
| C1 | 官方 36 个主题是纯数据对象 | 客观 | [[02-official-theme-fields]] |
| C2 | 42 个顶层键中 27 个不在 option 白名单 | 客观 | [[02-official-theme-fields]] |
| C3 | 35/36 个主题含系列级键 | 客观 | [[02-official-theme-fields]] |
| C4 | 主题合并让 option 显式值优先 | 客观 | [[02-official-theme-fields]] |
| C5 | `_updateTheme` 先 clone，不修改传入对象 | 客观 | [[02-official-theme-fields]] |
| C6 | 组件级主题键不经过 option 白名单 | 客观 | [[02-official-theme-fields]] |
| C7 | 旧主题键在 ECharts 6 仍被识别 | 客观 | [[02-official-theme-fields]] |
| C8 | 36 个主题纯数据 55,891 字节 / gzip 18,895 字节 | 客观 | [[02-official-theme-fields]] |
| C9 | 核心内置 `dark` 与官方 `theme/dark.js` 是两个主题 | 客观 | [[02-official-theme-fields]] |
| C10 | `kind` 显式声明通道，不做自动推导 | 工程 | [[D3-theme-dual-channel]] |
| C11 | native 直通 `init(themeObject)`，不注册全局 | 工程 | [[D3-theme-dual-channel]] |
| C12 | preset 管线只注入白名单内的键 | 工程 | [[D3-theme-dual-channel]] |
| C13 | zod schema 为单一来源，类型由 `z.infer` 推导 | 工程 | [[D4-token-schema-form]] |
| C14 | 主题安全校验不做顶层键白名单 | 工程 | [[D3-theme-dual-channel]] |
| C15 | 未知主题名解析期报 `UNKNOWN_THEME` | 工程 | [[M01-builtin-themes]] |
| C16 | 变换管线不可变合并、尊重显式样式 | 工程 | AGENTS §一 |
| C17 | 变换管线幂等 | 工程 | AGENTS §五 |
| C18 | 主题名语法 `[a-z][a-z0-9-]*`，项目相对路径见 C30 | 工程 | [[ROADMAP]] D-5 |
| C19 | 内置主题静态打包，阈值触发重新评估 | 工程 | [[ROADMAP]] D-4 |
| C20 | 契约不暴露渲染器内部结构 | 工程 | AGENTS §十 |
| C21 | 内置 preset 的 `extraCssText` 可注入但必须过安全校验 | 工程 | 用户决策 2026-12-04 |
| C22 | `extends` 继承用 `deepMerge`，`palette` 整段替换 | 工程 | 用户提供的预设规格 |
| C23 | M01 忽略 `meta.aliases`，语义名保持现有语义 | 工程 | 用户决策 2026-12-04 |
| C24 | 合并优先级不变量：引擎默认 < 主题 Token < 管线增强 < 显式 rawOption < 安全强制覆写 | 工程 | 用户提供的预设规格 + C16 |
| C25 | 布局分层：契约只承载纯样式，容器语义由宿主传入 | 工程 | [[D5-layout-layering]] |
| C26 | 动效与画布底色按输出模式生效 | 工程 | 用户规格 + [[M03-render-control]] |
| C27 | `stats` 预分析是从 option 派生的纯函数 | 工程 | 用户规格 + [[D5-layout-layering]] |
| C28 | 自定义主题在最早消费注册表的构建步骤前生成 | 工程 | [[A1-theme-token-contract]] §十 |
| C29 | 两端共享只读注册表，definition 只存规范名 | 工程 | [[A1-theme-token-contract]] §十 |
| C30 | 主题路径为项目相对查询键，文件读取受构建期目录限制 | 工程 | [[A1-theme-token-contract]] §十 |
| C31 | 规范名和别名禁止重名或覆盖内置名 | 工程 | [[A1-theme-token-contract]] §十 |
| C32 | 校验源定义，合并后才应用默认值 | 工程 | [[A1-theme-token-contract]] §十 |
| C33 | 产物可复现，生成失败保留上一份完整结果 | 工程 | [[A1-theme-token-contract]] §十 |
| C34 | 静态与交互均由宿主选择输出模式 | 工程 | [[A1-theme-token-contract]] §十一 |
| C35 | 静态模式关闭全局与系列动画 | 工程 | [[A1-theme-token-contract]] §十一 |
| C36 | 静态底色、画布尺寸与 PNG 体积边界 | 工程 | [[A1-theme-token-contract]] §十一 |
| C37 | 顶部图例和组合图柱形标签的防遮挡例外 | 工程 | [[A1-theme-token-contract]] §十二 |
| C38 | 公共纯布局与浏览器冻结分层，展开态处理顺序 | 工程 | [[A1-theme-token-contract]] §十三 |
