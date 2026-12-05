import {
  applyChartLayout,
  applyThemePreset,
  computeExpandedChartDimensions,
  deriveThemeStats,
  runPipeline,
  type PresetThemeDefinition,
  type ThemeStats
} from "../../src/index.js";
import { prepareChartRenderOptions } from "../../src/browser.js";

declare const definition: PresetThemeDefinition;
const option = { series: [{ type: "bar", data: [1, 2] }] };
const layout = { mode: "card", width: 540 } as const;
const complete: ThemeStats = deriveThemeStats(option);
const { hasCartesianAxes, hasDualYAxis, hasRightYAxis, preferItemTooltip, ...legacy } = complete;
const required: Required<Pick<ThemeStats,
  "hasCartesianAxes" | "hasDualYAxis" | "hasRightYAxis" | "preferItemTooltip"
>> = complete;

applyThemePreset(option, definition, complete);
runPipeline([], option, { definition, stats: complete });
applyChartLayout(option, option, complete, layout);
computeExpandedChartDimensions(complete);
prepareChartRenderOptions(option, definition, "inline-svg", complete);

// @ts-expect-error 旧统计缺少四个必填字段。
applyThemePreset(option, definition, legacy);
// @ts-expect-error 旧统计缺少四个必填字段。
runPipeline([], option, { definition, stats: legacy });
// @ts-expect-error 旧统计缺少四个必填字段。
applyChartLayout(option, option, legacy, layout);
// @ts-expect-error 旧统计缺少四个必填字段。
computeExpandedChartDimensions(legacy);
// @ts-expect-error 旧统计缺少四个必填字段。
prepareChartRenderOptions(option, definition, "inline-svg", legacy);

// @ts-expect-error 派生坐标系字段为只读。
required.hasCartesianAxes = hasCartesianAxes;
// @ts-expect-error 派生双轴字段为只读。
required.hasDualYAxis = hasDualYAxis;
// @ts-expect-error 派生右轴字段为只读。
required.hasRightYAxis = hasRightYAxis;
// @ts-expect-error 派生提示框字段为只读。
required.preferItemTooltip = preferItemTooltip;
