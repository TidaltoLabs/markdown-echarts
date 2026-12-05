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
import { keepLegendBelowTitle, legendPlacement, pixelPosition, safeLegendTop } from "../theme/title-legend-layout.js";

/** ECharts 标题模型的默认字号，用于没有主题字号的布局。 */
const defaultTitleFontSize = 18;

export interface PlotLayout {
  mode: "card" | "expanded";
  width: number;
}

interface GridMargins {
  left: number;
  right: number;
  top: number;
  bottom: number;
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

/**
 * 由类目统计、标题和图例的位置计算网格默认留白。
 * @param option 已应用主题的配置
 * @param stats 图表统计
 * @param expanded 宿主是否要求宽幅布局
 * @param fontSize 用于估算轴名称的字号
 * @returns 四个方向的数字边距
 */
function gridMargins(option: JsonObject, stats: ThemeStats, expanded: boolean, fontSize: number): GridMargins {
  const legends = toObjectList(option.legend);
  const topLegends = legends.filter((legend) => legendPlacement(legend) === "top");
  const hasBottomLegend = legends.some((legend) => legendPlacement(legend) === "bottom");
  const titleOrAxis = Number(stats.hasTitle) + Number(stats.hasYAxisName);
  const topLevel = topLegends.length > 0 ? 2 + titleOrAxis : titleOrAxis;
  const tableTop = (expanded ? [36, 56, 68, 80, 92] : [24, 44, 54, 66, 76])[topLevel]!;
  const legendClearance = stats.hasYAxisName ? (expanded ? 48 : 42) : (expanded ? 36 : 32);
  const top = topLegends.reduce((margin, legend) => {
    const legendTop = pixelPosition(legend.top);
    return legendTop === undefined ? margin : Math.max(margin, legendTop + legendClearance);
  }, tableTop);
  const minRight = stats.hasRightYAxis ? (expanded ? 64 : 48) : (expanded ? 40 : 24);
  const nameRight = stats.maxXAxisNameUnits > 0
    ? Math.min(expanded ? 140 : 96, Math.ceil(stats.maxXAxisNameUnits * fontSize + 34))
    : 0;
  return {
    left: expanded ? 36 : 22,
    right: Math.max(minRight, nameRight),
    top,
    bottom: hasBottomLegend ? (expanded ? 64 : 54) : (expanded ? 36 : 26)
  };
}

/** 展开档在计算网格前依据最终标题的位置和字号复检图例。 */
function fitExpandedLegend(option: JsonObject): JsonObject {
  const { legend } = option;
  const minTop = safeLegendTop(option.title, defaultTitleFontSize);
  if (Array.isArray(legend)) {
    return {
      ...option,
      legend: legend.map((item) => isJsonObject(item) ? keepLegendBelowTitle(item, minTop) : item)
    };
  }
  return isJsonObject(legend) ? { ...option, legend: keepLegendBelowTitle(legend, minTop) } : option;
}

/**
 * 应用默认最小边距，并保留用户选择的 ECharts 边界模式。
 * @param grid 已应用主题的单个网格
 * @param raw 原始网格，用于区分主题默认与显式配置
 * @param margins 计算出的数字边距
 * @returns 新的网格配置
 */
function applyGridMargins(grid: JsonObject, raw: JsonObject, margins: GridMargins): JsonObject {
  const result = { ...grid };
  if (!Object.hasOwn(raw, "containLabel")) {
    // 新布局采用 ECharts 6 外边界，旧预设默认值会使引擎进入兼容分支。
    delete result.containLabel;
  }
  for (const side of ["left", "right", "top", "bottom"] as const) {
    const current = result[side];
    if (current === undefined || typeof current === "number") {
      result[side] = Math.max(current ?? 0, margins[side]);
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
function styleCategoryAxis(axis: JsonObject, context: AxisLayout, horizontalAxis: boolean): Record<string, unknown> {
  if (!isCategoryAxis(axis)) return axis;
  const label = ensureObject(axis.axisLabel);
  const fontSize = typeof label.fontSize === "number" ? label.fontSize : context.fontSize;
  const width = Math.max(1, context.layout.width - context.margins.left - context.margins.right);
  const count = Array.isArray(axis.data) ? axis.data.length : context.stats.categoryCount;
  const slotPx = width / Math.max(1, count);
  const longest = axisMaxUnits(axis) * fontSize;
  const tilt = horizontalAxis && longest > slotPx * 0.94;
  const defaults = tilt
    ? { rotate: longest > slotPx * 1.75 || count >= 14 ? 38 : 30, align: "right", verticalAlign: "top", margin: 10 }
    : {};
  const nextLabel: Record<string, unknown> = withDefaults(label, defaults);
  if (!Object.hasOwn(label, "formatter") && !Object.hasOwn(label, "rich")) {
    const limit = context.layout.mode === "expanded" ? 14 : 10;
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
function styleAxes(value: JsonObject["xAxis"] | undefined, context: AxisLayout, horizontalAxis: boolean): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => isJsonObject(item) ? styleCategoryAxis(item, context, horizontalAxis) : item);
  }
  return styleCategoryAxis(ensureObject(value), context, horizontalAxis);
}

/**
 * 根据宿主给出的宽度与档位处理笛卡尔坐标系的类目标签和网格。
 * @param option 已应用主题和输出模式的配置
 * @param rawOption 未变换的围栏配置，用于识别用户的显式值
 * @param stats 从围栏数据派生的统计
 * @param layout 宿主传入的显示尺寸与档位
 * @returns 新的引擎配置
 */
export function applyChartLayout(
  option: JsonObject,
  rawOption: JsonObject,
  stats: ThemeStats,
  layout: PlotLayout
): Record<string, unknown> {
  if (toObjectList(option.xAxis).length === 0 || toObjectList(option.yAxis).length === 0) return option;
  const textStyle = ensureObject(option.textStyle);
  const fontSize = typeof textStyle.fontSize === "number" ? textStyle.fontSize : 12;
  const expanded = layout.mode === "expanded";
  const fitted = expanded ? fitExpandedLegend(option) : option;
  const margins = gridMargins(fitted, stats, expanded, fontSize);
  const rawGrids = Array.isArray(rawOption.grid) ? rawOption.grid : [];
  const context = { layout, stats, fontSize, margins };
  const grid = Array.isArray(option.grid)
    ? option.grid.map((item, index) => applyGridMargins(ensureObject(item), ensureObject(rawGrids[index]), margins))
    : applyGridMargins(ensureObject(option.grid), ensureObject(rawOption.grid), margins);
  return {
    ...fitted,
    grid,
    xAxis: styleAxes(option.xAxis, context, true),
    yAxis: styleAxes(option.yAxis, context, false)
  };
}
