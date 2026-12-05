import type { JsonValue } from "../protocol.js";
import { ensureObject, toObjectList, type JsonObject } from "./json.js";

export const defaultTitleTop = 4;

const pixelsPattern = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)px$/u;
const percentPattern = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)%$/u;

/** 读取绝对位置，数字和 px 字符串均按像素解释。 */
export function pixelPosition(value: JsonValue | undefined): number | undefined {
  const pixels = typeof value === "string" && pixelsPattern.test(value)
    ? Number.parseFloat(value)
    : value;
  return typeof pixels === "number" && Number.isFinite(pixels) ? pixels : undefined;
}

/** 读取百分比位置，容器尺寸由运行时决定。 */
export function percentPosition(value: JsonValue | undefined): number | undefined {
  return typeof value === "string" && percentPattern.test(value)
    ? Number.parseFloat(value)
    : undefined;
}

/** 将可解析的绝对像素或百分比位置换算为画布逻辑像素。 */
export function positionPixels(value: JsonValue | undefined, span: number): number | undefined {
  const position = typeof value === "string" ? value.trim() : value;
  const absolute = pixelPosition(position);
  if (absolute !== undefined) return absolute;
  const percent = percentPosition(position);
  const pixels = percent === undefined ? NaN : (percent / 100) * span;
  return Number.isFinite(pixels) ? pixels : undefined;
}

/** 根据生效的定位字段识别可见图例，兼容 ECharts 的旧 y 字段。 */
export function legendPlacement(legend: JsonObject): "top" | "bottom" | undefined {
  if (legend.show === false) return undefined;
  const { top, bottom, y } = legend;
  if (
    (bottom !== undefined && bottom !== "auto") ||
    y === "bottom" || top === "bottom" || (percentPosition(top) ?? 0) >= 75
  ) {
    return "bottom";
  }
  return top === undefined || top === "auto" ? undefined : "top";
}

/** 计算所有可见标题中最靠下的安全位置，预留标题行和副标题空间。 */
export function safeLegendTop(titleOptions: JsonValue | undefined, defaultFontSize: number): number {
  let safeTop = 0;
  for (const title of toObjectList(titleOptions)) {
    if (title.show === false) continue;
    const top = Math.max(0, pixelPosition(title.top) ?? defaultTitleTop);
    const { fontSize } = ensureObject(title.textStyle);
    const titleSize = typeof fontSize === "number" ? fontSize : defaultFontSize;
    const hasSubtext = typeof title.subtext === "string" && title.subtext.length > 0;
    const candidate = top + Math.ceil(titleSize * 1.4) + 8 + (hasSubtext ? 18 : 0);
    if (Number.isFinite(candidate)) safeTop = Math.max(safeTop, candidate);
  }
  return safeTop;
}

/** 抬高图例的 top 下限，保留安全位置和底部布局。 */
export function keepLegendBelowTitle(legend: JsonObject, minTop: number): JsonObject {
  if (minTop === 0 || legendPlacement(legend) !== "top") return legend;
  const { top } = legend;
  if (
    top === "top" ||
    (pixelPosition(top) ?? Infinity) < minTop ||
    (percentPosition(top) ?? Infinity) < 10
  ) {
    return { ...legend, top: minTop };
  }
  return legend;
}
