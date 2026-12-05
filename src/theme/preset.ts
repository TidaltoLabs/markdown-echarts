import { EChartsFenceError } from "../protocol.js";
import { allowedTopLevelOptionKeys } from "../security-policy.js";
import type { JsonObject } from "./json.js";
import { runPipeline, type ThemePipelineStage } from "./pipeline.js";
import type { PresetThemeDefinition, ThemeStats } from "./schema.js";
import { axisStyleStage } from "./stages/axis-style.js";
import { chromeComponentsStage } from "./stages/chrome-components.js";
import { globalMotionStage } from "./stages/global-motion.js";
import { securitySanitizeStage } from "./stages/security-sanitize.js";
import { seriesStylerStage } from "./stages/series-styler.js";

/** preset 管线的内置阶段，按 order 串行执行 */
export const presetStages: readonly ThemePipelineStage[] = [
  globalMotionStage,
  seriesStylerStage,
  chromeComponentsStage,
  axisStyleStage,
  securitySanitizeStage
];

/**
 * 断言管线输出的顶层键全部在 option 白名单内。
 *
 * @param option 管线输出
 * @throws EChartsFenceError 出现白名单外的顶层键时抛出
 */
export function assertInjectedKeysAllowed(option: JsonObject): void {
  for (const key of Object.keys(option)) {
    if (!allowedTopLevelOptionKeys.has(key)) {
      throw new EChartsFenceError(
        "UNSAFE_OPTION",
        `主题管线注入了不允许的顶层键 ${key}`
      );
    }
  }
}

/**
 * 对已通过安全校验的 option 应用 preset 主题。
 * 纯函数：不修改入参，重复应用结果一致。
 *
 * @param option 已通过安全与语义校验的 option
 * @param definition preset 主题定义
 * @param stats 从 option 派生的预分析统计
 * @returns 变换后的新 option
 * @throws TypeError 统计对象不符合 ThemeStats 契约
 * @throws EChartsFenceError 管线注入白名单外的键或主题样式不安全时抛出
 */
export function applyThemePreset(
  option: JsonObject,
  definition: PresetThemeDefinition,
  stats: ThemeStats
): JsonObject {
  const output = runPipeline(presetStages, option, {
    definition,
    stats
  });
  assertInjectedKeysAllowed(output);
  return output;
}
