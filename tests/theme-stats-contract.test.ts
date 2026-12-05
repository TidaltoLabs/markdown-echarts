import { describe, expect, it, vi } from "vitest";
import * as browser from "../src/browser.js";
import {
  applyChartLayout,
  applyThemePreset,
  computeExpandedChartDimensions,
  deriveThemeStats,
  resolveTheme,
  runPipeline,
  type JsonObject,
  type PlotLayout,
  type ThemeStats
} from "../src/index.js";

const option: JsonObject = {
  xAxis: { type: "category", data: ["第一季", "第二季"] },
  yAxis: [{ type: "value" }, { type: "value", name: "利润率" }],
  series: [
    { type: "bar", data: [12, 14] },
    { type: "line", yAxisIndex: 1, data: [3, 4] }
  ]
};
const layout: PlotLayout = { mode: "card", width: 540 };
const theme = resolveTheme("aurora-glass");
if (theme.kind !== "definition" || theme.definition.kind !== "preset") {
  throw new Error("测试需要 aurora-glass 预设");
}
const definition = theme.definition;
const complete = deriveThemeStats(option);
const { hasCartesianAxes, hasDualYAxis, hasRightYAxis, preferItemTooltip, ...legacy } = complete;

const entries: [string, (stats: ThemeStats) => unknown][] = [
  ["runPipeline", (stats) => runPipeline([], option, { definition, stats })],
  ["applyThemePreset", (stats) => applyThemePreset(option, definition, stats)],
  ["applyChartLayout", (stats) => applyChartLayout(option, option, stats, layout)],
  ["computeExpandedChartDimensions", (stats) => computeExpandedChartDimensions(stats)],
  ["browser.applyThemePreset", (stats) => browser.applyThemePreset(option, definition, stats)],
  ["browser.applyChartLayout", (stats) => browser.applyChartLayout(option, option, stats, layout)],
  ["browser.prepareChartRenderOptions", (stats) =>
    browser.prepareChartRenderOptions(option, undefined, "inline-svg", stats)]
];

describe("ThemeStats 严格契约", () => {
  it.each(entries)("%s 接受完整统计并拒绝旧形状", (_name, invoke) => {
    expect(invoke(complete)).toBeDefined();
    expect(() => invoke(legacy as ThemeStats)).toThrow(expect.objectContaining({
      name: "TypeError",
      message: expect.stringMatching(
        /stats\.hasCartesianAxes.*stats\.hasDualYAxis.*stats\.hasRightYAxis.*stats\.preferItemTooltip.*deriveThemeStats\(option\)/
      )
    }));
  });

  it.each(["hasCartesianAxes", "hasDualYAxis", "hasRightYAxis", "preferItemTooltip"])(
    "拒绝 %s 的错误布尔值",
    (field) => {
      const invalid = { ...complete, [field]: "false" } as ThemeStats;
      expect(() => applyThemePreset(option, definition, invalid)).toThrow(`stats.${field}`);
    }
  );

  it("在轴布局提前返回之前拒绝缺少统计的 JavaScript 调用", () => {
    expect(() => Reflect.apply(applyChartLayout, undefined, [{}, {}, undefined, layout]))
      .toThrow(expect.objectContaining({ name: "TypeError", message: expect.stringContaining("无效字段 stats") }));
  });

  it("报告原有统计字段中的非有限数，并且不会执行阶段", () => {
    const apply = vi.fn();
    const stats = { ...complete, seriesCount: Infinity };
    expect(() => runPipeline([{ name: "observe", order: 1, apply }], option, { definition, stats }))
      .toThrow("stats.seriesCount");
    expect(apply).not.toHaveBeenCalled();
  });
});
