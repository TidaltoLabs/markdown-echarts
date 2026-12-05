import { cloneJsonValue, type JsonObject } from "./json.js";
import type { PresetThemeDefinition, ThemeStats } from "./schema.js";
import { deriveThemeStats } from "./stats.js";

/** 管线上下文：主题定义与预分析统计 */
export interface ThemePipelineContext {
  /** 主题定义 */
  definition: PresetThemeDefinition;
  /** 从 option 派生的预分析统计 */
  stats: ThemeStats;
}

/** 可插拔管线阶段：纯函数，按 order 串行执行 */
export interface ThemePipelineStage {
  /** 阶段名，用于错误消息与测试定位 */
  name: string;
  /** 执行顺序，数值越小越早执行 */
  order: number;
  /**
   * 基于当前 option 返回新 option。
   * 不得修改入参。
   *
   * @param option 当前 option
   * @param context 管线上下文
   * @returns 变换后的新 option
   */
  apply(option: JsonObject, context: ThemePipelineContext): JsonObject;
}

/** 兼容旧调用方，按原始 option 补齐缺省统计并保留已有字段。 */
function completeContext(option: JsonObject, context: ThemePipelineContext): ThemePipelineContext {
  const { stats } = context;
  const { hasCartesianAxes, hasDualYAxis, hasRightYAxis, preferItemTooltip } = stats;
  if ([hasCartesianAxes, hasDualYAxis, hasRightYAxis, preferItemTooltip].every((value) => typeof value === "boolean")) {
    return context;
  }
  const defaults = deriveThemeStats(option);
  return {
    ...context,
    stats: {
      ...stats,
      hasCartesianAxes: hasCartesianAxes ?? defaults.hasCartesianAxes,
      hasDualYAxis: hasDualYAxis ?? defaults.hasDualYAxis,
      hasRightYAxis: hasRightYAxis ?? defaults.hasRightYAxis,
      preferItemTooltip: preferItemTooltip ?? defaults.preferItemTooltip
    }
  };
}

/**
 * 按 order 串行执行管线阶段。
 * 入口深拷贝一次，保证调用方的 option 不被修改。
 *
 * @param stages 阶段列表
 * @param option 已通过安全校验的 option
 * @param context 管线上下文
 * @returns 变换后的新 option
 */
export function runPipeline(
  stages: readonly ThemePipelineStage[],
  option: JsonObject,
  context: ThemePipelineContext
): JsonObject {
  const ordered = [...stages].sort((a, b) => a.order - b.order);
  const completed = completeContext(option, context);
  let current = cloneJsonValue(option) as JsonObject;
  for (const stage of ordered) {
    current = stage.apply(current, completed);
  }
  return current;
}
