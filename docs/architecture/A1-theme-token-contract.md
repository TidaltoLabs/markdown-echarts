---
title: A1 · Theme Token 契约
type: architecture
status: draft-v1.9
updated: 2026-12-06
related:
  - "[[ROADMAP]]"
  - "[[D3-theme-dual-channel]]"
  - "[[D4-token-schema-form]]"
  - "[[D5-layout-layering]]"
  - "[[D8-theme-build-cli]]"
  - "[[02-official-theme-fields]]"
  - "[[03-theme-build-integration]]"
  - "[[01-theme-and-renderer]]"
  - "[[M01-builtin-themes]]"
  - "[[M02-custom-themes]]"
  - "[[M03-render-control]]"
  - "[[M04-strict-theme-stats]]"
  - "[[D9-render-mode-policy]]"
  - "[[D10-static-render-outputs]]"
---

# A1 · Theme Token 契约

> 本文是**规格**：约束、模块划分、契约 schema、接口与关键流程。选型理由见 [[D3-theme-dual-channel]] 与 [[D4-token-schema-form]]，证据见 [[02-official-theme-fields]]。
>
> **v1.1 校准**：吸收《ECharts 插件通用主题定义模板》，契约从「扁平颜色槽 + 增强开关」扩展为「色板槽位 + 排版 + 按系列类型的外观策略 + 主题继承」。
>
> **v1.2 校准**：吸收《Agent ECharts 主题体系与渲染管线规格》，补齐 `motion` / `layout` 纯样式 / `meta` 三组契约字段、五个 Stage 的具体规则、`stats` 预分析与渲染上下文类型；布局分层定案见 [[D5-layout-layering]]。变更记录见 §八。
>
> **v1.3 校准**记录 M02 已实现的主题文件、构建产物与两端消费接口，见 §十。
>
> **v1.4 校准**记录 M03 确认的浏览器输出与动效边界，见 §十一。
>
> **v1.5 校准**记录 `0.4.1` 的坐标系统计和防遮挡规则，见 §十二。
>
> **v1.6 校准**记录 `0.4.2` 的公共布局入口，见 §十三。
>
> **v1.7 校准**记录 `0.5.0` 的严格派生统计契约，见 §十四。
>
> **v1.8 校准**记录 `0.5.1` 的有单位网格边距，见 §十五。
>
> **v1.9 校准**记录 `0.5.2` 的非笛卡尔系列边界，见 §十六。

## 一、设计约束

### 1.1 客观约束（依赖库既成事实，只能适配）

| # | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C1 | 官方 36 个主题是纯数据对象：全量 589 条字段路径中 0 个函数、0 个外部或危险 URL、0 个 `formatter` / `extraCssText` / `rich`、0 个渐变对象 | 客观 | [[02-official-theme-fields]] |
| C2 | 官方主题覆盖 42 个顶层键，其中 27 个不在本包 option 白名单（实际 29 键）内 | 客观 | [[02-official-theme-fields]] |
| C3 | 35/36 个官方主题含系列级键（`graph` 35、`gauge` 34、`candlestick` 28、`line` 11、`chord` 11） | 客观 | [[02-official-theme-fields]] |
| C4 | ECharts 6 的三处主题合并（`Global.js:691`、`Component.js:66`、`Series.js:126`）均以 `option` 为 target 调用 `zrUtil.merge`，zrender `merge` 在 `overwrite` 未传时只写入 target 中不存在的键 | 客观 | [[02-official-theme-fields]] |
| C5 | `_updateTheme` 对主题对象先 `clone` 再 `backwardCompat`，不修改传入对象 | 客观 | [[02-official-theme-fields]] |
| C6 | 组件级主题键按 `mainType` / `subType` 合并，不是 option 顶层键，不经过本包 option 白名单 | 客观 | [[02-official-theme-fields]] |
| C7 | `dataRange` / `colorLayer` / `gradientColor` / `categoryAxis` / `valueAxis` / `logAxis` / `timeAxis` 在 ECharts 6 仍被识别，不是死键 | 客观 | [[02-official-theme-fields]] |
| C8 | 36 个主题的纯数据合计 55,891 字节，逐个 gzip 合计 18,895 字节，单主题 gzip ≤ 2,089 字节 | 客观 | [[02-official-theme-fields]] |
| C9 | ECharts 6 核心内置 `dark` 主题（`lib/theme/dark.js`，tokens 版）与 `theme/dark.js` 官方主题文件是两个不同主题 | 客观 | [[02-official-theme-fields]] |

### 1.2 工程约束（我们的选择，可经新决策推翻）

| # | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C10 | 契约用 `kind` 字段显式声明通道（`native` / `preset`），不做按 Token 完整度的自动推导 | 工程 | [[D3-theme-dual-channel]] |
| C11 | `kind: "native"` 的主题对象直通 `engine.init(host, themeObject)`；不调用 `registerTheme`，不写入全局 `themeStorage` | 工程 | [[D3-theme-dual-channel]] |
| C12 | `kind: "preset"` 的变换管线只允许注入 option 白名单内的键，实现中必须有断言 | 工程 | [[D3-theme-dual-channel]] + AGENTS §一 公理 1 |
| C13 | 契约以 zod schema 为单一来源，TypeScript 类型一律由 `z.infer` 推导，不维护第二套类型 | 工程 | [[D4-token-schema-form]] |
| C14 | 主题数据安全校验拒绝函数、外部资源与危险 URL；`native` 段**不做** option 顶层键白名单校验 | 工程 | [[D3-theme-dual-channel]] |
| C15 | 未知主题名在**解析期**报错，错误码 `UNKNOWN_THEME`，消息列出可用主题名 | 工程 | [[M01-builtin-themes]] §四 |
| C16 | 变换管线不修改传入的 option（不可变合并），且尊重 option 中已显式指定的样式 | 工程 | AGENTS §一 公理 4 |
| C17 | 变换管线幂等：同一 option 重复应用结果一致 | 工程 | AGENTS §五 |
| C18 | 主题名语法为 `[a-z][a-z0-9-]*`。项目相对路径的围栏语法见 C30。 | 工程 | [[ROADMAP]] D-5 |
| C19 | 内置主题以纯数据静态打包，不做按需加载或构建期裁剪；单主题 gzip > 8 KB 或总量 gzip > 64 KB 时重新评估 | 工程 | [[ROADMAP]] D-4 + [[02-official-theme-fields]] |
| C20 | 主题对象与 Token 不暴露 ECharts 渲染器内部结构（`itemStyle` / `grid` 等不进入 YAML 契约） | 工程 | AGENTS §十 |
| C21 | 内置 preset 的 `tooltip.extraCssText` 可注入，但必须过 `assertSafeExtraCssText`（禁 `url(` / `javascript:` / `expression(` / `@import` / `</`）；用户 YAML 中的 `extraCssText` 仍剥离 | 工程 | 用户决策 2026-12-04 |
| C22 | 主题继承 `extends` 用 `deepMerge` 解析，`palette` 数组**整段替换**而非按索引合并 | 工程 | 用户提供的预设规格 |
| C23 | `document` / `light` / `dark` 保持既有语义。内置定义的 `meta.aliases` 不参与注册，项目别名见 C31。 | 工程 | 用户决策 2026-12-04 |
| C24 | 合并优先级不变量：引擎默认兜底 < 主题静态 Token < 管线增强 < 显式 rawOption < 安全强制覆写 | 工程 | 用户提供的预设规格 + C16 |
| C25 | 布局分层：契约只承载不依赖容器像素尺寸的纯样式；`layoutMode` / `targetWidth` 由宿主以渲染选项传入，不进 YAML 契约 | 工程 | [[D5-layout-layering]] |
| C26 | 交互 SVG 和 Canvas 可按 `motion` Token 启用动效。静态 SVG 和 PNG 强制关闭动效，并在用户未显式声明底色时使用主题 `exportBg`。 | 工程 | 用户规格 + [[M03-render-control]] |
| C27 | `stats` 预分析是从 option 派生的纯函数，不依赖容器；M01 交付接口，契约层与布局层共用 | 工程 | 用户规格 + [[D5-layout-layering]] |

## 二、模块图

```text
围栏 YAML
   │ parseEChartsFence（src/parse-yaml.ts）
   ▼
协议层（src/protocol.ts）  ── 主题名语法校验（C18）
   │ resolveThemeDefinition(name)
   ▼
主题注册表（src/theme/registry.ts）  ── 未知主题名 → UNKNOWN_THEME（C15）
   │                                   extends 继承解析（C22）
   ├── kind: "native" ──► src/theme/native.ts
   │                        assertSafeNativeTheme（C14）
   │                        ▼
   │                     engine.init(host, themeObject)（C11）
   │
   └── kind: "preset" ──► src/theme/preset.ts
                            Stage 100 / 200 / 300 / 900
                            applyThemePreset(option, definition)（C16、C17、C24）
                            ▼
                         白名单断言（C12）
                            ▼
                         instance.setOption(option)
```

新增模块（M01 交付）：

| 模块 | 职责 |
| --- | --- |
| `src/theme/schema.ts` | Theme Token 契约 zod schema 与 `z.infer` 类型（C13） |
| `src/theme/registry.ts` | 内置主题表、名称解析、`extends` 继承、未知主题名错误（C15、C18、C22） |
| `src/theme/native.ts` | native 主题安全校验与直通（C11、C14） |
| `src/theme/preset.ts` | preset 变换管线 Stage 100 / 200 / 300 / 900（C12、C16、C17、C21、C24） |
| `src/theme/official/` | 官方 36 个主题的纯数据模块（构建期从 `node_modules/echarts/theme` 提取） |
| `src/theme/presets/` | 自研预设（M01 内置 `aurora-glass` 与 `editorial`） |

依赖方向：`registry` → `schema`；`native` / `preset` → `schema`；`protocol` → `schema`（仅类型）；`parse-yaml` / `render-chart` → `registry`。`schema` 不依赖任何其他业务模块；`registry` → `protocol`（复用 `EChartsFenceError`），不构成循环。

## 三、进程与部署模型

本包是纯库，无进程、无部署形态。主题数据的文件读取只允许发生在构建期（提取官方主题、编译时融合自定义主题），运行时不得读文件系统或发网络请求（AGENTS §十）。

## 四、数据模型（契约 schema）

以 zod 表达，`kind` 作为判别式（discriminated union），两类主题的 `tokens` 结构不同：

- **native**：`tokens` 是构建期从原生对象提取的语义槽，**全部可选**；`native` 段必填。
- **preset**：`tokens` 是完整规格（排版、颜色、tooltip、按系列类型的外观策略），`native` 段不存在。

```ts
import { z } from "zod";

/** 主题类别：决定运行时通道与行为差异，显式声明不做推导（C10） */
export const themeKindSchema = z.enum(["native", "preset"]);

/** 颜色值：#hex、rgb()、rgba()、hsl()、hsla() 或 transparent */
export const themeColorSchema = z.string().min(1).max(64);

/** 单色槽位：同时表达纯色、渐变与发光 */
export const themeColorSwatchSchema = z
  .object({
    /** 主纯色，用于折线节点、纯色柱与全局 color 回退 */
    solid: themeColorSchema,
    /** 线性渐变起始色（offset 0） */
    gradientStart: themeColorSchema.optional(),
    /** 线性渐变结束色（offset 1） */
    gradientEnd: themeColorSchema.optional(),
    /** 光晕、阴影与面积起始色，通常带透明度 */
    glow: themeColorSchema.optional()
  })
  .strict();

/** 排版令牌；规格中的 Record<layoutMode, number> 在 M01 固定取 card 档 */
export const themeTypographySchema = z
  .object({
    fontFamily: z.string().min(1).max(256),
    titleSize: z.number().min(8).max(72),
    titleWeight: z.number().int().min(100).max(900),
    labelSize: z.number().min(8).max(48),
    tooltipSize: z.number().min(8).max(48)
  })
  .strict();

/** 基础画布与组件颜色令牌 */
export const themeColorsSchema = z
  .object({
    /** 画布底色，默认 transparent，由外层容器承载 */
    canvasBg: themeColorSchema,
    /** 离屏导出兜底背景色 */
    exportBg: themeColorSchema.optional(),
    title: themeColorSchema,
    legend: themeColorSchema,
    axisLabel: themeColorSchema,
    axisLine: themeColorSchema,
    splitLine: themeColorSchema,
    /** 图形描边隔离色：饼图扇区间隔、折线空心节点边框 */
    surfaceStroke: themeColorSchema,
    /** 轮播色板 */
    palette: z.array(themeColorSwatchSchema).min(1).max(32),
    /** 暗色模式标记，对应 option.darkMode */
    darkMode: z.boolean().optional()
  })
  .strict();

/** tooltip 外观令牌 */
export const themeTooltipSchema = z
  .object({
    backgroundColor: themeColorSchema,
    borderColor: themeColorSchema.optional(),
    borderWidth: z.number().min(0).max(8).optional(),
    textColor: themeColorSchema,
    /** 受控附加 CSS，必须过 assertSafeExtraCssText（C21） */
    extraCssText: z.string().max(512).optional()
  })
  .strict();

/** 柱图外观 */
export const themeBarStyleSchema = z
  .object({
    /** 柱顶圆角 [左上, 右上, 右下, 左下] */
    borderRadius: z
      .tuple([z.number(), z.number(), z.number(), z.number()])
      .optional(),
    maxWidth: z.number().min(1).max(200).optional(),
    fillMode: z.enum(["gradient", "solid"]).default("solid"),
    shadow: z.boolean().default(false),
    shadowBlur: z.number().min(0).max(64).optional(),
    shadowOffsetY: z.number().min(-32).max(32).optional()
  })
  .strict();

/** 折线外观 */
export const themeLineStyleSchema = z
  .object({
    smooth: z.boolean().default(false),
    width: z.number().min(1).max(12).optional(),
    symbol: z.string().min(1).max(32).optional(),
    symbolSize: z.number().min(0).max(32).optional(),
    symbolBorderWidth: z.number().min(0).max(8).optional(),
    glow: z.boolean().default(false),
    areaFillMode: z
      .enum(["auto-sparse", "explicit-only", "never"])
      .default("never"),
    autoAreaMaxSeries: z.number().int().min(1).max(32).optional()
  })
  .strict();

/** 饼图外观 */
export const themePieStyleSchema = z
  .object({
    radius: z
      .union([z.string(), z.tuple([z.string(), z.string()])])
      .optional(),
    borderRadius: z.number().min(0).max(32).default(0),
    borderWidth: z.number().min(0).max(8).default(0),
    padAngle: z.number().min(0).max(20).default(0),
    shadow: z.boolean().default(false),
    shadowBlur: z.number().min(0).max(64).optional(),
    shadowColor: themeColorSchema.optional()
  })
  .strict();

/** 雷达图外观 */
export const themeRadarStyleSchema = z
  .object({
    areaOpacity: z.number().min(0).max(1).default(0)
  })
  .strict();

/** 按系列类型的声明式外观策略 */
export const themeSeriesStyleSchema = z
  .object({
    bar: themeBarStyleSchema.optional(),
    line: themeLineStyleSchema.optional(),
    pie: themePieStyleSchema.optional(),
    radar: themeRadarStyleSchema.optional()
  })
  .strict();

/** 动效令牌：M01 入契约，生效规则按输出模式由 M03 落地（C26） */
export const themeMotionSchema = z
  .object({
    /** 交互动效的主题默认开关，字段名沿用初版契约 */
    enabledInCard: z.boolean().default(true),
    /** 首次入场动画时长（毫秒） */
    duration: z.number().int().min(0).max(5000),
    /** 数据更新过渡时长（毫秒） */
    updateDuration: z.number().int().min(0).max(5000),
    /** 缓动曲线名 */
    easing: z.string().min(1).max(32)
  })
  .strict();

/**
 * 布局纯样式令牌。
 * 只含不依赖容器像素尺寸的项；自动倾斜、自动换行与 grid 四边分档
 * 依赖 layoutMode 与 targetWidth，由宿主传入，不属于契约（C25）。
 */
export const themeLayoutSchema = z
  .object({
    /** 网格分割线线型 */
    splitLineType: z.enum(["dashed", "dotted", "solid"]).default("dashed"),
    /** 是否默认隐藏刻度短线 */
    hideAxisTick: z.boolean().default(false),
    /** 是否默认隐藏数值轴主轴线 */
    hideValueAxisLine: z.boolean().default(false),
    /** 图例图标形状 */
    legendIcon: z.string().min(1).max(32).optional(),
    /** grid 是否包含标签 */
    containLabel: z.boolean().default(true),
    /** 类目轴强制全量显示的最大类目数：柱图 */
    forceAllBarMax: z.number().int().min(1).max(200).optional(),
    /** 类目轴强制全量显示的最大类目数：其他图 */
    forceAllGeneralMax: z.number().int().min(1).max(200).optional()
  })
  .strict();

/** 主题元信息：用于错误消息列出可读主题名与文档展示 */
export const themeMetaSchema = z
  .object({
    /** 展示名称 */
    label: z.string().min(1).max(64),
    /** 简短风格描述 */
    description: z.string().max(256).optional(),
    /** 明暗基调 */
    mode: z.enum(["dark", "light"])
  })
  .strict();

/** preset 的完整规格 */
export const presetTokensSchema = z
  .object({
    typography: themeTypographySchema,
    colors: themeColorsSchema,
    tooltip: themeTooltipSchema,
    series: themeSeriesStyleSchema,
    motion: themeMotionSchema,
    layout: themeLayoutSchema
  })
  .strict();

/**
 * native 的语义槽：构建期从原生对象提取，全部可选；提取不到的槽位省略。
 * 结构与 preset 的 colors / tooltip 同源，但不做必填校验。
 */
export const nativeTokensSchema = z
  .object({
    colors: themeColorsSchema.partial().optional(),
    tooltip: themeTooltipSchema.partial().optional()
  })
  .strict();

const themeNameSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]*$/u,
    "主题名只能包含小写字母、数字与连字符，且以字母开头"
  );

const themeBaseShape = {
  /** 主题名（C18） */
  name: themeNameSchema,
  /** 契约版本 */
  version: z.literal(1).default(1),
  /** 继承的基线主题名；deepMerge 时 palette 整段替换（C22） */
  extends: themeNameSchema.optional()
};

/** native 主题：语义槽 + 原生主题对象 */
export const nativeThemeDefinitionSchema = z
  .object({
    ...themeBaseShape,
    kind: z.literal("native"),
    tokens: nativeTokensSchema,
    /** 原生主题对象，直通 engine.init（C11） */
    native: z.record(z.string(), z.unknown())
  })
  .strict();

/** preset 主题：完整规格 + 元信息，无原生对象 */
export const presetThemeDefinitionSchema = z
  .object({
    ...themeBaseShape,
    kind: z.literal("preset"),
    meta: themeMetaSchema,
    tokens: presetTokensSchema
  })
  .strict();

/** 主题定义：内置层与自定义层共用同一契约 */
export const themeDefinitionSchema = z.discriminatedUnion("kind", [
  nativeThemeDefinitionSchema,
  presetThemeDefinitionSchema
]);

export type ThemeKind = z.infer<typeof themeKindSchema>;
export type ThemeColorSwatch = z.infer<typeof themeColorSwatchSchema>;
export type ThemeTypography = z.infer<typeof themeTypographySchema>;
export type ThemeColors = z.infer<typeof themeColorsSchema>;
export type ThemeTooltip = z.infer<typeof themeTooltipSchema>;
export type ThemeSeriesStyle = z.infer<typeof themeSeriesStyleSchema>;
export type ThemeMotion = z.infer<typeof themeMotionSchema>;
export type ThemeLayout = z.infer<typeof themeLayoutSchema>;
export type ThemeMeta = z.infer<typeof themeMetaSchema>;
export type PresetTokens = z.infer<typeof presetTokensSchema>;
export type NativeTokens = z.infer<typeof nativeTokensSchema>;
export type NativeThemeDefinition = z.infer<
  typeof nativeThemeDefinitionSchema
>;
export type PresetThemeDefinition = z.infer<
  typeof presetThemeDefinitionSchema
>;
export type ThemeDefinition = z.infer<typeof themeDefinitionSchema>;
```

### 4.1 语义槽与 option 的对应关系（preset 通道）

| Token | 注入的 option 路径 | 白名单内 |
| --- | --- | --- |
| `colors.palette[].solid` | `option.color` | ✅ |
| `colors.canvasBg` | `option.backgroundColor` | ✅ |
| `colors.darkMode` | `option.darkMode` | ✅ |
| `colors.title` / `typography.*` | `option.title.textStyle`、`option.textStyle` | ✅ |
| `colors.legend` / `colors.axisLabel` | `option.legend.textStyle.color`、`option.xAxis.axisLabel.color`、`option.yAxis.axisLabel.color` | ✅ |
| `colors.axisLine` / `colors.splitLine` | `option.xAxis.axisLine.lineStyle.color`、`option.yAxis.splitLine.lineStyle.color` | ✅ |
| `colors.surfaceStroke` | `option.series[].itemStyle.borderColor` | ✅ |
| `tooltip.*` | `option.tooltip` | ✅ |
| `series.bar` / `series.line` / `series.pie` / `series.radar` | `option.series[].itemStyle` 等系列级样式 | ✅ |
| `motion.*` | `option.animation*`（仅 interactive 模式；冻结输出强制关闭，C26） | ✅ |
| `layout.splitLineType` / `hideAxisTick` / `hideValueAxisLine` | `option.xAxis.splitLine.lineStyle.type`、`axisTick.show`、`axisLine.show` | ✅ |
| `layout.legendIcon` / `containLabel` | `option.legend.icon`、`option.grid.containLabel` | ✅ |
| `layout.forceAllBarMax` / `forceAllGeneralMax` | `option.xAxis.axisLabel.interval`（按类目数判定，不依赖容器） | ✅ |
| `meta.label` / `description` / `mode` | 不注入 option；用于错误消息与文档 | — |

### 4.2 native 主题的 Token 提取规则

官方主题的 `tokens` 在构建期从原生对象提取，**只提取语义槽，不覆盖长尾字段**：

| Token | 提取来源（按优先级取第一个存在的路径） |
| --- | --- |
| `colors.palette[].solid` | `color`（数组） |
| `colors.canvasBg` | `backgroundColor` |
| `colors.title` | `textStyle.color` → `title.textStyle.color` |
| `colors.legend` | `legend.textStyle.color` |
| `colors.axisLabel` | `categoryAxis.axisLabel.color` → `valueAxis.axisLabel.color` |
| `colors.axisLine` | `categoryAxis.axisLine.lineStyle.color` → `valueAxis.axisLine.lineStyle.color` |
| `colors.splitLine` | `categoryAxis.splitLine.lineStyle.color` → `valueAxis.splitLine.lineStyle.color` |
| `colors.surfaceStroke` | 官方主题无对应语义，省略 |
| `colors.exportBg` | 官方主题无对应语义，省略 |
| `colors.darkMode` | `darkMode` |
| `tooltip.backgroundColor` | `tooltip.backgroundColor` |
| `tooltip.textColor` | `tooltip.textStyle.color` |

提取规则：值为 `null`、数组或非字符串时跳过该槽位（实测存在 `axisLabel.color: null` 与 `splitLine.lineStyle.color` 为数组的主题）。**未被语义化的 326 条长尾路径保留在 `native` 段**，不进入 Token（C2、C3、C6）。

### 4.3 主题继承（C22）

`extends` 指向另一 preset 主题名，解析时 `deepMerge`：

- 对象递归合并；
- `palette` 数组**整段替换**（不按索引合并），避免继承主题出现「基线色 + 覆写色」混合的半吊子色板；
- 继承链必须无环，环或未知基线名在解析期报错。

### 4.4 管线上下文（派生结构与渲染选项）

以下两类属于宿主调用上下文。YAML 继续使用围栏协议，`ThemeStats` 由主题和布局入口单独校验。

```ts
/** 管线预分析派生结构：从 option 派生，不依赖容器（C27） */
export interface ThemeStats {
  /** 类目轴类目数 */
  categoryCount: number;
  /** 是否含柱图系列 */
  hasBarSeries: boolean;
  /** 是否声明直角坐标轴 */
  readonly hasCartesianAxes: boolean;
  /** 是否声明多个 Y 轴 */
  readonly hasDualYAxis: boolean;
  /** 是否含饼图或雷达图系列 */
  hasPieOrRadar: boolean;
  /** 是否存在右侧 Y 轴 */
  readonly hasRightYAxis: boolean;
  /** 原配置是否已声明 title */
  hasTitle: boolean;
  /** 数值轴是否声明了 name */
  hasYAxisName: boolean;
  /** 是否为横向柱图 */
  isHorizontalBar: boolean;
  /** 最长类目标签的字符宽单位（非 ASCII 计 1、ASCII 计 0.56） */
  maxCategoryUnits: number;
  /** 最长 X 轴 name 的字符宽单位 */
  maxXAxisNameUnits: number;
  /** 是否默认按数据项提示 */
  readonly preferItemTooltip: boolean;
  /** 系列数量 */
  seriesCount: number;
}

/**
 * 渲染上下文：容器语义由宿主传入，不进 YAML 契约（C25）。
 * 仅 M03 的 Stage 400b（倾斜、换行、grid 分档）消费；M01 的 Stage 400a 不需要。
 */
export interface ThemeRenderContext {
  /** 尺寸档位 */
  layoutMode: "card" | "expanded";
  /** 目标渲染逻辑宽度（像素） */
  targetWidth: number;
}
```

`ThemeStats` 由 M01 交付派生函数，M01 的 Stage 300 / 400a 与 M03 的 Stage 400b 共用；`ThemeRenderContext` 由 [[M03-render-control]] 定义渲染选项承载方式。

## 五、接口契约

| 接口 | 签名 | 约束 |
| --- | --- | --- |
| 校验主题名 | `assertKnownThemeName(name: string): void` | 解析期用：只查存在性，未知名抛 `UNKNOWN_THEME` 并列出可用主题（C15） |
| 解析主题 | `resolveTheme(name: string): ResolvedTheme` | 渲染期用：语义名返回 `{ kind: "semantic" }`，内置主题返回 `{ kind: "definition" }`；`extends` 链有环、基线未知或合并结果不完整时报错（C22） |
| native 校验 | `assertSafeNativeTheme(value: unknown): Record<string, JsonValue>` | 拒绝函数、非有限数值、危险 URL 与外部资源、`__proto__` / `prototype` / `constructor`；**不校验**顶层键白名单（C14） |
| CSS 校验 | `assertSafeExtraCssText(value: string): string` | 拒绝 `url(` / `javascript:` / `expression(` / `@import` / `</`（C21） |
| preset 变换 | `applyThemePreset(option: Record<string, JsonValue>, definition: PresetThemeDefinition): Record<string, JsonValue>` | 纯函数；不修改入参；尊重已显式指定的样式；幂等；注入键必须在白名单内（C12、C16、C17、C24） |
| 引擎主题参数 | `EChartsEngine.init(container, theme: string \| object \| null \| undefined, options)` | 现有签名已支持传对象，无需改动（C11） |

## 六、关键流程

### 6.1 解析期

1. `parseEChartsFence` 校验围栏协议；主题名先过 `[a-z][a-z0-9-]*` 语法（C18）。
2. `assertKnownThemeName(name)` 只查存在性（不解析 `extends`、不做 schema 校验）；**未知主题名立即抛 `UNKNOWN_THEME`**，该围栏变成局部错误占位，不影响其他图表（C15）。
3. `NormalizedEChartsFenceSpec.theme` **只存主题名**（`string`）。definition 节点会被 `markdown-it-plugin.ts` 的 `renderDefinition` 完整 JSON 序列化进 HTML，承载完整主题定义会让每个图表膨胀约 56 KB（native 主题数据量）。主题定义在渲染期由 `resolveTheme(name)` 解析。

### 6.2 渲染期 · native 通道

1. `assertSafeNativeTheme(definition.native)`（C14）。
2. `engine.init(host, nativeObject, { renderer: "svg", useDirtyRect: false })`（C11）。
3. `instance.setOption(option, { notMerge: true })` —— 主题由 ECharts 内部按 option 优先语义合并（C4、C5）。

### 6.3 渲染期 · preset 通道

1. `applyThemePreset(option, definition)` 生成新 option（C16、C17）。
2. 断言注入键全部在白名单内（C12）。
3. `engine.init(host, undefined, ...)` 后 `setOption`。

管线阶段（合并优先级见 C24）：

| order | Stage | 职责 | 注入键 |
| --- | --- | --- | --- |
| 100 | `global-motion` | 注入调色板、背景、文本色与动效 Token；动效是否生效按输出模式判定（C26） | `color`、`backgroundColor`、`textStyle`、`darkMode`、`animation*` |
| 200 | `series-styler` | 按 `series[i].type` 与 `idx % palette.length` 取色板槽位，注入渐变、圆角、阴影、折线光晕与面积渐变、饼图半径与 `padAngle`、`barMaxWidth` | `series[]` |
| 300 | `chrome-components` | `title`（仅原配置存在时注入）、`legend`（可见判定、统一样式、位置归一化）、`tooltip`（`trigger` 判定与样式） | `title`、`legend`、`tooltip` |
| 400a | `axis-style` | 轴通用样式（`axisLabel` / `axisLine` / `axisTick` / `splitLine` / `nameTextStyle`）、`grid.containLabel`、类目轴全量显示（`interval: 0`，按类目数判定） | `xAxis`、`yAxis`、`grid` |
| 900 | `security-sanitize` | 强制 `tooltip.renderMode = "richText"`、注入主题 `extraCssText`（过 C21 校验）、剥离用户 option 的 `extraCssText`、过滤含 `<` / `on*=` / `javascript:` 的 `formatter` | `tooltip` |

Stage 400b（类目轴自动倾斜、自动换行、grid 四边分档）依赖 `layoutMode` 与 `targetWidth`，**不在 M01**，由 [[M03-render-control]] 实现（[[D5-layout-layering]]）。

### 6.4 语义主题名（C23）

| 围栏 `theme` | 现有行为 | M01 处理 |
| --- | --- | --- |
| `document` | 默认值，`undefined` → ECharts 默认亮色；宿主可用 `resolveTheme` 覆盖 | 保持不变 |
| `light` | `undefined` → ECharts 默认亮色 | 保持不变 |
| `dark` | 字符串 `"dark"` → ECharts 核心内置 tokens 版 | 保持不变（§九 决策 1）；官方 `theme/dark.js` 以 `dark-classic` 提供 |

预设的 `meta.aliases` 在 M01 **不被消费**：规格中 `aurora-glass` 声明的 `["default", "light", "document"]` 若生效，会把围栏默认主题从 ECharts 默认亮色改成 aurora-glass，属 0.1.0 行为变更（C23）。

## 七、明确不做的（架构级）

| 不做 | 原因 |
| --- | --- |
| 自动倾斜、自动换行、grid 四边分档（Stage 400b） | 依赖 `layoutMode` 与 `targetWidth`，由 [[M03-render-control]] 实现（[[D5-layout-layering]]）；契约只承载纯样式 |
| 动效**生效规则** | `motion` Token 在 M01 入契约，但「哪些输出模式启用」属于 [[M03-render-control]]（C26） |
| 宽幅大图与离屏导出（`computeExpandedChartDimensions`、离屏 canvas 4x 超采样、32,000,000 像素上限） | 属于 [[M03-render-control]] |
| 卡片容器 UI 令牌与外壳样式（`container`、Tailwind class、顶部高光丝线、状态圆点） | 宿主 UI 职责，违反 AGENTS §一 公理 3；两份规格均标注为「供插件容器参考」 |
| 内置定义注册 `meta.aliases` | C23：语义名保持既有语义，C31 仅允许项目注册与全部内置名称互不冲突的别名 |
| 运行时 `register()` / `useStage()` | 运行时注册打开注入面；[[M02-custom-themes]] 只提供编译期等价物 |
| `westeros` 主题 | [[01-theme-and-renderer]] 已确认 ECharts `master` 与 `release` 分支均 HTTP 404 |
| `tooltip.renderMode: "html"` | 安全策略强制 `richText` |
| 按需加载或构建期裁剪内置主题 | C19：实测体积在可接受量级 |
| 运行期读取主题路径 | C30：`./themes/x.json` 是构建产物的查询键，文件读取在构建期完成 |
| 运行时读文件系统或发网络请求 | AGENTS §十；主题数据只允许构建期产生 |
| 向 ECharts 全局 `themeStorage` 注册主题 | C11：避免污染全局状态与同名覆盖 |
| `westeros` 之外的 `default` 语义名 | 规格把 `default` 列入围栏白名单；本包语义名仍为 `document` / `light` / `dark`，`default` 是否支持取决于 D-10 |

## 八、校准记录

### v1.1（2026-12-04 · 编码前）· 吸收预设规格

**原假设**：v1 的契约是「8 个扁平颜色槽 + 4 个增强开关」，足以表达自研预设。

**为什么不够**：用户提供的《ECharts 插件通用主题定义模板》要求色板槽位同时表达纯色、渐变与发光（`ChartColorSwatch`），系列外观按类型声明（`bar` / `line` / `pie` / `radar`），并需要 `extends` 继承与 `deepMerge`。v1 的 `palette: string[]` 无法承载渐变柱与发光。

**改成什么**：

| 变更 | 说明 |
| --- | --- |
| `tokens` 结构 | 按 `kind` 判别：native 用全可选的语义槽，preset 用完整规格（`typography` / `colors` / `tooltip` / `series`） |
| `palette` | 从 `string[]` 升级为 `ThemeColorSwatch[]`（`solid` / `gradientStart` / `gradientEnd` / `glow`） |
| `enhancements` | 被 `series` 声明式策略取代（`bar` / `line` / `pie` / `radar`） |
| 新增 `extends` | 主题继承；`palette` 整段替换（C22） |
| 新增 `typography` | 规格中的 `Record<layoutMode, number>` 固定取 card 档 |
| `extraCssText` | 内置 preset 可注入但必须过安全校验（C21） |
| 新增约束 | C21（CSS 校验）、C22（继承规则）、C23（忽略 aliases）、C24（合并优先级不变量） |
| 排除项 | `layout` / `motion` / `container` / `ChartRenderContext` 全部排除，拆到 [[M03-render-control]] |

**为何就地更新正文而非只追加**：v1 的 schema 尚未被任何代码或里程碑引用（`src/theme/schema.ts` 是本轮新建的初版，未接入、无测试），不存在历史引用悬空风险。

### v1.2（2026-12-04 · 编码前）· 吸收渲染管线规格

**原假设**：v1.1 把 `layout` 整体排除在 M01 之外，`motion` 不进契约，`stats` 未定义。

**为什么不够**：用户提供的《Agent ECharts 主题体系与渲染管线规格》给出了三套预设的**完整 Token 值**（含 `midnight-glass`）、五个 Stage 的逐阶段规则、类目轴防截断算法与 grid 分档公式，并明确「画布与布局解耦」「画布透明 + 容器承载」两条原则。v1.1 的排除把不依赖像素尺寸的纯样式（`splitLineType` / `hideAxisTick` / `containLabel` / 类目轴全量显示）一起排除了，属分类错误。

**改成什么**：

| 变更 | 说明 |
| --- | --- |
| 新增 `motion` 契约字段 | `enabledInCard` / `duration` / `updateDuration` / `easing`；生效规则按输出模式（C26） |
| 新增 `layout` 契约字段 | 只含纯样式：`splitLineType` / `hideAxisTick` / `hideValueAxisLine` / `legendIcon` / `containLabel` / `forceAllBarMax` / `forceAllGeneralMax`（C25） |
| 新增 `meta` 契约字段 | `label` / `description` / `mode`；用于错误消息列出可读主题名 |
| 新增 §4.4 管线上下文 | `ThemeStats`（派生，C27）与 `ThemeRenderContext`（宿主渲染选项，C25） |
| Stage 400 拆为 400a / 400b | 400a 轴通用样式与全量显示进 M01；400b 倾斜、换行、grid 分档归 M03 |
| 新增约束 | C25（布局分层）、C26（动效与底色按输出模式）、C27（`stats` 纯函数） |
| `midnight-glass` | 规格提供完整 Token（5 色 + 基础色 + tooltip），M01 内置三套预设 |
| 规格的 `animation: layoutMode !== 'expanded'` | **改为按 `outputMode` 判定**：`layoutMode` 是尺寸档位，`outputMode` 是输出形态，`inline-svg` 也可能是 card 尺寸的打印输出（C26） |
| 规格的 `backgroundColor: 'transparent'` | **按输出模式分流**：interactive 透明，冻结输出填 `exportBg`，否则深色预设在打印与 PDF 中不可读（C26） |

## 九、待定项

| # | 待定 | 影响 | 决策方式 |
| --- | --- | --- | --- |
| 1 | ✅ **已定**（2026-12-04 用户决策）：`theme: dark` 保持 ECharts 核心内置 tokens 版；官方 `theme/dark.js` 以别名 `dark-classic` 提供 | 不改变 0.1.0 已发布行为（C9） | 已定 |
| 2 | ✅ **已解**（2026-12-04）：两份规格提供三套预设的完整 Token，`midnight-glass`（5 色）已补齐 | M01 内置三套预设 | 已解 |
| 2b | **`theme` 语义名映射（D-10）** | ✅ **已定**（2026-12-04 用户决策）：保持现有语义，忽略规格映射；`default` 不作为围栏语义名 | 已定，见 [[ROADMAP]] D-10 |
| 3 | native 主题的 `tokens` 是否对所有 36 个主题都能提取成功 | 提取失败的槽位省略还是报错 | 阶段 C 用全部 36 个主题实测后定（规则见 §4.2） |
| 4 | `editorial` 的 `extends: "aurora-glass"` 继承在 registry 层的解析时机 | 解析期一次性展开还是渲染期展开 | 阶段 C 实现时定，建议解析期展开以保证错误尽早暴露 |

## 十、M02 自定义主题校准（v1.3）

M01 将主题名查找限制在内置注册表。M02 增加项目级主题文件与生成产物，让名称、别名和路径都归一为现有 definition 所用的规范名。构建接入见 [[D8-theme-build-cli]]，现行 Token 和渲染规则见 C10–C27。

### 10.1 新增约束

| # | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C28 | 宿主启用自定义主题时，在最早消费生成模块的构建步骤之前运行主题编译。内置主题直接由 npm 包提供。 | 工程 | [[D8-theme-build-cli]] |
| C29 | Markdown 解析和浏览器渲染消费同一份项目级只读注册表。definition 的 `theme` 继续承载规范名字符串。 | 工程 | [[D8-theme-build-cli]]、§6.1 |
| C30 | 路径引用使用以 `./` 开头的项目根目录相对路径。文件读取在构建期完成，构建工具核实真实路径位于声明的源目录内。运行时的路径只作为注册表查询键。 | 工程 | [[ROADMAP]] D-5、[[D8-theme-build-cli]]、AGENTS §十 |
| C31 | 规范名与别名使用 C18 的名称语法。构建拒绝项目内所有名称冲突以及对语义名、官方主题名和内置预设名的覆盖。 | 工程 | C18、C23、[[ROADMAP]] D-10 |
| C32 | 源定义先做形状和安全校验。继承按 C22 合并，缺省字段在合并时仍为缺省。展开后按完整 Token 契约验证并应用默认值。 | 工程 | C13、C22、[[03-theme-build-integration]] |
| C33 | 生成模块只包含已验证的主题数据与索引。固定输入生成一致的输出，构建失败时保留上一份完整产物。 | 工程 | [[D8-theme-build-cli]]、AGENTS §一 |

### 10.2 输入与产物

| 数据 | 约定 |
| --- | --- |
| 项目构建配置 | 显式确定项目根目录、主题源目录和生成模块位置。只发现 JSON、YAML、YML 数据文件。 |
| 主题源文件 | 延用 `kind`、`name` 与现有契约版本。`meta.aliases` 由构建工具用来生成别名索引。 |
| 继承 | 首版将 `extends` 用于 preset，基线用规范名引用内置或项目 preset。原生主题直接提供经过校验的 JSON 数据。 |
| 生成注册表 | 独立的注册表版本字段，按规范名索引的完整定义、按别名和项目相对路径索引的规范名。生成 `.mjs` 与对应的 `.d.mts`。 |
| DOM definition | `theme` 为规范名。围栏里的文件路径、别名和完整主题定义都在序列化之前完成引用解析。 |

`./themes/brand.yaml` 中的 `./` 相对于宿主配置的项目根目录。声明的源目录必须位于该根目录内。路径索引采用 `/`，构建工具拒绝越界路径和指向源目录之外的符号链接。

### 10.3 接口与流程

- 宿主在 `tsc` 或 bundler 前调用 CLI `markdown-echarts compile-themes`，或在 Node 构建脚本中使用 `@tidaltolabs/markdown-echarts/build` 的 `compileThemes`。构建器读取获准的源文件并输出注册表。
- `parseEChartsFence` 通过 `options.themeRegistry` 取得项目注册表。插件宿主可通过 `MarkdownItEChartsOptions.parse.themeRegistry` 传入。围栏通过引用语法验证后按注册表解析为规范名，再沿用现有 definition 结构。
- 浏览器通过 `RenderEChartsBlockOptions.themeRegistry` 取得同一产物。浏览器校验规范名并按 C11 或 C12 渲染，宿主 `resolveTheme` 回调继续用于引擎主题覆盖。
- 非法主题文件、无效继承和名称冲突在构建期报错。CLI `--markdown` 可重复指定预检文件，Node API 使用 `markdown` 列表。动态文档按 C15 返回局部错误占位。
- 项目源定义在合并前执行纯数据校验，拒绝 `formatter`、`extraCssText` 与 HTML tooltip。C21 的附加 CSS 由内置预设管理，项目预设继承时剥离该字段。

Node ESM、TypeScript NodeNext、Vite 7 和 Vite 8 导入验证见 [[M02-custom-themes]] §3.6。正式构建、独立包安装、MorphDoc 和 Chromium 的验证见 §九。

## 十一、M03 渲染模式校准（v1.4）

| # | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C34 | 宿主通过 `outputMode` 选择交互或静态产物，默认 `inline-svg`。`interactiveRenderer` 只用于交互模式，默认 SVG。SVG 与 Canvas 共享主题、动效和宿主布局策略。 | 工程 | [[D9-render-mode-policy]]、[[D10-static-render-outputs]] |
| C35 | 静态模式强制关闭全局和各系列动画，等待本次绘制完成再冻结。交互动效使用 preset 的 `motion` 默认值，保留显式关闭选项。有界时长和延迟是 C24 的安全覆写。 | 工程 | C24、C26、[[D9-render-mode-policy]] |
| C36 | 静态输出优先采用主题 `exportBg`，交互使用常规主题底色。显式底色优先于主题默认值。画布像素与 PNG 字节数独立限制。 | 工程 | C24、C26、[[D10-static-render-outputs]] |

## 十二、M03 图表主题与布局校准（v1.5）

`0.4.0` 以 `hasPieOrRadar` 作为网格注入和提示框类型的主要依据。两项判断需要不同的输入，扩展系列可能没有直角坐标轴，也可能使用直角坐标轴并仍适合数据项提示。`deriveThemeStats` 保留原统计，按 C27 增加下列只读字段供主题和布局使用。

| 字段 | 派生规则 |
|---|---|
| `hasCartesianAxes` | `xAxis` 或 `yAxis` 至少有一个轴配置对象。 |
| `hasDualYAxis` | 多个 Y 轴配置对象。 |
| `hasRightYAxis` | 存在显式右轴，或第二个 Y 轴未显式设为左侧。 |
| `preferItemTooltip` | 缺少直角坐标轴，或直角坐标系列中没有柱图、折线、箱线图和 K 线。 |

在 `0.4.x` 中，`deriveThemeStats` 已返回完整统计，`runPipeline` 按原始 option 为旧手工对象补齐缺省的新增字段。`0.5.0` 契约见十四节。

| # | 约束 | 类型 | 来源 |
|---|---|---|---|
| C37 | `0.4.1` 为 C16、C24 规定两处防遮挡例外。顶部图例低于标题安全线时向下移动。柱形和折线同时显示标签时，柱形的 `top` 或 `outside` 移入柱内。变换保持输入不可变，其他显式样式仍按 C24 合并。 | 工程 | 用户确认的 `0.4.1` 维护范围 |

## 十三、M03 公共布局校准（v1.6）

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C38 | 纯布局和采样规划从主入口与浏览器入口共用。展开态标签先于 preset，标题图例复检先于网格边距，运行期类目格式器最后交给引擎。DOM 和 Canvas 冻结留在浏览器层。 | 工程 | [[M03-public-layout-042]] |

展开态字号、字体和位置按原始 option 区分显式字段与主题默认值。图例和标签的显式位置沿用 C37 的防遮挡例外。自动补入的组合图标签沿用预设错层和颜色，横向条形的自动位置由预设决定。

Stage 400a 在缺少直角坐标轴时跳过网格默认值，右侧数值 Y 轴默认向右对齐。Stage 300 按 `preferItemTooltip` 设定 `trigger` 默认值，在 C37 范围内处理顶部图例。两项变换复用既有的 option、Token 和安全阶段。

## 十四、M04 严格派生统计校准（v1.7）

C27 自 `0.5.0` 起要求完整 `ThemeStats`。四个坐标与提示行为字段均为必填只读布尔值。公开入口先校验各布尔字段及有限数值字段，缺失或错误类型抛出注明路径的 `TypeError`。管线以原对象消费通过校验的统计，派生职责集中在 `deriveThemeStats`。 [迁移指南](../USAGE.md#themestats-迁移)

浏览器图表块和高层交互入口继续在库内派生统计。C25 的尺寸与输出模式仍由宿主提供，围栏归一化、主题安全阶段与局部错误占位沿用既有契约。验收见 [[M04-strict-theme-stats]]。

## 十五、M04 网格边距校准（v1.8）

在 C38 的布局管线中，`PlotLayout.height` 表示画布逻辑高度。高层浏览器入口从显示容器或 PNG 离屏画布得到实际高度。纯布局入口可显式传入高度，缺省时按紧凑档 320 像素或展开档 680 像素估算。

可见标题或顶部图例触发顶部留白保护，可见底部图例触发底部留白保护。受保护的 `grid` 边距支持像素字符串及百分比，低于留白下限时采用该数字下限，达到下限时保留原字符串。网格数组逐项计算。数字边距沿用既有下限，特殊位置及其余显式字符串保留原值。

## 十六、M04 非笛卡尔系列边界校准（v1.9）

启用 C38 布局且缺少直角坐标轴时，桑基图、矩形树图和漏斗图使用可见标题及顶部图例的最终位置推导系列上沿，其他系列沿用自身布局。定位按系列分别补缺省值，显式边距和与之互斥的显式尺寸优先。缺省右边距以引擎默认值和逻辑画布宽度为基准，按可见外侧标签文本宽度估算并保留绘图区。矩形树图的面包屑沿用引擎留白。图表布局阶段使用原生系列边界字段。取证与验收见 [[06-non-cartesian-bounds]]、[[M04-strict-theme-stats]]。
