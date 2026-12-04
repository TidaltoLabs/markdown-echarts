import { describe, expect, it } from "vitest";
import { EChartsFenceError, type JsonValue } from "../src/protocol.js";
import {
  cloneJsonValue,
  ensureObject,
  isCategoryAxis,
  isJsonObject,
  textWidthUnits,
  toObjectList,
  withDefaults,
  type JsonObject
} from "../src/theme/json.js";
import { normalizeFenceSpecData } from "../src/normalize-spec.js";
import { applyThemePreset } from "../src/theme/preset.js";
import { assertKnownThemeName, resolveTheme } from "../src/theme/registry.js";
import type { PresetThemeDefinition } from "../src/theme/schema.js";
import {
  assertSafeExtraCssText,
  assertSafeNativeTheme
} from "../src/theme/sanitize.js";
import { deriveThemeStats } from "../src/theme/stats.js";
import { axisStyleStage } from "../src/theme/stages/axis-style.js";
import { seriesStylerStage } from "../src/theme/stages/series-styler.js";
import { defaultEChartsSecurityLimits } from "../src/security-policy.js";

/** 取出已解析的 preset 定义 */
function preset(name: string): PresetThemeDefinition {
  const resolved = resolveTheme(name);
  if (resolved.kind !== "definition" || resolved.definition.kind !== "preset") {
    throw new Error(`${name} 应为 preset 主题`);
  }
  return resolved.definition;
}

/** 覆盖 series 策略为空的 preset 定义 */
function presetWithoutSeries(name: string): PresetThemeDefinition {
  const definition = preset(name);
  return { ...definition, tokens: { ...definition.tokens, series: {} } };
}

describe("JSON 工具边界", () => {
  it("isJsonObject 区分对象、数组与原始值", () => {
    expect(isJsonObject({})).toBe(true);
    expect(isJsonObject([])).toBe(false);
    expect(isJsonObject(null)).toBe(false);
    expect(isJsonObject(undefined)).toBe(false);
    expect(isJsonObject("x")).toBe(false);
  });

  it("toObjectList 过滤非对象项", () => {
    expect(toObjectList([{ a: 1 }, "x", null])).toEqual([{ a: 1 }]);
    expect(toObjectList({ a: 1 })).toEqual([{ a: 1 }]);
    expect(toObjectList(undefined)).toEqual([]);
  });

  it("ensureObject 对非对象返回空对象", () => {
    const target = { a: 1 };
    expect(ensureObject(target)).toBe(target);
    expect(ensureObject("x")).toEqual({});
    expect(ensureObject(undefined)).toEqual({});
  });

  it("withDefaults 跳过已存在键与 undefined 默认值", () => {
    const target: JsonObject = { a: 1, b: null };
    expect(withDefaults(target, { a: 2, b: 3, c: 4, d: undefined })).toEqual({
      a: 1,
      b: null,
      c: 4
    });
  });

  it("cloneJsonValue 深拷贝嵌套结构", () => {
    const source: JsonValue = { a: [1, { b: "x" }], c: null };
    const clone = cloneJsonValue(source);
    expect(clone).toEqual(source);
    expect(clone).not.toBe(source);
    expect((clone as JsonObject).a).not.toBe((source as JsonObject).a);
  });

  it("textWidthUnits 区分 ASCII 与非 ASCII", () => {
    expect(textWidthUnits("")).toBe(0);
    expect(textWidthUnits("ab")).toBeCloseTo(1.12, 5);
    expect(textWidthUnits("一月")).toBe(2);
  });

  it("isCategoryAxis 识别隐式与显式类目轴", () => {
    expect(isCategoryAxis({ type: "category" })).toBe(true);
    expect(isCategoryAxis({ data: ["a"] })).toBe(true);
    expect(isCategoryAxis({ type: "value", data: [1] })).toBe(false);
    expect(isCategoryAxis({})).toBe(false);
  });
});

describe("stats 边界", () => {
  it("轴无 data 时回退到 dataset", () => {
    const stats = deriveThemeStats({
      xAxis: { type: "category" },
      dataset: { source: [["a"], [1]] },
      series: [{ type: "bar", data: [1] }]
    });
    expect(stats.categoryCount).toBe(1);
  });

  it("无 dataset 时类目数为 0", () => {
    expect(
      deriveThemeStats({
        xAxis: { type: "category" },
        series: [{ type: "bar", data: [1] }]
      }).categoryCount
    ).toBe(0);
  });

  it("dataset.source 不是数组时为 0", () => {
    expect(
      deriveThemeStats({
        dataset: { source: "invalid" },
        series: [{ type: "bar", data: [1] }]
      }).categoryCount
    ).toBe(0);
  });

  it("sourceHeader 显式声明时减表头", () => {
    expect(
      deriveThemeStats({
        dataset: { source: [[1], [2]], sourceHeader: true },
        series: [{ type: "bar", data: [1] }]
      }).categoryCount
    ).toBe(1);
  });

  it("首行不是数组时不做表头判定", () => {
    expect(
      deriveThemeStats({
        dataset: { source: ["a", "b"] },
        series: [{ type: "bar", data: [1] }]
      }).categoryCount
    ).toBe(2);
  });

  it("空 source 时为 0", () => {
    expect(
      deriveThemeStats({
        dataset: { source: [] },
        series: [{ type: "bar", data: [1] }]
      }).categoryCount
    ).toBe(0);
  });

  it("类目标签忽略非字符串非数值项", () => {
    const stats = deriveThemeStats({
      xAxis: { type: "category", data: ["a", 1, true, null, { x: 1 }] },
      series: [{ type: "bar", data: [1] }]
    });
    expect(stats.categoryCount).toBe(3);
  });
});

describe("注册表边界", () => {
  it("assertKnownThemeName 接受已注册主题", () => {
    for (const name of [
      "document",
      "light",
      "dark",
      "vintage",
      "aurora-glass",
      "editorial"
    ]) {
      expect(() => assertKnownThemeName(name)).not.toThrow();
    }
  });

  it("assertKnownThemeName 拒绝未注册与语法无效名称", () => {
    expect(() => assertKnownThemeName("no-such-theme")).toThrowError(
      EChartsFenceError
    );
    expect(() => assertKnownThemeName("Bad_Name")).toThrowError(
      EChartsFenceError
    );
  });
});

describe("主题安全校验规模上限", () => {
  const limits = (overrides: Partial<typeof defaultEChartsSecurityLimits>) => ({
    ...defaultEChartsSecurityLimits,
    ...overrides
  });

  it("节点数超限", () => {
    expect(() =>
      assertSafeNativeTheme({ a: { b: { c: 1 } } }, limits({ maxNodes: 2 }))
    ).toThrowError(EChartsFenceError);
  });

  it("嵌套深度超限", () => {
    expect(() =>
      assertSafeNativeTheme({ a: { b: 1 } }, limits({ maxDepth: 1 }))
    ).toThrowError(EChartsFenceError);
  });

  it("字符串长度超限", () => {
    expect(() =>
      assertSafeNativeTheme({ a: "xx" }, limits({ maxStringLength: 1 }))
    ).toThrowError(EChartsFenceError);
  });

  it("数组长度超限", () => {
    expect(() =>
      assertSafeNativeTheme({ a: [1, 2] }, limits({ maxArrayLength: 1 }))
    ).toThrowError(EChartsFenceError);
  });

  it("对象键数超限", () => {
    expect(() =>
      assertSafeNativeTheme({ a: 1, b: 2 }, limits({ maxObjectKeys: 1 }))
    ).toThrowError(EChartsFenceError);
  });

  it("extraCssText 长度超限", () => {
    expect(() => assertSafeExtraCssText("x".repeat(513))).toThrowError(
      EChartsFenceError
    );
  });
});

describe("系列外观边界", () => {
  it("未声明系列策略时保持原样", () => {
    const definition = presetWithoutSeries("aurora-glass");
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [
        { type: "bar", data: [1] },
        { type: "line", data: [1] },
        { type: "pie", data: [{ name: "a", value: 1 }] },
        { type: "radar", data: [{ value: [1] }] }
      ]
    };
    const output = seriesStylerStage.apply(option, {
      definition,
      stats: deriveThemeStats(option)
    });
    expect(output.series).toEqual(option.series);
  });

  it("色板槽位缺少渐变色时回退到纯色", () => {
    const definition = preset("aurora-glass");
    const withoutGradient: PresetThemeDefinition = {
      ...definition,
      tokens: {
        ...definition.tokens,
        colors: {
          ...definition.tokens.colors,
          palette: [{ solid: "#111111" }]
        }
      }
    };
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [{ type: "bar", data: [1] }]
    };
    const output = seriesStylerStage.apply(option, {
      definition: withoutGradient,
      stats: deriveThemeStats(option)
    });
    const itemStyle = (output.series as JsonObject[])[0]?.itemStyle as JsonObject;
    expect(itemStyle.color).toBe("#111111");
    expect(itemStyle.shadowColor).toBeUndefined();
  });

  it("色板槽位缺少 glow 时面积渐变回退到纯色", () => {
    const definition = preset("aurora-glass");
    const withoutGlow: PresetThemeDefinition = {
      ...definition,
      tokens: {
        ...definition.tokens,
        colors: {
          ...definition.tokens.colors,
          palette: [{ solid: "#222222" }]
        }
      }
    };
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [{ type: "line", data: [1] }]
    };
    const output = seriesStylerStage.apply(option, {
      definition: withoutGlow,
      stats: deriveThemeStats(option)
    });
    const areaStyle = (output.series as JsonObject[])[0]?.areaStyle as JsonObject;
    const color = areaStyle.color as JsonObject;
    const stops = color.colorStops as JsonObject[];
    expect(stops[0]?.color).toBe("#222222");
  });

  it("autoAreaMaxSeries 未声明时用默认值 2", () => {
    const definition = preset("aurora-glass");
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [
        { type: "line", data: [1] },
        { type: "line", data: [2] }
      ]
    };
    const output = seriesStylerStage.apply(option, {
      definition,
      stats: deriveThemeStats(option)
    });
    expect((output.series as JsonObject[])[0]?.areaStyle).toBeDefined();
  });
});

describe("轴样式边界", () => {
  it("数值轴不接收全量显示设置", () => {
    const option: JsonObject = {
      xAxis: { type: "value" },
      yAxis: { type: "category", data: ["a", "b"] },
      series: [{ type: "bar", data: [1, 2] }]
    };
    const output = axisStyleStage.apply(option, {
      definition: preset("aurora-glass"),
      stats: deriveThemeStats(option)
    });
    expect(
      ((output.xAxis as JsonObject).axisLabel as JsonObject).interval
    ).toBeUndefined();
    expect(
      ((output.yAxis as JsonObject).axisLabel as JsonObject).interval
    ).toBe(0);
  });

  it("缺少 yAxis 时跳过", () => {
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [{ type: "bar", data: [1] }]
    };
    const output = axisStyleStage.apply(option, {
      definition: preset("aurora-glass"),
      stats: deriveThemeStats(option)
    });
    expect(output.yAxis).toBeUndefined();
    expect(output.xAxis).toBeDefined();
  });

  it("轴数组中的非对象项保持原样", () => {
    const option: JsonObject = {
      xAxis: ["invalid", { type: "category", data: ["a"] }],
      yAxis: { type: "value" },
      series: [{ type: "bar", data: [1] }]
    };
    const output = axisStyleStage.apply(option, {
      definition: preset("aurora-glass"),
      stats: deriveThemeStats(option)
    });
    expect((output.xAxis as JsonValue[])[0]).toBe("invalid");
  });
});

describe("共享归一化边界", () => {
  const option = {
    xAxis: { type: "category", data: ["a"] },
    yAxis: { type: "value" },
    series: [{ type: "bar", data: [1] }]
  };

  it("显式 height", () => {
    const result = normalizeFenceSpecData({
      version: 1,
      theme: "document",
      height: "80mm",
      option
    });
    expect(result.height).toBe("80mm");
    expect(result.aspectRatio).toBeUndefined();
  });

  it("aspectRatio 时不补默认高度", () => {
    const result = normalizeFenceSpecData({
      version: 1,
      theme: "document",
      aspectRatio: 1.5,
      option
    });
    expect(result.height).toBeUndefined();
    expect(result.aspectRatio).toBe(1.5);
  });

  it("两者都缺时补默认高度", () => {
    const result = normalizeFenceSpecData({
      version: 1,
      theme: "document",
      option
    });
    expect(result.height).toBe("80mm");
  });

  it("caption 可选", () => {
    expect(
      normalizeFenceSpecData({ version: 1, theme: "document", option }).caption
    ).toBeUndefined();
    expect(
      normalizeFenceSpecData({
        version: 1,
        theme: "document",
        caption: "标题",
        option
      }).caption
    ).toBe("标题");
  });
});

describe("preset 入口边界", () => {
  it("空 option 也能产出白名单内的结果", () => {
    const output = applyThemePreset(
      {},
      preset("aurora-glass"),
      deriveThemeStats({})
    );
    expect(output.color).toBeDefined();
    expect(output.tooltip).toBeDefined();
  });
});
