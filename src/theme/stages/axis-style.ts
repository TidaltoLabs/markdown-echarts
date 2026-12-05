import type { JsonValue } from "../../protocol.js";
import {
  ensureObject,
  isCategoryAxis,
  isJsonObject,
  withDefaults,
  type JsonObject
} from "../json.js";
import type { ThemePipelineStage } from "../pipeline.js";
import type { PresetTokens } from "../schema.js";
import { isRightYAxis } from "../stats.js";

/**
 * 单个轴的通用样式。
 * 数值轴隐藏主轴线并显示虚线分割线，类目轴相反。
 */
function applyAxisStyle(
  axis: JsonObject,
  tokens: PresetTokens,
  forceAll: boolean,
  rightYAxis: boolean
): JsonObject {
  const isCategory = isCategoryAxis(axis);
  const next: JsonObject = { ...axis };

  const axisLabelDefaults: Record<string, JsonValue | undefined> = {
    color: tokens.colors.axisLabel,
    fontSize: tokens.typography.labelSize,
    fontFamily: tokens.typography.fontFamily
  };
  if (isCategory && forceAll) {
    axisLabelDefaults.interval = 0;
    axisLabelDefaults.hideOverlap = false;
  }
  next.axisLabel = withDefaults(
    ensureObject(axis.axisLabel),
    axisLabelDefaults
  );

  const axisLine = ensureObject(axis.axisLine);
  const nextAxisLine = withDefaults(axisLine, { show: isCategory });
  nextAxisLine.lineStyle = withDefaults(ensureObject(axisLine.lineStyle), {
    color: tokens.colors.axisLine
  });
  next.axisLine = nextAxisLine;

  if (tokens.layout.hideAxisTick) {
    next.axisTick = withDefaults(ensureObject(axis.axisTick), {
      show: false
    });
  }

  const splitLine = ensureObject(axis.splitLine);
  const nextSplitLine = withDefaults(splitLine, { show: !isCategory });
  nextSplitLine.lineStyle = withDefaults(
    ensureObject(splitLine.lineStyle),
    isCategory
      ? {}
      : {
          type: tokens.layout.splitLineType,
          color: tokens.colors.splitLine
        }
  );
  next.splitLine = nextSplitLine;

  next.nameTextStyle = withDefaults(
    ensureObject(axis.nameTextStyle),
    isCategory
      ? { padding: [0, 0, 0, 4] }
      : { align: rightYAxis ? "right" : "left", padding: [0, 0, 6, 0] }
  );

  return next;
}

/** 保持轴配置原有的对象或数组形态 */
function applyAxes(
  value: JsonValue | undefined,
  tokens: PresetTokens,
  forceAll: boolean,
  isYAxis = false
): JsonValue | undefined {
  if (Array.isArray(value)) {
    return value.map((axis, index) =>
      isJsonObject(axis)
        ? applyAxisStyle(axis, tokens, forceAll, isYAxis && isRightYAxis(axis, index))
        : axis
    );
  }
  if (isJsonObject(value)) {
    return applyAxisStyle(value, tokens, forceAll, isYAxis && isRightYAxis(value, 0));
  }
  return value;
}

/**
 * Stage 400a · 轴通用样式与类目轴全量显示。
 * 只处理不依赖容器像素尺寸的部分；自动倾斜、自动换行与 grid 四边分档
 * 依赖渲染上下文，不在本阶段。
 */
export const axisStyleStage: ThemePipelineStage = {
  name: "axis-style",
  order: 400,
  apply(option, { definition, stats }) {
    if (stats.hasPieOrRadar || !stats.hasCartesianAxes) {
      return option;
    }
    const { tokens } = definition;
    const { forceAllBarMax, forceAllGeneralMax } = tokens.layout;
    const forceAll =
      (stats.hasBarSeries &&
        forceAllBarMax !== undefined &&
        stats.categoryCount <= forceAllBarMax) ||
      (forceAllGeneralMax !== undefined &&
        stats.categoryCount <= forceAllGeneralMax);

    const next: JsonObject = { ...option };
    const xAxis = applyAxes(option.xAxis, tokens, forceAll);
    if (xAxis !== undefined) {
      next.xAxis = xAxis;
    }
    const yAxis = applyAxes(option.yAxis, tokens, forceAll, true);
    if (yAxis !== undefined) {
      next.yAxis = yAxis;
    }
    const gridDefaults = { containLabel: tokens.layout.containLabel };
    next.grid = Array.isArray(option.grid)
      ? option.grid.map((grid) => isJsonObject(grid) ? withDefaults(grid, gridDefaults) : grid)
      : withDefaults(ensureObject(option.grid), gridDefaults);
    return next;
  }
};
