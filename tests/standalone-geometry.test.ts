import { describe, expect, it } from "vitest";
import {
  DEFAULT_STANDALONE_ECHARTS_HEIGHT,
  DEFAULT_STANDALONE_ECHARTS_PADDING,
  DEFAULT_STANDALONE_ECHARTS_SCALE,
  DEFAULT_STANDALONE_ECHARTS_WIDTH,
  deriveThemeStats,
  describeEChartsThemes,
  planStandaloneEChartsGeometry
} from "../src/index.js";

const simpleStats = deriveThemeStats({
  xAxis: { type: "category", data: ["一月", "二月", "三月"] },
  yAxis: { type: "value" },
  series: [{ type: "bar", data: [10, 20, 30] }]
});

const denseStats = deriveThemeStats({
  title: { text: "密集类目统计" },
  xAxis: {
    type: "category",
    data: Array.from({ length: 20 }, (_, i) => `长类目名称_${i + 1}`)
  },
  yAxis: { type: "value" },
  series: [{ type: "bar", data: Array.from({ length: 20 }, (_, i) => i + 1) }]
});

describe("独立图表几何规划与主题元数据", () => {
  it("无参数时走默认展开维度、padding=16 与 scale=2", () => {
    const plan = planStandaloneEChartsGeometry(simpleStats);
    expect(plan.expanded).toBe(true);
    expect(plan.padding).toBe(DEFAULT_STANDALONE_ECHARTS_PADDING);
    expect(plan.scale).toBe(DEFAULT_STANDALONE_ECHARTS_SCALE);
    expect(plan.canvasWidth).toBe(plan.logicalWidth + 32);
    expect(plan.canvasHeight).toBe(plan.logicalHeight + 32);
    expect(plan.outputWidth).toBe(plan.canvasWidth * 2);
    expect(plan.outputHeight).toBe(plan.canvasHeight * 2);
  });

  it("关闭 autoExpand 时回落到标准 16:9 尺寸并尊重仅传 width 或 height", () => {
    const plan = planStandaloneEChartsGeometry(denseStats, { autoExpand: false, padding: 0, scale: 1 });
    expect(plan.expanded).toBe(false);
    expect(plan.logicalWidth).toBe(DEFAULT_STANDALONE_ECHARTS_WIDTH);
    expect(plan.logicalHeight).toBe(DEFAULT_STANDALONE_ECHARTS_HEIGHT);
    expect(plan.outputWidth).toBe(1200);
    expect(plan.outputHeight).toBe(675);

    const wOnly = planStandaloneEChartsGeometry(denseStats, { width: 800, autoExpand: false, padding: 0, scale: 1 });
    expect(wOnly.logicalWidth).toBe(800);
    expect(wOnly.logicalHeight).toBe(450);

    const hOnly = planStandaloneEChartsGeometry(denseStats, { height: 450, autoExpand: false, padding: 0, scale: 1 });
    expect(hOnly.logicalWidth).toBe(800);
    expect(hOnly.logicalHeight).toBe(450);

    const hExpanded = planStandaloneEChartsGeometry(denseStats, { height: 400, autoExpand: true, padding: 0, scale: 1 });
    expect(hExpanded.expanded).toBe(true);
    expect(hExpanded.logicalHeight).toBe(400);
    expect(hExpanded.logicalWidth).toBeGreaterThanOrEqual(711);
  });

  it("仅指定 width 时按密度自动扩高；同时指定 width 与 height 时严格尊重显式尺寸", () => {
    const autoH = planStandaloneEChartsGeometry(denseStats, { width: 960 });
    expect(autoH.logicalWidth).toBe(960);
    expect(autoH.logicalHeight).toBeGreaterThan(540);
    expect(autoH.expanded).toBe(true);

    const fixed = planStandaloneEChartsGeometry(denseStats, { width: 800, height: 500, scale: 3, padding: 20 });
    expect(fixed.expanded).toBe(false);
    expect(fixed.logicalWidth).toBe(800);
    expect(fixed.logicalHeight).toBe(500);
    expect(fixed.canvasWidth).toBe(840);
    expect(fixed.canvasHeight).toBe(540);
    expect(fixed.outputWidth).toBe(2520);
    expect(fixed.outputHeight).toBe(1620);
  });

  it("支持传入 outputWidth / outputHeight 自动反推倍率与比例", () => {
    const byOutW = planStandaloneEChartsGeometry(simpleStats, {
      width: 1000,
      height: 500,
      padding: 0,
      outputWidth: 3000
    });
    expect(byOutW.scale).toBe(3);
    expect(byOutW.outputWidth).toBe(3000);
    expect(byOutW.outputHeight).toBe(1500);

    const byOutH = planStandaloneEChartsGeometry(simpleStats, {
      width: 1000,
      height: 500,
      padding: 0,
      outputHeight: 1500
    });
    expect(byOutH.scale).toBe(3);

    const exactPair = planStandaloneEChartsGeometry(simpleStats, {
      outputWidth: 2400,
      outputHeight: 1350,
      padding: 0
    });
    expect(exactPair.outputWidth).toBe(2400);
    expect(exactPair.outputHeight).toBe(1350);
  });

  it("非法倍率或像素超限会被明确拒绝", () => {
    expect(() => planStandaloneEChartsGeometry(simpleStats, { scale: 6 })).toThrow(RangeError);
    expect(() => planStandaloneEChartsGeometry(simpleStats, { width: 20 })).toThrow(RangeError);
    expect(() =>
      planStandaloneEChartsGeometry(simpleStats, { width: 6000, height: 6000, padding: 0, scale: 1 })
    ).toThrow(RangeError);
    expect(() =>
      planStandaloneEChartsGeometry(simpleStats, { width: 9000, height: 400, scale: 1 })
    ).toThrow(RangeError);
    expect(() =>
      planStandaloneEChartsGeometry(simpleStats, { width: 400, height: 9000, scale: 1 })
    ).toThrow(RangeError);
  });

  it("describeEChartsThemes 导出全部主题（含自定义注册表 preset）明暗基调与默认背景色", () => {
    const list = describeEChartsThemes({
      version: 1,
      themes: {
        "custom-dark": {
          name: "custom-dark",
          version: 1,
          kind: "preset",
          meta: { label: "自定义暗色", mode: "dark" },
          tokens: {
            typography: {
              fontFamily: "sans-serif",
              titleSize: 16,
              titleWeight: 600,
              labelSize: 12,
              tooltipSize: 12
            },
            colors: {
              canvasBg: "transparent",
              title: "#fff",
              legend: "#ccc",
              axisLabel: "#ccc",
              axisLine: "#666",
              splitLine: "#333",
              surfaceStroke: "#000",
              palette: [{ solid: "#38bdf8" }]
            },
            tooltip: { backgroundColor: "#111", textColor: "#fff" },
            series: {},
            motion: { enabledInCard: false, duration: 0, updateDuration: 0, easing: "linear" },
            layout: { splitLineType: "dashed", hideAxisTick: false, hideValueAxisLine: false, containLabel: true }
          }
        },
        "custom-light": {
          name: "custom-light",
          version: 1,
          kind: "preset",
          meta: { label: "自定义亮色", mode: "light" },
          tokens: {
            typography: {
              fontFamily: "sans-serif",
              titleSize: 16,
              titleWeight: 600,
              labelSize: 12,
              tooltipSize: 12
            },
            colors: {
              canvasBg: "#fafafa",
              title: "#111",
              legend: "#333",
              axisLabel: "#333",
              axisLine: "#999",
              splitLine: "#eee",
              surfaceStroke: "#fff",
              palette: [{ solid: "#2563eb" }]
            },
            tooltip: { backgroundColor: "#fff", textColor: "#111" },
            series: {},
            motion: { enabledInCard: false, duration: 0, updateDuration: 0, easing: "linear" },
            layout: { splitLineType: "dashed", hideAxisTick: false, hideValueAxisLine: false, containLabel: true }
          }
        },
        "custom-native-dark": {
          name: "custom-native-dark",
          version: 1,
          kind: "native",
          tokens: {},
          native: { darkMode: true, backgroundColor: "transparent" }
        },
        "custom-light-transparent": {
          name: "custom-light-transparent",
          version: 1,
          kind: "preset",
          meta: { label: "自定义亮色透明", mode: "light" },
          tokens: {
            typography: {
              fontFamily: "sans-serif",
              titleSize: 16,
              titleWeight: 600,
              labelSize: 12,
              tooltipSize: 12
            },
            colors: {
              canvasBg: "transparent",
              title: "#111",
              legend: "#333",
              axisLabel: "#333",
              axisLine: "#999",
              splitLine: "#eee",
              surfaceStroke: "#fff",
              palette: [{ solid: "#2563eb" }]
            },
            tooltip: { backgroundColor: "#fff", textColor: "#111" },
            series: {},
            motion: { enabledInCard: false, duration: 0, updateDuration: 0, easing: "linear" },
            layout: { splitLineType: "dashed", hideAxisTick: false, hideValueAxisLine: false, containLabel: true }
          }
        }
      },
      aliases: {},
      paths: {}
    });

    const dark = list.find((t) => t.name === "dark");
    const midnight = list.find((t) => t.name === "midnight-glass");
    const aurora = list.find((t) => t.name === "aurora-glass");
    const customDark = list.find((t) => t.name === "custom-dark");
    const customLight = list.find((t) => t.name === "custom-light");
    const customNativeDark = list.find((t) => t.name === "custom-native-dark");
    const customLightTransparent = list.find((t) => t.name === "custom-light-transparent");

    expect(dark).toMatchObject({ kind: "semantic", darkMode: true });
    expect(midnight).toMatchObject({ kind: "preset", darkMode: true });
    expect(aurora).toMatchObject({ kind: "preset", darkMode: false, defaultBackground: "#ffffff" });
    expect(customDark).toMatchObject({ darkMode: true, defaultBackground: "#0f172a" });
    expect(customLight).toMatchObject({ darkMode: false, defaultBackground: "#fafafa" });
    expect(customNativeDark).toMatchObject({ darkMode: true, defaultBackground: "#100c2a" });
    expect(customLightTransparent).toMatchObject({ darkMode: false, defaultBackground: "#ffffff" });
  });
});
