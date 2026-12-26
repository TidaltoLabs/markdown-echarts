---
title: 变更记录
type: changelog
status: active
updated: 2026-12-15
---

# CHANGELOG

本文件记录**用户可感知的变化**。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号规则见 [[AGENTS]] §三。

> 版本号与里程碑的对应关系以 [[ROADMAP]] 为唯一权威。

---

## [0.9.2] - 2026-12-26

### 变更
- 随 `markdown-kit v0.9.2` 全 15 仓严格锁步对齐发布（无功能行为变更）。

## [0.9.1] - 2026-12-26

### 变更
- 随 `markdown-kit v0.9.1` 全 15 仓严格锁步对齐发布（无功能行为变更）。

## [0.9.0] - 2026-12-23

### 变更
- 随 `markdown-kit v0.9.0` 全 15 仓严格锁步对齐发布（无功能行为变更）。

## [0.8.2] - 2026-12-19

### 优化
- 新增零 `zod` 依赖的 `src/theme/core-metadata.ts`，抽离 `listCoreThemes` 与 `describeCoreEChartsThemes`；`./studio` 与 `echarts-yaml.ts` 改为直接引用纯元数据模块，`./studio` 可达运行时依赖图彻底零 `zod` 体积开销（`core-registry.ts` 重导出保持 100% 向后兼容）。

## [0.8.1] - 2026-12-19

- 全 14 仓锁步对齐 `v0.8.1`（无功能行为变更）。

## [0.8.0] - 2026-12-19

### 新增
- 拆分 36 套官方原生主题为独立按需加载模块（`./themes/*`、`./themes/all`），提供轻量元数据注册表 `core-registry`。
- 新增 `./register-all` 全量注册入口与 `./studio`（ECharts v1 YAML 双向检视/补丁/系列追加，主题清单复用 `describeCoreEChartsThemes()`）。

### 变更与修复
- **重要前置条件**：`browser/engine.ts` 改为零顶层副作用按需懒注册；直接调用 `defaultEChartsEngine.init()` 的高级宿主须先 `await ensureSeriesRegistered(option)` 或显式引入 `@tidaltolabs/markdown-echarts/register-all`。
- 收紧 `sideEffects` 为 `["./dist/register-all.js", "./dist/browser/canvas-engine.js", "./styles/*.css"]`。
- 修复按需注册失败 Promise 永久缓存死锁、`render-standalone` 异步注册后缺失 abort 校验，并为 `loadOfficialTheme` 增加并发去重。

## [Unreleased]

## [0.7.4] - 2026-12-18

- `package.json` 声明精确 `sideEffects`（覆盖 `./dist/browser.js`、`./dist/browser/engine.js`、`./dist/browser/canvas-engine.js` 与 `./styles/*.css`），保护浏览器图表注册与样式模块不被 Tree-shaking 误裁；
- `zod` 依赖统一对齐为 `^4.3.6`，随 `markdown-kit` 全生态锁步发布 `0.7.4`。

## [0.7.3] - 2026-12-18

- 随 `markdown-kit` 全生态锁步统一升版至 `0.7.3`。

## [0.7.2] - 2026-12-17

- 随 `markdown-kit` 全生态锁步统一升版至 `0.7.2`。

## [0.7.1] - 2026-12-17

- 随 `markdown-kit` 全生态锁步统一升版至 `0.7.1`。

## [0.7.0] - 2026-12-17

- 新增 `src/ai-repair.ts`（`repairAiEChartsYaml`）并接入 `parse-yaml.ts`，在 `security-policy.ts` 支持单对象 `series` 自动归一化为单元素数组，对齐 Python 端 ECharts v1 契约。
- 随 `markdown-kit` 全生态锁步统一升版至 `0.7.0`。

## [0.6.0] - 2026-12-15

### 新增

- 新增独立图表几何与超分规划器 `planStandaloneEChartsGeometry()` 及默认尺寸/像素安全边界常量（`src/layout/standalone-geometry.ts`），同时从主入口与 `./browser` 同源导出。
- 新增 `describeEChartsThemes()` 与 `EChartsThemeMetadata`（`src/theme/registry.ts`），暴露全部语义/官方/预设主题的 `darkMode` 与默认导出背景色元数据。
- 新增 `./browser` 独立渲染入口 `renderStandaloneECharts()`（`src/browser/render-standalone.ts`），支持直接输入 ECharts YAML 围栏或已规范化契约渲染为带 `xmlns` 的安全矢量 SVG，支持主题覆写、`backgroundColor: "transparent"`、超分参数与目标物理宽高规划。
- 随 `markdown-kit` 全生态锁步统一升级版本号至 `0.6.0`。

## [0.5.6] - 2026-12-15

### 修复

- 修复 `prepareInteractiveChartOption()` 在预设安全净化开启 `tooltip.renderMode = "richText"` 时，为饼图与堆叠柱图注入的 `tooltip.formatter` 仍返回 HTML 字符串导致悬停框原样显示 `<div style=...>`/`<b>` 标签的问题；现默认输出多行纯文本并自动将 HTML `<span>` marker 净化为 `● `（显式 `renderMode: "html"` 时保留转义 HTML 分支）。
- 修复 `applyChartLayout()` 在存在底部 `legend` 且横轴类目标签触发倾斜或多行折行时仍按固定 `54px/64px` 留白导致横轴文字与底部图例重叠的问题，现结合字体、折行行数、倾斜角垂直投影与底部图例位置动态抬高 `grid.bottom` 安全距离（短类目水平图表基线不变）。## [0.5.5] - 2026-12-11

### 新增

- 在 `src/security-policy.ts` 新增并公开导出 `validateChartOptionSecurity()` 纯 JSON 递归安全扫描接口，同步对齐 Python 端危险协议、HTML 标签与 JS 表达式防护规则。
- 在 `prepareInteractiveChartOption()` 为多系列同 `stack` 分层堆叠柱状图与饼图注入安全原生 Tooltip 格式化器，悬停自动计算展示各分层占比及当柱合计。

## [0.5.4] - 2026-12-11

### 维护

- 切换发布流水线至 GitHub Actions npm OIDC Trusted Publishing 溯源发布并补齐自动 GitHub Release 产物归档。

## [0.5.3] - 2026-12-06

### 修复

- 紧凑画布下饼图外侧长标签超过单侧可用空间时，按文本逻辑宽度按比例收缩默认环形半径并补齐 `overflow: "break"`、`edgeDistance: 8` 与紧凑引导线，避免标签被省略截断。
- 修复 `prepareInteractiveChartOption()` 展开态关闭动画时误用未经过布局适配的 `series` 覆盖 `applyChartLayout()` 结果的问题。

## [0.5.2] - 2026-12-06

### 修复

- 启用图表布局时，桑基图、矩形树图和漏斗图按最终标题与顶部图例预留上边距。多系列分别计算，显式系列位置和尺寸优先。
- 桑基图的右侧节点标签和漏斗图的外侧标签按逻辑宽度预留空间。矩形树图继续为默认面包屑保留底部空间。交互及静态 SVG／PNG 共用布局规则。

## [0.5.1] - 2026-12-06

### 修复

- 可见标题或图例附近的网格边距支持按逻辑画布高度计算安全下限。过小的百分比或像素字符串会抬高，足够的显式边距保留原单位。
- `PlotLayout` 接受可选高度。浏览器布局使用实际显示高度，宽幅 PNG 使用采样前的离屏画布逻辑高度。

## [0.5.0] - 2026-12-05

### 破坏性变更

- M04 `0.5.0` 要求完整的 `ThemeStats`。`hasCartesianAxes`、`hasDualYAxis`、`hasRightYAxis` 和 `preferItemTooltip` 成为必填只读布尔字段。直接调用主题、布局或尺寸入口时，用 `deriveThemeStats(option)` 生成统计。JavaScript 调用传入缺字段或错误类型时会收到带字段路径的 `TypeError`。常规围栏渲染和交互配置入口会自动派生统计。 [迁移指南](docs/USAGE.md#themestats-迁移)

## [0.4.2] - 2026-12-05

### 新增

- M03 宿主可从公开入口复用纯布局 API、标题图例间距、展开态画布尺寸和 PNG 采样规划。交互宿主可一次生成主题化的 ECharts 配置。
- 展开态默认显示低密纯柱图的数值标签，并放大标题和图例。多类目折线和组合图可按需拉宽，横向条形图可按需增高。

### 兼容性

- 继续兼容旧形状的 `ThemeStats`。使用 `deriveThemeStats(option)` 可获得全部派生字段。

## [0.4.1] - 2026-12-05

### 新增

- M03 预设主题为漏斗、矩形树图和旭日图提供主题描边，为桑基图提供渐变连线，为散点图提供系列色板填充和描边。显式样式优先。
- M03 `deriveThemeStats` 提供坐标系、多 Y 轴、右轴与数据项提示偏好的统计。管线接受 `0.4.0` 形状的 `ThemeStats` 并补齐新增字段。

### 修复

- M03 预设按实际坐标系选择提示框触发方式。没有直角坐标轴的图表沿用自己的布局，漏斗、桑基和散点等默认显示数据项提示。
- M03 顶部图例自动避开标题和副标题。紧凑与展开布局按图例最终位置预留顶部空间，并为右侧 Y 轴留出边距，右轴名称默认向右对齐。
- M03 同时显示数据标签的柱线组合图默认将柱形标签移入柱内，折线标签使用主题描边，多系列标签默认隐藏重叠项。用户指定的标签布局及自定义位置继续生效。

## [0.4.0] - 2026-12-04

### 新增

- M03 宿主可通过 `outputMode: "png-image"` 输出静态 PNG，宽幅模式根据像素预算调整采样倍率。
- M03 网页可用 `interactiveRenderer: "canvas"` 选择交互 Canvas。宿主可用 `layoutMode` 与 `targetWidth` 调整类目标签换行、倾斜和网格留白。
- 随本次统一发布交付 M01 的 36 个官方主题、三套预设与主题 Token API，以及 M02 的 JSON/YAML 自定义主题、预设继承、别名和项目路径引用。宿主可使用 `markdown-echarts compile-themes` 生成两端共享的注册表。

### 变更

- M03 交互 SVG 可按预设主题启用动效，静态 SVG 在绘制完成后冻结并优先使用主题的导出底色。围栏中的显式底色优先。

## [0.3.0] - 2026-12-04

### 新增

- M02 自定义主题支持 JSON 和 YAML，预设可继承内置或项目预设。围栏可通过主题名称、别名或项目相对路径引用。
- M02 提供 `markdown-echarts compile-themes` 和 Node 构建 API，为 Markdown 解析与浏览器渲染生成同一份带类型的注册表。可在构建时预检指定 Markdown 文件。

## [0.2.0] - 2026-12-04

### 新增

- 内置主题：官方 36 个主题（纯数据直通引擎，官方 `dark.js` 以 `dark-classic` 提供）与三套自研预设 `aurora-glass` / `midnight-glass` / `editorial`（经变换管线注入渐变、发光、圆角与安全 tooltip）。围栏 `theme` 写名称即生效，无需宿主配置 `resolveTheme`。见 [[D3-theme-dual-channel]]、[[A1-theme-token-contract]]。
- 主题 API：`resolveTheme`、`assertKnownThemeName`、`listThemes`、`applyThemePreset`、`deriveThemeStats` 与可插拔阶段框架 `runPipeline`。
- 未知主题名在解析期报 `UNKNOWN_THEME`，错误消息列出可用主题及中文名；该围栏变成局部错误占位，不影响其他图表。

### 变更

- 围栏 `theme` 字段从 `document | light | dark` 枚举放宽为名称语法 `[a-z][a-z0-9-]*`；三个语义名的行为保持不变。
- `theme: dark` 仍指向 ECharts 核心内置 tokens 版主题，不改变 0.1.0 行为。

---

## [0.1.0] - 2026-12-04

### 新增

- 首个公开版本：markdown-it 围栏插件、受限 YAML 解析、安全策略与系列语义校验。
- 浏览器渲染：按需加载 ECharts、SVG 冻结，支持 `interactive`、`inline-svg`、`svg-image` 三种输出模式。
- 独立仓库 <https://github.com/TidaltoLabs/markdown-echarts> 与 npm 包 `@tidaltolabs/markdown-echarts`。

---

## 记录规范（提醒）

- **只记用户可感知的变化**：新增功能、行为变更、修复、移除、安全
- 重构、格式化、注释、测试补充**不记**
- 破坏性变更单列 `### 破坏性变更`，说明迁移方式
- 每个版本必须能在 [[ROADMAP]] 中找到对应里程碑
