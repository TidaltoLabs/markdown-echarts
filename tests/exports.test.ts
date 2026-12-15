import { expect, it } from "vitest";
import * as browser from "../src/browser.js";
import * as root from "../src/index.js";

it("布局和主题计算从主入口与浏览器入口导出同一实现", () => {
  expect(typeof document).toBe("undefined");
  for (const api of [
    "applyThemePreset", "applyChartLayout", "prepareInteractiveChartOption",
    "computeExpandedChartDimensions", "planPngSampling",
    "planStandaloneEChartsGeometry", "describeEChartsThemes"
  ] as const) {
    expect(root[api]).toBeTypeOf("function");
    expect(browser[api]).toBe(root[api]);
  }
  expect(browser.prepareChartRenderOptions).toBeTypeOf("function");
  expect(browser.freezeEChartsPng).toBeTypeOf("function");
  expect(browser.renderStandaloneECharts).toBeTypeOf("function");
  expect(root.defaultTitleTop).toBe(4);
  expect(root.pixelPosition("4px")).toBe(4);
  expect(root.legendPlacement({ top: 8 })).toBe("top");
  const minTop = root.safeLegendTop({ text: "标题" }, 18);
  expect(root.keepLegendBelowTitle({ top: 8 }, minTop)).toEqual({ top: minTop });
});
