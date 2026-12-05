import {
  isCategoryAxis,
  isJsonObject,
  textWidthUnits,
  toObjectList,
  type JsonObject
} from "./json.js";
import type { ThemeStats } from "./schema.js";

const axisTooltipSeriesTypes = ["bar", "line", "boxplot", "candlestick"];

/** 判断以直角坐标为默认值的系列是否采用该坐标系。 */
export function usesCartesianCoordinates(series: JsonObject): boolean {
  return series.coordinateSystem === undefined || series.coordinateSystem === "cartesian2d";
}

/** 判断单个 Y 轴是否在右侧；缺省位置的第二轴按右轴处理。 */
export function isRightYAxis(axis: JsonObject, index: number): boolean {
  return axis.position === "right" || (index === 1 && axis.position !== "left");
}

/** 取出类目轴上的标签文本 */
function axisLabels(axis: JsonObject): string[] {
  const data = axis.data;
  if (!Array.isArray(data)) {
    return [];
  }
  const labels: string[] = [];
  for (const item of data) {
    const value = isJsonObject(item) ? item.value : item;
    if (typeof value === "string" && value.length > 0) {
      labels.push(value);
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      labels.push(String(value));
    }
  }
  return labels;
}

/** dataset 场景下的类目数：source 行数减去表头 */
function datasetCategoryCount(option: JsonObject): number {
  const dataset = toObjectList(option.dataset)[0];
  if (dataset === undefined) {
    return 0;
  }
  const source = dataset.source;
  if (!Array.isArray(source)) {
    return 0;
  }
  const firstRow = source[0];
  const hasHeader =
    dataset.sourceHeader === true ||
    (Array.isArray(firstRow) &&
      firstRow.length > 0 &&
      firstRow.every((item) => typeof item === "string"));
  return Math.max(0, source.length - (hasHeader ? 1 : 0));
}

/**
 * 从 option 派生预分析统计。
 * 纯函数，不依赖容器尺寸；契约层与布局层共用。
 *
 * @param option 已通过安全校验的 option
 * @returns 预分析统计
 */
export function deriveThemeStats(option: JsonObject): Required<ThemeStats> {
  const series = Array.isArray(option.series)
    ? option.series.filter(isJsonObject)
    : [];
  const types = series.map((item) => item.type);
  const hasBarSeries = types.includes("bar");
  const hasPieOrRadar = types.includes("pie") || types.includes("radar");

  const xAxes = toObjectList(option.xAxis);
  const yAxes = toObjectList(option.yAxis);
  const hasCartesianAxes = xAxes.length > 0 || yAxes.length > 0;
  const preferItemTooltip = !hasCartesianAxes || !series.some((item) =>
    axisTooltipSeriesTypes.some((type) => type === item.type) && usesCartesianCoordinates(item)
  );
  const isHorizontalBar =
    hasBarSeries &&
    (xAxes.some((axis) => axis.type === "value") ||
      yAxes.some((axis) => isCategoryAxis(axis)));

  const categoryAxes = isHorizontalBar ? yAxes : xAxes;
  const categoryAxis =
    categoryAxes.find((axis) => isCategoryAxis(axis)) ?? categoryAxes[0];
  const labels = categoryAxis === undefined ? [] : axisLabels(categoryAxis);
  const categoryCount =
    labels.length > 0 ? labels.length : datasetCategoryCount(option);

  const maxCategoryUnits = labels.reduce(
    (max, label) => Math.max(max, textWidthUnits(label)),
    0
  );
  const maxXAxisNameUnits = xAxes.reduce((max, axis) => {
    const name = axis.name;
    return typeof name === "string"
      ? Math.max(max, textWidthUnits(name))
      : max;
  }, 0);

  return {
    categoryCount,
    hasBarSeries,
    hasCartesianAxes,
    hasDualYAxis: yAxes.length > 1,
    hasPieOrRadar,
    hasRightYAxis: yAxes.some(isRightYAxis),
    hasTitle: option.title !== undefined,
    hasYAxisName: yAxes.some(
      (axis) => typeof axis.name === "string" && axis.name.length > 0
    ),
    isHorizontalBar,
    maxCategoryUnits,
    maxXAxisNameUnits,
    preferItemTooltip,
    seriesCount: series.length
  };
}
