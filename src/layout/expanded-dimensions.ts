import { assertThemeStats } from "../theme/assert-stats.js";
import type { ThemeStats } from "../theme/schema.js";

const maxPngPixels = 32_000_000;

export interface ChartDimensions {
  width: number;
  height: number;
}

export interface PngSampling extends ChartDimensions {
  pixelRatio: number;
}

export type PngSamplingPlan = PngSampling;

/**
 * 从类目密度、方向与基准高度计算展开态画布的逻辑尺寸。
 * @param stats 从 option 派生的完整统计
 * @param baseHeight 画布的基准高度
 * @returns 展开态画布的逻辑宽高
 * @throws TypeError 统计对象不符合 ThemeStats 契约
 */
export function computeExpandedChartDimensions(stats: ThemeStats, baseHeight = 360): ChartDimensions {
  assertThemeStats(stats);
  const categoryCount = stats.hasCartesianAxes ? stats.categoryCount : 0;
  const categoryWidth = Math.max(92, Math.round(Math.min(stats.maxCategoryUnits, 14) * 14 + 28));
  const width = categoryCount > 0 && !stats.isHorizontalBar
    ? Math.min(2200, Math.max(1360, categoryCount * categoryWidth + 140))
    : 1360;
  const categoryExtraHeight = categoryCount > 14
    ? (stats.isHorizontalBar ? Math.min(280, categoryCount * 18) : 56)
    : 0;
  const extraHeight = Math.max(categoryExtraHeight, stats.hasTitle ? 40 : 0);
  return { width, height: Math.min(980, Math.max(680, Math.round(baseHeight * 1.7 + extraHeight))) };
}

/** 在分配画布前选择满足像素预算的最高采样倍率。 */
export function planPngSampling(dimensions: ChartDimensions): PngSampling {
  const width = Math.round(dimensions.width);
  const height = Math.round(dimensions.height);
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new Error("PNG 导出需要有效的图表尺寸");
  }
  for (let pixelRatio = 4; pixelRatio >= 2; pixelRatio -= 0.5) {
    if (Math.floor(width * pixelRatio) * Math.floor(height * pixelRatio) <= maxPngPixels) {
      return { width, height, pixelRatio };
    }
  }
  throw new Error("PNG 导出超过像素上限");
}
