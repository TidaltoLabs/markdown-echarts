// @vitest-environment happy-dom

import MarkdownIt from "markdown-it";
import { describe, expect, it } from "vitest";
import {
  renderEChartsBlocks,
  type EChartsEngine,
  type EChartsInstanceLike
} from "../src/browser.js";
import { cloneSafeEChartsSvg } from "../src/browser/resource-policy.js";
import { markdownItECharts } from "../src/index.js";
import { EChartsFenceError, type JsonValue } from "../src/protocol.js";
import type { JsonObject } from "../src/theme/json.js";
import { officialThemes } from "../src/theme/official/themes.js";
import { resolveTheme } from "../src/theme/registry.js";
import {
  assertSafeExtraCssText,
  assertSafeNativeTheme
} from "../src/theme/sanitize.js";
import {
  themeDefinitionSchema,
  type PresetThemeDefinition
} from "../src/theme/schema.js";
import { deriveThemeStats } from "../src/theme/stats.js";
import { axisStyleStage } from "../src/theme/stages/axis-style.js";
import { seriesStylerStage } from "../src/theme/stages/series-styler.js";

const SVG_NS = "http://www.w3.org/2000/svg";

/** 取出已解析的 preset 定义 */
function preset(name: string): PresetThemeDefinition {
  const resolved = resolveTheme(name);
  if (resolved.kind !== "definition" || resolved.definition.kind !== "preset") {
    throw new Error(`${name} 应为 preset 主题`);
  }
  return resolved.definition;
}

/** 构造带子节点的 SVG */
function svgWith(build: (svg: SVGSVGElement) => void): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  build(svg);
  return svg;
}

/** 构造带指定属性的 rect */
function rectWith(attributes: Record<string, string>): SVGRectElement {
  const rect = document.createElementNS(SVG_NS, "rect");
  for (const [name, value] of Object.entries(attributes)) {
    rect.setAttribute(name, value);
  }
  return rect;
}

/** 渲染单个柱图围栏 */
function createDocumentWithChart(theme: string): void {
  document.body.innerHTML = new MarkdownIt()
    .use(markdownItECharts)
    .render(
      [
        "```echarts",
        `theme: ${theme}`,
        "option:",
        "  xAxis:",
        "    type: category",
        "    data: [A, B]",
        "  yAxis:",
        "    type: value",
        "  series:",
        "    - type: bar",
        "      data: [1, 2]",
        "```",
        ""
      ].join("\n")
    );
}

describe("SVG 资源策略边界", () => {
  it("允许片段引用的 url()", () => {
    const svg = svgWith((node) => {
      node.append(rectWith({ fill: "url(#gradient)" }));
    });
    expect(() => cloneSafeEChartsSvg(svg)).not.toThrow();
  });

  it("拒绝外部 url()", () => {
    const svg = svgWith((node) => {
      node.append(rectWith({ fill: "url(https://example.com/a.png)" }));
    });
    expect(() => cloneSafeEChartsSvg(svg)).toThrowError("外部 SVG 资源");
  });

  it("移除事件属性", () => {
    const svg = svgWith((node) => {
      node.append(rectWith({ onclick: "alert(1)" }));
    });
    const clone = cloneSafeEChartsSvg(svg);
    expect(clone.querySelector("rect")?.hasAttribute("onclick")).toBe(false);
  });

  it("允许空 href 与片段 href", () => {
    const svg = svgWith((node) => {
      node.append(rectWith({ href: "" }));
      node.append(rectWith({ "xlink:href": "#target" }));
    });
    expect(() => cloneSafeEChartsSvg(svg)).not.toThrow();
  });

  it("拒绝含 @import 的样式", () => {
    const svg = svgWith((node) => {
      const style = document.createElementNS(SVG_NS, "style");
      style.textContent = "@import url(evil.css);";
      node.append(style);
    });
    expect(() => cloneSafeEChartsSvg(svg)).toThrowError("样式包含外部资源");
  });

  it("允许只含片段 url 的样式", () => {
    const svg = svgWith((node) => {
      const style = document.createElementNS(SVG_NS, "style");
      style.textContent = "rect { fill: url(#gradient); }";
      node.append(style);
    });
    expect(() => cloneSafeEChartsSvg(svg)).not.toThrow();
  });

  it("拒绝含外部 url 的样式", () => {
    const svg = svgWith((node) => {
      const style = document.createElementNS(SVG_NS, "style");
      style.textContent = "rect { fill: url(evil.png); }";
      node.append(style);
    });
    expect(() => cloneSafeEChartsSvg(svg)).toThrowError("样式包含外部资源");
  });

  it("拒绝禁止元素", () => {
    const svg = svgWith((node) => {
      node.append(document.createElementNS(SVG_NS, "script"));
    });
    expect(() => cloneSafeEChartsSvg(svg)).toThrowError("包含禁止元素");
  });
});

describe("内置主题整体校验", () => {
  it("36 个官方主题全部通过契约 schema 与安全校验", () => {
    for (const theme of officialThemes) {
      expect(() => themeDefinitionSchema.parse(theme)).not.toThrow();
      expect(() => assertSafeNativeTheme(theme.native)).not.toThrow();
    }
  });

  it("三套预设全部通过契约 schema 与安全校验", () => {
    for (const name of ["aurora-glass", "midnight-glass", "editorial"]) {
      const definition = preset(name);
      expect(() => themeDefinitionSchema.parse(definition)).not.toThrow();
      const css = definition.tokens.tooltip.extraCssText;
      if (css !== undefined) {
        expect(() => assertSafeExtraCssText(css)).not.toThrow();
      }
    }
  });
});

describe("主题校验边界", () => {
  it("拒绝 undefined 等非 JSON 可序列化值", () => {
    expect(() => assertSafeNativeTheme({ a: undefined })).toThrowError(
      EChartsFenceError
    );
  });
});

describe("契约变体分支", () => {
  it("缺少有效色板槽时保留系列，并跳过非对象项", () => {
    const definition = preset("aurora-glass");
    const variant = {
      ...definition,
      tokens: { ...definition.tokens, colors: { ...definition.tokens.colors, palette: [] } }
    };
    const option = { series: [null, { type: "bar", data: [1] }] };
    expect(seriesStylerStage.apply(option, {
      definition: variant,
      stats: deriveThemeStats(option)
    })).toEqual(option);
  });

  it("关闭饼图阴影时仍注入描边和圆角", () => {
    const definition = preset("aurora-glass");
    const variant = {
      ...definition,
      tokens: {
        ...definition.tokens,
        series: { ...definition.tokens.series, pie: { borderRadius: 2, borderWidth: 1, padAngle: 0, shadow: false } }
      }
    };
    const option = { series: [{ type: "pie", data: [1, 2] }] };
    const output = seriesStylerStage.apply(option, {
      definition: variant,
      stats: deriveThemeStats(option)
    });
    expect(output.series).toMatchObject([{ itemStyle: { borderRadius: 2, borderWidth: 1 } }]);
    expect(output.series).not.toMatchObject([{ itemStyle: { shadowBlur: expect.any(Number) } }]);
  });

  it("hideAxisTick 为 false 时不注入 axisTick", () => {
    const definition = preset("aurora-glass");
    const variant: PresetThemeDefinition = {
      ...definition,
      tokens: {
        ...definition.tokens,
        layout: { ...definition.tokens.layout, hideAxisTick: false }
      }
    };
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      yAxis: { type: "value" },
      series: [{ type: "bar", data: [1] }]
    };
    const output = axisStyleStage.apply(option, {
      definition: variant,
      stats: deriveThemeStats(option)
    });
    expect((output.yAxis as JsonObject).axisTick).toBeUndefined();
  });

  it("autoAreaMaxSeries 缺省时用默认值 2", () => {
    const definition = preset("aurora-glass");
    const line = definition.tokens.series.line;
    if (line === undefined) {
      throw new Error("aurora-glass 应声明折线策略");
    }
    const variant: PresetThemeDefinition = {
      ...definition,
      tokens: {
        ...definition.tokens,
        series: {
          ...definition.tokens.series,
          line: {
            smooth: line.smooth,
            width: line.width,
            symbol: line.symbol,
            symbolSize: line.symbolSize,
            symbolBorderWidth: line.symbolBorderWidth,
            glow: line.glow,
            areaFillMode: line.areaFillMode
          }
        }
      }
    };
    const option: JsonObject = {
      xAxis: { type: "category", data: ["a"] },
      series: [
        { type: "line", data: [1] },
        { type: "line", data: [2] }
      ]
    };
    const output = seriesStylerStage.apply(option, {
      definition: variant,
      stats: deriveThemeStats(option)
    });
    expect((output.series as JsonObject[])[0]?.areaStyle).toBeDefined();
  });
});

describe("渲染层防御分支", () => {
  it("引擎抛出非 Error 值时变错误占位", async () => {
    createDocumentWithChart("aurora-glass");
    const engine: EChartsEngine = {
      init: () => {
        throw "字符串错误";
      }
    };

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(document.body.textContent).toContain("未知 ECharts 渲染错误");
  });

  it("setOption 抛出非 Error 值时报 setOption 失败", async () => {
    createDocumentWithChart("aurora-glass");
    const engine: EChartsEngine = {
      init: (): EChartsInstanceLike => ({
        setOption: () => {
          throw "boom";
        },
        on: () => {},
        off: () => {},
        resize: () => {},
        dispose: () => {}
      })
    };

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(document.body.textContent).toContain("ECharts setOption 失败");
  });

  it("finished 重复触发与随后抛错都不推翻已完成状态", async () => {
    createDocumentWithChart("aurora-glass");
    const engine: EChartsEngine = {
      init: (container): EChartsInstanceLike => {
        const handlers = new Map<string, () => void>();
        return {
          setOption: () => {
            const svg = document.createElementNS(SVG_NS, "svg");
            container.replaceChildren(svg);
            handlers.get("finished")?.();
            handlers.get("finished")?.();
            throw "finished 之后抛错";
          },
          on: (name, handler) => {
            handlers.set(name, handler);
          },
          off: (name) => {
            handlers.delete(name);
          },
          resize: () => {},
          dispose: () => {}
        };
      }
    };

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(outcomes[0]?.success).toBe(true);
  });
});

/** 保留 JsonValue 引用 */
export type EdgeJsonValue = JsonValue;
