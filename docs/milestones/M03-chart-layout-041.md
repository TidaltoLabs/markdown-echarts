---
title: M03 · 图表主题与布局修复（0.4.1）
type: milestone
status: completed
milestone: M03
version_range: 0.4.z
target_version: 0.4.1
updated: 2026-12-05
related:
  - "[[ROADMAP]]"
  - "[[M03-render-control]]"
  - "[[A1-theme-token-contract]]"
  - "[[D3-theme-dual-channel]]"
  - "[[D5-layout-layering]]"
  - "[[D7-browser-acceptance]]"
  - "[[05-render-output-preflight]]"
---

# M03 · 图表主题与布局修复（0.4.1）

## 一、目标

从 `v0.4.0` 修复双轴柱折图的标题、图例、标签和右轴排版，使非笛卡尔图默认显示可用的悬浮提示，并为漏斗、矩形树图、旭日图、桑基图和散点图补齐预设样式。以同一批围栏在紧凑、展开与静态模式下的真实 Chromium 渲染验收。

## 二、范围边界

- 系列支持以 `src/protocol.ts` 的 `supportedEChartsSeriesTypes` 为准。17 类均覆盖统计回归，保持 `v0.4.0` 围栏协议的兼容性。
- 系列视觉增强由 preset 管线提供，既有 native 主题通道继续直通 ECharts。样式复用现有 Token 和已锁定的 ECharts `6.1.0`，维持双通道契约与依赖基线。
- 布局档位和容器宽度沿用宿主渲染选项，统计和主题默认值保持纯数据变换。独立包先通过安装与浏览器验收，供 MorphDoc 后续按既有依赖流程接入。

## 三、前置调研

### 3.1 内部调研

| 问题 | 源码依据与结论 |
|---|---|
| 复用哪些已有模块 | `src/theme/stats.ts` 的 `deriveThemeStats` 统一派生统计。沿用 `src/theme/json.ts` 的 `withDefaults`、`toObjectList` 及 `src/theme/preset.ts` 的阶段顺序。`src/browser/render-options.ts` 的 `prepareChartRenderOptions` 继续把主题处理后的配置交给 `applyChartLayout`。 |
| 哪些接口需改动 | `src/theme/schema.ts` 的 `ThemeStats` 增加四个只读布尔值。`axisStyleStage` 当前仅用 `hasPieOrRadar` 拦截网格默认值，`chromeComponentsStage` 用同一字段选提示类型，两者改为读取更具体的派生值。`seriesStylerStage` 增加标签与扩展系列样式。`gridMargins` 读取修正后的图例位置和右轴统计。 |
| 与既有设计的冲突点 | [[A1-theme-token-contract]] C16、C24 要求尊重显式样式。C37 记录了已确认的两处防遮挡例外，分别是低于标题安全线的顶部图例，以及柱折标签同开时的柱形 `top` / `outside`。其余显式样式仍按 `withDefaults` 合并。 |
| 受哪些已落定决策约束 | D1、D-1 对应 [[D1-token-option-pipeline]]、[[D3-theme-dual-channel]]，限定 preset 与 native 的处理边界。D-9 对应 [[D5-layout-layering]] 与 C25、C27，限定纯统计和运行时布局的职责。D-7、D-8 及 C26 保留交互和静态输出路径。C14、C21 维持安全净化，视觉验收沿用 [[D7-browser-acceptance]]。 |

### 3.2 外部调研判定

本轮复用既有主题、布局和 ECharts 组件接入，改动集中在 option 默认值与纯布局计算，前置证据沿用 [[05-render-output-preflight]] 和仓库中锁定的运行版本。方案中的风险由真实 Chromium 实测闭环，重点检查双轴标签几何、提示框命中、桑基连线和层级图描边的实际渲染。

### 3.3 开工条件

- [x] 核实受影响的模块、派生接口、约束编号和基准版本。
- [x] 完成外部调研判定，记录需要真实运行时验证的项目。
- [x] 明确统计字段、样式例外和兼容性验证方法。
- [x] 已确认本轮完整纳入 P0、P1 和 P2。
- [x] 用户确认本文的设计细则、范围边界和实施顺序。

用户已验收，本次维护迭代已完成版本归档与独立安装验证。

### 3.4 依赖与实施顺序

依赖 M01 的 preset 管线、M02 的主题通道和 [[M03-render-control]] 已验收的 `v0.4.0`。两档布局复用同一统计，视觉用例通过公开渲染入口消费构建结果。

| 批次 | 交付 | 阶段检查 |
|---|---|---|
| 1 | P0-1 至 P0-3，统计、轴样式、提示框和标题／图例避让 | 验证 17 类统计、右轴位置、提示框覆盖以及顶部和底部边界。汇报后确认进入下一批。 |
| 2 | P0-4 与 P1-5，组合图标签和浏览器布局 | 验证深浅主题、横纵方向、双轴留白、紧凑／展开档与幂等性。汇报后确认进入下一批。 |
| 3 | P2-6 全部系列样式，完成真实 Chromium 回归 | 验证所有增强样式、显式值和安全门禁，提交截图差异与完整门禁结果供验收。 |
| 4 | `0.4.1` 归档 | 用户确认验收后，同步路线图、版本与变更记录，校验 npm 压缩包安装。 |

## 四、交付物

### 4.1 P0-1、P0-2 · 坐标系与轴样式

- [x] `hasCartesianAxes` 按 `xAxis`、`yAxis` 中是否存在有效对象判定。`hasDualYAxis` 反映 Y 轴数大于一。`hasRightYAxis` 反映存在显式右轴，或双轴配置中第二轴未显式放在左侧。保留 `hasPieOrRadar` 及既有统计语义。
- [x] `axisStyleStage` 仅在有笛卡尔轴且通过既有饼图／雷达图守卫时补轴样式和 `grid` 默认值。典型非笛卡尔图保留原有网格声明形态，经 preset 后也不会出现额外网格。
- [x] 数值 Y 轴的 `nameTextStyle.align` 与轴位置对应。右轴默认 `right`，左轴默认 `left`，保留显式 `align` 和其他已有样式键。

### 4.2 P0-3 · 标题、图例和提示框

- [x] 用主题处理后的标题字号计算安全线 `max(0, titleTopPx) + ceil(titleFontSize × 1.4) + 8 + (hasSubtext ? 18 : 0)`。标题位置支持数值和 `Npx`，缺少可用值时采用 `4px`。字号取显式 `textStyle.fontSize` 或主题标题 Token。
- [x] 对显示的顶部图例，将 `"top"`、低于安全线的数字或像素值及低于 `10%` 的位置钳制到安全线。保留 `top >= 75%` 的百分比位置、`top: "bottom"`、`y: "bottom"` 和实际生效的 `bottom`。将 `bottom: "auto"` 视为自动占位，使重复应用预设得到相同结果。
- [x] 默认显示策略覆盖显式图例、多系列、饼图和雷达图，单系列漏斗按既有显式声明策略使用图例。保留 `legend.show: false`。
- [x] 存在坐标系匹配的 `bar`、`line`、`boxplot` 或 `candlestick` 时默认用 `axis` 提示，其余用 `item`。极坐标柱折图用 `item`，散点及热力图默认用 `item`。保留显式 `tooltip.trigger` 和最后的安全净化。

### 4.3 P0-4 · 组合图标签

- [x] 直角坐标的柱形与折线均开启 `label.show: true` 时，默认柱形位置及 `top` / `outside` 改为 `insideBottom`，横向图改为 `insideLeft`。默认样式为 `distance: 10`、白字、`fontWeight: 600`、`textShadowBlur: 3`、`textShadowColor: "rgba(15, 23, 42, 0.35)"`。保留用户自定义位置和其他显式样式。
- [x] 折线标签默认 `position: "top"`、`distance: 8`、`textBorderWidth: 3`，描边用 `tokens.colors.surfaceStroke`。分别验证亮色与暗色主题。多系列中，开启标签的笛卡尔 `bar`、`line`、`scatter` 和 `pictorialBar` 默认补 `{ hideOverlap: true }`，已声明的 `labelLayout` 优先。
- [x] 单柱形图和未开启标签的系列保留标签配置。通过 `applyThemePreset` 两次应用结果相等的断言，验证主题阶段的幂等性与原始 option 隔离。

### 4.4 P1-5 · 网格留白

- [x] 紧凑和展开档复用既有查表值。顶部图例有生效的像素位置时，取查表值和「图例位置 + 下方留白」的较大值。无 Y 轴名时两档留白为 `32 / 36px`，有 Y 轴名时为 `42 / 48px`。隐藏图例与底部图例按各自模式计算。
- [x] 右轴存在时，紧凑／展开档最小右边距为 `48 / 64px`。普通图保持 `24 / 40px`，再结合既有横轴名称宽度估算。沿用已有网格显式值及 `containLabel` 的合并规则。
- [x] 展开档按最终标题位置和字号复用标题安全线，再计算 `grid.top`。基线源码当前只有边距和类目标签分档，计算以实际标题选项为输入。

### 4.5 P2-6 · 扩展系列视觉样式

- [x] `funnel` 默认使用 `surfaceStroke` 描边，宽度为 `1.5`。
- [x] `treemap` 和 `sunburst` 默认使用 `surfaceStroke` 作为分隔描边色，默认宽度为 `1`。Chromium 中实际显示分隔线。
- [x] `sankey` 默认连线为 `color: "gradient"`、`curveness: 0.5`、`opacity: 0.35`。
- [x] `scatter` 默认使用对应系列 `swatch` 的颜色、`0.75` 不透明度和 `1px` 的 `surfaceStroke` 描边，深浅预设均通过真实 SVG 验证。
- [x] 四组样式均按字段补缺，保留显式 `itemStyle` 和 `lineStyle`，输出经过 `assertInjectedKeysAllowed` 与 `securitySanitizeStage`。

## 五、数据模型变更

`deriveThemeStats` 返回的统计新增 `readonly hasCartesianAxes`、`readonly hasDualYAxis`、`readonly hasRightYAxis`、`readonly preferItemTooltip`，均为 `boolean`，由 preset 阶段和浏览器布局消费。管线也接受按 `0.4.0` 形状构造的 `ThemeStats`，按原始 option 补齐缺省的新增字段。围栏协议、Theme Token、公开宿主渲染参数和持久化数据沿用既有结构。

## 六、测试套件

| 测试层 | 场景和断言 |
|---|---|
| 单元 | 用协议列表驱动 17 类统计用例。验证对象和数组轴、显式与隐式右轴、无轴与极坐标、散点和热力图、柱线与箱线／K 线提示类型。图例覆盖 `6`、`"6px"`、`"top"`、`"2%"`、副标题、`bottom: 8`、`"85%"` 与隐藏图例。布局覆盖紧凑／展开、Y 轴名称、图例钳制后的网格边距和显式覆盖。 |
| 集成 | 从语义校验进入主题与浏览器 option 准备，验证显式配置、全部 P2 系列、深浅主题、水平／垂直标签、重复应用与输入隔离。通过顶层白名单及安全净化，确认 YAML 侧的安全限制和 native 通道回归。 |
| E2E | 通过公开 Markdown 与浏览器入口运行锁定的 Linux Chromium。新增双轴柱折图和漏斗／桑基图两组截图基线。检查标题和图例边界无交叠、标签至少在柱折两类中均有可见样例、右轴名称完整、非笛卡尔图可悬浮触发 item tooltip。用实际 SVG 检查矩形树图、旭日图及散点样式，回归既有交互与静态 SVG／PNG 路径。 |
| 故障注入 | 复用浏览器渲染超时、中止及释放用例，验证一幅图失败时局部错误与资源清理。用含被安全策略拦截的 tooltip 配置验证净化依旧生效。 |

## 七、验收门禁

### 文档阶段

- [x] 九段结构、内部四问、外部调研判定和派生字段齐备。
- [x] P0 至 P2 均对应可验证的交付条件和测试场景。
- [x] 覆盖率门禁为 `N/A`，进入实现后按 [[AGENTS]] §五执行。
- [x] 用户确认开工设计。

### 编码与验收阶段

- [x] `pnpm run verify` 通过类型检查、Vitest 逐文件覆盖率和构建。
- [x] `pnpm run test:visual` 在与 CI 一致的 Linux x64 Playwright 镜像通过，两组新增截图已检查并复测匹配。
- [x] 四层测试通过，`git diff --check` 通过，记录用例数、环境、截图路径和测试调整。
- [x] 用户确认验收，路线图、索引和 `CHANGELOG.md` 同步。归档 `package.json` 的 `0.4.1` 并在独立消费项目验证 npm 压缩包的公开入口。

## 八、风险与未决

| 问题 | 处理方式 |
|---|---|
| 顶部图例和柱顶标签原有显式值会移动 | C37 将例外限制在 §4.2、§4.3 列出的防遮挡条件。为安全位置、底部模式和自定义样式增加回归。 |
| 多轴、极坐标或混合系列可能让单一类别判断失准 | 分别验证轴声明、系列坐标系和 tooltip 偏好，加入显式 `position: "left"` 的反例。 |
| 百分比位置要结合图高才能换算成像素 | 主题阶段仅钳制约定的低百分比。网格联动消费有确定像素值的位置，其他百分比沿用布局档位并做浏览器验证。 |
| 图形密集时 ECharts 仍可能隐藏个别标签，扩展系列样式可能受引擎级样式继承影响 | 用 SVG 元素边界、可见文本和 Chromium 截图共同验收，检查层级分隔、连线颜色和显式覆盖。 |

## 九、验收记录

### 第一批 · P0-1 至 P0-3

2026-12-05 在 `codex/chart-layout-041` 完成坐标系与多轴统计、右轴对齐、提示框默认类型和标题／图例避让。预设管线保留标题、图例和网格的组件数组及显式样式。新增的标题安全线计算可供第二批浏览器布局复用。

在 Playwright `v1.65.0-noble` Linux x64 镜像以 Node.js `26.13.1` 和 pnpm `11.5.0` 冻结安装。`pnpm run verify` 通过类型检查、426 项测试、逐文件覆盖率门禁和构建。`pnpm run test:visual` 通过 11 项既有 Chromium 用例，既有截图基准匹配。第一批完成，等待确认第二批。

### 第二批 · P0-4 与 P1-5

2026-12-05 完成直角坐标柱线标签错层、展开档图例复检、图例与顶部网格联动及右轴留白。覆盖显式标签位置、`labelLayout`、有单位的网格边距和重复应用。

本地 `pnpm run verify` 通过 437 项测试、逐文件覆盖率门禁、类型检查和构建。CI 同款 Linux x64 镜像的 `pnpm run test:visual` 通过 13 项。两项新增用例对亮色与暗色预设分别实测紧凑和展开档，确认副标题在图例上方、网格最高刻度低于图例、右轴轴名位于 SVG 内，四组柱线标签全部可见且分离。既有截图基准匹配。

### 第三批 · P2-6 与完整验证

2026-12-05 完成漏斗、矩形树图、旭日图、桑基图和散点图的预设样式。回归覆盖三套预设、系列和数据项显式样式、幂等性及安全净化。Chromium 实测漏斗分隔描边、桑基连线渐变、两种层级图分隔线和深浅主题散点填充，并通过实际悬浮验证漏斗数据项及桑基边的 tooltip。

新增双轴组合图和漏斗／桑基图两组基准，逐张核对标签、图例、轴名、分隔线和连线。双轴样例为副标题和轴名提供了深浅主题各自的显式文字颜色。截图生成后用普通对比模式复跑，新增和既有基准都匹配。

- [双轴组合图](../../tests/visual/snapshots/dual-axis-combo.png)（1032 × 385）
- [漏斗／桑基图](../../tests/visual/snapshots/funnel-sankey.png)（1032 × 325）

本地及 Playwright `v1.65.0-noble` Linux x64 容器的 `pnpm run verify` 均通过 441 项测试、逐文件覆盖率门禁、类型检查和构建。容器使用 Node.js `26.13.1` 和 pnpm `11.5.0`，`pnpm run test:visual` 全部 17 项通过，`git diff --check` 通过。

### 第四批 · `0.4.1` 本地归档与独立消费验证

2026-12-05 用户确认验收。包版本、[[ROADMAP]]、里程碑索引与 [[CHANGELOG]] 已同步到 `0.4.1`。发布校验脚本核对 `v0.4.1` 版本标识并提取发布正文。

独立消费验证补测了 `0.4.0` 的 `ThemeStats` 对象，确认 TypeScript 编译通过，且在管线中生成与完整派生统计一致的结果。最终源码在本地和 Linux x64 容器均通过 `pnpm run verify`，共 442 项测试并达到逐文件覆盖率门禁。容器 Chromium 17 项全部通过，三张截图匹配基准。

`pnpm pack` 生成 `tidaltolabs-markdown-echarts-0.4.1.tgz`，大小为 124,038 字节。核对了 189 个文件、包版本、公开入口及许可文件。SHA-256 为 `06987b7d843118d99d735824d987a3af43d4c3a02c5ca6637e2b107f45cffef4`。

由 pnpm 和 npm 分别在独立项目安装同一份压缩包。验证 Markdown 主入口、浏览器渲染、构建 API、CSS 和 `compile-themes` CLI，确认主题别名与生成的类型声明可用。通过 npm 安装的实例在 Chromium 完成双轴 SVG、漏斗交互提示与 PNG 输出解码。完整门禁通过，本地归档完成。
