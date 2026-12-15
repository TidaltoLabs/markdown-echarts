import type { JsonValue } from "../protocol.js";
import { assertThemeStats } from "../theme/assert-stats.js";
import {
  ensureObject,
  isCategoryAxis,
  isJsonObject,
  textWidthUnits,
  toObjectList,
  withDefaults,
  type JsonObject
} from "../theme/json.js";
import type { ThemeStats } from "../theme/schema.js";
import {
  keepLegendBelowTitle,
  legendPlacement,
  pixelPosition,
  positionPixels,
  safeLegendTop
} from "../theme/title-legend-layout.js";
import { fitNonCartesianSeriesBounds } from "./non-cartesian-bounds.js";

/** ECharts 标题模型的默认字号，用于没有主题字号的布局。 */
const defaultTitleFontSize = 18;

export interface PlotLayout {
  mode: "card" | "expanded";
  width: number;
  /** 画布逻辑高度（像素），紧凑与展开档缺省分别按 320 和 680 估算。 */
  height?: number;
  fontFamily?: string;
  autoBarLabels?: boolean | "pure-bar" | "all-bars";
  scaleExpandedChrome?: boolean;
}

interface GridMargins {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface GridSpacing {
  margins: GridMargins;
  protectTop: boolean;
  protectBottom: boolean;
}

/**
 * 按字符宽单位折行，并对超出三行的文字给出省略提示。
 * @param value 类目值
 * @param limit 每行的宽单位
 * @returns 最多三行的类目标签，原始类目数据不变
 */
function wrapCategory(value: string, limit: number): string {
  const lines: string[] = [];
  let line = "";
  let units = 0;
  for (const char of value) {
    const width = textWidthUnits(char);
    if (char === "\n" || units + width > limit) {
      if (lines.length === 2) {
        return [...lines, line + "…"].join("\n");
      }
      lines.push(line);
      line = "";
      units = 0;
      if (char === "\n") continue;
    }
    line += char;
    units += width;
  }
  return [...lines, line].join("\n");
}

/** 计算类目轴字号、单位宽度及自动倾斜角度（供边距估算与坐标轴样式复用）。 */
function resolveCategoryAxisTilt(
  axis: JsonObject,
  label: JsonObject,
  plotWidth: number,
  fallbackCount: number,
  baseFontSize: number,
  allowTilt: boolean
): { maxUnits: number; fontSize: number; autoTilt: boolean; autoRotate: number } {
  const effectiveFontSize = typeof label.fontSize === "number" ? label.fontSize : baseFontSize;
  const count = Array.isArray(axis.data) ? axis.data.length : fallbackCount;
  const slotPx = plotWidth / Math.max(1, count);
  const maxUnits = axisMaxUnits(axis);
  const longestPx = maxUnits * effectiveFontSize;
  const autoTilt = allowTilt && longestPx > slotPx * 0.94;
  const autoRotate = autoTilt ? (longestPx > slotPx * 1.75 || count >= 14 ? 38 : 30) : 0;
  return { maxUnits, fontSize: effectiveFontSize, autoTilt, autoRotate };
}

/**
 * 估算横轴类目标签因倾斜或多行折行向下延伸的垂直像素投影高度（仅在存在倾斜或折行时返回正值）。
 */
function estimateHorizontalXAxisProjection(
  option: JsonObject,
  stats: ThemeStats,
  layout: PlotLayout,
  fontSize: number,
  leftMargin: number,
  rightMargin: number
): number {
  const axes = toObjectList(option.xAxis);
  const wrapLimit = layout.mode === "expanded" ? 14 : 10;
  const plotWidth = Math.max(1, layout.width - leftMargin - rightMargin);
  let maxProjection = 0;

  for (const axis of axes) {
    if (!isCategoryAxis(axis)) continue;
    const label = ensureObject(axis.axisLabel);
    const { maxUnits, fontSize: effectiveFontSize, autoTilt, autoRotate } = resolveCategoryAxisTilt(
      axis, label, plotWidth, stats.categoryCount, fontSize, true
    );
    const rotate = typeof label.rotate === "number" ? Math.abs(label.rotate) : autoRotate;

    const hasCustomFormatter = Object.hasOwn(label, "formatter") || Object.hasOwn(label, "rich");
    const wrappedLines = hasCustomFormatter
      ? 1
      : Math.min(3, Math.max(1, Math.ceil(maxUnits / wrapLimit)));

    if (rotate <= 0 && wrappedLines <= 1) continue;

    const lineUnits = hasCustomFormatter ? maxUnits : Math.min(maxUnits, wrapLimit);
    const lineWidthPx = lineUnits * effectiveFontSize;
    const labelMargin = typeof label.margin === "number" ? label.margin : (autoTilt ? 10 : 8);
    const lineHeightPx = effectiveFontSize * 1.25;
    const rad = (Math.min(90, rotate) * Math.PI) / 180;
    const projection = rotate > 0
      ? lineWidthPx * Math.sin(rad) + wrappedLines * lineHeightPx * Math.cos(rad) + labelMargin
      : wrappedLines * lineHeightPx + labelMargin;
    maxProjection = Math.max(maxProjection, Math.ceil(projection));
  }

  if (maxProjection <= 0) return 0;
  const maxCap = layout.mode === "expanded" ? 112 : 84;
  return Math.min(maxCap, maxProjection);
}

/**
 * 由类目统计、标题和图例的位置计算网格默认留白。
 * @param option 已应用主题的配置
 * @param stats 图表统计
 * @param layout 宿主尺寸与档位
 * @param fontSize 用于估算轴名称的字号
 * @returns 四个方向的数字边距，以及标题和图例需要保护的垂直边
 */
function gridMargins(
  option: JsonObject,
  stats: ThemeStats,
  layout: PlotLayout,
  fontSize: number
): GridSpacing {
  const expanded = layout.mode === "expanded";
  const legends = toObjectList(option.legend);
  const topLegends = legends.filter((legend) => legendPlacement(legend) === "top");
  const bottomLegends = legends.filter((legend) => legendPlacement(legend) === "bottom");
  const hasBottomLegend = bottomLegends.length > 0;
  const titleOrAxis = Number(stats.hasTitle) + Number(stats.hasYAxisName);
  const topLevel = topLegends.length > 0 ? 2 + titleOrAxis : titleOrAxis;
  const tableTop = (expanded ? [36, 56, 68, 80, 92] : [24, 44, 54, 66, 76])[topLevel]!;
  const legendClearance = stats.hasYAxisName ? (expanded ? 48 : 42) : (expanded ? 36 : 32);
  const top = topLegends.reduce((margin, legend) => {
    const legendTop = pixelPosition(legend.top);
    return legendTop === undefined ? margin : Math.max(margin, legendTop + legendClearance);
  }, tableTop);
  const left = expanded ? 36 : 22;
  const minRight = stats.hasRightYAxis ? (expanded ? 64 : 48) : (expanded ? 40 : 24);
  const nameRight = stats.maxXAxisNameUnits > 0
    ? Math.min(expanded ? 140 : 96, Math.ceil(stats.maxXAxisNameUnits * fontSize + 34))
    : 0;
  const right = Math.max(minRight, nameRight);
  const baseBottom = hasBottomLegend ? (expanded ? 64 : 54) : (expanded ? 36 : 26);
  let bottom = baseBottom;
  if (hasBottomLegend) {
    const xProjection = estimateHorizontalXAxisProjection(option, stats, layout, fontSize, left, right);
    if (xProjection > 0) {
      const legendMaxBottom = bottomLegends.reduce((maxPx, legend) => {
        const b = pixelPosition(legend.bottom);
        return b === undefined ? maxPx : Math.max(maxPx, b);
      }, expanded ? 12 : 8);
      const legendClearanceBottom = legendMaxBottom + (expanded ? 28 : 24);
      bottom = Math.max(baseBottom, legendClearanceBottom + xProjection);
    }
  }
  return {
    margins: {
      left,
      right,
      top,
      bottom
    },
    protectTop: topLegends.length > 0 || toObjectList(option.title).some((title) => title.show !== false),
    protectBottom: hasBottomLegend
  };
}

/** 保持组件原有形态，并按位置取出对应的原始配置。 */
function mapComponents(
  value: JsonValue | undefined,
  raw: JsonValue | undefined,
  apply: (item: JsonObject, original: JsonObject) => JsonObject
): JsonValue | undefined {
  const originals = Array.isArray(raw) ? raw : [raw];
  if (Array.isArray(value)) {
    return value.map((item, index) => isJsonObject(item) ? apply(item, ensureObject(originals[index])) : item);
  }
  return isJsonObject(value) ? apply(value, ensureObject(originals[0])) : value;
}

/** 按宿主档位替换主题补入的默认值，保留原始配置中的显式字段。 */
function layoutDefaults(
  styled: JsonObject, raw: JsonObject, defaults: Record<string, JsonValue | undefined>
): JsonObject {
  const result = { ...styled };
  for (const [key, value] of Object.entries(defaults)) {
    if (value !== undefined && !Object.hasOwn(raw, key)) result[key] = value;
  }
  return result;
}

/** 先放大标题与图例，再用最终标题计算顶部图例的安全位置。 */
function layoutTitleAndLegend(option: JsonObject, raw: JsonObject, layout: PlotLayout): JsonObject {
  const expanded = layout.mode === "expanded";
  const scale = expanded && layout.scaleExpandedChrome !== false;
  const { fontFamily } = layout;
  if (!expanded && fontFamily === undefined) return option;

  const title = mapComponents(option.title, raw.title, (item, original) => {
    const styled = layoutDefaults(item, original, { top: scale ? 10 : undefined });
    if (scale || fontFamily !== undefined) {
      styled.textStyle = layoutDefaults(ensureObject(item.textStyle), ensureObject(original.textStyle), {
        fontSize: scale ? defaultTitleFontSize : undefined,
        fontFamily
      });
    }
    return styled;
  });
  const minTop = expanded ? safeLegendTop(title, defaultTitleFontSize) : 0;
  const legend = mapComponents(option.legend, raw.legend, (item, original) => {
    const styled = layoutDefaults(item, original, {
      itemWidth: scale ? 14 : undefined,
      itemHeight: scale ? 10 : undefined,
      bottom: scale && pixelPosition(item.bottom) !== undefined && legendPlacement(item) === "bottom"
        ? 12
        : undefined
    });
    if (scale || fontFamily !== undefined) {
      styled.textStyle = layoutDefaults(ensureObject(item.textStyle), ensureObject(original.textStyle), {
        fontSize: scale ? 12 : undefined,
        fontFamily
      });
    }
    return keepLegendBelowTitle(styled, minTop);
  });
  return {
    ...option,
    ...(title === undefined ? {} : { title }),
    ...(legend === undefined ? {} : { legend })
  };
}

/**
 * 应用默认最小边距，并保留用户选择的 ECharts 边界模式。
 * @param grid 已应用主题的单个网格
 * @param raw 原始网格，用于区分主题默认与显式配置
 * @param margins 计算出的数字边距
 * @param spans 需要防遮挡的垂直边对应的逻辑高度
 * @returns 新的网格配置
 */
function applyGridMargins(
  grid: JsonObject, raw: JsonObject, margins: GridMargins, spans: Partial<Record<keyof GridMargins, number>>
): JsonObject {
  const result = { ...grid };
  if (!Object.hasOwn(raw, "containLabel")) {
    // 新布局采用 ECharts 6 外边界，旧预设默认值会使引擎进入兼容分支。
    delete result.containLabel;
  }
  for (const side of ["left", "right", "top", "bottom"] as const) {
    const current = result[side];
    if (current === undefined || typeof current === "number") {
      result[side] = Math.max(current ?? 0, margins[side]);
      continue;
    }
    const span = spans[side];
    if (span !== undefined && typeof current === "string") {
      const pixels = positionPixels(current, span);
      if (pixels !== undefined && pixels < margins[side]) result[side] = margins[side];
    }
  }
  return withDefaults(result, { outerBoundsMode: "auto" });
}

/** 获取单轴标签的最长宽单位，支持 ECharts 的带样式类目项。 */
function axisMaxUnits(axis: JsonObject): number {
  if (!Array.isArray(axis.data)) return 0;
  return axis.data.reduce<number>((max, item) => {
    const value = isJsonObject(item) ? item.value : item;
    return typeof value === "string" || typeof value === "number"
      ? Math.max(max, textWidthUnits(String(value)))
      : max;
  }, 0);
}

/**
 * 按槽宽倾斜横轴类目标签并追加库自己的折行函数。
 * @param axis 单个轴配置
 * @param context 包含槽宽所需的布局统计
 * @param horizontalAxis 当前轴是否为 xAxis
 * @returns 新的轴选项，保留显式格式化和对齐
 */
function styleAxis(
  axis: JsonObject, raw: JsonObject, context: AxisLayout, horizontalAxis: boolean
): Record<string, unknown> {
  const { fontFamily, mode } = context.layout;
  const scale = mode === "expanded" && context.layout.scaleExpandedChrome !== false;
  const label = ensureObject(axis.axisLabel);
  const styledLabel = scale || fontFamily !== undefined
    ? layoutDefaults(label, ensureObject(raw.axisLabel), {
        fontSize: scale ? context.fontSize : undefined,
        fontFamily
      })
    : label;
  if (!isCategoryAxis(axis)) {
    return styledLabel === label ? axis : { ...axis, axisLabel: styledLabel };
  }
  const width = Math.max(1, context.layout.width - context.margins.left - context.margins.right);
  const { autoTilt, autoRotate } = resolveCategoryAxisTilt(
    axis, styledLabel, width, context.stats.categoryCount, context.fontSize, horizontalAxis
  );
  const defaults = autoTilt
    ? { rotate: autoRotate, align: "right", verticalAlign: "top", margin: 10 }
    : {};
  const nextLabel: Record<string, unknown> = withDefaults(styledLabel, defaults);
  if (!Object.hasOwn(label, "formatter") && !Object.hasOwn(label, "rich")) {
    const limit = mode === "expanded" ? 14 : 10;
    // 只在运行期交给引擎，避免改写类目值或把函数放进围栏协议。
    nextLabel.formatter = (value: string) => wrapCategory(String(value), limit);
  }
  return { ...axis, axisLabel: nextLabel };
}

interface AxisLayout {
  layout: PlotLayout;
  stats: ThemeStats;
  fontSize: number;
  margins: GridMargins;
}

/** 保持轴配置的对象或数组形态。 */
function styleAxes(
  value: JsonValue | undefined, raw: JsonValue | undefined, context: AxisLayout, horizontalAxis: boolean
): unknown {
  const originals = Array.isArray(raw) ? raw : [raw];
  if (Array.isArray(value)) {
    return value.map((item, index) =>
      isJsonObject(item) ? styleAxis(item, ensureObject(originals[index]), context, horizontalAxis) : item
    );
  }
  return styleAxis(ensureObject(value), ensureObject(originals[0]), context, horizontalAxis);
}

/**
 * 根据逻辑尺寸处理类目标签、笛卡尔网格和非笛卡尔系列边界。
 * @param option 已应用主题和输出模式的配置
 * @param rawOption 未变换的围栏配置，用于识别用户的显式值
 * @param stats 从围栏数据派生的统计
 * @param layout 宿主传入的显示尺寸与档位
 * @returns 新的引擎配置
 * @throws TypeError 统计对象不符合 ThemeStats 契约
 */
export function applyChartLayout(
  option: JsonObject,
  rawOption: JsonObject,
  stats: ThemeStats,
  layout: PlotLayout
): Record<string, unknown> {
  assertThemeStats(stats);
  const fitted = layoutTitleAndLegend(option, rawOption, layout);
  const expanded = layout.mode === "expanded";
  const height = layout.height !== undefined && Number.isFinite(layout.height) && layout.height > 0
    ? layout.height
    : (expanded ? 680 : 320);
  if (toObjectList(option.xAxis).length === 0 || toObjectList(option.yAxis).length === 0) {
    return fitNonCartesianSeriesBounds(fitted, rawOption, { width: layout.width, height, expanded });
  }
  const { fontSize: configuredSize } = ensureObject(option.textStyle);
  const fontSize = typeof configuredSize === "number" ? configuredSize : 12;
  const { margins, protectTop, protectBottom } = gridMargins(fitted, stats, layout, fontSize);
  const spans = {
    ...(protectTop ? { top: height } : {}),
    ...(protectBottom ? { bottom: height } : {})
  };
  const rawGrids = Array.isArray(rawOption.grid) ? rawOption.grid : [];
  const context = { layout, stats, fontSize, margins };
  const grid = Array.isArray(option.grid)
    ? option.grid.map((item, index) => applyGridMargins(ensureObject(item), ensureObject(rawGrids[index]), margins, spans))
    : applyGridMargins(ensureObject(option.grid), ensureObject(rawOption.grid), margins, spans);
  return {
    ...fitted,
    grid,
    xAxis: styleAxes(option.xAxis, rawOption.xAxis, context, true),
    yAxis: styleAxes(option.yAxis, rawOption.yAxis, context, false)
  };
}
