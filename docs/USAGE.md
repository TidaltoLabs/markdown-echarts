# 使用指南

本文覆盖从安装到产出 PDF 的完整流程、字段与错误码参考，以及宿主的常见集成问题。
语法与系列规则的速查见 [README](../README.md)。

## 目录

- [安装与同伴依赖](#安装与同伴依赖)
- [完整流程](#完整流程)
- [围栏字段详解](#围栏字段详解)
- [内置主题](#内置主题)
- [自定义主题](#自定义主题)
- [数据来源与 dataset](#数据来源与-dataset)
- [错误处理](#错误处理)
- [浏览器渲染](#浏览器渲染)
- [输出 PDF](#输出-pdf)
- [宿主的 HTML 过滤](#宿主的-html-过滤)
- [安全边界与自定义限制](#安全边界与自定义限制)
- [扩展系列验证](#扩展系列验证)
- [API 参考](#api-参考)
- [常见问题](#常见问题)

## 安装与同伴依赖

```bash
npm install @tidaltolabs/markdown-echarts echarts markdown-it
```

| 包 | 角色 | 版本要求 |
| --- | --- | --- |
| `@tidaltolabs/markdown-echarts` | 本包 | 自定义主题从 `0.3.0` 提供 |
| `echarts` | 同伴依赖，浏览器运行时使用 | `^6.1.0` |
| `markdown-it` | 同伴依赖，围栏插件的类型与渲染 | `^14.3.0` |

同伴依赖由宿主安装，本包不打包它们，这样宿主可以与自己的图表、Markdown 管线共用同一份实例。要求 Node.js 22 或更高版本。

本包提供以下入口：

| 入口 | 内容 |
| --- | --- |
| `@tidaltolabs/markdown-echarts` | Markdown 侧：围栏插件、解析、安全与语义校验 |
| `@tidaltolabs/markdown-echarts/browser` | 浏览器侧：渲染、SVG 冻结与释放 |
| `@tidaltolabs/markdown-echarts/build` | Node 构建侧：检查主题并生成注册表 |
| `@tidaltolabs/markdown-echarts/styles.css` | 图表、标题与错误占位样式 |

## 完整流程

### 第一步：Markdown 侧生成安全 HTML

```ts
import MarkdownIt from "markdown-it";
import { markdownItECharts } from "@tidaltolabs/markdown-echarts";

const markdown = new MarkdownIt().use(markdownItECharts);
const html = markdown.render(source);
```

插件只接管语言为 `echarts` 的围栏，其他围栏保持 markdown-it 的默认渲染。合法的围栏会输出一个待渲染的占位结构：

```html
<figure class="md-echarts" data-echarts-pending="true" data-echarts-protocol="1">
  <div class="md-echarts-host" role="img" aria-label="年度收入"></div>
  <pre class="md-echarts-definition" hidden="hidden">{...}</pre>
  <figcaption>年度收入</figcaption>
</figure>
```

`pre.md-echarts-definition` 里是已通过安全与语义校验的规范化配置（纯 JSON），浏览器运行时只消费它，不会再解析 YAML。

### 第二步：浏览器侧渲染

```ts
import { renderEChartsBlocks } from "@tidaltolabs/markdown-echarts/browser";
import "@tidaltolabs/markdown-echarts/styles.css";

const outcomes = await renderEChartsBlocks(document, {
  outputMode: "inline-svg",
  concurrency: 2,
  timeoutMs: 5000
});
```

`renderEChartsBlocks` 会找出所有仍带 `data-echarts-pending` 的 `figure.md-echarts`，按并发上限逐个渲染，并返回与 DOM 顺序一致的结果数组。

### 第三步：释放

```ts
import { disposeEChartsBlocks } from "@tidaltolabs/markdown-echarts/browser";

disposeEChartsBlocks(document);
```

页面卸载或重新渲染前释放实例，避免 ECharts 持有 DOM 引用。

## 围栏字段详解

围栏内容必须是 YAML，并且是一个**严格**的对象：出现未定义的字段会报 `INVALID_PROTOCOL`。

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `version` | `1` | `1` | 围栏协议版本，当前只支持 `1` |
| `height` | CSS 长度 | `80mm` | 大于零的 `mm`、`cm`、`in` 或 `px` |
| `aspectRatio` | 正数（≤ 10） | 无 | 与 `height` 二选一；指定后不再补默认高度 |
| `theme` | 主题引用 | `document` | 语义名、内置名或已编译的项目主题名、别名、项目相对路径；未知引用报 `UNKNOWN_THEME` |
| `caption` | 字符串（1～500 字符） | 无 | 图表标题说明，渲染为 `figcaption` |
| `option` | 对象 | 必填 | 经过安全与语义校验的 ECharts 配置 |

YAML 层面还有三条硬性限制：不允许锚点、别名和显式标签（分别对应 `YAML_ANCHOR_NOT_ALLOWED`、`YAML_ALIAS_NOT_ALLOWED`、`YAML_TAG_NOT_ALLOWED`）。单份围栏源码默认不超过 512 KiB（`SOURCE_TOO_LARGE`）。

## 内置主题

围栏的 `theme` 字段写名称即可，**不需要宿主配置 `resolveTheme`**。名称语法为 `[a-z][a-z0-9-]*`。

### 三类主题

| 类别 | 名称 | 渲染行为 |
| --- | --- | --- |
| 语义名 | `document`（默认）、`light`、`dark` | 保持既有语义：`document` 与 `light` 用 ECharts 默认亮色，`dark` 用 ECharts 核心内置 tokens 版 |
| 官方主题 | 36 个，名称与 ECharts `theme/` 目录文件名一致；官方 `dark.js` 以 `dark-classic` 提供 | 纯数据对象直通 `engine.init(host, themeObject)`，由 ECharts 按「option 显式值优先」合并 |
| 自研预设 | `aurora-glass`、`midnight-glass`、`editorial` | 经变换管线（Stage 100 / 200 / 300 / 400a / 900）注入 option |

### 两条通道的差异

- **native（官方主题）**：主题不进入 option，因此不受 option 顶层键白名单约束；ECharts 内部按组件类型合并，围栏里显式写出的样式始终优先。
- **preset（自研预设）**：管线只注入白名单内的键，已显式指定的路径不会被覆盖。`editorial` 通过 `extends` 继承 `aurora-glass`，色板整段替换而非按索引合并。

Stage 900 无条件覆写，不受「尊重显式样式」约束：`tooltip.renderMode` 强制为 `richText`；用户 option 的 `tooltip.extraCssText` 被剥离并替换为主题的受控样式；含 `<`、`on*=`、`javascript:` 的 `formatter` 被移除。

### 主题 API

```ts
import {
  assertKnownThemeName,
  listThemes,
  resolveTheme
} from "@tidaltolabs/markdown-echarts";

listThemes();
// [{ name: "document", label: "跟随文档", kind: "semantic" }, ...]

resolveTheme("aurora-glass");
// { kind: "definition", definition: { name, version, kind: "preset", meta, tokens } }

assertKnownThemeName("no-such-theme"); // 抛 UNKNOWN_THEME，消息列出可用主题
```

### 当前限制

- 交互模式可按预设的 `motion` Token 播放动画。静态 SVG 优先使用主题的 `exportBg`，显式 `option.backgroundColor` 优先于主题底色。
- 依赖容器尺寸的布局自适应（类目轴自动倾斜、自动换行、grid 四边分档）不在本版本，由后续里程碑以宿主渲染选项提供。

## 自定义主题

内置主题随包提供，可跳过本节。启用项目主题时，把 JSON、YAML 或 YML 文件放在项目的主题目录，并在宿主构建开始时生成注册表。

### 主题文件

`themes/brand.yaml` 定义一套预设。未声明的 Token 从 `aurora-glass` 继承，局部声明的调色板整段替换基线。

```yaml
kind: preset
name: brand-theme
extends: aurora-glass
meta:
  label: 品牌主题
  mode: light
  aliases: [brand]
tokens:
  colors:
    palette:
      - solid: "#8e3484"
        gradientStart: "#e66dd1"
        gradientEnd: "#8e3484"
        glow: "rgba(142, 52, 132, 0.3)"
```

`themes/brand-native.json` 定义原生主题。原生主题的 `native` 数据由 ECharts 合并，围栏的显式样式优先。

```json
{
  "kind": "native",
  "name": "brand-native",
  "meta": { "aliases": ["brand-flat"] },
  "tokens": {},
  "native": { "color": ["#13528d", "#d9982e"] }
}
```

名称和别名必须符合 `[a-z][a-z0-9-]*`。同一项目中的名称和别名必须唯一。保留名包括 `document`、`light`、`dark` 及全部内置主题名。预设的 `extends` 使用内置或项目预设的规范名。

主题目录必须位于项目根目录内。引用使用以 `./` 开头的项目相对路径和 `/` 分隔符，基准是宿主构建的项目根目录。编译会拒绝路径穿越、指向源目录外的符号链接、循环继承以及自定义主题中的 `formatter`、`extraCssText` 和 HTML tooltip。附加 CSS 由内置预设管理。

### 接入宿主构建

在项目根目录执行以下命令。产物是一对 `chart-themes.mjs` 和 `chart-themes.d.mts`，后者供 TypeScript 检查导入类型。

```bash
pnpm exec markdown-echarts compile-themes --themes ./themes --out ./src/generated/chart-themes.mjs
```

`--project-root` 可指定其他根目录。可重复传入 `--markdown <文件>`，提前检查指定 Markdown 的 `echarts` 围栏。CLI 报告主题文件和字段路径，Markdown 围栏错误报告文件和行号，失败时返回非零退出码。

以 Vite 项目为例，将编译命令放在 `tsc` 和 `vite build` 前。Webpack 项目把同一命令放在打包命令之前即可。

```json
{
  "scripts": {
    "build:themes": "markdown-echarts compile-themes --themes ./themes --out ./src/generated/chart-themes.mjs",
    "build": "pnpm run build:themes && tsc -b && vite build"
  }
}
```

主题文件修改后，重新执行 `build:themes` 即可更新产物。

### 两端导入同一产物

Markdown 处理入口：

```ts
import MarkdownIt from "markdown-it";
import { markdownItECharts } from "@tidaltolabs/markdown-echarts";
import themeRegistry from "./generated/chart-themes.mjs";

const markdown = new MarkdownIt().use(markdownItECharts, {
  parse: { themeRegistry }
});
```

浏览器渲染入口：

```ts
import { renderEChartsBlocks } from "@tidaltolabs/markdown-echarts/browser";
import "@tidaltolabs/markdown-echarts/styles.css";
import themeRegistry from "./generated/chart-themes.mjs";

await renderEChartsBlocks(document, { themeRegistry });
```

围栏可以写 `theme: brand-theme`、`theme: brand` 或 `theme: ./themes/brand.yaml`。Markdown 侧会写入规范名 `brand-theme`，浏览器根据同一注册表查找完整主题数据。未注册的引用产生局部错误占位。

宿主也可在 Node 构建脚本中调用 `compileThemes({ projectRoot, themeDir, outputFile, markdown })`，方法由 `@tidaltolabs/markdown-echarts/build` 导出。

## 数据来源与 dataset

每个系列必须从以下任一位置获得有效数据：

- 非空的 `series[].data`；
- 非空的 `dataset.source`；
- 引用了具有有效上游数据源的内置 `filter` 或 `sort` transform。

只有表头的二维数组、所有列均为空的对象以及空数组都不算有效数据。使用 `dataset` 时保留 ECharts 的默认维度映射，也可以用 `series.encode` 显式声明。

## 错误处理

配置错误不会中断整篇 Markdown。出错围栏会渲染为局部错误占位：

```html
<div class="md-echarts-error" role="alert">ECharts 图表配置无效：option.series.0.data 必须是非空数组</div>
```

宿主可以通过 `onError` 收集结构化错误：

```ts
import { markdownItECharts } from "@tidaltolabs/markdown-echarts";

markdown.use(markdownItECharts, {
  onError(error, context) {
    console.warn(error.code, error.message, context.tokenIndex);
  }
});
```

`context` 包含 `source`（围栏原文）、`tokenIndex`（token 序号）与 `environment`（markdown-it 环境对象）。

### 错误码

| 错误码 | 触发条件 |
| --- | --- |
| `SOURCE_TOO_LARGE` | 围栏源码超过 `maxSourceBytes` |
| `INVALID_YAML` | YAML 语法错误或包含无法识别的节点 |
| `YAML_ALIAS_NOT_ALLOWED` | 使用了 YAML 别名 |
| `YAML_ANCHOR_NOT_ALLOWED` | 使用了 YAML 锚点 |
| `YAML_TAG_NOT_ALLOWED` | 使用了显式标签 |
| `INVALID_PROTOCOL` | 字段不符合协议（缺 `option`、类型错误、出现未知字段等） |
| `INVALID_OPTION` | ECharts 配置结构不合法 |
| `UNSAFE_OPTION` | 命中安全策略（函数、外部资源、HTML formatter、原型污染属性等） |
| `LIMIT_EXCEEDED` | 超过节点数、深度、字符串、数组、系列、层级节点或关系边上限 |

所有错误都是 `EChartsFenceError` 实例，带 `code` 与可读消息（消息包含配置路径，便于定位）。

## 浏览器渲染

### 输出模式

| `outputMode` | 结果 | 适用场景 |
| --- | --- | --- |
| `interactive` | 默认交互 SVG，可选 Canvas，保留实例与尺寸监听 | 网页交互预览 |
| `inline-svg` | 默认静态输出，冻结为内联 SVG | 打印与 PDF |
| `svg-image` | 冻结为 SVG Data URL 图片 | 需要 `<img>` 语义的场景 |
| `png-image` | 冻结为 PNG Data URL 图片 | 文档位图或宽幅静态图 |

静态模式关闭全局与各系列动画，并等待本次绘制完成。交互模式采用 preset 的动效设置，显式关闭动画仍然有效。交互动效的延迟和时长限制为 0–5000 毫秒。

### 渲染选项

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `engine` | `EChartsEngine` | `defaultEChartsEngine` | 自定义引擎（测试或替换实现） |
| `canvasEngine` | `EChartsCanvasEngine` | 按需加载 | 自定义 Canvas 引擎，用于交互 Canvas 或 PNG |
| `outputMode` | `EChartsOutputMode` | `inline-svg` | 见上表 |
| `interactiveRenderer` | `svg` 或 `canvas` | `svg` | 交互模式的渲染器 |
| `layoutMode` | `card` 或 `expanded` | 无 | 类目标签与网格的布局档位。PNG 的 `expanded` 档可据图表内容计算宽幅画布 |
| `targetWidth` | `number` | 无 | 宿主给出的正逻辑像素宽度，配合 `layoutMode` 启用布局计算。PNG 也可单独用它指定逻辑宽度 |
| `timeoutMs` | `number` | `5000` | 单图绘制和 PNG 编码各自的超时 |
| `signal` | `AbortSignal` | 无 | 中止信号 |
| `themeRegistry` | `CompiledThemeRegistry` | 无 | 与 Markdown 侧共享的项目注册表 |
| `resolveTheme` | `(theme, element) => string \| object \| null \| undefined` | 无 | 兜底覆盖引擎主题参数；内置主题名已自带主题，通常不需要 |
| `concurrency` | `number` | 普通输出 `2`，PNG `1` | `renderEChartsBlocks` 的并发上限，最小为 1 |
| `onError` | `(error, element, index) => void` | 无 | `renderEChartsBlocks` 的渲染失败回调 |

返回值 `EChartsBlockRenderOutcome` 包含 `element`、`outputMode`、`success`、`durationMs`，以及可选的 `error` 与 `instance`。

启用布局时，SVG 和交互 Canvas 使用显示容器的逻辑高度，静态 PNG 使用离屏画布采样前的逻辑高度。直接调用 `applyChartLayout`、`prepareInteractiveChartOption` 或 `prepareChartRenderOptions` 的宿主可在 `PlotLayout.height` 提供画布高度。遇到可见标题或图例时，过小的垂直 `grid` 边距会提升到对应留白下限。足够的百分比与像素字符串保留原单位。

桑基图、矩形树图和漏斗图可在同一布局入口避让可见标题与顶部图例。布局只补充各系列缺省的位置，系列显式位置或尺寸优先。默认向右显示的桑基图节点及漏斗图外侧标签依画布宽度预留空间。矩形树图保留面包屑所需的底边距。

### 宿主选择静态输出或网页交互

同一份围栏可用于两种宿主路径。文档预览传入静态模式，网页交互传入渲染器与逻辑宽度。重新渲染整个容器时先用 Markdown 生成新的占位节点，单个已有占位可调用 `renderEChartsBlock`。

```ts
await renderEChartsBlocks(documentPreview, {
  outputMode: rasterizeCharts ? "png-image" : "inline-svg",
  themeRegistry
});

await renderEChartsBlocks(webPreview, {
  outputMode: "interactive",
  interactiveRenderer: "canvas",
  layoutMode: "card",
  targetWidth: 640,
  themeRegistry
});
```

PNG 采样目标为 4×，以 0.5× 逐档降到至少 2×，最高 3200 万像素，编码后最多 8 MiB。超限或编码失败时，当前围栏显示错误，其他图表继续渲染。静态图片的 PNG Data URL 由库生成，围栏仍遵循相同的资源限制。

## 输出 PDF

推荐流程：

1. 用 `outputMode: "inline-svg"` 渲染全部图表；
2. 等待所有图表、字体与图片完成（`renderEChartsBlocks` 返回的 Promise 即可覆盖图表部分）；
3. 再开始分页或调用 Chromium 的 `page.pdf()`。

不要在图表渲染完成前分页，否则页面上可能残留未渲染的占位。

## 宿主的 HTML 过滤

如果宿主还会对生成的 HTML 做安全过滤，需要放行以下结构，否则浏览器运行时找不到占位：

- 元素：`figure`、`figcaption`、`div`、`pre`；
- 类名：`md-echarts`、`md-echarts-host`、`md-echarts-definition`、`md-echarts-error`；
- 属性：`data-echarts-pending`、`data-echarts-protocol`、`hidden`、`role`、`aria-label`。

这些常量都从 `echartsDomContract` 导出，宿主可以直接引用而不用硬编码字符串。

## 安全边界与自定义限制

默认策略拒绝：

- `custom` 系列与 `renderItem`；
- JavaScript、HTTP、文件与 Data URL 外部资源；
- HTML formatter；
- 原型污染属性（`__proto__`、`prototype`、`constructor` 等）；
- 未允许的 toolbox 功能；
- 非内置数据转换；
- 超过各项上限的配置。

默认上限（`defaultEChartsSecurityLimits`）：

| 限制 | 默认值 |
| --- | --- |
| `maxDepth` | 32 |
| `maxNodes` | 50000 |
| `maxObjectKeys` | 1000 |
| `maxArrayLength` | 20000 |
| `maxStringLength` | 100000 |
| `maxSeries` | 32 |
| `maxHierarchyNodes` | 5000 |
| `maxGraphNodes` | 5000 |
| `maxGraphEdges` | 10000 |

宿主可以在明确风险后收紧或放宽：

```ts
import {
  markdownItECharts,
  defaultEChartsSecurityLimits
} from "@tidaltolabs/markdown-echarts";

markdown.use(markdownItECharts, {
  parse: {
    maxSourceBytes: 256 * 1024,
    securityLimits: {
      ...defaultEChartsSecurityLimits,
      maxSeries: 8
    }
  }
});
```

## 扩展系列验证

各系列规则注册在 `echartsSeriesValidators`（`ReadonlyMap<SupportedEChartsSeriesType, EChartsSeriesValidator>`）。新增图形需要同步：

1. 将系列类型加入 `supportedEChartsSeriesTypes`；
2. 在浏览器引擎中注册对应 ECharts Chart；
3. 注册该系列的语义验证器；
4. 增加有效、缺少数据、错误数据结构和真实 SVG 渲染测试。

## ThemeStats 迁移

`0.5.0` 的 `ThemeStats` 要求完整统计。早期手工构造的统计需改用 `deriveThemeStats`，将同一份已通过安全及语义校验的原始 option 用于派生和布局。

```ts
import {
  applyChartLayout,
  deriveThemeStats
} from "@tidaltolabs/markdown-echarts";

const stats = deriveThemeStats(validatedOption);
const option = applyChartLayout(themedOption, validatedOption, stats, {
  mode: "card",
  width: 540
});
```

直接调用 `applyThemePreset`、`runPipeline`、`applyChartLayout`、`computeExpandedChartDimensions` 或 `/browser` 的 `prepareChartRenderOptions` 时，传入该派生对象。TypeScript 会检查必填字段，其中 `hasCartesianAxes`、`hasDualYAxis`、`hasRightYAxis`、`preferItemTooltip` 为只读布尔值。JavaScript 会收到含具体路径的 `TypeError`，例如 `stats.hasRightYAxis`。

`prepareInteractiveChartOption`、`renderEChartsBlock` 和 `renderEChartsBlocks` 在库内派生统计，宿主可沿用原有调用。存量 Markdown 围栏继续使用当前协议。

## API 参考

### `@tidaltolabs/markdown-echarts`（Markdown 侧）

| 符号 | 说明 |
| --- | --- |
| `markdownItECharts(markdown, options?)` | markdown-it 插件；`options` 为 `MarkdownItEChartsOptions` |
| `MarkdownItEChartsOptions` | `{ parse?: ParseEChartsFenceOptions; onError?: (error, context) => void }` |
| `MarkdownItEChartsErrorContext` | `{ source: string; tokenIndex: number; environment: unknown }` |
| `parseEChartsFence(source, options?)` | 解析并校验围栏，返回 `NormalizedEChartsFenceSpec` |
| `ParseEChartsFenceOptions` | `{ maxSourceBytes?: number; securityLimits?: EChartsSecurityLimits; themeRegistry?: CompiledThemeRegistry }` |
| `defaultMaxEChartsFenceSourceBytes` | 默认源码上限（512 KiB） |
| `echartsFenceSpecSchema` / `EChartsFenceSpec` | 围栏协议的 Zod 模式与类型 |
| `echartsFenceThemeSchema` | 主题名语法模式（`[a-z][a-z0-9-]*`） |
| `resolveTheme` / `assertKnownThemeName` / `listThemes` | 主题解析、名称校验与可用主题列表，可接收项目注册表 |
| `resolveThemeReference` | 解析名称、别名或路径，返回规范名 |
| `CompiledThemeRegistry` | 两端共享的生成注册表类型 |
| `applyThemePreset` / `deriveThemeStats` / `runPipeline` | preset 变换管线入口、预分析与阶段框架 |
| `NormalizedEChartsFenceSpec` | 规范化后的围栏（`option` 为纯 JSON） |
| `ECHARTS_FENCE_VERSION` | 协议版本常量（`1`） |
| `DEFAULT_ECHARTS_FENCE_HEIGHT` | 默认高度（`80mm`） |
| `supportedEChartsSeriesTypes` / `SupportedEChartsSeriesType` | 支持的系列类型 |
| `echartsFenceErrorCodes` / `EChartsFenceErrorCode` | 错误码列表与类型 |
| `EChartsFenceError` | 错误类（`code`、`message`） |
| `normalizeAndValidateEChartsOption(option, limits)` | 安全归一化与校验 |
| `validateAndApplyEChartsOptionDefaults(option)` | 系列语义校验与默认值补齐 |
| `echartsSeriesValidators` | 系列验证器注册表 |
| `EChartsSeriesValidator` / `EChartsSeriesValidationContext` | 验证器类型与上下文 |
| `EChartsSecurityLimits` / `defaultEChartsSecurityLimits` | 安全上限类型与默认值 |
| `echartsDomContract` | DOM 协议常量（类名与属性名） |
| `JsonPrimitive` / `JsonValue` | 纯 JSON 类型 |

### `@tidaltolabs/markdown-echarts/browser`（浏览器侧）

| 符号 | 说明 |
| --- | --- |
| `renderEChartsBlocks(root, options?)` | 渲染全部待处理占位，返回 `EChartsBlockRenderOutcome[]` |
| `renderEChartsBlock(element, options?)` | 渲染单个占位 |
| `disposeEChartsBlocks(root)` / `disposeEChartsBlock(element)` | 释放实例 |
| `RenderEChartsBlocksOptions` / `RenderEChartsBlockOptions` | 渲染选项 |
| `EChartsBlockRenderOutcome` | 单个图表的渲染结果 |
| `EChartsOutputMode` | `interactive` \| `inline-svg` \| `svg-image` \| `png-image` |
| `EChartsInteractiveRenderer` | 交互 SVG 或 Canvas |
| `EChartsEngine` / `defaultEChartsEngine` | 引擎接口与默认实现 |
| `EChartsCanvasEngine` / `EChartsCanvasInstanceLike` | 自定义 Canvas 引擎与位图采样接口 |
| `EChartsInstanceLike` | 引擎返回的实例最小接口 |
| `freezeEChartsSvg(...)` | 把实例冻结为 SVG |
| `cloneSafeEChartsSvg(...)` | 克隆并清洗 SVG |

## 常见问题

**图表区域是空白的。** 确认三件事：引入了 `@tidaltolabs/markdown-echarts/styles.css`；调用了 `renderEChartsBlocks`；宿主的安全过滤没有删掉 `figure.md-echarts` 及其 `data-echarts-*` 属性。

**提示找不到待渲染的图表。** `renderEChartsBlocks` 只处理带 `data-echarts-pending` 的占位，已经渲染过的不会重复处理。

**配置里的函数或外部图片被拒绝。** 这是默认安全策略（`UNSAFE_OPTION`）。不要试图绕过它去执行 YAML 中的 JavaScript；如确需扩展能力，请在明确风险后扩展验证器。

**想用自己的 ECharts 主题。** 参照[自定义主题](#自定义主题)编译注册表，并把同一产物传入 Markdown 侧与浏览器侧。

**打印或 PDF 时如何等待图表就绪？** 使用静态输出模式，等待 `renderEChartsBlocks` 完成后再分页或调用 `page.pdf()`。

**如何只解析不渲染。** 直接调用 `parseEChartsFence(source, options)`，它返回规范化后的纯数据配置，适合在服务端做校验或生成报告。
