---
title: M04 · 严格派生统计契约
type: milestone
status: completed
milestone: M04
version_range: 0.5.z
target_version: 0.5.0
updated: 2026-12-06
related:
  - "[[ROADMAP]]"
  - "[[M03-public-layout-042]]"
  - "[[A1-theme-token-contract]]"
  - "[[06-non-cartesian-bounds]]"
---

# M04 · 严格派生统计契约

## 一、目标

`0.5.0` 统一消费完整 `ThemeStats`，手工构造旧形状的调用方可按迁移说明改用 `deriveThemeStats(option)`。

## 二、范围边界

收紧主题与布局的统计输入。原围栏格式、主题注册与输出模式继续沿用已发布契约。

## 三、前置调研与依赖

以正式 `v0.4.2` 的 `85a857f` 为基线。

| 调研项 | 结论 |
| --- | --- |
| 复用模块 | `src/theme/stats.ts` 的 `deriveThemeStats` 已生成完整对象。保留派生算法和 `src/theme/pipeline.ts` 的不可变变换顺序。 |
| 影响入口 | 根入口的 `applyThemePreset`、`runPipeline`、`applyChartLayout`、`computeExpandedChartDimensions`，以及 `/browser` 的主题、布局、尺寸入口和 `prepareChartRenderOptions` 直接消费统计。`prepareInteractiveChartOption` 和图表块渲染在内部派生。 |
| 契约校准 | 更新 [[A1-theme-token-contract]] 的 C27，替换 `0.4.x` 的入口补齐约定。C25 的宿主输出意图和容器尺寸职责继续适用。 |
| 既有决策 | 遵循 [[D1-token-option-pipeline]] 的不可变管线、[[D5-layout-layering]] 的布局分层与 [[D9-render-mode-policy]] 的输出模式职责。 |

分页适配器的 `packages/markdown-paging-echarts/src/index.ts` 调用 `renderEChartsBlock`，MorphDoc 的 `packages/preview-engine/src/morphdoc-content-blocks.ts` 接入该适配器。大数据 `data-portal/apps/web-antd/src/utils/ai/echarts-themes.ts` 调用 `prepareInteractiveChartOption`，直接使用尺寸和布局函数时均传入 `deriveThemeStats` 的结果。这些调用路径已符合完整统计形状，下一阶段通过正式包及锁文件验证。

本次调研以现有代码和公开类型为依据。变更只涉及已经使用的 TypeScript 与运行期校验，以库内覆盖率和真实 Chromium 回归验证输出，因此无需新增外部调研。

## 四、交付物

- 四个布尔统计字段必填，移除按 option 弥补缺字段的通道。
- 公开入口拒绝不完整统计，迁移说明覆盖 TypeScript 和 JavaScript 调用方。
- 分页适配器、大数据前端和 MorphDoc 切到正式包。MorphDoc 对应版本为 `0.7.0`。

## 五、数据模型

`hasCartesianAxes`、`hasDualYAxis`、`hasRightYAxis`、`preferItemTooltip` 成为必填只读布尔字段。

## 六、测试套件

类型测试覆盖旧形状失败及派生结果通过。入口回归覆盖 JavaScript 缺字段拒绝、正常渲染和局部失败处理。Chromium 与下游验收覆盖布局、预览、分页、导出及存量样例。

## 七、验收门禁

- [x] 用户确认 `0.5.0` 收紧范围和宿主版本映射。
- [x] 在 `0.4.2` 正式基线上完成开工调研。
- [x] 逐文件覆盖率、类型、构建、视觉及独立安装验证通过。
- [x] 用户确认 `0.5.0` 包级验收并授权正式发布。
- [ ] 下游移除旧形状依赖，正式包和锁文件一致，MorphDoc `0.7.0` 通过兼容基线对照。

## 八、风险与未决

编译期形状约束不覆盖 JavaScript 调用方。入口给出可定位的验证错误，并提供统一的派生 API 迁移路径。

## 九、验收记录

### 2026-12-05 包级验证

- macOS 与 Linux x64 均通过 `pnpm run verify`。480 项测试通过，可执行源码逐文件达到 [[AGENTS]] §五门禁。类型测试覆盖完整派生值和只读字段，旧形状在类型检查和运行时均被拒绝。
- Linux x64 的 19 项 Chromium 回归全部通过，包括主题、双轴组合图、漏斗与桑基的三份原有截图。macOS 另通过 16 项功能回归，截图基准在 Linux x64 核对。
- `0.5.0` 候选压缩包通过独立 npm 安装、锁文件摘要、已安装声明类型、主入口与浏览器入口、CSS、主题 CLI 和实际 Chromium 组合图验证。迁移方法见[使用指南](../USAGE.md#themestats-迁移)。

2026-12-05 用户确认包级验收。发布提交合并前通过全平台 CI，合并后以 `v0.5.0` 注释标签触发打包。npm 发布使用该工作流核验的压缩包，并从 registry 独立安装复验严格契约。下游正式包及 MorphDoc `0.7.0` 的门禁见 §七。

## 十、0.5.1 网格边距维护

以 `v0.5.0`（`df3e597`）和 MorphDoc `v0.7.0` 为基线。用户已确认本轮发布范围及 MorphDoc 的定向传递依赖覆盖。

| 调研项 | 结论 |
| --- | --- |
| 复用 | `src/layout/chart-layout.ts` 的网格边距下限与 `src/theme/title-legend-layout.ts` 的定位解析及可见图例判定。 |
| 接口变化 | `PlotLayout.height` 可选。浏览器 SVG 使用显示容器高度，PNG 使用实际离屏画布逻辑高度。 |
| 契约 | 遵循 [[A1-theme-token-contract]] C25、C27 和 C38。显示尺寸由宿主或浏览器渲染入口提供，严格统计继续从 option 派生。 |
| 既有决策 | [[D5-layout-layering]] 和 [[D9-render-mode-policy]]。本次复用库内解析，并以现有 ECharts 及 Chromium 夹具验证，无需新增外部调研。 |

测试覆盖过小和充足的百分比、像素字符串、不同高度、多网格、显式特殊值和真实 SVG 底部图例几何。沿用逐文件覆盖率与正式包独立安装门禁。MorphDoc `0.7.1` 通过定向覆盖分页图表适配器的传递依赖，使预览及导出共用同一图表实例，并用 `0.7.0` 样例对照。

2026-12-06，macOS 与 Linux x64 通过 499 项测试、逐文件覆盖率门禁和构建。Linux Chromium 的 20 项测试通过，三张既有截图基准匹配，新增用例检查底部图例与类目标签的实际位置。独立候选包通过已安装类型、CSS、主题 CLI 及 Chromium 布局验证。

## 十一、0.5.2 非笛卡尔系列边界维护

以正式 `v0.5.1`（`441ab76`）为基线。交付范围为图表库的独立补丁版。

| 调研项 | 结论 |
| --- | --- |
| 复用 | `applyChartLayout` 的坐标分支、`title-legend-layout.ts` 的可见组件判定、位置换算与 `textWidthUnits`。 |
| 影响入口 | `applyChartLayout`、`prepareInteractiveChartOption`、`prepareChartRenderOptions` 及启用图表布局的块渲染。入参类型和严格 `ThemeStats` 继续沿用当前契约。 |
| 兼容约束 | 可见标题与顶部图例决定系列的缺省安全上沿。保留各系列显式定位与尺寸、矩形树图面包屑留白和无坐标轴时的网格行为。 |
| 既有决策 | [[D5-layout-layering]]、[[D9-render-mode-policy]] 和 [[A1-theme-token-contract]] C24、C38。Series 原生定位与长标签留白调研见 [[06-non-cartesian-bounds]]。 |

验收覆盖卡片、展开态、隐藏组件、多系列、显式位置或尺寸、幂等性与输入隔离。真实 Chromium 用中文长标签检查标题、图例及系列的距离，再验证交互、静态 SVG 和 PNG。通过逐文件覆盖率、视觉回归、独立安装、PR CI 与标签产物核验后发布。

2026-12-06，macOS 与 Linux x64 的 512 项测试和逐文件覆盖率门禁通过。Linux 的 23 项 Chromium 回归通过，三张既有基准匹配，并收录桑基图、漏斗图和矩形树图同页 PNG 快照。交互紧凑档和展开态静态 SVG 分别核对绘图区、标题图例以及右侧长标签边界。
