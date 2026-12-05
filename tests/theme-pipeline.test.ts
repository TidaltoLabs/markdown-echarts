import { describe, expect, it } from "vitest";
import { EChartsFenceError, supportedEChartsSeriesTypes, type JsonValue } from "../src/protocol.js";
import type { JsonObject } from "../src/theme/json.js";
import {
  runPipeline,
  type ThemePipelineContext,
  type ThemePipelineStage
} from "../src/theme/pipeline.js";
import {
  applyThemePreset,
  assertInjectedKeysAllowed,
  presetStages
} from "../src/theme/preset.js";
import { resolveTheme } from "../src/theme/registry.js";
import type { PresetThemeDefinition, ThemeStats } from "../src/theme/schema.js";
import { deriveThemeStats } from "../src/theme/stats.js";
import { axisStyleStage } from "../src/theme/stages/axis-style.js";
import { chromeComponentsStage } from "../src/theme/stages/chrome-components.js";
import { globalMotionStage } from "../src/theme/stages/global-motion.js";
import { securitySanitizeStage } from "../src/theme/stages/security-sanitize.js";
import { seriesStylerStage } from "../src/theme/stages/series-styler.js";
import { legendPlacement, safeLegendTop } from "../src/theme/title-legend-layout.js";

/** 取出已解析的 preset 定义 */
function preset(name: string): PresetThemeDefinition {
  const resolved = resolveTheme(name);
  if (resolved.kind !== "definition" || resolved.definition.kind !== "preset") {
    throw new Error(`${name} 应为 preset 主题`);
  }
  return resolved.definition;
}

/** 构造阶段上下文 */
function contextFor(
  name: string,
  option: JsonObject
): ThemePipelineContext {
  return {
    definition: preset(name),
    stats: deriveThemeStats(option)
  };
}

/** 单系列柱图基线 */
function barOption(): JsonObject {
  return {
    xAxis: { type: "category", data: ["一月", "Feb"] },
    yAxis: { type: "value" },
    series: [{ type: "bar", data: [1, 2] }]
  };
}

describe("管线框架", () => {
  it("按 order 串行执行", () => {
    const order: string[] = [];
    const stages: ThemePipelineStage[] = [
      { name: "late", order: 900, apply: (option) => { order.push("late"); return option; } },
      { name: "early", order: 100, apply: (option) => { order.push("early"); return option; } }
    ];
    runPipeline(stages, { color: [] }, contextFor("aurora-glass", {}));
    expect(order).toEqual(["early", "late"]);
  });

  it("相同 order 保持传入顺序", () => {
    const order: string[] = [];
    const stages: ThemePipelineStage[] = [
      { name: "first", order: 100, apply: (option) => { order.push("first"); return option; } },
      { name: "second", order: 100, apply: (option) => { order.push("second"); return option; } }
    ];
    runPipeline(stages, {}, contextFor("aurora-glass", {}));
    expect(order).toEqual(["first", "second"]);
  });

  it("入口深拷贝，不修改入参", () => {
    const option = barOption();
    const snapshot = JSON.stringify(option);
    runPipeline(presetStages, option, contextFor("aurora-glass", option));
    expect(JSON.stringify(option)).toBe(snapshot);
  });

  it("阶段抛错时向上传播", () => {
    const stages: ThemePipelineStage[] = [
      {
        name: "boom",
        order: 100,
        apply: () => {
          throw new EChartsFenceError("UNSAFE_OPTION", "阶段失败");
        }
      }
    ];
    expect(() =>
      runPipeline(stages, {}, contextFor("aurora-glass", {}))
    ).toThrowError(EChartsFenceError);
  });

  it("空阶段列表返回深拷贝", () => {
    const option = barOption();
    const output = runPipeline([], option, contextFor("aurora-glass", option));
    expect(output).toEqual(option);
    expect(output).not.toBe(option);
  });

  it("接受 0.4.0 的统计对象并按原始配置补齐新字段", () => {
    const option = { ...barOption(), yAxis: [{ type: "value" }, { type: "value" }] };
    const definition = preset("aurora-glass");
    const stats: ThemeStats = {
      categoryCount: 2,
      hasBarSeries: true,
      hasPieOrRadar: false,
      hasTitle: false,
      hasYAxisName: false,
      isHorizontalBar: false,
      maxCategoryUnits: 2,
      maxXAxisNameUnits: 0,
      seriesCount: 1
    };
    const output = applyThemePreset(option, definition, stats);
    expect(output).toEqual(applyThemePreset(option, definition, deriveThemeStats(option)));
    expect(output.grid).toEqual({ containLabel: true });
    expect(output.tooltip).toMatchObject({ trigger: "axis" });
    expect(Object.hasOwn(stats, "hasCartesianAxes")).toBe(false);

    const partial = { ...stats, hasCartesianAxes: true, hasDualYAxis: false, hasRightYAxis: false };
    const seen: ThemeStats[] = [];
    const recordContext: ThemePipelineStage = {
      name: "record-context",
      order: 100,
      apply(current, context) {
        seen.push(context.stats);
        return current;
      }
    };
    runPipeline([recordContext], option, { definition, stats: partial });
    runPipeline([recordContext], option, { definition, stats: { ...stats, preferItemTooltip: true } });
    expect(seen).toEqual([
      { ...partial, preferItemTooltip: false },
      { ...deriveThemeStats(option), preferItemTooltip: true }
    ]);
  });
});

describe("stats 预分析", () => {
  it("派生系列与类目特征", () => {
    const stats = deriveThemeStats(barOption());
    expect(stats.seriesCount).toBe(1);
    expect(stats.hasBarSeries).toBe(true);
    expect(stats.hasPieOrRadar).toBe(false);
    expect(stats.hasTitle).toBe(false);
    expect(stats.hasYAxisName).toBe(false);
    expect(stats.isHorizontalBar).toBe(false);
    expect(stats.categoryCount).toBe(2);
  });

  it("字符宽单位：非 ASCII 计 1，ASCII 计 0.56", () => {
    expect(deriveThemeStats(barOption()).maxCategoryUnits).toBe(2);
    const asciiOnly = deriveThemeStats({
      xAxis: { type: "category", data: ["Feb", "Mar"] },
      series: [{ type: "bar", data: [1, 2] }]
    });
    expect(asciiOnly.maxCategoryUnits).toBeCloseTo(1.68, 5);
  });

  it("识别饼图与雷达图", () => {
    const stats = deriveThemeStats({
      series: [{ type: "pie", data: [{ name: "a", value: 1 }] }]
    });
    expect(stats.hasPieOrRadar).toBe(true);
    expect(stats.hasBarSeries).toBe(false);
  });

  it("识别横向柱图", () => {
    const stats = deriveThemeStats({
      xAxis: { type: "value" },
      yAxis: { type: "category", data: ["a", "b"] },
      series: [{ type: "bar", data: [1, 2] }]
    });
    expect(stats.isHorizontalBar).toBe(true);
    expect(stats.categoryCount).toBe(2);
  });

  it("dataset 场景按 source 行数减表头", () => {
    const stats = deriveThemeStats({
      dataset: { source: [["year", "sales"], [2023, 1], [2024, 2]] },
      series: [{ type: "line", data: [] }]
    });
    expect(stats.categoryCount).toBe(2);
  });

  it("dataset 无表头时取全部行数", () => {
    const stats = deriveThemeStats({
      dataset: { source: [[2023, 1], [2024, 2]] },
      series: [{ type: "line", data: [] }]
    });
    expect(stats.categoryCount).toBe(2);
  });

  it("标题与轴名", () => {
    const stats = deriveThemeStats({
      title: { text: "t" },
      yAxis: { type: "value", name: "销量" },
      xAxis: { type: "category", data: ["a"], name: "月份" },
      series: [{ type: "bar", data: [1] }]
    });
    expect(stats.hasTitle).toBe(true);
    expect(stats.hasYAxisName).toBe(true);
    expect(stats.maxXAxisNameUnits).toBe(2);
  });

  it("空 option 返回零值", () => {
    expect(deriveThemeStats({})).toEqual({
      categoryCount: 0,
      hasBarSeries: false,
      hasCartesianAxes: false,
      hasDualYAxis: false,
      hasPieOrRadar: false,
      hasRightYAxis: false,
      hasTitle: false,
      hasYAxisName: false,
      isHorizontalBar: false,
      maxCategoryUnits: 0,
      maxXAxisNameUnits: 0,
      preferItemTooltip: true,
      seriesCount: 0
    });
  });

  it("非对象系列项被忽略", () => {
    expect(deriveThemeStats({ series: ["bar", { type: "bar" }] }).seriesCount).toBe(1);
  });

  it.each(supportedEChartsSeriesTypes)("按坐标系和系列 %s 派生轴与提示框统计", (type) => {
    const hasCartesianAxes = ["bar", "line", "boxplot", "candlestick", "scatter", "heatmap", "pictorialBar"].includes(type);
    const option: JsonObject = { series: [{ type }] };
    if (hasCartesianAxes) {
      option.xAxis = {};
      option.yAxis = [{}, { position: "right" }];
    }
    expect(deriveThemeStats(option)).toMatchObject({
      hasCartesianAxes,
      hasDualYAxis: hasCartesianAxes,
      hasRightYAxis: hasCartesianAxes,
      preferItemTooltip: !["bar", "line", "boxplot", "candlestick"].includes(type)
    });
  });

  it.each([
    [{}, false, false],
    [{ position: "right" }, false, true],
    [[{}, {}], true, true],
    [[{}, { position: "left" }], true, false],
    [[{ position: "right" }, { position: "left" }], true, true]
  ] satisfies [JsonValue, boolean, boolean][])("根据 Y 轴 %j 判断多轴和右轴", (yAxis, dual, right) => {
    expect(deriveThemeStats({ yAxis })).toMatchObject({
      hasCartesianAxes: true, hasDualYAxis: dual, hasRightYAxis: right
    });
  });

  it("混合坐标系以实际使用直角坐标的系列判定提示框", () => {
    const option = {
      xAxis: {}, yAxis: {}, polar: {}, angleAxis: {}, radiusAxis: {},
      series: [{ type: "line", coordinateSystem: "polar" }, { type: "scatter" }]
    };
    expect(deriveThemeStats(option).preferItemTooltip).toBe(true);
    expect(deriveThemeStats({
      ...option,
      series: [...option.series, { type: "bar", coordinateSystem: "cartesian2d" }]
    }).preferItemTooltip).toBe(false);
    expect(deriveThemeStats({ polar: {}, series: option.series.slice(0, 1) }).hasCartesianAxes).toBe(false);
  });
});

describe("Stage 100 全局外观与动效", () => {
  it("注入调色板、底色、文本色与动效", () => {
    const option = barOption();
    const output = globalMotionStage.apply(option, contextFor("aurora-glass", option));
    expect(output.color).toEqual(
      preset("aurora-glass").tokens.colors.palette.map((s) => s.solid)
    );
    expect(output.backgroundColor).toBe("transparent");
    expect(output.textStyle).toEqual({
      color: "#0f172a",
      fontFamily: preset("aurora-glass").tokens.typography.fontFamily
    });
    expect(output.animation).toBe(true);
    expect(output.animationDuration).toBe(850);
    expect(output.animationDurationUpdate).toBe(450);
    expect(output.animationEasing).toBe("cubicOut");
    expect(output.darkMode).toBe(false);
  });

  it("尊重显式指定的 color 与 backgroundColor", () => {
    const option: JsonObject = { ...barOption(), color: ["#000"], backgroundColor: "#fff" };
    const output = globalMotionStage.apply(option, contextFor("aurora-glass", option));
    expect(output.color).toEqual(["#000"]);
    expect(output.backgroundColor).toBe("#fff");
  });

  it("暗色预设注入 darkMode", () => {
    const option = barOption();
    const output = globalMotionStage.apply(option, contextFor("midnight-glass", option));
    expect(output.darkMode).toBe(true);
  });
});

describe("Stage 200 系列视觉增强", () => {
  it("柱图注入最大宽度、圆角、渐变与阴影", () => {
    const option = barOption();
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    const series = output.series as JsonObject[];
    expect(series[0]?.barMaxWidth).toBe(36);
    const itemStyle = series[0]?.itemStyle as JsonObject;
    expect(itemStyle.borderRadius).toEqual([7, 7, 0, 0]);
    expect(itemStyle.color).toEqual({
      type: "linear",
      x: 0,
      y: 0,
      x2: 0,
      y2: 1,
      colorStops: [
        { offset: 0, color: "#60a5fa" },
        { offset: 1, color: "#3b82f6" }
      ]
    });
    expect(itemStyle.shadowBlur).toBe(10);
    expect(itemStyle.shadowColor).toBe("rgba(59, 130, 246, 0.28)");
    expect(itemStyle.shadowOffsetY).toBe(4);
  });

  it("editorial 柱图为纯色且无阴影", () => {
    const option = barOption();
    const output = seriesStylerStage.apply(option, contextFor("editorial", option));
    const itemStyle = (output.series as JsonObject[])[0]?.itemStyle as JsonObject;
    expect(itemStyle.color).toBe("#1e40af");
    expect(itemStyle.borderRadius).toEqual([4, 4, 0, 0]);
    expect(itemStyle.shadowBlur).toBeUndefined();
  });

  it("尊重显式 itemStyle.color", () => {
    const option: JsonObject = {
      ...barOption(),
      series: [{ type: "bar", data: [1], itemStyle: { color: "#123456" } }]
    };
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    const itemStyle = (output.series as JsonObject[])[0]?.itemStyle as JsonObject;
    expect(itemStyle.color).toBe("#123456");
  });

  it("按系列下标循环取色板槽位", () => {
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [
        { type: "bar", data: [1] },
        { type: "bar", data: [2] }
      ]
    };
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    const series = output.series as JsonObject[];
    expect((series[0]?.itemStyle as JsonObject).shadowColor).toBe(
      "rgba(59, 130, 246, 0.28)"
    );
    expect((series[1]?.itemStyle as JsonObject).shadowColor).toBe(
      "rgba(14, 165, 233, 0.26)"
    );
  });

  it("折线注入平滑、拐点、线宽、光晕与面积渐变", () => {
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [{ type: "line", data: [1] }]
    };
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    const series = (output.series as JsonObject[])[0] as JsonObject;
    expect(series.smooth).toBe(true);
    expect(series.symbol).toBe("circle");
    expect(series.symbolSize).toBe(7);
    const lineStyle = series.lineStyle as JsonObject;
    expect(lineStyle.width).toBe(3);
    expect(lineStyle.shadowBlur).toBe(10);
    const itemStyle = series.itemStyle as JsonObject;
    expect(itemStyle.color).toBe("#2563eb");
    expect(itemStyle.borderColor).toBe("#ffffff");
    const areaStyle = series.areaStyle as JsonObject;
    expect(areaStyle.color).toBeDefined();
  });

  it("多系列时不自动注入面积渐变", () => {
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [
        { type: "line", data: [1] },
        { type: "line", data: [2] },
        { type: "line", data: [3] }
      ]
    };
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    expect((output.series as JsonObject[])[0]?.areaStyle).toBeUndefined();
  });

  it("editorial 折线不注入面积渐变与光晕", () => {
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [{ type: "line", data: [1] }]
    };
    const output = seriesStylerStage.apply(option, contextFor("editorial", option));
    const series = (output.series as JsonObject[])[0] as JsonObject;
    expect(series.areaStyle).toBeUndefined();
    expect((series.lineStyle as JsonObject).shadowBlur).toBeUndefined();
  });

  it("显式 areaStyle 时注入渐变填充", () => {
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [{ type: "line", data: [1], areaStyle: { opacity: 0.5 } }]
    };
    const output = seriesStylerStage.apply(option, contextFor("editorial", option));
    const areaStyle = (output.series as JsonObject[])[0]?.areaStyle as JsonObject;
    expect(areaStyle.opacity).toBe(0.5);
    expect(areaStyle.color).toBeDefined();
  });

  it("饼图注入半径、间隙与描边", () => {
    const option: JsonObject = {
      series: [{ type: "pie", data: [{ name: "a", value: 1 }] }]
    };
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    const series = (output.series as JsonObject[])[0] as JsonObject;
    expect(series.radius).toEqual(["42%", "70%"]);
    expect(series.padAngle).toBe(2);
    const itemStyle = series.itemStyle as JsonObject;
    expect(itemStyle.borderColor).toBe("#ffffff");
    expect(itemStyle.borderWidth).toBe(2);
    expect(itemStyle.borderRadius).toBe(7);
    expect(itemStyle.shadowBlur).toBe(12);
  });

  it("雷达图注入区域透明度", () => {
    const option: JsonObject = {
      radar: { indicator: [{ name: "a" }] },
      series: [{ type: "radar", data: [{ value: [1] }] }]
    };
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    expect(
      ((output.series as JsonObject[])[0]?.areaStyle as JsonObject).opacity
    ).toBe(0.24);
  });

  it("缺省无样式增强的系列保持原样", () => {
    const option: JsonObject = {
      series: [{ type: "gauge", data: [60] }]
    };
    const output = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    expect(output.series).toEqual(option.series);
  });

  it("series 不是数组时原样返回", () => {
    const option: JsonObject = { series: "invalid" };
    expect(seriesStylerStage.apply(option, contextFor("aurora-glass", option))).toBe(option);
  });
});

describe("Stage 200 多系列标签", () => {
  it.each(["aurora-glass", "midnight-glass"])("%s 错开柱线标签并复用预设描边色", (name) => {
    const option = {
      ...barOption(),
      yAxis: [{ type: "value" }, { type: "value" }],
      series: [
        { type: "bar", data: [20], label: { show: true, position: "top" } },
        { type: "line", data: [20], yAxisIndex: 1, label: { show: true } }
      ]
    };
    const definition = preset(name);
    const themed = applyThemePreset(option, definition, deriveThemeStats(option));
    expect(themed.series).toMatchObject([
      {
        label: {
          show: true,
          position: "insideBottom",
          distance: 10,
          color: "#ffffff",
          fontWeight: 600,
          textShadowBlur: 3,
          textShadowColor: "rgba(15, 23, 42, 0.35)"
        },
        labelLayout: { hideOverlap: true }
      },
      {
        label: {
          show: true,
          position: "top",
          distance: 8,
          textBorderColor: definition.tokens.colors.surfaceStroke,
          textBorderWidth: 3
        },
        labelLayout: { hideOverlap: true }
      }
    ]);
    expect(themed.tooltip).toMatchObject({ trigger: "axis", renderMode: "richText" });
    expect(() => assertInjectedKeysAllowed(themed)).not.toThrow();
    expect(applyThemePreset(themed, definition, deriveThemeStats(themed))).toEqual(themed);
    expect(option.series[0]?.label).toEqual({ show: true, position: "top" });
  });

  it.each([{ show: true }, { show: true, position: "outside", color: "#334155" }])(
    "横向柱线图把柱形标签 %j 移到条形内部左侧",
    (barLabel) => {
      const option = {
        xAxis: { type: "value" },
        yAxis: { type: "category", data: ["一月"] },
        series: [
          { type: "bar", data: [7], label: barLabel },
          { type: "line", data: [8], label: { show: true } }
        ]
      };
      const themed = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
      expect(themed.series).toMatchObject([
        { label: { ...barLabel, position: "insideLeft" } }, { label: { position: "top" } }
      ]);
    }
  );

  it("保留显式标签位置、样式和 labelLayout", () => {
    const option = {
      ...barOption(),
      series: [
        { type: "bar", data: [3], label: { show: true, position: "insideTop" }, labelLayout: { hideOverlap: false } },
        { type: "line", data: [4], label: { show: true, position: "bottom", distance: 2, textBorderColor: "#123456" }, labelLayout: null },
        { type: "scatter", data: [[0, 4]], label: { show: true } },
        { type: "pictorialBar", data: [5], label: { show: true } }
      ]
    };
    const themed = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    const series = themed.series as JsonObject[];
    expect(series[0]?.label).toEqual(option.series[0]?.label);
    expect(series[0]?.labelLayout).toEqual({ hideOverlap: false });
    expect(series[1]?.label).toEqual({ ...option.series[1]?.label, textBorderWidth: 3 });
    expect(series[1]?.labelLayout).toBeNull();
    expect(series[2]?.labelLayout).toEqual({ hideOverlap: true });
    expect(series[3]?.labelLayout).toEqual({ hideOverlap: true });
  });

  it("只在实际使用直角坐标且参与多系列标签时补配置", () => {
    const bar = { type: "bar", data: [1], label: { show: true, position: "top" } };
    const single = { ...barOption(), series: [bar] };
    const independent = seriesStylerStage.apply(single, contextFor("aurora-glass", single));
    expect((independent.series as JsonObject[])[0]?.label).toEqual(bar.label);
    expect((independent.series as JsonObject[])[0]?.labelLayout).toBeUndefined();

    const option = {
      ...barOption(),
      series: [
        bar,
        { type: "line", label: { show: false } },
        { type: "line", coordinateSystem: "polar", label: { show: true } },
        { type: "pie", label: { show: true } },
        { type: "bar" },
        null
      ]
    };
    const themed = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    const series = themed.series as (JsonObject | null)[];
    expect(series[0]).toMatchObject({ label: bar.label, labelLayout: { hideOverlap: true } });
    expect(series.slice(1).every((item) => item?.labelLayout === undefined)).toBe(true);
    expect(series[1]?.label).toEqual({ show: false });
    expect(series[2]?.label).toEqual({ show: true });

    const lineOnly = { ...barOption(), series: [{ type: "line", label: { show: true } }, { type: "bar" }] };
    const labeledLine = (seriesStylerStage.apply(lineOnly, contextFor("aurora-glass", lineOnly)).series as JsonObject[])[0];
    expect(labeledLine).toMatchObject({ label: { show: true }, labelLayout: { hideOverlap: true } });
    expect(labeledLine?.label).toEqual({ show: true });
  });
});

describe("Stage 200 扩展系列样式", () => {
  it.each(["aurora-glass", "midnight-glass", "editorial"])("%s 为扩展系列补齐可安全注入的样式", (name) => {
    const option = {
      xAxis: {}, yAxis: {},
      series: [
        { type: "funnel", data: [5, 3] },
        { type: "treemap", data: [{ name: "目录", value: 4 }] },
        { type: "sunburst", data: [{ name: "模块", value: 3 }] },
        { type: "sankey", data: [{ name: "A" }, { name: "B" }], links: [{ source: "A", target: "B", value: 2 }] },
        { type: "scatter", data: [[1, 2], [3, 4]] }
      ]
    };
    const definition = preset(name);
    const { palette, surfaceStroke } = definition.tokens.colors;
    const themed = applyThemePreset(option, definition, deriveThemeStats(option));
    expect(themed.series).toMatchObject([
      { itemStyle: { borderColor: surfaceStroke, borderWidth: 1.5 } },
      { itemStyle: { borderColor: surfaceStroke, borderWidth: 1 } },
      { itemStyle: { borderColor: surfaceStroke, borderWidth: 1 } },
      { lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.35 } },
      { itemStyle: { color: palette[4 % palette.length]?.solid, borderColor: surfaceStroke, borderWidth: 1, opacity: 0.75 } }
    ]);
    expect(themed.tooltip).toMatchObject({ trigger: "item", renderMode: "richText" });
    expect(() => assertInjectedKeysAllowed(themed)).not.toThrow();
    expect(applyThemePreset(themed, definition, deriveThemeStats(themed))).toEqual(themed);
    expect(option.series.every((series) => !Object.hasOwn(series, "itemStyle") && !Object.hasOwn(series, "lineStyle"))).toBe(true);
  });

  it("保留系列、数据项、层级与连线的显式覆盖", () => {
    const option = {
      ...barOption(),
      series: [
        { type: "funnel", itemStyle: { borderColor: "#123456", borderWidth: 0 }, data: [{ value: 3, itemStyle: { color: "#abcdef" } }] },
        { type: "treemap", itemStyle: { borderWidth: 0, gapWidth: 2 }, levels: [{ itemStyle: { borderColor: "#abcdef" } }] },
        { type: "sunburst", itemStyle: { borderColor: "#123456" } },
        { type: "sankey", lineStyle: { color: "source", opacity: 0.7 }, links: [{ source: "A", target: "B", value: 1, lineStyle: { opacity: 0.9 } }] },
        { type: "scatter", itemStyle: { color: "#123456", opacity: 1, borderWidth: 0 }, label: { show: true } }
      ]
    };
    const themed = seriesStylerStage.apply(option, contextFor("aurora-glass", option));
    expect(themed.series).toMatchObject([
      option.series[0],
      { ...option.series[1], itemStyle: { borderWidth: 0, gapWidth: 2, borderColor: "#ffffff" } },
      { itemStyle: { borderColor: "#123456", borderWidth: 1 } },
      { ...option.series[3], lineStyle: { color: "source", opacity: 0.7, curveness: 0.5 } },
      { ...option.series[4], labelLayout: { hideOverlap: true }, itemStyle: { ...option.series[4]?.itemStyle, borderColor: "#ffffff" } }
    ]);
  });
});

describe("Stage 300 标题、图例与 tooltip", () => {
  it("标题仅在原配置已声明时注入", () => {
    const option = barOption();
    const withoutTitle = chromeComponentsStage.apply(
      option,
      contextFor("aurora-glass", option)
    );
    expect(withoutTitle.title).toBeUndefined();

    const withTitle: JsonObject = { ...barOption(), title: { text: "年度" } };
    const output = chromeComponentsStage.apply(
      withTitle,
      contextFor("aurora-glass", withTitle)
    );
    const title = output.title as JsonObject;
    expect(title.left).toBe("center");
    expect(title.top).toBe(4);
    expect(title.text).toBe("年度");
    expect((title.textStyle as JsonObject).color).toBe("#0f172a");
    expect((title.textStyle as JsonObject).fontWeight).toBe(600);
  });

  it("单系列无图例输入时不创建图例", () => {
    const option = barOption();
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    expect(output.legend).toBeUndefined();
  });

  it("多系列时创建图例并固定到底部", () => {
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [
        { type: "bar", data: [1] },
        { type: "bar", data: [2] }
      ]
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    const legend = output.legend as JsonObject;
    expect(legend.icon).toBe("roundRect");
    expect(legend.itemWidth).toBe(12);
    expect(legend.itemHeight).toBe(8);
    expect(legend.top).toBe("auto");
    expect(legend.bottom).toBe(8);
    expect((legend.textStyle as JsonObject).color).toBe("#475569");
  });

  it("饼图时创建图例", () => {
    const option: JsonObject = {
      series: [{ type: "pie", data: [{ name: "a", value: 1 }] }]
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    expect(output.legend).toBeDefined();
  });

  it("显式 show: false 时不注入图例样式", () => {
    const option: JsonObject = {
      ...barOption(),
      legend: { show: false }
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    expect(output.legend).toEqual({ show: false });
  });

  it("显式顶部图例时设 bottom 为 auto", () => {
    const option: JsonObject = {
      ...barOption(),
      legend: { top: 10 }
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    expect((output.legend as JsonObject).bottom).toBe("auto");
  });

  it("显式 bottom 时不做位置归一化", () => {
    const option: JsonObject = {
      ...barOption(),
      legend: { bottom: 20 }
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    const legend = output.legend as JsonObject;
    expect(legend.bottom).toBe(20);
    expect(legend.top).toBeUndefined();
  });

  it.each([6, "6px", "top", "2%"])("把过低的顶部图例位置 %s 钳制到标题安全线", (top) => {
    const option = { ...barOption(), title: { text: "年度" }, legend: { top } };
    const definition = preset("aurora-glass");
    const themed = applyThemePreset(option, definition, deriveThemeStats(option));
    expect(themed.legend).toMatchObject({
      top: 4 + Math.ceil(definition.tokens.typography.titleSize * 1.4) + 8,
      bottom: "auto"
    });
    expect(applyThemePreset(themed, definition, deriveThemeStats(themed))).toEqual(themed);
    expect(option.legend.top).toBe(top);
  });

  it("用生效的标题位置、字号和副标题计算图例下限", () => {
    const option = {
      ...barOption(),
      title: { text: "年度", subtext: "地区", top: "12.5px", textStyle: { fontSize: 18 } },
      legend: { top: "2%", bottom: "auto" }
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    expect(output.legend).toMatchObject({ top: 64.5, bottom: "auto" });
    expect(safeLegendTop({ top: "center" }, 14)).toBe(32);
    expect(safeLegendTop({ top: -10, subtext: "", textStyle: { fontSize: 14 } }, 18)).toBe(28);
    expect(safeLegendTop({ top: `${"9".repeat(330)}px` }, 14)).toBe(32);
    expect(safeLegendTop({ top: 1e308, textStyle: { fontSize: 1e308 } }, 14)).toBe(0);
  });

  it.each([
    { bottom: 8 }, { top: 6, bottom: 8 }, { top: "85%" }, { top: "75%" },
    { top: "bottom" }, { y: "bottom" }, { show: false, top: 6 },
    { top: "auto", bottom: "auto" }, { bottom: "auto" },
    { top: "10%" }, { top: "55px" }, { top: 55 }
  ] satisfies JsonObject[])("保留底部、隐藏或已有安全位置的图例 %j", (legend) => {
    const option = { ...barOption(), title: { text: "年度" }, legend };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    expect(output.legend).toMatchObject(legend);
    expect((output.legend as JsonObject).top).toBe(legend.top);
  });

  it("按各组件的可见性处理多个标题和图例", () => {
    const option = {
      ...barOption(),
      title: [null, { show: false, top: 400 }, { text: "年度", top: 8, textStyle: { fontSize: 20 } }],
      legend: [null, { top: 6 }, { show: false, top: 6 }, { bottom: 12 }]
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    expect(output.title).toMatchObject(option.title);
    expect(output.legend).toMatchObject([null, { top: 44 }, { show: false, top: 6 }, { bottom: 12 }]);
    expect(legendPlacement({ show: false, top: 6 })).toBeUndefined();
  });

  it("tooltip trigger 按图表类型判定", () => {
    const axisOption = barOption();
    expect(
      (chromeComponentsStage.apply(axisOption, contextFor("aurora-glass", axisOption))
        .tooltip as JsonObject).trigger
    ).toBe("axis");

    const pieOption: JsonObject = {
      series: [{ type: "pie", data: [{ name: "a", value: 1 }] }]
    };
    expect(
      (chromeComponentsStage.apply(pieOption, contextFor("aurora-glass", pieOption))
        .tooltip as JsonObject).trigger
    ).toBe("item");
  });

  it("tooltip 注入外观并尊重显式值", () => {
    const option: JsonObject = {
      ...barOption(),
      tooltip: { backgroundColor: "#000", trigger: "item" }
    };
    const output = chromeComponentsStage.apply(option, contextFor("aurora-glass", option));
    const tooltip = output.tooltip as JsonObject;
    expect(tooltip.backgroundColor).toBe("#000");
    expect(tooltip.trigger).toBe("item");
    expect(tooltip.borderWidth).toBe(1);
    expect((tooltip.textStyle as JsonObject).color).toBe("#0f172a");
  });
});

describe("Stage 400a 轴通用样式", () => {
  it("数值轴隐藏主轴线并显示虚线分割线", () => {
    const option = barOption();
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    const yAxis = output.yAxis as JsonObject;
    expect((yAxis.axisLine as JsonObject).show).toBe(false);
    expect((yAxis.splitLine as JsonObject).show).toBe(true);
    expect(((yAxis.splitLine as JsonObject).lineStyle as JsonObject).type).toBe("dashed");
    expect((yAxis.nameTextStyle as JsonObject).align).toBe("left");
    expect((yAxis.axisTick as JsonObject).show).toBe(false);
  });

  it("类目轴显示主轴线并隐藏分割线", () => {
    const option = barOption();
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    const xAxis = output.xAxis as JsonObject;
    expect((xAxis.axisLine as JsonObject).show).toBe(true);
    expect((xAxis.splitLine as JsonObject).show).toBe(false);
    expect((xAxis.axisLabel as JsonObject).color).toBe("#64748b");
    expect((xAxis.nameTextStyle as JsonObject).padding).toEqual([0, 0, 0, 4]);
  });

  it("类目数不超过阈值时全量显示", () => {
    const option = barOption();
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    const axisLabel = (output.xAxis as JsonObject).axisLabel as JsonObject;
    expect(axisLabel.interval).toBe(0);
    expect(axisLabel.hideOverlap).toBe(false);
  });

  it("类目数超过阈值时不强制全量显示", () => {
    const data = Array.from({ length: 60 }, (_, index) => `c${index}`);
    const option: JsonObject = {
      xAxis: { type: "category", data },
      yAxis: { type: "value" },
      series: [{ type: "bar", data: data.map(() => 1) }]
    };
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    expect(((output.xAxis as JsonObject).axisLabel as JsonObject).interval).toBeUndefined();
  });

  it("尊重手写的 interval", () => {
    const option: JsonObject = {
      ...barOption(),
      xAxis: { type: "category", data: ["a", "b"], axisLabel: { interval: 1 } }
    };
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    expect(((output.xAxis as JsonObject).axisLabel as JsonObject).interval).toBe(1);
  });

  it("饼图与雷达图时跳过", () => {
    const option: JsonObject = {
      series: [{ type: "pie", data: [{ name: "a", value: 1 }] }]
    };
    expect(axisStyleStage.apply(option, contextFor("aurora-glass", option))).toBe(option);
  });

  it("注入 grid.containLabel", () => {
    const option = barOption();
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    expect((output.grid as JsonObject).containLabel).toBe(true);
  });

  it("保持轴的数组形态", () => {
    const option: JsonObject = {
      xAxis: [{ type: "category", data: ["a"] }],
      yAxis: [{ type: "value" }],
      series: [{ type: "bar", data: [1] }]
    };
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    expect(Array.isArray(output.xAxis)).toBe(true);
    expect(((output.xAxis as JsonObject[])[0]?.axisLine as JsonObject).show).toBe(true);
  });

  it("缺少轴配置时跳过", () => {
    const option: JsonObject = { series: [{ type: "bar", data: [1] }] };
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    expect(output.xAxis).toBeUndefined();
    expect(output.grid).toBeUndefined();
  });

  it.each(["funnel", "gauge", "sankey", "treemap", "sunburst", "graph", "tree", "chord"])(
    "%s 在完整预设管线中保留非笛卡尔网格行为和数据项提示",
    (type) => {
      const option = { series: [{ type, data: [1] }] };
      const definition = preset("aurora-glass");
      const output = applyThemePreset(option, definition, deriveThemeStats(option));
      expect(output.grid).toBeUndefined();
      expect(output.tooltip).toMatchObject({ trigger: "item", renderMode: "richText" });
      const explicitGrid = { ...option, grid: { top: 80 } };
      expect(applyThemePreset(explicitGrid, definition, deriveThemeStats(explicitGrid)).grid).toEqual(explicitGrid.grid);
    }
  );

  it("右轴默认向内对齐并尊重显式位置和样式", () => {
    const definition = preset("aurora-glass");
    const implicit = { ...barOption(), yAxis: [{}, { name: "利润率" }] };
    const explicit = {
      ...barOption(),
      yAxis: [{ position: "right", nameTextStyle: { align: "center" } }, { position: "left" }]
    };
    expect(applyThemePreset(implicit, definition, deriveThemeStats(implicit)).yAxis).toMatchObject([
      { nameTextStyle: { align: "left" } },
      { nameTextStyle: { align: "right", padding: [0, 0, 6, 0] } }
    ]);
    expect(applyThemePreset(explicit, definition, deriveThemeStats(explicit)).yAxis).toMatchObject([
      { nameTextStyle: { align: "center" } },
      { nameTextStyle: { align: "left" } }
    ]);
    const singleRight = { ...barOption(), yAxis: { position: "right" } };
    expect(applyThemePreset(singleRight, definition, deriveThemeStats(singleRight)).yAxis)
      .toMatchObject({ nameTextStyle: { align: "right" } });
  });

  it("多网格保留各网格的显式设置", () => {
    const option = { ...barOption(), grid: [{ left: 30 }, { containLabel: false }, null] };
    const output = axisStyleStage.apply(option, contextFor("aurora-glass", option));
    expect(output.grid).toEqual([{ left: 30, containLabel: true }, { containLabel: false }, null]);
  });
});

describe("Stage 900 安全净化", () => {
  it("强制 richText 并注入主题受控样式", () => {
    const option: JsonObject = {
      ...barOption(),
      tooltip: { renderMode: "html", extraCssText: "color: red" }
    };
    const output = securitySanitizeStage.apply(option, contextFor("aurora-glass", option));
    const tooltip = output.tooltip as JsonObject;
    expect(tooltip.renderMode).toBe("richText");
    expect(tooltip.extraCssText).toBe(
      preset("aurora-glass").tokens.tooltip.extraCssText
    );
  });

  it("主题无 extraCssText 时剥离用户值", () => {
    const definition = preset("aurora-glass");
    const stripped: PresetThemeDefinition = {
      ...definition,
      tokens: {
        ...definition.tokens,
        tooltip: { ...definition.tokens.tooltip, extraCssText: undefined }
      }
    };
    const option: JsonObject = {
      tooltip: { extraCssText: "color: red" }
    };
    const output = securitySanitizeStage.apply(option, {
      definition: stripped,
      stats: deriveThemeStats(option)
    });
    expect((output.tooltip as JsonObject).extraCssText).toBeUndefined();
  });

  it("过滤危险 formatter，保留安全模板", () => {
    const dangerous = securitySanitizeStage.apply(
      { tooltip: { formatter: "{b}<script>" } },
      contextFor("aurora-glass", {})
    );
    expect((dangerous.tooltip as JsonObject).formatter).toBeUndefined();

    const eventHandler = securitySanitizeStage.apply(
      { tooltip: { formatter: "{b} onclick=alert(1)" } },
      contextFor("aurora-glass", {})
    );
    expect((eventHandler.tooltip as JsonObject).formatter).toBeUndefined();

    const safe = securitySanitizeStage.apply(
      { tooltip: { formatter: "{b}: {c}" } },
      contextFor("aurora-glass", {})
    );
    expect((safe.tooltip as JsonObject).formatter).toBe("{b}: {c}");
  });

  it("非字符串 formatter 保持原样", () => {
    const output = securitySanitizeStage.apply(
      { tooltip: { formatter: 42 } },
      contextFor("aurora-glass", {})
    );
    expect((output.tooltip as JsonObject).formatter).toBe(42);
  });
});

describe("preset 变换入口", () => {
  it("不修改入参", () => {
    const option = barOption();
    const snapshot = JSON.stringify(option);
    applyThemePreset(option, preset("aurora-glass"), deriveThemeStats(option));
    expect(JSON.stringify(option)).toBe(snapshot);
  });

  it("重复应用结果一致", () => {
    const option = barOption();
    const definition = preset("aurora-glass");
    const first = applyThemePreset(option, definition, deriveThemeStats(option));
    const second = applyThemePreset(first, definition, deriveThemeStats(first));
    expect(second).toEqual(first);
  });

  it("输出顶层键全部在白名单内", () => {
    const option = barOption();
    const output = applyThemePreset(
      option,
      preset("aurora-glass"),
      deriveThemeStats(option)
    );
    expect(() => assertInjectedKeysAllowed(output)).not.toThrow();
  });

  it("注入白名单外的顶层键时抛错", () => {
    expect(() =>
      assertInjectedKeysAllowed({ gauge: {} } as JsonObject)
    ).toThrowError(EChartsFenceError);
  });

  it("安全覆写优先于显式值", () => {
    const option: JsonObject = {
      ...barOption(),
      tooltip: { renderMode: "html", extraCssText: "color: red" }
    };
    const output = applyThemePreset(
      option,
      preset("aurora-glass"),
      deriveThemeStats(option)
    );
    expect((output.tooltip as JsonObject).renderMode).toBe("richText");
  });

  it("三套预设都能产出可渲染 option", () => {
    for (const name of ["aurora-glass", "midnight-glass", "editorial"]) {
      const option = barOption();
      const output = applyThemePreset(
        option,
        preset(name),
        deriveThemeStats(option)
      );
      expect(output.color).toBeDefined();
      expect(Array.isArray(output.series)).toBe(true);
    }
  });

  it("管线阶段顺序为 100/200/300/400/900", () => {
    expect(presetStages.map((stage) => stage.order)).toEqual([
      100, 200, 300, 400, 900
    ]);
  });
});

/** 保留 JsonValue 引用，避免未使用告警 */
export type PipelineJsonValue = JsonValue;
