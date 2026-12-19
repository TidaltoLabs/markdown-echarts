# markdown-echarts 完整 API 与参数参考

本文档系统汇总 `@tidaltolabs/markdown-echarts@0.8.1` 的全部入口导出（主入口、`./browser` 零顶层副作用渲染器、`./register-all`、`./studio`、`./themes/all`、`./themes/*` 与 `./build` CLI）。完整操作演示与错误排障亦可参阅 [USAGE.md](USAGE.md)。

---

## 1. 主入口（Node / Markdown / Schema / 安全策略：`@tidaltolabs/markdown-echarts`）

### 1.1 Markdown-it 插件 (`markdown-it-plugin.ts`)

| 导出符号 | 类型 / 签名 | 说明 |
|---|---|---|
| `markdownItECharts` | `(md: MarkdownIt, options?: MarkdownItEChartsOptions) => void` | 解析 ```` ```echarts ```` YAML 围栏为合规 DOM 容器或安全错误占位符 |
| `MarkdownItEChartsOptions` | `{ parse?: { maxSourceBytes?: number; securityLimits?: EChartsSecurityLimits; ... }; onError?: (error: EChartsFenceError, ctx: MarkdownItEChartsErrorContext) => void }` | — |
| `echartsDomContract` | DOM 属性契约常量对象 | 对齐渲染容器的 `data-*` 属性与类名规范 |

### 1.2 受限 YAML 解析、协议与安全策略 (`parse-yaml.ts`, `protocol.ts`, `security-policy.ts`, `semantic-validator.ts`)

| 导出符号 | 精确说明 |
|---|---|
| `ECHARTS_FENCE_VERSION` | `1`（v1 围栏协议版本号） |
| `DEFAULT_ECHARTS_FENCE_HEIGHT` | `"80mm"` |
| `supportedEChartsSeriesTypes` | 17 种标准 ECharts 系列类型：`line`, `bar`, `pie`, `scatter`, `radar`, `heatmap`, `boxplot`, `candlestick`, `tree`, `treemap`, `sunburst`, `graph`, `sankey`, `chord`, `funnel`, `gauge`, `pictorialBar` |
| `parseRestrictedYaml(source, maxSourceBytes)` | 受限 YAML 1.2 核心解析（默认 `defaultMaxYamlSourceBytes = 512 KiB`；拒绝锚点、别名、自定义标签与重复键） |
| `parseEChartsFence(source, options?)` | 完整执行“YAML 解析 -> 围栏 Schema 校验 -> 安全白名单 -> 语义校验”四阶段检查，产出 `NormalizedEChartsFenceSpec`；失败抛出 `EChartsFenceError` |
| `validateChartOptionSecurity(option, limits?)` / `normalizeAndValidateEChartsOption` | 拦截 `forbiddenPropertyNames`（`__proto__`, `renderItem`, `onclick` 等）、`allowedTopLevelOptionKeys`（29 项）之外键、危险 URL/脚本（`unsafeStringPattern`）及规模超限（`defaultEChartsSecurityLimits`） |
| `validateAndApplyEChartsOptionDefaults` | 对接 `echartsSeriesValidators` 对 17 种系列执行坐标系与数据语义检查并应用安全默认 |
| `EChartsFenceError` | 带强类型 `code: EChartsFenceErrorCode` 与配置路径定位信息 |

### 1.3 图表主题引擎与布局 (`theme/*`, `layout/*`)

- `resolveTheme(name, registry?)` / `listThemes(registry?)` / `describeEChartsThemes(registry?)` / `assertKnownThemeName(name, registry?)`（内置 `semanticThemeNames = ["document", "light", "dark"]`、36 套官方主题与预设 `aurora-glass` / `midnight-glass` / `editorial`）
- `applyThemePreset(option: JsonObject, definition: PresetThemeDefinition, stats: ThemeStats)`、`deriveThemeStats(option)`
- `applyChartLayout(option: JsonObject, rawOption: JsonObject, stats: ThemeStats, layout: PlotLayout)`、`prepareInteractiveChartOption(option, options)`、`computeExpandedChartDimensions(stats, baseHeight=360)`、`planPngSampling(dimensions)`、`planStandaloneEChartsGeometry(stats, input?, limits?)`

---

## 2. 浏览器渲染入口（`@tidaltolabs/markdown-echarts/browser`）

导入样式：`import "@tidaltolabs/markdown-echarts/styles.css";`

| 导出符号 | 参数与默认值 | 说明 |
|---|---|---|
| `renderEChartsBlocks(root, options?)` | `outputMode: "interactive" \| "inline-svg" \| "svg-image" \| "png-image"`；`concurrency`；`timeoutMs`；`themeRegistry` / `resolveTheme` | 扫描 DOM 中已由插件渲染的占位容器并按模式挂载/冻结 ECharts，返回 `EChartsBlockRenderOutcome[]` |
| `renderStandaloneECharts(host, source, options?)` | `theme`、`backgroundColor`、`width`/`height`、`outputWidth`/`outputHeight`、`scale`、`padding`、`autoExpand`、`engine` | 直接渲染单张 ECharts YAML 围栏或契约为独立安全 SVG 与几何规划，无需 Markdown DOM 占位节点 |
| `renderEChartsBlock(element, options?)` / `disposeEChartsBlock` / `disposeEChartsBlocks` | — | 单块按需渲染与生命周期销毁 |
| `freezeEChartsSvg(host, sourceSvg, outputMode, label)` / `freezeEChartsPng(host, instance, ...)` / `cloneSafeEChartsSvg` | — | 关闭动画并导出印刷级静态 SVG / 高分 PNG |
| `defaultEChartsEngine` / `defaultEChartsCanvasEngine` | — | SVG / Canvas 默认按需 ECharts 引擎包装 |

---

## 3. 自定义主题编译 CLI（`@tidaltolabs/markdown-echarts/build`）

- `compileThemes(options: CompileThemesOptions) -> CompiledThemeRegistry`、`compileThemeRegistry(sources)`、`ThemeBuildError`、`ThemeSourceFile`（CLI 入口另由 package `bin` 触发）。
