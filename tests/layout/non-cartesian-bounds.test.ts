import { expect, it } from "vitest";
import { prepareChartRenderOptions } from "../../src/browser.js";
import {
  applyChartLayout,
  deriveThemeStats,
  prepareInteractiveChartOption,
  resolveTheme,
  type JsonObject,
  type PlotLayout
} from "../../src/index.js";

const card: PlotLayout = { mode: "card", width: 540, height: 320 };
const title = { text: "发布流向" };
const sankey = { type: "sankey", data: [{ name: "起点" }, { name: "完成" }], links: [{ source: "起点", target: "完成", value: 2 }] };
const funnel = { type: "funnel", data: [{ name: "命中设备", value: 5 }] };
const treemap = { type: "treemap", data: [{ name: "整机", value: 7 }] };

function layout(option: JsonObject, size = card, original = option) {
  return applyChartLayout(option, original, deriveThemeStats(option), size);
}

it.each([
  [card, [{ top: 46, bottom: 16, right: "20%" }, { top: 50 }, { top: 60, left: "10%", right: "22%" }]],
  [{ mode: "expanded", width: 720 } satisfies PlotLayout,
    [{ top: 58, bottom: 16, right: "20%" }, { top: 58 }, { top: 60, left: "10%", right: "22%" }]]
])("在 %o 给三类系列补安全边界", (size, expected) => {
  const result = layout({ title, series: [sankey, treemap, funnel] }, size);
  expect(result.series).toMatchObject(expected);
  expect(result.grid).toBeUndefined();
  expect((result.series as JsonObject[])[1]).not.toHaveProperty("right");
  expect((result.series as JsonObject[])[1]).not.toHaveProperty("bottom");
});

it("根据逻辑高度计算可见顶部组件位置及多标题的下沿", () => {
  const result = layout({
    title: [{ ...title, top: "10%" }, { text: "隐藏", show: false, top: 400 }],
    legend: [{ top: "12%" }, { top: "20%" }, { top: "85%" }, { top: 160, show: false }],
    series: [sankey]
  }, { ...card, height: 400 });
  expect(result.series).toMatchObject([{ top: 110 }]);
  const fromTitle = layout({ title: { ...title, top: "10%" }, series: [sankey] }, { ...card, height: 500 });
  expect(fromTitle.series).toMatchObject([{ top: 90 }]);
});

it.each([
  [{ top: 34 }, 64],
  [{ top: "top" }, 46],
  [{ top: "middle" }, undefined],
  [{ bottom: 8 }, undefined],
  [{ top: 40, show: false }, undefined]
])("按可见图例 %o 决定安全上沿", (legend, top) => {
  const result = layout({ title: { ...title, show: false }, legend, series: [sankey] });
  expect((result.series as JsonObject[])[0]?.top).toBe(top);
});

it("尊重系列位置、空值、互斥尺寸及原始输入，重复调用等价", () => {
  const option = {
    title,
    series: [
      { ...sankey, top: 72, bottom: 12, right: "12%" },
      { ...sankey, width: "70%", height: "55%" },
      { ...funnel, left: 12, height: 150 },
      { ...funnel, width: "60%", top: null },
      { ...treemap, breadcrumb: { show: false } },
      { type: "pie", data: [{ name: "A", value: 1 }] },
      null
    ]
  };
  const original = structuredClone(option);
  const result = layout(option);
  const [first, second, third, fourth, fifth, sixth, seventh] = result.series as JsonObject[];
  expect(first).toBe(option.series[0]);
  expect(second).toBe(option.series[1]);
  expect(third).toBe(option.series[2]);
  expect(fourth).toBe(option.series[3]);
  expect(fifth).toMatchObject({ top: 50, bottom: 16 });
  expect(sixth).toBe(option.series[5]);
  expect(seventh).toBeNull();
  expect(option).toEqual(original);
  expect(layout(result as JsonObject, card, option)).toEqual(result);
});

it("原始系列的 right 或 height 单独声明时不受后续默认值影响", () => {
  const styled = { title, series: [sankey] };
  const raw = { title, series: [{ ...sankey, right: "12%", height: 160 }] };
  expect(layout(styled, card, raw)).toBe(styled);
  expect(layout(styled, card, { title }).series).toMatchObject([{ top: 46, bottom: 16 }]);
  expect(layout({ title })).toEqual({ title });
  expect(layout({ title, series: [] })).toEqual({ title, series: [] });
  const onlyGrid = { title, grid: { top: 88 }, series: [sankey] };
  expect(layout(onlyGrid).grid).toBe(onlyGrid.grid);
});

it("按逻辑宽度估计中文长标签，保留引擎基准且限制绘图区压缩", () => {
  const narrow = { ...card, width: 320 };
  const data = [{ name: "数据源不可用(需运维介入)" }];
  const withAlias = { ...sankey, data: null, nodes: data };
  const result = layout({
    series: [withAlias, { ...funnel, data }, funnel, { ...funnel, data, orient: "horizontal" },
      { ...sankey, data: [{ name: "超".repeat(50) }] }, sankey]
  }, narrow);
  expect(result.series).toMatchObject([
    { right: 159 }, { right: 176 }, { right: 81 }, { right: 80 }, { right: 176 }, { right: "20%" }
  ]);
  expect(layout({ series: [sankey, funnel] }, { ...card, width: NaN }).series)
    .toMatchObject([{ right: "20%" }, { right: 80 }]);
  expect(layout({ series: [sankey, funnel] }, { ...card, width: 0 }).series)
    .toMatchObject([{ right: "20%" }, { right: 80 }]);
});

it("按单项位置、字号和引导线计算留白，跳过不可见及内侧标签", () => {
  const result = layout({
    textStyle: { fontSize: 14 },
    series: [{
      type: "sankey",
      label: { position: "inside" },
      data: [
        { name: "忽".repeat(20), label: { show: false, position: "right" } },
        { name: "略".repeat(20) },
        { label: { position: "right" } },
        { name: "采".repeat(4) + "\n正在处理", label: { position: "right", fontSize: 16, distance: 12 } }
      ]
    }, {
      type: "funnel",
      labelLine: { length: 38 },
      data: [
        { name: "数".repeat(8), label: { position: "rightTop" }, labelLine: { length: 26 } },
        { name: "据".repeat(8), label: { position: "rightBottom" } },
        { name: "忽".repeat(20), label: { position: "inside" } },
        { name: "验".repeat(7), label: { position: "right" }, labelLine: { length: "auto" } }
      ]
    }]
  }, { ...card, width: 320 });
  expect(result.series).toMatchObject([{ right: 84 }, { right: 163 }]);
});

it("公开交互和静态入口消费同一系列边界并保留主题安全验证", () => {
  const option = { title, legend: { top: 34 }, series: [sankey] };
  const theme = resolveTheme("aurora-glass");
  expect(theme.kind).toBe("definition");
  if (theme.kind !== "definition") throw new Error("缺少验收主题");
  const stats = deriveThemeStats(option);
  const interactive = prepareInteractiveChartOption(option, { theme: theme.definition, layout: card });
  for (const output of ["inline-svg", "png-image"] as const) {
    const prepared = prepareChartRenderOptions(option, theme.definition, output, stats, card);
    const [series] = prepared.series as JsonObject[];
    expect(series?.top).toBeGreaterThanOrEqual(64);
    expect(series?.right).toBe("20%");
    expect(prepared.grid).toBeUndefined();
    expect((interactive.series as JsonObject[])[0]?.top).toBe(series?.top);
  }
});
