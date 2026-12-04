---
title: 主题体系与输出格式取证
type: research-report
status: completed
updated: 2026-12-04
related: ["[[docs/research/README]]"]
---

# 01 · 主题体系与输出格式取证

> 方法：官方文档（echarts.apache.org 的 API、handbook、llms.txt 文档索引）、GitHub API（`apache/echarts` 的 `theme/` 目录）、主题对象静态扫描（Node `vm` 执行 UMD 包装后递归扫描 `registerTheme` 收到的对象）、npm 与社区检索。数据快照：2026-12-04。

## 零、结论（先给答案）

1. 官方主题是**纯数据对象**（抽样 9 个主题全部无函数、无外部或危险 URL），许可证为 Apache-2.0（ASF 文件头声明 + 仓库 LICENSE），可作为内置主题，与自研预设**通过同一套契约**提供。[官方]
2. `echarts.registerTheme(themeName, theme)` 自 **v6.0.0** 起为正式 API；`init` 的 `theme` 参数既接受主题配置对象，也接受已注册的主题名。[官方]
3. 输出格式官方只有两种渲染器：`canvas`（默认）与 `svg`；SVG 模式支持 `ssr: true` + `renderToSVGString()`，**无需浏览器即可得到 SVG 字符串**。[官方]
4. 取舍：canvas 适合大量元素（官方经验值 >1k 数据）与视觉特效；SVG 内存占用低、放大不模糊；部分特效（trail effect、heatmap blending）**只能**用 canvas。[官方]
5. Token + Option 变换管线能实现原生主题做不到的效果（渐变柱、发光阴影、智能标签、自适应 grid），但其中布局相关阶段依赖容器尺寸与 `layoutMode`。[推断]
6. `@carbon/echarts-theme` 质量高（Apache-2.0、四套主题、ECharts 为 peer 依赖），但**带 IBM Telemetry**，不能作为本包依赖引入。[官方 + 推断]
7. 附件规格枚举中的 `westeros` 在 ECharts `master` 与 `release` 分支均返回 **HTTP 404**，不可作为内置主题来源。[官方]
8. 主题分两层：**内置层**（官方 36 个主题 + 自研三套预设，同一契约，围栏里写名称即可用，无需宿主配置）与**自定义层**（使用者按同一契约写主题文件，放项目内、编译时融合）。[推断]
9. 「相同契约」要求官方主题（原生主题对象，顶层键 2～34 个）与自研预设（Token + Option 变换）能被同一套 schema 表达，由此产生一个必须先解决的设计问题：两类主题的**行为差异**如何表达——官方主题只给颜色与基础样式，自研预设会做渐变柱、发光阴影、圆角与智能标签。[推断]
10. 主题外置 + 编译时融合与已确认的四条能力边界契合：文件读取发生在构建期（不碰文件系统与网络）、使用者自担许可证（不内置许可证不明的主题）、Token 是二次抽象（不暴露渲染器内部细节）、与分页和 PDF 无关。[推断]

## 一、官方主题体系

### 1.1 目录与格式

`apache/echarts` 的 `theme/` 目录共 **38 项**：36 个 `.js` 主题、1 个 `package.json`（内容仅 `{"type": "commonjs"}`）、1 个 `tool/` 目录。目录内**没有**独立的 LICENSE、NOTICE 或 README。[官方]

主题文件是 UMD 包装，文件头带 ASF 的 Apache-2.0 许可声明，结尾调用注册：

```js
// theme/dark.js 结尾
    theme.categoryAxis.splitLine.show = false;
    echarts.registerTheme('dark', theme);
```

[官方] <https://raw.githubusercontent.com/apache/echarts/master/theme/dark.js>

仓库根 LICENSE 为 Apache License 2.0。[官方] <https://raw.githubusercontent.com/apache/echarts/master/LICENSE>

### 1.2 注册与使用

```
## registerTheme
- **Type**: `Function`

从 `v6.0.0` 开始支持

(themeName: string, theme: Object)

注册主题，用于初始化实例的时候指定。
```

[官方] <https://echarts.apache.org/zh/llms-documents/api-parts/api.echarts.md>

`init` 的 `theme` 参数原文：

> 应用的主题。可以是一个主题的配置对象，也可以是使用已经通过 echarts.registerTheme 注册的主题名称。

[官方] 同上

### 1.3 主题对象安全性实测

用 Node `vm` 执行 UMD 包装、捕获 `registerTheme` 收到的对象并递归扫描（函数值、`url(`、`http(s)://`、`javascript:`、`data:`）：

| 主题 | 顶层键数 | 函数 | 外部/危险 URL |
| --- | ---: | --- | --- |
| dark | 20 | 无 | 无 |
| infographic | 14 | 无 | 无 |
| macarons | 16 | 无 | 无 |
| mint | 10 | 无 | 无 |
| rainbow | 2 | 无 | 无 |
| roma | 5 | 无 | 无 |
| shine | 11 | 无 | 无 |
| v5 | 34 | 无 | 无 |
| vintage | 3 | 无 | 无 |

结论：官方主题是纯数据对象，可直接作为内置主题来源；本包现有的 `normalizeAndValidateEChartsOption` 白名单与 `unsafeStringPattern` 对它们不会误伤。[官方 + 推断]

## 二、输出格式与渲染器

### 2.1 官方定位

> Canvas has been used as the renderer of ECharts from the beginning. Since v4.0, ECharts has provided the SVG renderer as an additional option. You can specify the renderer parameter as `'canvas'` or `'svg'` when initializing the chart.

> Generally, Canvas is more suitable for charts with a large number of elements (heat map, large-scale line or scatter plot in geo or parallel coordinates, etc.), and with visual effect. However, SVG has an important advantage: It has less memory usage (which is important for mobile devices) and won't be blurry when zooming in.

> For larger amounts of data (>1k is an experience value), canvas renderer is always recommended.

> Note: Currently, some special effects still relies on Canvas: e.g. trail effect, heatmap with blending effect, etc.

> Since v5.3.0, the SVG renderer got refactored using the Virtual DOM, the performance got improved by 2-10 times and it can even be dozens of times in some specific scenarios!

[官方] <https://echarts.apache.org/handbook/en/best-practices/canvas-vs-svg/>

### 2.2 相关 `init` 选项原文

> `renderer` 渲染模式，支持 `'canvas'` 或者 `'svg'`。

> `ssr` 是否使用服务端渲染，只有在 SVG 渲染模式有效。开启后不再会每帧自动渲染，必须要调用 renderToSVGString 方法才能得到渲染后 SVG 字符串。

> `useDirtyRect` 是否开启脏矩形渲染，只有在 Canvas 渲染模式有效，默认为 `false`。

[官方] <https://echarts.apache.org/zh/llms-documents/api-parts/api.echarts.md>

按需引入时两种渲染器都需手动注册：

```js
import * as echarts from 'echarts/core';
import { SVGRenderer, CanvasRenderer } from 'echarts/renderers';
echarts.use([SVGRenderer, CanvasRenderer]);
```

[官方] <https://echarts.apache.org/handbook/en/best-practices/canvas-vs-svg/>

### 2.3 与本包现状的差距

本包 `src/browser/engine.ts` 只注册 `SVGRenderer`，`src/browser/render-chart.ts` 硬编码 `renderer: "svg"`、`useDirtyRect: false`，冻结链路完全依赖 `<svg>` 节点。因此：>1k 数据量的图表拿不到官方推荐的 canvas 路径；依赖 canvas 的特效不可用；也无法使用 SSR 路径。[推断]

## 三、第三方主题生态

| 来源 | 许可证 | 形态 | 结论 |
| --- | --- | --- | --- |
| `@carbon/echarts-theme`（IBM Carbon） | Apache-2.0 | 4 套主题（carbon-white/g10/g90/g100），ECharts 为 peer 依赖，token 构建时内联，提供 `registerCarbonThemes(echarts)` | 形态最接近本包需求，但**安装即视为同意 IBM Telemetry 收集匿名遥测**，不能作为依赖引入 [官方] |
| `echarts-theme-cicc` | MIT | 单主题，2020 年后无更新，0 star | 维护度不足，不采用 [官方] |
| `westeros`（附件枚举中出现） | — | ECharts `master` 与 `release` 分支均 HTTP 404 | 不可作为内置来源 [官方] |

## 四、Token + Option 变换管线的可行性与边界

用户提供的《Agent ECharts 主题体系与渲染管线规格》采用「声明式 Token + 无副作用 Option 变换管线」，入口为 `applyAiChartThemePreset(rawOption, preset, renderOptions)`，含五个 Stage。[官方]

与原生主题的能力差异：[推断]

| 能力 | 原生主题（registerTheme） | Token + Option 变换 |
| --- | --- | --- |
| 调色板、文本色、轴线色 | 支持 | 支持 |
| 渐变柱、发光阴影、圆角 | 不支持（主题只能给颜色与基础样式） | 支持 |
| 强制 `tooltip.renderMode: 'richText'`、剥离 `extraCssText`、过滤危险 `formatter` | 不支持 | 支持 |
| 智能类目标签（倾斜、换行、防重叠） | 不支持 | 支持 |
| 自适应 grid 边距 | 不支持 | 支持 |
| 依赖容器尺寸 / `layoutMode` | 不依赖 | Stage 1 的动效开关、Stage 4、Stage 5 与导出管线依赖 |

与本包安全策略的关系：[推断]

- 本包是**白名单校验**（`allowedTopLevelOptionKeys` 31 个键，未列出即报 `INVALID_OPTION`），管线则**注入与覆写** option。两者需约定：管线在渲染期作用于已通过校验的 option，不把生成结果回写为契约内容。
- 附件的安全规则（强制 `richText`、剥离 `extraCssText`、过滤含 `<` / `on*=` / `javascript:` 的 `formatter`）与本包现有策略同向且更具体，可直接吸收。

与「不碰容器与布局语义」边界的冲突点：[推断]

- Stage 4（字符宽估算、自动倾斜 30°/38°、最多 3 行换行）与 Stage 5（grid 的 left/right/top/bottom 分档）都依赖 `layoutMode`（card/expanded）与容器像素尺寸。
- 宽幅导出（`computeExpandedChartDimensions`、离屏 canvas 超采样、目标 4x、像素上限 32,000,000）同样依赖容器与导出目标。
- 若全部进入 YAML 契约，契约将承载容器语义，与已确认的能力边界冲突。

## 五、对前序的修订

本次为第一份调研报告，无前序报告可修订。以下为对本次会话中初判的修订：

| 初判 | 修订后 | 原因 |
| --- | --- | --- |
| 「内置主题只能走 `registerTheme`」 | Token + Option 变换管线同样可行，且能覆盖原生主题做不到的视觉与安全规则 | 附件规格给出了完整可实现的管线定义 |
| 「附件枚举里的 `westeros` 可作为内置主题」 | 不可用 | ECharts `master`/`release` 均 404 |
| 「官方主题需要额外安全清洗才能内置」 | 抽样 9 个主题均为纯数据对象，无需额外清洗 | 实测扫描无函数、无外部或危险 URL |
| 「内置主题是主要形态」 | 主题分两层：内置层（官方主题 + 自研预设，同一契约，名称即用）与自定义层（外置文件、编译时融合） | Token 二次抽象与 YAML 管线更搭配，且与四条能力边界一致 |
| 「官方主题只适合作为示例与测试夹具」 | 官方主题同样进入内置层，通过相同契约提供 | 官方主题为 Apache-2.0 纯数据对象，许可证与安全性均已核实 |
| 「运行时 `resolveTheme` 是主要扩展点」 | 编译时融合成为主路径，运行时回调降级为兜底 | 主题在构建期解析，运行时无需再解析主题名 |

## 六、待确认

1. **三套预设 Token 的来源与许可证**：附件为内部规格，需确认 `aurora-glass` / `midnight-glass` / `editorial` 的 Token 与卡片样式能否随本包以 Apache-2.0 再分发。[待确认：确认后再定内置范围]
2. **主题 JSON schema**：自定义主题是否复用 option 的安全策略（白名单 + `unsafeStringPattern`），还是单独定义主题专用 schema。[待确认：设计阶段用真实主题样本验证]
3. **canvas 输出的体积策略**：PNG Data URL 远超现有 `maxStringLength: 100000`，需要独立上限与 MIME 校验；`resource-policy.ts` 的 SVG 清洗对 canvas 不适用。[待确认：实现前用真实图表测量]
4. **SSR 路径是否纳入**：`ssr: true` + `renderToSVGString()` 可在无浏览器环境产出 SVG，与「不碰容器与布局语义」不冲突，但需确认是否属于本包定位。[待确认：随里程碑范围确认]
5. **Theme Token 的校验形态**：TypeScript 类型、JSON Schema，或两者并存（TS 类型为主、JSON Schema 供非 TS 项目与编辑器提示）；若并存，如何保证两者不漂移（是否用单一来源推导）。[待确认：设计阶段用三套预设 Token 验证]
6. **编译时融合的实现形态**：CLI、bundler 插件，还是构建期脚本；编译产物是「围栏 `theme` 字段内联为 Token」还是「生成主题注册表」。[待确认：需先确认使用者的构建链路]
7. **主题引用语法**：YAML 围栏中 `theme: aurora-glass`（项目内约定名）与 `theme: ./themes/x.json`（路径）是否都支持，以及未解析时的报错时机。[待确认]
8. **三套预设的许可证**：附件的 `aurora-glass` / `midnight-glass` / `editorial` 进入内置层前，需确认 Token 与卡片样式能否以 Apache-2.0 随包再分发。[待确认：确认后再定内置范围]
9. **统一契约如何表达两类主题的行为差异**：按 Token 完整度自动推导（有 `palette.start/end/glow` 即启用渐变与发光），还是显式声明视觉增强等级；官方主题在统一管线下的默认行为（是否只改颜色、不做增强）。[待确认：设计阶段用 `dark` 与 `aurora-glass` 对比验证]
10. **官方主题的接入方式**：内置时保留原生主题对象直通 `registerTheme`，还是构建期转换为 Token 后走变换管线；后者会丢失原生主题能表达但 Token 不表达的细节。[待确认]
11. **内置主题的体积与按需加载**：36 个官方主题 + 3 套预设若全部内置会显著增大包体，需要确认是否按名称按需加载或由构建期裁剪。[待确认]
