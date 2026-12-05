import { assertThemeStats } from "../theme/assert-stats.js";
import type { JsonObject } from "../theme/json.js";
import type { ThemeDefinition, ThemeStats } from "../theme/schema.js";
import { applyChartLayout, type PlotLayout } from "../layout/chart-layout.js";
import { styleChartOption } from "../layout/interactive-option.js";
import type { EChartsOutputMode } from "./types.js";

const maxMotionTimeMs = 5_000;
const timingKeys = [
  "animationDelay",
  "animationDelayUpdate",
  "animationDuration",
  "animationDurationUpdate"
] as const;

const disabledMotion = {
  animation: false,
  animationDelay: 0,
  animationDelayUpdate: 0,
  animationDuration: 0,
  animationDurationUpdate: 0
};

/**
 * 将交互时长约束在动效 Token 的时间预算内。
 * @param option 已完成安全归一化的全局或系列选项
 * @returns 保留缺省字段并限制显式时长的新对象
 */
function boundMotionTiming(option: JsonObject): JsonObject {
  const bounded = { ...option };
  for (const key of timingKeys) {
    const value = option[key];
    if (value !== undefined) {
      bounded[key] = typeof value === "number"
        ? Math.max(0, Math.min(maxMotionTimeMs, value))
        : 0;
    }
  }
  return bounded;
}

/**
 * 将主题注册表的解析结果与宿主选定的输出模式合成引擎选项。
 * @param rawOption 已经过语义校验的围栏选项，包含非空的系列对象数组
 * @param theme 具体主题定义，语义名由引擎处理
 * @param outputMode 宿主选定的输出模式
 * @param stats 已派生的图表统计
 * @param layout 宿主显式启用的布局档位与宽度
 * @returns 新的渲染选项，保留显式底色并按模式控制动效
 * @throws TypeError 统计对象不符合 ThemeStats 契约
 * @throws EChartsFenceError 预设的管线输出不通过安全校验时抛出
 */
export function prepareChartRenderOptions(
  rawOption: JsonObject,
  theme: ThemeDefinition | undefined,
  outputMode: EChartsOutputMode,
  stats: ThemeStats,
  layout?: PlotLayout
): Record<string, unknown> {
  assertThemeStats(stats);
  const themedOption = styleChartOption(rawOption, theme, stats, layout);
  const exportBg = theme?.tokens.colors?.exportBg;
  const option = outputMode !== "interactive" &&
    exportBg !== undefined &&
    !Object.hasOwn(rawOption, "backgroundColor")
    ? { ...themedOption, backgroundColor: exportBg }
    : themedOption;

  // 关闭动效时同样覆写系列，防止系列显式开关让静态输出停在中间帧。
  const series = option.series as JsonObject[];
  const adjusted = outputMode === "interactive" && theme?.kind === "preset" && option.animation === true
    ? { ...boundMotionTiming(option), series: series.map(boundMotionTiming) }
    : { ...option, ...disabledMotion, series: series.map((item) => ({ ...item, ...disabledMotion })) };
  return layout ? applyChartLayout(adjusted, rawOption, stats, layout) : adjusted;
}
