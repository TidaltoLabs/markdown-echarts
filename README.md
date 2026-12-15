# @tidaltolabs/markdown-echarts

[![npm version](https://img.shields.io/npm/v/@tidaltolabs/markdown-echarts.svg)](https://www.npmjs.com/package/@tidaltolabs/markdown-echarts)
[![license](https://img.shields.io/badge/license-Apache%202.0-green.svg)](LICENSE)
[![CI](https://github.com/TidaltoLabs/markdown-echarts/actions/workflows/ci.yml/badge.svg)](https://github.com/TidaltoLabs/markdown-echarts/actions/workflows/ci.yml)

为 Markdown 增加安全、可验证、可复用的 ECharts YAML 围栏，并在浏览器中渲染为交互图表、静态 SVG 或 PNG。

[安装](#安装) · [快速开始](#快速开始) · [围栏语法](#基本语法) · [使用指南](docs/USAGE.md) · [API 参考](docs/api-reference.md) · [跨仓对接](docs/integration.md) · [安全边界](#安全边界)

## 为什么需要它

在 Markdown 里画图表通常有两种做法：内嵌 HTML 或脚本（不安全、无法校验），或者插入图片（不可编辑、无法与文档同源渲染）。本包提供第三条路：

- **安全优先**：YAML 先转换为纯数据对象，默认拒绝函数、外部资源、HTML formatter、原型污染属性与超限配置，适合处理不受信任的 Markdown。
- **可验证**：协议校验加系列语义校验，错误消息带配置路径；配置错误只变成局部错误占位，不会中断整篇文档。
- **宿主无关**：不依赖 React、Paged.js 或特定 PDF 引擎。生成的 HTML 可直接用于网页预览，也可以在图表渲染完成后交给 Chromium 输出 PDF。
- **打印友好**：静态 SVG 和 PNG 输出关闭全局与系列动画，并等本次绘制完成后冻结。
- **类型完整**：TypeScript 类型与多入口导出（Markdown 侧、浏览器侧、样式）。

## 安装

```bash
npm install @tidaltolabs/markdown-echarts echarts markdown-it
```

```bash
pnpm add @tidaltolabs/markdown-echarts echarts markdown-it
```

`echarts`（`^6.1.0`）与 `markdown-it`（`^14.3.0`）是同伴依赖，由宿主安装，本包不打包它们。要求 Node.js 22 或更高版本。

## 快速开始

### 1. Markdown 侧：把围栏变成安全 HTML

```ts
import MarkdownIt from "markdown-it";
import { markdownItECharts } from "@tidaltolabs/markdown-echarts";

const markdown = new MarkdownIt().use(markdownItECharts);
const html = markdown.render(source);
```

### 2. 浏览器侧：把占位渲染成图表

```ts
import { renderEChartsBlocks } from "@tidaltolabs/markdown-echarts/browser";
import "@tidaltolabs/markdown-echarts/styles.css";

const outcomes = await renderEChartsBlocks(document, {
  outputMode: "inline-svg",
  concurrency: 2,
  timeoutMs: 5000
});
```

### 3. 在 Markdown 中写一个围栏

````markdown
```echarts
height: 80mm
caption: 年度收入
option:
  xAxis:
    type: category
    data: [2023, 2024]
  yAxis:
    type: value
  series:
    - type: bar
      data: [120, 180]
```
````

完整流程、字段说明与排错见[使用指南](docs/USAGE.md)。

## 目录结构

```text
src/
  markdown-it-plugin.ts  ECharts YAML 围栏与错误占位
  parse-yaml.ts          受限 YAML 解析
  protocol.ts            围栏协议与基础校验
  security-policy.ts     URL、函数、原型和规模安全策略
  semantic-validator.ts  系列数据与坐标系语义校验
  dom-contract.ts        宿主与浏览器运行时共用的 DOM 协议
  browser.ts             浏览器入口
  browser/               ECharts 按需加载、渲染和 SVG 冻结
  index.ts               Markdown 侧公共导出
styles/
  echarts.css            图表、标题和错误占位样式
tests/                   解析、安全、语义、插件和真实 SVG 测试
```

## 基本语法

````markdown
```echarts
height: 80mm
caption: 年度收入
option:
  xAxis:
    type: category
    data: [2023, 2024]
  yAxis:
    type: value
  series:
    - type: bar
      data: [120, 180]
```
````

围栏内容必须使用 YAML，并包含一个 ECharts `option` 对象。YAML
会先转换为安全的纯数据对象，再交给 ECharts；不能使用函数、
YAML 锚点、别名或自定义标签。

## 围栏字段

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `version` | `1` | `1` | 围栏协议版本 |
| `height` | CSS 长度 | `80mm` | 支持 `mm`、`cm`、`in`、`px` |
| `aspectRatio` | 正数 | 无 | 与 `height` 二选一；指定后不补默认高度 |
| `theme` | 主题引用 | `document` | 支持语义名、内置名，以及已编译的项目主题名、别名或项目相对路径 |
| `caption` | 字符串 | 无 | 图表标题说明 |
| `option` | 对象 | 必填 | 经过安全和语义验证的 ECharts 配置 |

## 内置主题

围栏的 `theme` 字段写名称即可，**不需要宿主配置 `resolveTheme`**。

| 类别 | 名称 | 行为 |
| --- | --- | --- |
| 语义名 | `document`（默认）、`light`、`dark` | 保持既有语义：`document` 与 `light` 用 ECharts 默认亮色，`dark` 用 ECharts 核心内置 tokens 版 |
| 官方主题 | `vintage`、`macarons`、`dark-classic` 等 36 个 | 纯数据对象直通引擎，由 ECharts 按「option 显式值优先」合并 |
| 自研预设 | `aurora-glass`、`midnight-glass`、`editorial` | 经变换管线注入 option：渐变柱、发光阴影、圆角与安全 tooltip |

- 官方主题名与 ECharts `theme/` 目录的文件名一致；官方 `dark.js` 以 `dark-classic` 提供，避免覆盖 ECharts 核心内置的 `dark`。
- 未知主题名在**解析期**报 `UNKNOWN_THEME`，错误消息列出可用主题及中文名；该围栏变成局部错误占位，不影响其他图表。
- 交互模式可按预设 `motion` Token 播放动效，静态 SVG 优先使用预设的导出底色。

```ts
import { listThemes, resolveTheme } from "@tidaltolabs/markdown-echarts";

listThemes(); // [{ name: "document", label: "跟随文档", kind: "semantic" }, ...]
resolveTheme("aurora-glass"); // { kind: "definition", definition: { ... } }
```

## 自定义主题

使用内置主题时可以直接渲染。项目新增 JSON 或 YAML 主题后，在项目根目录运行以下命令，并将它加入宿主的构建脚本，在 TypeScript 检查或打包前执行。

```bash
pnpm exec markdown-echarts compile-themes --themes ./themes --out ./src/generated/chart-themes.mjs
```

两端各自导入同一个生成模块，把它作为 Markdown 插件的 `parse.themeRegistry` 和浏览器的 `themeRegistry`。这样围栏就可以写 `theme: brand-theme`、显式别名 `theme: brand` 或 `theme: ./themes/brand.yaml`，三者会归一为同一个主题名。

主题文件、构建脚本和两端导入的完整示例见[使用指南](docs/USAGE.md#自定义主题)。

## 数据来源

每个系列必须从以下任一位置获得有效数据：

- 非空的 `series[].data`；
- 非空的 `dataset.source`；
- 引用具有有效上游数据源的内置 `filter` 或 `sort` transform。

只有表头的二维数组、所有列均为空的对象以及空数组不属于有效
数据。使用 `dataset` 时保留 ECharts 的默认维度映射，也可以通过
`series.encode` 显式声明映射。

```yaml
option:
  dataset:
    source:
      - [year, sales]
      - [2025, 120]
      - [2026, 180]
  series:
    - type: line
      encode:
        x: year
        y: sales
```

## 系列验证规则

当前支持以下系列：

| 系列 | 主要规则 |
| --- | --- |
| `line` | 需要有效数据；支持直角坐标系和极坐标系 |
| `bar` | 需要有效数据；支持直角坐标系和极坐标系 |
| `scatter` | 直接数据至少包含两个坐标值 |
| `pie` | 直接数据项的 `value` 必须是有限数值 |
| `radar` | 必须提供非空 `radar.indicator`；数据维数不得少于指标数 |
| `heatmap` | 直角坐标数据为 `[x, y, value]`；日历数据为 `[date, value]` |
| `boxplot` | 直接数据为 `[min, Q1, median, Q3, max]` |
| `candlestick` | 直接数据为 `[open, close, lowest, highest]` |
| `tree` | 必须提供非空层级 `data`；递归校验 `children` |
| `treemap` | 必须提供非空层级 `data`；叶节点必须具有有限数值 |
| `sunburst` | 必须提供非空层级 `data`；叶节点必须具有有限数值 |
| `graph` | 必须提供 `data` 或 `nodes`；校验边引用；缺少坐标时默认 `force` 布局 |
| `sankey` | 必须提供节点和关系边；边权重必须是非负有限数值 |
| `chord` | 使用 ECharts 6 和弦图；必须提供节点、关系边和非负权重 |
| `funnel` | 数据项必须是有限数值，或使用有效 `dataset` |
| `gauge` | 数据项必须是有限数值，或使用有效 `dataset` |
| `pictorialBar` | 需要有效数据和直角坐标系；允许安全的 `path://` 内嵌矢量符号 |

直角坐标系列缺少 `xAxis` 或 `yAxis` 时会补充空对象，让 ECharts
使用自身的轴默认值。极坐标、雷达和日历坐标系表达了明确语义，
因此不会猜测配置，缺少对应组件时会报告错误。

使用 `dataset` 时，验证器只验证数据源是否存在，不重复实现
ECharts 的维度推断和 `encode` 映射规则。

## 第二阶段系列示例

### 层级图

```yaml
height: 60mm
option:
  series:
    - type: treemap
      nodeClick: false
      breadcrumb:
        show: false
      label:
        show: true
        formatter: "{b}"
        color: "#1f2937"
        fontWeight: bold
        backgroundColor: "rgba(255, 255, 255, 0.88)"
        borderRadius: 3
        padding: [3, 6]
      itemStyle:
        borderColor: "#ffffff"
        borderWidth: 2
        gapWidth: 2
      levels:
        - itemStyle:
            borderWidth: 0
            gapWidth: 2
        - upperLabel:
            show: true
            height: 28
            color: "#1f2937"
            fontWeight: bold
            backgroundColor: "rgba(255, 255, 255, 0.88)"
            padding: [3, 6]
          itemStyle:
            borderColor: "#ffffff"
            borderWidth: 2
            gapWidth: 2
        - label:
            show: true
            formatter: "{b}"
            color: "#1f2937"
            fontWeight: bold
            backgroundColor: "rgba(255, 255, 255, 0.88)"
            borderRadius: 3
            padding: [3, 6]
          itemStyle:
            borderColor: "#ffffff"
            borderWidth: 2
            gapWidth: 2
      data:
        - name: 渲染
          children:
            - { name: Markdown, value: 32 }
            - { name: ECharts, value: 24 }
        - name: 导出
          children:
            - { name: PDF, value: 28 }
```

`tree`、`treemap` 和 `sunburst` 共用递归 `children` 结构。
`treemap` 与 `sunburst` 的叶节点需要数值；父节点可以省略数值，
由 ECharts 根据子节点汇总。

### 关系图

```yaml
height: 60mm
option:
  series:
    - type: sankey
      data:
        - { name: Markdown }
        - { name: HTML }
        - { name: PDF }
      links:
        - { source: Markdown, target: HTML, value: 100 }
        - { source: HTML, target: PDF, value: 40 }
```

`graph` 的关系边可以省略；`sankey` 和 ECharts 6 `chord` 必须
具有非空 `links` 或 `edges`。`source`、`target` 必须引用节点
名称、ID 或数组索引。

### 业务图表

```yaml
height: 60mm
option:
  series:
    - type: gauge
      min: 0
      max: 100
      progress:
        show: true
      detail:
        formatter: "{value}%"
      data:
        - { name: 完成率, value: 78 }
```

`funnel` 和 `gauge` 使用有限数值数据；`pictorialBar` 复用柱图
坐标系和数据规则，并允许不加载外部资源的 `path://` SVG 路径。

## 错误行为

配置错误不会中断整篇 Markdown。对应围栏会变成局部错误占位：

```html
<div class="md-echarts-error" role="alert">
  ECharts 图表配置无效：option.series.0.data 必须是非空数组……
</div>
```

错误消息包含配置路径，便于用户或 AI Agent 定位并修正 YAML。
宿主还可以通过 `onError` 收集结构化错误。

```ts
markdown.use(markdownItECharts, {
  onError(error, context) {
    console.warn(error.code, error.message, context.tokenIndex);
  }
});
```

## Markdown-it 接入

```ts
import MarkdownIt from "markdown-it";
import {
  markdownItECharts
} from "@tidaltolabs/markdown-echarts";

const markdown = new MarkdownIt().use(markdownItECharts);
const html = markdown.render(source);
```

如果宿主还会对 HTML 做安全过滤，需要保留包生成的 `figure`、
`figcaption`、隐藏配置节点及 `data-echarts-*` 属性。

## 浏览器渲染

```ts
import {
  renderEChartsBlocks
} from "@tidaltolabs/markdown-echarts/browser";
import "@tidaltolabs/markdown-echarts/styles.css";

const outcomes = await renderEChartsBlocks(document, {
  outputMode: "inline-svg",
  concurrency: 2,
  timeoutMs: 5000
});
```

| 宿主的 `outputMode` | 图表产物 |
| --- | --- |
| `inline-svg`（默认） | 静态内联 SVG，适合打印和 PDF |
| `svg-image` | 静态 SVG 图片，保留矢量 |
| `png-image` | 静态 PNG 图片，可用 `layoutMode: "expanded"` 生成宽幅位图 |
| `interactive` | 默认交互 SVG，可用 `interactiveRenderer: "canvas"` 选择交互 Canvas |

PDF 输出前应等待所有图表、字体和图片完成，再开始分页或调用
Chromium `page.pdf()`。

静态模式关闭全局和各系列的动画，等引擎完成本次绘制后冻结。
交互 SVG 和 Canvas 都可依主题配置动效。由宿主传入 `layoutMode` 与 `targetWidth` 启用尺寸自适应。完整接入示例见[使用指南](docs/USAGE.md#浏览器渲染)。
ECharts 围栏使用专用 `figure.md-echarts` DOM，不会套用普通代码围栏的
`pre.md-fences` 样式。

### 宿主自管图表实例

宿主自行创建或更新 ECharts 实例时，可以把已校验的 option 交给纯布局入口。

```ts
import {
  computeExpandedChartDimensions,
  deriveThemeStats,
  planPngSampling,
  prepareInteractiveChartOption
} from "@tidaltolabs/markdown-echarts";

const dimensions = computeExpandedChartDimensions(deriveThemeStats(validatedOption));
const sampling = planPngSampling(dimensions);
const option = prepareInteractiveChartOption(validatedOption, {
  theme: "aurora-glass",
  layout: { mode: "expanded", width: sampling.width, height: sampling.height, fontFamily: "PingFang SC, sans-serif" }
});
```

这些函数可以在 Node 中运行。配置包含库在布局阶段生成的类目折行函数，
可直接交给图表实例。宿主使用 native 或语义主题时，继续在 ECharts
初始化阶段传入相应的引擎主题。

展开态默认给低密纯柱图补数值标签，并关闭全局和系列动画。使用
`layout.autoBarLabels: false`、`layout.scaleExpandedChrome: false` 或
`disableAnimationOnExpanded: false` 可保留对应的原有行为。预设的
`autoBarLabels: "all-bars"` 可为柱折图补柱形标签，并复用预设的错层保护。
`applyChartLayout` 也可单独用于主题处理后的最终布局。

可以传入 `layout.height` 指定画布逻辑高度。百分比网格边距以此换算，省略时按紧凑态 320 像素或展开态 680 像素估算。顶部标题与图例、底部图例需要留白时，布局会抬高过小的垂直边距，并保留足够的百分比或像素字符串。

从 `0.5.0` 起，显式接收 `ThemeStats` 的入口要求完整统计。请从已校验的原始 option 调用 `deriveThemeStats`，供主题、布局和尺寸计算复用。 [迁移指南](docs/USAGE.md#themestats-迁移)

## 安全边界

默认策略会拒绝：

- `custom` 系列及 `renderItem`；
- JavaScript、HTTP、文件和 Data URL 外部资源；
- HTML formatter；
- 原型污染属性；
- 未允许的 toolbox 功能；
- 非内置数据转换；
- 超过节点数、深度、字符串、数组、系列、层级节点或关系边数量
  上限的配置。

这些限制适用于不受信任的 Markdown。宿主如需扩大能力，应在明确
风险后扩展验证器，而不是直接执行 YAML 中的 JavaScript。

## 扩展系列验证

各系列规则注册在 `echartsSeriesValidators`。新增图形时需要同步：

1. 将系列类型加入协议支持列表；
2. 在浏览器引擎中注册对应 ECharts Chart；
3. 注册该系列的语义验证器；
4. 增加有效、缺少数据、错误数据结构和真实 SVG 渲染测试。


## 在 MorphDoc 中的使用

本包最初为 [MorphDoc（墨呈）](https://github.com/TidaltoLabs/MorphDoc) 编写，目前仍由该项目通过 git submodule 引用：

- `@tidaltolabs/morphdoc-renderer` 接入围栏插件；
- `@tidaltolabs/morphdoc-preview-engine` 统一完成连续预览、分页适配与 SVG 冻结。

在 MorphDoc 之外使用时不需要这些包，本包自身不依赖它们。

## 开发与验证

```bash
pnpm install --frozen-lockfile
pnpm run verify
```

以上命令在独立检出目录运行。`pnpm run verify` 执行类型检查、Vitest 覆盖率门禁和构建。覆盖率门禁以 [[AGENTS]] 为准。`pnpm run dev` 以监听模式编译 `src`。Node.js 版本以 `.nvmrc` 为准。

### 浏览器与截图验证

`pnpm exec playwright install chromium` 安装浏览器。`pnpm run test:visual` 从构建后的公开入口执行真实 ECharts 验证。生成和比较截图时使用与 CI 相同的 Linux x64 镜像。

```bash
docker run --rm --platform linux/amd64 --ipc=host \
  -v "$PWD:/work" -v /work/node_modules -w /work \
  mcr.microsoft.com/playwright:v1.65.0-noble \
  bash -lc 'npm install --global pnpm@11.5.0 && pnpm install --frozen-lockfile && pnpm run test:visual'
```

需要更新参考图时，在相同镜像中执行 `pnpm run test:visual --update-snapshots=changed`，在 PR 中同时审阅用例与截图差异。

### CI 与发布基线

分支推送和面向 `main` 的 PR 运行 CI。固定检查名称为 `Coverage` 和 `Visual regression / Chromium`，用于配置分支的必过检查。

`vX.Y.Z` 标签触发 Release。准备发布时，同步修改 `package.json` 版本并将本版条目移入 `CHANGELOG` 的 `## [X.Y.Z] - YYYY-MM-DD` 版本段。工作流校验三个版本值，抽取该段正文，然后打包并在临时消费项目安装验证。验证后的 npm 压缩包与 `release-notes.md` 一同保存在 Actions 产物中。

参考：

- [ECharts 配置参考](https://echarts.apache.org/en/option.html)
- [ECharts Dataset](https://echarts.apache.org/handbook/en/concepts/dataset/)
- [ECharts Data Transform](https://echarts.apache.org/handbook/en/concepts/data-transform/)

## 许可证

Apache License 2.0，见 [LICENSE](LICENSE)。第三方依赖的许可证见 [NOTICE](NOTICE)。

## 安全问题

如果发现安全漏洞，请通过仓库的 Issue 或安全公告渠道私下报告，不要在公开 Issue 中披露细节。
