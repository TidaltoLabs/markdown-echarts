import { init, type EChartsOption } from "echarts";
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

it("紧凑画布下饼图外侧长标签收缩默认半径并避免 SVG 文本截断", () => {
  const pieOption: JsonObject = {
    title: { left: "center", text: "近 7 天 Data API 失败归因占比（客户端 vs 服务端）" },
    series: [{
      type: "pie",
      name: "失败归因",
      data: [
        { name: "SQL_INVALID(客户端)", value: 578 },
        { name: "API_NOT_FOUND(客户端)", value: 125 },
        { name: "PARAM_INVALID(客户端)", value: 58 },
        { name: "ACCESS_DENIED(客户端)", value: 46 },
        { name: "DS_UNAVAILABLE(服务端)", value: 37 }
      ]
    }]
  };

  for (const width of [540, 637]) {
    const prepared = prepareInteractiveChartOption(pieOption, {
      theme: "aurora-glass",
      layout: { mode: "card", width, height: 360 }
    });
    const [series] = prepared.series as JsonObject[];
    expect(series?.radius).not.toEqual(["42%", "70%"]);
    expect(series?.labelLine).toMatchObject({ length: 10, length2: 10 });
    expect(series?.label).toMatchObject({ overflow: "break", edgeDistance: 8 });

    const chart = init(null, undefined, { renderer: "svg", ssr: true, width, height: 360 });
    try {
      chart.setOption(prepared as EChartsOption);
      const svg = chart.renderToSVGString();
      expect(svg).toContain("API_NOT_FOUND(客户端)");
      expect(svg).not.toContain("API_NOT_FOUND(" + "...");
      expect(svg).not.toContain("API_NOT_FOUND(…");
    } finally {
      chart.dispose();
    }
  }

  const expandedPie = prepareInteractiveChartOption(pieOption, {
    theme: "aurora-glass",
    layout: { mode: "expanded", width: 1360, height: 680 }
  });
  expect((expandedPie.series as JsonObject[])[0]).toMatchObject({
    radius: ["42%", "70%"],
    animation: false
  });
});

it("饼图边界尊重显式配置、非标准半径、内侧标签与无效画布尺寸", () => {
  const longData = [{ name: "超长接口调用失败归因说明文本_A\n补充", value: 10 }];
  const rawPieOnly = { series: [{ type: "pie", data: longData }] };
  const withThemeRadius = {
    series: [{ type: "pie", radius: ["42%", "70%"], data: longData }]
  };
  // 极窄画布触发 label.width 折行预算与内半径下限 30%
  const veryNarrow = layout(withThemeRadius, { mode: "card", width: 320, height: 320 }, rawPieOnly);
  const [narrowPie] = veryNarrow.series as JsonObject[];
  expect(narrowPie?.radius).toEqual(["30%", "50%"]);
  expect(narrowPie?.label).toMatchObject({ overflow: "break", edgeDistance: 8, width: 72 });
  // 外半径已在 50% 下限时不再继续收缩
  expect(layout(veryNarrow as JsonObject, { mode: "card", width: 320, height: 320 }, rawPieOnly).series).toEqual(veryNarrow.series);

  // 原始输入已显式声明 radius 或使用非二元百分比 radius 时保持原 radius 不变
  const explicitRadiusRaw = { series: [{ type: "pie", radius: ["40%", "65%"], data: longData }] };
  const keptExplicit = layout(explicitRadiusRaw, { mode: "card", width: 420, height: 320 }, explicitRadiusRaw);
  expect((keptExplicit.series as JsonObject[])[0]?.radius).toEqual(["40%", "65%"]);

  const stringRadius = { series: [{ type: "pie", radius: "70%", label: { fontSize: 14 }, data: longData }] };
  const keptString = layout(stringRadius, { mode: "card", width: 420, height: 320 }, stringRadius);
  expect((keptString.series as JsonObject[])[0]?.radius).toBe("70%");

  // 内侧/隐藏标签、无有效名称、无效画布尺寸直接原样保留引用
  const skippedCases = {
    series: [
      { type: "pie", label: { show: false }, data: longData },
      { type: "pie", label: { position: "inside" }, data: longData },
      { type: "pie", label: { position: "inner" }, data: longData },
      { type: "pie", label: { position: "center" }, data: longData },
      { type: "pie", data: [{ value: 1 }, { name: 42, value: 2 }] }
    ]
  } as unknown as JsonObject;
  const skippedResult = layout(skippedCases, { mode: "card", width: 320, height: 320 });
  expect(skippedResult.series).toEqual(skippedCases.series);
  for (const [i, item] of (skippedResult.series as JsonObject[]).entries()) {
    expect(item).toBe((skippedCases.series as JsonObject[])[i]);
  }
  expect(layout(withThemeRadius, { mode: "card", width: 0, height: 320 })).toBe(withThemeRadius);
  expect(layout(withThemeRadius, { mode: "card", width: NaN, height: 320 })).toBe(withThemeRadius);
});

it("展开态开启默认禁用动画时保留 applyChartLayout 调整后的系列边界", () => {
  const theme = resolveTheme("aurora-glass");
  if (theme.kind !== "definition") throw new Error("缺少验收主题");
  const option: JsonObject = {
    title: { text: "流向分析" },
    series: [sankey, null] as unknown as JsonObject[]
  };
  const interactive = prepareInteractiveChartOption(option, {
    theme: theme.definition,
    layout: { mode: "expanded", width: 1200, height: 680 }
  });
  const [first, second] = interactive.series as JsonObject[];
  expect(interactive.animation).toBe(false);
  expect(first).toMatchObject({ top: 58, bottom: 16, right: "20%", animation: false });
  expect(second).toBeNull();
});
