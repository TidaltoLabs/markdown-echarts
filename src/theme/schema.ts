import { z } from "zod";

/**
 * 主题类别：决定运行时通道与行为差异。
 * 显式声明而非按 Token 完整度自动推导，避免「写了某字段就意外启用增强」的隐式行为。
 */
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

/** 排版令牌；规格中的按布局模式分档字段在此固定取紧凑卡片档 */
export const themeTypographySchema = z
  .object({
    /** 通用字体栈 */
    fontFamily: z.string().min(1).max(256),
    /** 标题字号 */
    titleSize: z.number().min(8).max(72),
    /** 标题字重 */
    titleWeight: z.number().int().min(100).max(900),
    /** 坐标轴与图例字号 */
    labelSize: z.number().min(8).max(48),
    /** tooltip 正文字号 */
    tooltipSize: z.number().min(8).max(48)
  })
  .strict();

/** 基础画布与组件颜色令牌 */
export const themeColorsSchema = z
  .object({
    /** 画布底色，默认 transparent，由外层容器承载 */
    canvasBg: themeColorSchema,
    /** 离屏导出兜底背景色；冻结输出时填入 */
    exportBg: themeColorSchema.optional(),
    /** 主标题文字色 */
    title: themeColorSchema,
    /** 图例文字色 */
    legend: themeColorSchema,
    /** 坐标轴刻度标签与轴名文字色 */
    axisLabel: themeColorSchema,
    /** 坐标轴主轴线颜色 */
    axisLine: themeColorSchema,
    /** 数值轴网格分割线颜色 */
    splitLine: themeColorSchema,
    /** 图形描边隔离色：饼图扇区间隔、折线空心节点边框 */
    surfaceStroke: themeColorSchema,
    /** 轮播色板，按系列索引循环取用 */
    palette: z.array(themeColorSwatchSchema).min(1).max(32),
    /** 暗色模式标记 */
    darkMode: z.boolean().optional()
  })
  .strict();

/** tooltip 外观令牌 */
export const themeTooltipSchema = z
  .object({
    /** 背景色，可带透明度实现毛玻璃 */
    backgroundColor: themeColorSchema,
    /** 边框色 */
    borderColor: themeColorSchema.optional(),
    /** 边框宽度 */
    borderWidth: z.number().min(0).max(8).optional(),
    /** 文本色 */
    textColor: themeColorSchema,
    /** 受控附加 CSS，必须过 assertSafeExtraCssText 校验 */
    extraCssText: z.string().max(512).optional()
  })
  .strict();

/** 柱图外观 */
export const themeBarStyleSchema = z
  .object({
    /** 柱顶圆角，依次为左上、右上、右下、左下 */
    borderRadius: z
      .tuple([z.number(), z.number(), z.number(), z.number()])
      .optional(),
    /** 柱最大宽度 */
    maxWidth: z.number().min(1).max(200).optional(),
    /** 填充策略：线性渐变或纯色 */
    fillMode: z.enum(["gradient", "solid"]).default("solid"),
    /** 是否启用发光阴影 */
    shadow: z.boolean().default(false),
    /** 阴影模糊半径 */
    shadowBlur: z.number().min(0).max(64).optional(),
    /** 阴影纵向偏移 */
    shadowOffsetY: z.number().min(-32).max(32).optional()
  })
  .strict();

/** 折线外观 */
export const themeLineStyleSchema = z
  .object({
    /** 默认是否平滑曲线 */
    smooth: z.boolean().default(false),
    /** 线宽 */
    width: z.number().min(1).max(12).optional(),
    /** 拐点图形 */
    symbol: z.string().min(1).max(32).optional(),
    /** 拐点尺寸 */
    symbolSize: z.number().min(0).max(32).optional(),
    /** 拐点描边宽度 */
    symbolBorderWidth: z.number().min(0).max(8).optional(),
    /** 是否启用曲线光晕 */
    glow: z.boolean().default(false),
    /** 面积渐变注入条件 */
    areaFillMode: z
      .enum(["auto-sparse", "explicit-only", "never"])
      .default("never"),
    /** 稀疏注入时的最大系列数阈值 */
    autoAreaMaxSeries: z.number().int().min(1).max(32).optional()
  })
  .strict();

/** 饼图外观 */
export const themePieStyleSchema = z
  .object({
    /** 内外半径，支持环形图 */
    radius: z
      .union([z.string(), z.tuple([z.string(), z.string()])])
      .optional(),
    /** 扇区圆角 */
    borderRadius: z.number().min(0).max(32).default(0),
    /** 扇区描边宽度 */
    borderWidth: z.number().min(0).max(8).default(0),
    /** 扇区间隙角度 */
    padAngle: z.number().min(0).max(20).default(0),
    /** 是否启用浮层阴影 */
    shadow: z.boolean().default(false),
    /** 阴影模糊半径 */
    shadowBlur: z.number().min(0).max(64).optional(),
    /** 阴影颜色 */
    shadowColor: themeColorSchema.optional()
  })
  .strict();

/** 雷达图外观 */
export const themeRadarStyleSchema = z
  .object({
    /** 区域填充透明度 */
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

/**
 * 动效令牌。
 * 是否生效按输出模式判定：交互模式可启用，冻结输出强制关闭。
 */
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
 * 依赖渲染上下文，由宿主传入，不属于契约。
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

/** 主题名：只能包含小写字母、数字与连字符，且以字母开头 */
export const themeNameSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]*$/u,
    "主题名只能包含小写字母、数字与连字符，且以字母开头"
  );

const themeBaseShape = {
  /** 主题名 */
  name: themeNameSchema,
  /** 契约版本 */
  version: z.literal(1).default(1),
  /** 继承的基线主题名；解析时 palette 整段替换 */
  extends: themeNameSchema.optional()
};

/** native 主题：语义槽 + 原生主题对象 */
export const nativeThemeDefinitionSchema = z
  .object({
    ...themeBaseShape,
    kind: z.literal("native"),
    tokens: nativeTokensSchema,
    /** 原生主题对象，直通引擎初始化 */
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

/**
 * 递归可选：数组保持整段替换语义，不逐项可选。
 * 不用 zod 的 partial —— 带 default 的字段会在解析时被填默认值，
 * 从而覆盖继承来的基线值。
 */
type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

/**
 * preset 源定义：声明 extends 时 tokens 可以只写差异字段。
 * 项目源文件先检查输入形状与安全性。注册表解析继承链后，
 * 用完整的 presetThemeDefinitionSchema 校验合并结果并应用默认值。
 */
export interface PresetThemeSource {
  /** 主题名 */
  name: string;
  /** 契约版本 */
  version?: 1;
  /** 继承的基线主题名 */
  extends?: string;
  /** 通道类别 */
  kind: "preset";
  /** 主题元信息 */
  meta: ThemeMeta;
  /** 语义规格，继承时可只写差异 */
  tokens?: DeepPartial<PresetTokens>;
}

/** 主题定义：内置层与自定义层共用同一契约，以 kind 为判别式 */
export const themeDefinitionSchema = z.discriminatedUnion("kind", [
  nativeThemeDefinitionSchema,
  presetThemeDefinitionSchema
]);

export type ThemeKind = z.infer<typeof themeKindSchema>;
export type ThemeColorSwatch = z.infer<typeof themeColorSwatchSchema>;
export type ThemeTypography = z.infer<typeof themeTypographySchema>;
export type ThemeColors = z.infer<typeof themeColorsSchema>;
export type ThemeTooltip = z.infer<typeof themeTooltipSchema>;
export type ThemeBarStyle = z.infer<typeof themeBarStyleSchema>;
export type ThemeLineStyle = z.infer<typeof themeLineStyleSchema>;
export type ThemePieStyle = z.infer<typeof themePieStyleSchema>;
export type ThemeRadarStyle = z.infer<typeof themeRadarStyleSchema>;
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

/**
 * 管线预分析派生结构：从 option 派生，不依赖容器。
 * 契约层的图例可见判定、类目轴全量显示与布局层的倾斜换行共用。
 * 直接调用主题与布局入口时，传入 deriveThemeStats 的完整结果。
 */
export interface ThemeStats {
  /** 类目轴类目数 */
  categoryCount: number;
  /** 是否含柱图系列 */
  hasBarSeries: boolean;
  /** 是否声明了直角坐标轴 */
  readonly hasCartesianAxes: boolean;
  /** 是否声明了多个 Y 轴 */
  readonly hasDualYAxis: boolean;
  /** 是否含饼图或雷达图系列 */
  hasPieOrRadar: boolean;
  /** 是否有显式或默认位于右侧的 Y 轴 */
  readonly hasRightYAxis: boolean;
  /** 原配置是否已声明 title */
  hasTitle: boolean;
  /** 数值轴是否声明了 name */
  hasYAxisName: boolean;
  /** 是否为横向柱图 */
  isHorizontalBar: boolean;
  /** 最长类目标签的字符宽单位：非 ASCII 计 1，ASCII 计 0.56 */
  maxCategoryUnits: number;
  /** 最长 X 轴 name 的字符宽单位 */
  maxXAxisNameUnits: number;
  /** 是否默认按数据项触发 tooltip */
  readonly preferItemTooltip: boolean;
  /** 系列数量 */
  seriesCount: number;
}

/**
 * 渲染上下文：容器语义由宿主传入，不进 YAML 契约。
 * 仅布局层的倾斜、换行与 grid 分档消费；契约层不需要。
 */
export interface ThemeRenderContext {
  /** 尺寸档位 */
  layoutMode: "card" | "expanded";
  /** 目标渲染逻辑宽度（像素） */
  targetWidth: number;
}
