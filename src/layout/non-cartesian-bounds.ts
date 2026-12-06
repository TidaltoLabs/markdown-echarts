import { ensureObject, isJsonObject, textWidthUnits, toObjectList, withDefaults, type JsonObject } from "../theme/json.js";
import { legendPlacement, percentPosition, positionPixels, safeLegendTop } from "../theme/title-legend-layout.js";

interface SeriesLayoutSize {
  width: number;
  height: number;
  expanded: boolean;
}

/** 计算最终标题和可见顶部图例下方的安全上沿。 */
function seriesSafeTop(option: JsonObject, { height, expanded }: SeriesLayoutSize): number {
  const titles = toObjectList(option.title).map((title) => {
    const top = positionPixels(title.top, height);
    return top === undefined ? title : { ...title, top };
  });
  const titleBottom = safeLegendTop(titles, expanded ? 18 : 14);
  let safeTop = titleBottom > 0 ? titleBottom + 12 : 0;
  for (const legend of toObjectList(option.legend)) {
    if (legendPlacement(legend) !== "top") continue;
    const top = legend.top === "top" ? 0 : positionPixels(legend.top, height);
    if (top !== undefined) safeTop = Math.max(safeTop, Math.max(0, top) + (expanded ? 36 : 30));
  }
  return safeTop;
}

/** 估计系列右侧可见标签及其偏移量，按最长一行计。 */
function rightLabelClearance(item: JsonObject, fontSize: number, funnel: boolean): number {
  if (funnel && item.orient === "horizontal") return 0;
  const labelDefaults = ensureObject(item.label);
  const lineDefaults = ensureObject(item.labelLine);
  const data = toObjectList(item.data ?? item.nodes);
  let clearance = 0;
  for (const datum of data) {
    const label = { ...labelDefaults, ...ensureObject(datum.label) };
    const position = label.position ?? (funnel ? "outer" : "right");
    const rightAligned = funnel
      ? position === "outer" || position === "right" || position === "rightTop" || position === "rightBottom"
      : position === "right";
    if (label.show === false || !rightAligned || typeof datum.name !== "string") continue;
    const longestLine = datum.name.split("\n").reduce((width, line) => Math.max(width, textWidthUnits(line)), 0);
    const size = typeof label.fontSize === "number" ? label.fontSize : fontSize;
    const lineLength = ensureObject(datum.labelLine).length ?? lineDefaults.length;
    const offset = funnel
      ? (typeof lineLength === "number" ? lineLength : 20) + 5
      : typeof label.distance === "number" ? label.distance : 5;
    clearance = Math.max(clearance, Math.ceil(longestLine * size + offset + 8));
  }
  return clearance;
}

/** 以引擎默认留白为基准增加长标签空间，同时给系列预留可绘制宽度。 */
function rightSeriesMargin(item: JsonObject, width: number, fontSize: number, funnel: boolean): number | string {
  const ratio = funnel ? 0.22 : 0.2;
  const percent = funnel ? "22%" : "20%";
  if (!Number.isFinite(width) || width <= 0) return funnel ? 80 : percent;
  const baseline = funnel ? Math.max(80, width * ratio) : width * ratio;
  const wanted = Math.min(rightLabelClearance(item, fontSize, funnel), Math.floor(width * 0.55));
  if (wanted > baseline) return wanted;
  return funnel && baseline === 80 ? 80 : percent;
}

/** 估算饼图外侧标签所需水平留白并按需收缩默认环形半径，防止长标签在紧凑卡片中被省略。 */
function fitPieSeries(item: JsonObject, raw: JsonObject, size: SeriesLayoutSize, baseFont: number): JsonObject {
  if (!Number.isFinite(size.width) || size.width <= 0) {
    return item;
  }
  const label = ensureObject(item.label);
  const pos = label.position;
  if (label.show === false || pos === "inside" || pos === "inner" || pos === "center") {
    return item;
  }
  let maxUnits = 0;
  for (const datum of toObjectList(item.data)) {
    if (typeof datum.name !== "string") continue;
    for (const line of datum.name.split("\n")) {
      maxUnits = Math.max(maxUnits, textWidthUnits(line));
    }
  }
  if (maxUnits === 0) return item;

  const fontSize = typeof label.fontSize === "number" ? label.fontSize : baseFont;
  const minDim = Math.min(size.width, size.height);
  const rawRadius = Array.isArray(item.radius) && item.radius.length === 2 ? item.radius : undefined;
  const innerPct = rawRadius ? percentPosition(rawRadius[0]) : undefined;
  const parsedOuterPct = rawRadius ? percentPosition(rawRadius[1]) : undefined;
  const outerPct = parsedOuterPct ?? 70;
  const sideAvail = (size.width - minDim * (outerPct / 100)) / 2;
  const labelNeed = Math.ceil(maxUnits * fontSize * 1.15) + 36;
  if (labelNeed <= sideAvail) return item;

  const next: JsonObject = { ...item };
  let finalOuter = outerPct;
  if (!Object.hasOwn(raw, "radius") && innerPct !== undefined && parsedOuterPct !== undefined) {
    const targetOuter = Math.max(50, Math.min(outerPct, Math.floor(((size.width - 2 * labelNeed) / minDim) * 100)));
    if (targetOuter < outerPct) {
      const targetInner = Math.max(30, Math.round((innerPct * targetOuter) / outerPct));
      next.radius = [`${targetInner}%`, `${targetOuter}%`];
      finalOuter = targetOuter;
    }
  }
  next.labelLine = withDefaults(ensureObject(item.labelLine), { length: 10, length2: 10 });
  const textBudget = Math.max(72, Math.floor((size.width - minDim * (finalOuter / 100)) / 2 - 28));
  next.label = withDefaults(label, {
    overflow: "break",
    edgeDistance: 8,
    ...(Math.ceil(maxUnits * fontSize * 1.15) > textBudget ? { width: textBudget } : {})
  });
  return next;
}

/** 按原始位置和尺寸补齐系列默认值，避免形成第三个互斥定位参数。 */
function fitSeries(item: JsonObject, raw: JsonObject, safeTop: number, size: SeriesLayoutSize, fontSize: number): JsonObject {
  const { type } = item;
  if (type === "pie") return fitPieSeries(item, raw, size, fontSize);
  if (type !== "sankey" && type !== "treemap" && type !== "funnel") return item;
  const declared = { ...raw, ...item };
  const defaults: JsonObject = {};
  if (!Object.hasOwn(declared, "height")) {
    if (safeTop > 0 && !Object.hasOwn(declared, "top")) {
      const min = type === "funnel" ? 60 : size.expanded ? 58 : type === "treemap" ? 50 : 46;
      defaults.top = Math.max(min, safeTop);
    }
    const needsBottom = type === "sankey" || (type === "treemap" && ensureObject(item.breadcrumb).show === false);
    if (needsBottom && !Object.hasOwn(declared, "bottom")) defaults.bottom = 16;
  }
  const availableRight = !Object.hasOwn(declared, "right") && !Object.hasOwn(declared, "width");
  if (availableRight && (type === "sankey" || (type === "funnel" && !Object.hasOwn(declared, "left")))) {
    if (type === "funnel") defaults.left = "10%";
    defaults.right = rightSeriesMargin(item, size.width, fontSize, type === "funnel");
  }
  return Object.keys(defaults).length === 0 ? item : { ...item, ...defaults };
}

/** 用同一套边界规则处理每个系列，保持无坐标轴图的原有组件形态。 */
export function fitNonCartesianSeriesBounds(option: JsonObject, rawOption: JsonObject, size: SeriesLayoutSize): JsonObject {
  if (!Array.isArray(option.series)) return option;
  const { series } = option;
  const originals = Array.isArray(rawOption.series) ? rawOption.series : [];
  const safeTop = seriesSafeTop(option, size);
  const { fontSize } = ensureObject(option.textStyle);
  const baseFont = typeof fontSize === "number" ? fontSize : 12;
  const next = series.map((item, index) => isJsonObject(item)
    ? fitSeries(item, ensureObject(originals[index]), safeTop, size, baseFont)
    : item);
  return next.some((item, index) => item !== series[index]) ? { ...option, series: next } : option;
}
