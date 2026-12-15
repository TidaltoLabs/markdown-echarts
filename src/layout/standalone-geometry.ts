import { assertThemeStats } from "../theme/assert-stats.js";
import type { ThemeStats } from "../theme/schema.js";
import { computeExpandedChartDimensions } from "./expanded-dimensions.js";

export const DEFAULT_STANDALONE_ECHARTS_WIDTH = 1200;
export const DEFAULT_STANDALONE_ECHARTS_HEIGHT = 675;
export const DEFAULT_STANDALONE_ECHARTS_SCALE = 2;
export const DEFAULT_STANDALONE_ECHARTS_PADDING = 16;
export const DEFAULT_STANDALONE_ECHARTS_MAX_EDGE_PX = 8192;
export const DEFAULT_STANDALONE_ECHARTS_MAX_TOTAL_PIXELS = 33_554_432;

export interface StandaloneEChartsGeometryInput {
  /** 逻辑渲染宽度（CSS px） */
  width?: number | undefined;
  /** 逻辑渲染高度（CSS px） */
  height?: number | undefined;
  /** 目标输出物理宽度（px）；未显式指定 scale 时自动推导倍率 */
  outputWidth?: number | undefined;
  /** 目标输出物理高度（px）；未显式指定 scale 时自动推导倍率 */
  outputHeight?: number | undefined;
  /** 超分倍率（默认 2，合法区间 1~4） */
  scale?: number | undefined;
  /** 四周留白（CSS px，默认 16，允许 0~512） */
  padding?: number | undefined;
  /** 是否依据类目密度自动扩高防重叠（默认 true） */
  autoExpand?: boolean | undefined;
}

export interface StandaloneEChartsGeometryLimits {
  /** 最小逻辑单边像素（默认 64） */
  minEdgePx?: number | undefined;
  /** 最大输出物理单边像素（默认 8192） */
  maxEdgePx?: number | undefined;
  /** 最大输出物理总像素（默认 32MP） */
  maxTotalPixels?: number | undefined;
  /** 最小超分倍率（默认 1） */
  minScale?: number | undefined;
  /** 最大超分倍率（默认 4） */
  maxScale?: number | undefined;
}

export interface StandaloneEChartsGeometryPlan {
  logicalWidth: number;
  logicalHeight: number;
  padding: number;
  canvasWidth: number;
  canvasHeight: number;
  scale: number;
  outputWidth: number;
  outputHeight: number;
  expanded: boolean;
}

function assertPositiveFiniteInt(value: number, label: string, min = 1): number {
  if (!Number.isFinite(value) || value < min) {
    throw new RangeError(`${label} 必须是大于等于 ${min} 的有限数字`);
  }
  return Math.round(value);
}

function assertValidScale(scale: number, minScale: number, maxScale: number): number {
  if (!Number.isFinite(scale) || scale < minScale || scale > maxScale) {
    throw new RangeError(`scale 必须在 ${minScale} 到 ${maxScale} 之间`);
  }
  return Math.round(scale * 1000) / 1000;
}

/**
 * 为独立 ECharts 单图导出计算逻辑画布尺寸、外边距、超分倍率与最终物理像素，并强制校检安全边界。
 *
 * @param stats 从 option 派生的完整主题统计
 * @param input 宿主或调用方传入的可选几何规格参数
 * @param limits 可选的安全边界配置（最大边长、总像素与倍率区间）
 * @returns 归一化后的几何规划结果
 * @throws TypeError 统计对象不符合 ThemeStats 契约时抛出
 * @throws RangeError 尺寸、倍率非法或超出安全像素上限时抛出
 */
export function planStandaloneEChartsGeometry(
  stats: ThemeStats,
  input: StandaloneEChartsGeometryInput = {},
  limits: StandaloneEChartsGeometryLimits = {}
): StandaloneEChartsGeometryPlan {
  assertThemeStats(stats);

  const minEdgePx = limits.minEdgePx ?? 64;
  const maxEdgePx = limits.maxEdgePx ?? DEFAULT_STANDALONE_ECHARTS_MAX_EDGE_PX;
  const maxTotalPixels = limits.maxTotalPixels ?? DEFAULT_STANDALONE_ECHARTS_MAX_TOTAL_PIXELS;
  const minScale = limits.minScale ?? 1;
  const maxScale = limits.maxScale ?? 4;

  const padding =
    input.padding === undefined
      ? DEFAULT_STANDALONE_ECHARTS_PADDING
      : Math.min(512, assertPositiveFiniteInt(input.padding, "padding", 0));

  const autoExpand = input.autoExpand ?? true;
  const hasExplicitWidth = input.width !== undefined;
  const hasExplicitHeight = input.height !== undefined;
  const explicitOutW =
    input.outputWidth !== undefined
      ? assertPositiveFiniteInt(input.outputWidth, "outputWidth", minEdgePx)
      : undefined;
  const explicitOutH =
    input.outputHeight !== undefined
      ? assertPositiveFiniteInt(input.outputHeight, "outputHeight", minEdgePx)
      : undefined;

  let logicalWidth: number;
  let logicalHeight: number;
  let expanded = false;

  if (hasExplicitWidth && hasExplicitHeight) {
    logicalWidth = assertPositiveFiniteInt(input.width!, "width", minEdgePx);
    logicalHeight = assertPositiveFiniteInt(input.height!, "height", minEdgePx);
  } else if (hasExplicitWidth) {
    logicalWidth = assertPositiveFiniteInt(input.width!, "width", minEdgePx);
    const ratioHeight = Math.max(minEdgePx, Math.round((logicalWidth * 9) / 16));
    if (autoExpand) {
      const expandedDims = computeExpandedChartDimensions(stats, ratioHeight);
      logicalHeight = Math.min(1800, Math.max(ratioHeight, expandedDims.height));
      expanded = logicalHeight > ratioHeight;
    } else {
      logicalHeight = ratioHeight;
    }
  } else if (hasExplicitHeight) {
    logicalHeight = assertPositiveFiniteInt(input.height!, "height", minEdgePx);
    if (autoExpand) {
      const expandedDims = computeExpandedChartDimensions(stats, logicalHeight);
      logicalWidth = Math.max(
        Math.round((logicalHeight * 16) / 9),
        Math.min(2200, expandedDims.width)
      );
      expanded = true;
    } else {
      logicalWidth = Math.max(minEdgePx, Math.round((logicalHeight * 16) / 9));
    }
  } else if (autoExpand) {
    const expandedDims = computeExpandedChartDimensions(stats, DEFAULT_STANDALONE_ECHARTS_HEIGHT);
    logicalWidth = expandedDims.width;
    logicalHeight = expandedDims.height;
    expanded = true;
  } else {
    logicalWidth = DEFAULT_STANDALONE_ECHARTS_WIDTH;
    logicalHeight = DEFAULT_STANDALONE_ECHARTS_HEIGHT;
  }

  let scale: number;
  if (input.scale !== undefined) {
    scale = assertValidScale(input.scale, minScale, maxScale);
  } else if (explicitOutW !== undefined || explicitOutH !== undefined) {
    // 未显式锁定逻辑尺寸且同时给定目标物理宽高时，按目标画布比例微调逻辑尺寸使输出精确命中
    if (!hasExplicitWidth && !hasExplicitHeight && explicitOutW !== undefined && explicitOutH !== undefined) {
      const baseScale = Math.min(
        maxScale,
        Math.max(minScale, Math.min(explicitOutW / (logicalWidth + padding * 2), explicitOutH / (logicalHeight + padding * 2)))
      );
      scale = Math.max(minScale, Math.min(maxScale, Math.round(baseScale * 1000) / 1000));
      const targetCanvasW = Math.max(minEdgePx + padding * 2, Math.round(explicitOutW / scale));
      const targetCanvasH = Math.max(minEdgePx + padding * 2, Math.round(explicitOutH / scale));
      logicalWidth = Math.max(minEdgePx, targetCanvasW - padding * 2);
      logicalHeight = Math.max(minEdgePx, Math.round(targetCanvasH - padding * 2));
    } else {
      const baseCanvasW = logicalWidth + padding * 2;
      const baseCanvasH = logicalHeight + padding * 2;
      const candidates: number[] = [];
      if (explicitOutW !== undefined) candidates.push(explicitOutW / baseCanvasW);
      if (explicitOutH !== undefined) candidates.push(explicitOutH / baseCanvasH);
      const derived = Math.min(...candidates);
      scale = assertValidScale(Math.max(minScale, Math.min(maxScale, derived)), minScale, maxScale);
    }
  } else {
    scale = assertValidScale(DEFAULT_STANDALONE_ECHARTS_SCALE, minScale, maxScale);
  }

  const canvasWidth = logicalWidth + padding * 2;
  const canvasHeight = logicalHeight + padding * 2;
  const outputWidth = Math.round(canvasWidth * scale);
  const outputHeight = Math.round(canvasHeight * scale);

  if (outputWidth > maxEdgePx || outputHeight > maxEdgePx) {
    throw new RangeError(
      `ECharts 输出物理尺寸（${outputWidth}x${outputHeight}）超过单边上限 ${maxEdgePx}px`
    );
  }
  if (outputWidth * outputHeight > maxTotalPixels) {
    throw new RangeError(
      `ECharts 输出总像素（${outputWidth * outputHeight}）超过上限 ${maxTotalPixels}`
    );
  }

  return {
    logicalWidth,
    logicalHeight,
    padding,
    canvasWidth,
    canvasHeight,
    scale,
    outputWidth,
    outputHeight,
    expanded
  };
}
