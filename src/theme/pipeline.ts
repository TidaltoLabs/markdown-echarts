import { assertThemeStats } from "./assert-stats.js";
import { cloneJsonValue, type JsonObject } from "./json.js";
import type { PresetThemeDefinition, ThemeStats } from "./schema.js";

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

/**
 * 按 order 串行执行管线阶段。
 * 入口深拷贝一次，保证调用方的 option 不被修改。
 *
 * @param stages 阶段列表
 * @param option 已通过安全校验的 option
 * @param context 管线上下文
 * @returns 变换后的新 option
 * @throws TypeError 管线上下文缺少完整的派生统计
 */
export function runPipeline(
  stages: readonly ThemePipelineStage[],
  option: JsonObject,
  context: ThemePipelineContext
): JsonObject {
  assertThemeStats(context.stats);
  const ordered = [...stages].sort((a, b) => a.order - b.order);
  let current = cloneJsonValue(option) as JsonObject;
  for (const stage of ordered) {
    current = stage.apply(current, context);
  }
  return current;
}
