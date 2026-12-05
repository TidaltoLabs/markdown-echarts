import { expect, it } from "vitest";
import {
  computeExpandedChartDimensions,
  deriveThemeStats,
  planPngSampling
} from "../../src/index.js";

const categories = Array.from({ length: 20 }, (_, index) => ({ value: `图表类目${index + 1}` }));

it.each(["bar", "line", "boxplot"])("纵向多类目 %s 按宽度扩展", (type) => {
  const stats = deriveThemeStats({
    title: { text: "标题" },
    xAxis: { type: "category", data: categories },
    yAxis: { type: "value" },
    series: [{ type }]
  });
  expect(stats.categoryCount).toBe(20);
  expect(computeExpandedChartDimensions(stats)).toEqual({ width: 2140, height: 680 });
  expect(computeExpandedChartDimensions(stats, 480).height).toBe(872);
  expect(computeExpandedChartDimensions(stats, 1000).height).toBe(980);
});

it("多类目横向条形图增加高度并保留默认宽度", () => {
  const stats = deriveThemeStats({
    xAxis: { type: "value" },
    yAxis: { type: "category", data: categories },
    series: [{ type: "bar" }]
  });
  const size = computeExpandedChartDimensions(stats);
  expect(size).toEqual({ width: 1360, height: 892 });
  expect(planPngSampling(size)).toEqual({ ...size, pixelRatio: 4 });
});

it("非笛卡尔图的 dataset 不触发画布扩展", () => {
  const stats = deriveThemeStats({
    dataset: { source: categories.map(({ value }) => [value, 1]) },
    series: [{ type: "pie" }]
  });
  expect(stats.categoryCount).toBe(20);
  expect(computeExpandedChartDimensions(stats)).toEqual({ width: 1360, height: 680 });
});

it.each([
  [1360, 680, 4],
  [2200, 980, 3.5],
  [2200, 1350, 3],
  [3400, 1900, 2],
  [1199.8, 798.6, 4]
])("像素预算内为 %s × %s 选取 %s 倍采样", (width, height, pixelRatio) => {
  const result = planPngSampling({ width, height });
  expect(result).toEqual({ width: Math.round(width), height: Math.round(height), pixelRatio });
  expect(Math.floor(result.width * pixelRatio) * Math.floor(result.height * pixelRatio)).toBeLessThanOrEqual(32_000_000);
});
