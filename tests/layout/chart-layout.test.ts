import { expect, it } from "vitest";
import { prepareChartRenderOptions } from "../../src/browser.js";
import {
  applyChartLayout,
  deriveThemeStats,
  prepareInteractiveChartOption,
  resolveTheme,
  safeLegendTop,
  type JsonObject,
  type PlotLayout
} from "../../src/index.js";

const expanded: PlotLayout = { mode: "expanded", width: 850 };
const plot: JsonObject = {
  title: { text: "收入", subtext: "季度报告" },
  legend: { top: 20 },
  xAxis: { type: "category", data: ["甲", "乙"] },
  yAxis: { type: "value" },
  series: [{ type: "bar", data: [2, 3] }]
};
const preset = resolveTheme("aurora-glass");
if (preset.kind !== "definition" || preset.definition.kind !== "preset") throw new Error("预设主题缺失");
const theme = preset.definition;

it("Node 可直接运行展开态布局，保持显式字体并在最终图例下留白", () => {
  expect(typeof window).toBe("undefined");
  const original: JsonObject = {
    ...plot,
    title: [plot.title!, null, { text: "附注", top: 40, textStyle: { fontSize: 10, fontFamily: "标题字体" } }],
    legend: [
      plot.legend!, { bottom: 7, itemWidth: 20, textStyle: { fontSize: 9 } },
      { top: "85%" }, { y: "bottom" }, { show: false, bottom: 1 }
    ],
    yAxis: [{ type: "value", axisLabel: { fontSize: 15, fontFamily: "轴字体" } }, { type: "value" }]
  };
  const input = structuredClone(original);
  const result = prepareInteractiveChartOption(original, {
    theme: "aurora-glass", layout: { ...expanded, fontFamily: "宿主字体" }
  });
  expect(result.title).toMatchObject([
    { top: 10, textStyle: { fontSize: 18, fontFamily: "宿主字体" } }, null,
    { top: 40, textStyle: { fontSize: 10, fontFamily: "标题字体" } }
  ]);
  const minimum = safeLegendTop(result.title as JsonObject["title"], 18);
  expect(result.legend).toMatchObject([
    { top: minimum, itemWidth: 14, itemHeight: 10, textStyle: { fontSize: 12, fontFamily: "宿主字体" } },
    { bottom: 7, itemWidth: 20, textStyle: { fontSize: 9 } },
    { top: "85%", bottom: "auto" }, { y: "bottom" }, { show: false }
  ]);
  expect((result.legend as JsonObject[])[3]).not.toHaveProperty("bottom");
  expect(result.grid).toMatchObject({ top: minimum + 36, right: 64 });
  expect(result.xAxis).toMatchObject({ axisLabel: { fontSize: 12, fontFamily: "宿主字体" } });
  expect(result.yAxis).toMatchObject([
    { axisLabel: { fontSize: 15, fontFamily: "轴字体" } },
    { axisLabel: { fontSize: 12, fontFamily: "宿主字体" } }
  ]);
  expect(result.series).toMatchObject([
    { barMaxWidth: 52, label: { show: true, position: "top", fontSize: 11, color: theme.tokens.colors.axisLabel } }
  ]);
  expect(original).toEqual(input);
});

it("展开态补齐默认底部图例，紧凑态可只覆盖字体", () => {
  const option = { ...plot, legend: {} };
  const wide = prepareInteractiveChartOption(option, { theme, layout: expanded });
  expect(wide.legend).toMatchObject({ bottom: 12, itemWidth: 14, itemHeight: 10 });
  const card = prepareInteractiveChartOption(option, {
    theme, layout: { mode: "card", width: 540, fontFamily: "宿主字体" }
  });
  expect(card.title).toMatchObject({ top: 4, textStyle: { fontFamily: "宿主字体" } });
  expect(card.legend).toMatchObject({ bottom: 8, itemWidth: 12, textStyle: { fontFamily: "宿主字体" } });
  expect(card.series).toMatchObject([{ type: "bar" }]);
  expect((card.series as JsonObject[])[0]).not.toHaveProperty("label");
});

it("可关闭展开态字号、自动标签和动效覆写", () => {
  const option = { ...plot, animation: true, legend: { top: 4 } };
  const result = prepareInteractiveChartOption(option, {
    theme, layout: { ...expanded, scaleExpandedChrome: false, autoBarLabels: false },
    disableAnimationOnExpanded: false
  });
  expect(result.title).toMatchObject({ top: 4, textStyle: { fontSize: theme.tokens.typography.titleSize } });
  expect(result.legend).toMatchObject({ top: safeLegendTop(result.title as JsonObject["title"], 18), itemWidth: 12 });
  expect(result.animation).toBe(true);
  expect((result.series as JsonObject[])[0]).not.toHaveProperty("label");
});

it("自动标签尊重显式位置、禁用值、格式和值为空的配置", () => {
  const option = {
    ...plot, series: [
      { type: "bar", data: [2, 3], barMaxWidth: 40, label: { show: false, position: "inside", formatter: "{c} 元" } },
      { type: "bar", data: [2, 3], label: null }
    ]
  };
  const result = prepareInteractiveChartOption(option, { layout: expanded });
  expect(result.series).toMatchObject([
    { barMaxWidth: 40, label: { show: false, position: "inside", formatter: "{c} 元", fontSize: 11 } },
    { barMaxWidth: 52, label: null }
  ]);
});

it.each([false, true])("柱折组合图按显式 all-bars 决定标签错层（横向 %s）", (horizontal) => {
  const option = {
    ...plot,
    xAxis: horizontal ? plot.yAxis! : plot.xAxis!,
    yAxis: horizontal ? plot.xAxis! : plot.yAxis!,
    series: [
      { type: "bar", data: [2, 3] },
      { type: "line", data: [2, 3], animation: true, label: { show: true } }
    ]
  };
  expect((prepareInteractiveChartOption(option, { theme, layout: expanded }).series as JsonObject[])[0])
    .not.toHaveProperty("label");
  const all = { ...expanded, autoBarLabels: "all-bars" as const };
  const result = prepareInteractiveChartOption(option, { theme, layout: all });
  expect(result.series).toMatchObject([
    {
      animation: false, labelLayout: { hideOverlap: true },
      label: { position: horizontal ? "insideLeft" : "insideBottom", color: "#ffffff" }
    },
    { animation: false, label: { textBorderColor: theme.tokens.colors.surfaceStroke } }
  ]);
  expect(prepareChartRenderOptions(option, theme, "inline-svg", deriveThemeStats(option), all).series)
    .toMatchObject(result.series as JsonObject[]);
});

it("无重叠的横向纯柱图默认在柱外右侧显示标签", () => {
  const option = { ...plot, xAxis: plot.yAxis!, yAxis: plot.xAxis!, series: [null, ...(plot.series as JsonObject[])] };
  const result = prepareInteractiveChartOption(option, { theme, layout: expanded });
  expect(result.series).toMatchObject([null, { label: { position: "right", show: true } }]);
});

it("类目为空、超过阈值、系列过多或采用极坐标时不补标签", () => {
  const bars = plot.series as JsonObject[];
  const configs: JsonObject[] = [
    { ...plot, xAxis: { type: "category", data: [] } },
    { ...plot, xAxis: { type: "category", data: Array.from({ length: 26 }, (_, index) => String(index)) } },
    { ...plot, series: [...bars, ...bars, ...bars] },
    { ...plot, series: [{ ...bars[0]!, coordinateSystem: "polar" }] },
    { ...plot, xAxis: null, yAxis: null, dataset: { source: [["甲", 1]] } }
  ];
  for (const config of configs) {
    const result = prepareInteractiveChartOption(config, { layout: expanded });
    expect((result.series as JsonObject[])[0]).not.toHaveProperty("label");
  }
});

it.each(["funnel", "gauge", "sankey", "treemap", "sunburst"])("非直角坐标系列 %s 使用数据项提示", (type) => {
  const result = prepareInteractiveChartOption({
    title: { text: "图表" }, series: [{ type }]
  }, { theme, layout: expanded });
  expect(result).not.toHaveProperty("grid");
  expect(result.tooltip).toMatchObject({ trigger: "item" });
  expect(result.title).toMatchObject({ top: 10, textStyle: { fontSize: 18 } });
});

it("默认档位可运行，语义主题保持引擎的主题通道", () => {
  expect(prepareInteractiveChartOption(plot)).toMatchObject({ grid: { left: 22, right: 24 } });
  expect(prepareInteractiveChartOption({ animation: true }, { theme: "dark", layout: expanded }))
    .toEqual({ animation: false });
  expect(applyChartLayout({}, {}, deriveThemeStats({}), expanded)).toEqual({});
});

it.each([
  ["10%", 54],
  ["24%", "24%"],
  [" 20px ", 54],
  ["54px", "54px"],
  ["auto", "auto"],
  ["10bad%", "10bad%"],
  [`-${"9".repeat(400)}%`, `-${"9".repeat(400)}%`]
])("紧凑态依据实际高度保护底部图例，底边距 %s", (bottom, expected) => {
  const input = { ...plot, legend: { data: ["人数"] }, grid: { bottom } };
  const prepared = prepareInteractiveChartOption(input, {
    theme, layout: { mode: "card", width: 540, height: 320 }
  });
  expect(prepared.grid).toMatchObject({ bottom: expected });
  expect(input.grid.bottom).toBe(bottom);
});

it.each([
  [500, 64],
  [900, "10%"],
  [undefined, "10%"]
] as const)("展开态按逻辑高度 %s 比较百分比底边距", (height, expected) => {
  const input = { ...plot, legend: { bottom: 8 }, grid: { bottom: "10%" } };
  const layout = { ...expanded, ...(height === undefined ? {} : { height }) };
  expect(prepareChartRenderOptions(input, theme, "inline-svg", deriveThemeStats(input), layout).grid)
    .toMatchObject({ bottom: expected });
});

it.each([undefined, 0, -1, Infinity, NaN])("紧凑态未给可用高度 %s 时按 320 像素换算", (height) => {
  const input = { ...plot, legend: { bottom: 8 }, grid: { bottom: "16%" } };
  const layout: PlotLayout = { mode: "card", width: 540, ...(height === undefined ? {} : { height }) };
  expect(applyChartLayout(input, input, deriveThemeStats(input), layout).grid).toMatchObject({ bottom: 54 });
});

it("顶部网格按最终标题和图例下沿留白，同时保留各网格足够的显式边距", () => {
  const input: JsonObject = {
    ...plot,
    legend: [{ top: 34 }, { bottom: 8 }],
    grid: [{ top: "20px", bottom: "8%" }, { top: "24%", bottom: "20%" }]
  };
  const prepared = prepareInteractiveChartOption(input, { theme, layout: { ...expanded, height: 680 } });
  expect(prepared.grid).toEqual([
    expect.objectContaining({ top: expect.any(Number), bottom: 64 }),
    expect.objectContaining({ top: "24%", bottom: "20%" })
  ]);
  expect((prepared.grid as Array<{ top: number }>)[0]!.top).toBeGreaterThanOrEqual(80);
  const card = prepareInteractiveChartOption(input, { theme, layout: { mode: "card", width: 540, height: 320 } });
  expect(card.grid).toMatchObject([{ bottom: 54 }, { bottom: "20%" }]);
});

it("保留没有可见标题或图例冲突的字符串留白", () => {
  const input = {
    ...plot, title: { show: false }, legend: [{ top: 8, show: false }, { bottom: 8, show: false }],
    grid: { top: "2%", bottom: "2%", left: "3px", right: "2%" }
  };
  const layout: PlotLayout = { mode: "card", width: 540, height: 320 };
  expect(applyChartLayout(input, input, deriveThemeStats(input), layout).grid).toMatchObject(input.grid);
  const withTitle = { ...input, title: { text: "人数" } };
  expect(applyChartLayout(withTitle, withTitle, deriveThemeStats(withTitle), layout).grid)
    .toMatchObject({ ...input.grid, top: 44 });
});

it("为堆叠柱图和饼图注入展示分层占比与合计的安全 Tooltip 格式化器", () => {
  const stacked = prepareInteractiveChartOption({
    xAxis: { type: "category", data: ["一厂", "二厂"] },
    yAxis: [null, { type: "value" }],
    series: [
      { name: "正常", type: "bar", stack: "total", data: [80, 50] },
      { name: "异常", type: "bar", stack: "total", data: [20, 50] },
      { type: "bar", stack: "total", data: [1, 2] },
      { name: "趋势", type: "line", data: [5, 6] }
    ]
  }, { theme });
  expect((stacked.tooltip as { renderMode?: string }).renderMode).toBe("richText");
  const fmt = (stacked.tooltip as { formatter?: (p: unknown) => string })?.formatter;
  expect(fmt).toBeTypeOf("function");
  const richTextOut = fmt!([
    { axisValueLabel: "一厂<script>", seriesName: "正常", value: 80, marker: "<span style=\"color:red\"></span>" },
    { seriesName: "异常", value: 20, marker: "•" },
    { value: null },
    { seriesName: "趋势", value: 5, marker: "•" }
  ]);
  // richText 模式下绝不透传 HTML 标签或 HTML 实体，并净化 HTML marker
  expect(richTextOut).not.toMatch(/<\/?(?:div|b|span)\b/iu);
  expect(richTextOut).not.toContain("&lt;");
  expect(richTextOut).toContain("● 正常: 80 (80.0%)");
  expect(richTextOut).toContain("80.0%");
  expect(richTextOut).toContain("20.0%");
  expect(richTextOut).toContain("趋势");
  expect(richTextOut).toContain("合计: 100");
  // 单对象参数、空数组与无标题分支
  expect(fmt!({ name: "", value: 10 })).toContain("10");
  expect(fmt!([])).toBe("");

  // 显式指定 renderMode: "html" 且无安全覆盖时仍走转义 HTML 分支
  const htmlExplicit = prepareInteractiveChartOption({
    tooltip: { renderMode: "html" },
    xAxis: { type: "category", data: ["一厂"] },
    yAxis: { type: "value" },
    series: [
      { name: "正常", type: "bar", stack: "total", data: [80] },
      { name: "异常", type: "bar", stack: "total", data: [20] },
      { name: "空值", type: "bar", stack: "total", data: [null] },
      { name: "参考", type: "line", data: [5] }
    ]
  });
  const htmlFmt = (htmlExplicit.tooltip as { formatter?: (p: unknown) => string })?.formatter;
  const htmlOut = htmlFmt!([
    { axisValueLabel: "一厂<script>", seriesName: "正常", value: 80, marker: "•" },
    { seriesName: "空值", value: null },
    { seriesName: "参考", value: 5 }
  ]);
  expect(htmlOut).toContain("&lt;script&gt;");
  expect(htmlOut).toContain("<b>80</b>");
  expect(htmlOut).toContain("空值: -");
  expect(htmlOut).toContain("参考: <b>5</b>");

  const pctHtmlExplicit = prepareInteractiveChartOption({
    tooltip: { renderMode: "html" },
    xAxis: { type: "category", data: ["一厂"] },
    yAxis: { type: "value", axisLabel: { formatter: "{value}%" } },
    series: [
      { name: "正常", type: "bar", stack: "total", data: [60] },
      { name: "异常", type: "bar", stack: "total", data: [40] }
    ]
  });
  const pctHtmlFmt = (pctHtmlExplicit.tooltip as { formatter?: (p: unknown) => string })?.formatter;
  expect(pctHtmlFmt!([{ axisValueLabel: "一厂", seriesName: "正常", value: 60 }])).toContain("<b>60%</b>");
  expect(pctHtmlFmt!([])).toBe("");

  // 显式 tooltip.formatter 时不覆盖
  const explicitTooltip = prepareInteractiveChartOption({
    xAxis: { type: "category", data: ["一厂"] },
    tooltip: { formatter: "{b}: {c}" },
    series: [{ type: "pie", data: [{ name: "一厂", value: 1 }] }]
  }, { theme });
  expect((explicitTooltip.tooltip as { formatter?: unknown }).formatter).toBe("{b}: {c}");

  const pctStacked = prepareInteractiveChartOption({
    xAxis: { type: "category", data: ["一厂"] },
    yAxis: { type: "value", min: 0, max: 100, axisLabel: { formatter: "{value}%" } },
    series: [
      { name: "正常", type: "bar", stack: "total", data: [75.5] },
      { name: "异常", type: "bar", stack: "total", data: [24.5] }
    ]
  });
  const pctFmt = (pctStacked.tooltip as { formatter?: (p: unknown) => string })?.formatter;
  const pctOut = pctFmt!([
    { axisValueLabel: "一厂", seriesName: "正常", value: 75.5, marker: "•" },
    { axisValueLabel: "一厂", seriesName: "异常", value: 24.5, marker: "•" }
  ]);
  expect(pctOut).not.toMatch(/<\/?(?:div|b|span)\b/iu);
  expect(pctOut).toContain("75.5%");
  expect(pctOut).not.toContain("合计:");

  const pieOpt = prepareInteractiveChartOption({
    series: [{ type: "pie", name: "分厂人数", data: [{ name: "一厂", value: 60 }, { name: "二厂", value: 40 }] }]
  }, { theme });
  const pieFmt = (pieOpt.tooltip as { formatter?: (p: unknown) => string })?.formatter;
  expect(pieFmt).toBeTypeOf("function");
  const pieText = pieFmt!({
    seriesName: "分厂人数",
    name: "手表体征",
    value: 60,
    percent: 60,
    marker: "<span style=\"display:inline-block\"></span>"
  });
  expect(pieText).not.toMatch(/<\/?(?:div|b|span)\b/iu);
  expect(pieText).toContain("分厂人数\n● 手表体征: 60 (60.0%)");
  expect(pieFmt!({})).toContain("-");

  const pieHtmlOpt = prepareInteractiveChartOption({
    tooltip: { renderMode: "html" },
    series: [{ type: "pie", name: "分厂人数", data: [{ name: "一厂", value: 60 }] }]
  });
  const pieHtmlFmt = (pieHtmlOpt.tooltip as { formatter?: (p: unknown) => string })?.formatter;
  expect(pieHtmlFmt!({ seriesName: "分厂", name: "一厂", value: 60, percent: 100, marker: "•" })).toContain("<b>60</b> (100.0%)");
  expect(pieHtmlFmt!({})).toContain("<b>-</b>");

  // 覆盖带自定义 formatter/rotate 的横轴 + 底部图例防重叠计算分支（含 marker 带空格、30°倾斜、dataset 无 axis.data 分支）
  expect(fmt!({ axisValueLabel: "二厂", seriesName: "正常", value: 10, marker: "● " })).toContain("● 正常: 10");
  const rotatedWithFormatter = prepareInteractiveChartOption({
    legend: { bottom: 10 },
    xAxis: [
      { type: "value" },
      { type: "category", data: ["长标签一二三四五六", "短标签"], axisLabel: { rotate: 30, formatter: "{value}", margin: 12, fontSize: 13 } },
      { type: "category", data: Array.from({ length: 14 }, (_, i) => `单位编码名称${i}`) }
    ],
    yAxis: { type: "value" },
    series: [{ type: "bar", data: [10, 20] }]
  });
  expect((rotatedWithFormatter.grid as { bottom: number }).bottom).toBeGreaterThan(80);

  // 触发 autoTilt=30° 且 count < 14，以及 dataset 模式下无 axis.data 回退 stats.categoryCount
  const tilt30 = prepareInteractiveChartOption({
    legend: { bottom: 8 },
    xAxis: { type: "category", data: ["一二三四五六七", "八", "九", "十", "十一"] },
    yAxis: { type: "value" },
    series: [{ type: "bar", data: [1, 2, 3, 4, 5] }]
  }, { layout: { mode: "card", width: 260 } });
  expect((tilt30.grid as { bottom: number }).bottom).toBeGreaterThan(54);

  const tilt14Compact = prepareInteractiveChartOption({
    legend: { bottom: 8 },
    xAxis: { type: "category", data: Array.from({ length: 14 }, (_, i) => `一二三四${i}`) },
    yAxis: { type: "value" },
    series: [{ type: "bar", data: Array.from({ length: 14 }, (_, i) => i + 1) }]
  }, { layout: { mode: "card", width: 600 } });
  expect((tilt14Compact.grid as { bottom: number }).bottom).toBeGreaterThan(54);

  const datasetBottom = prepareInteractiveChartOption({
    legend: { bottom: 8 },
    xAxis: { type: "category" },
    yAxis: { type: "value" },
    dataset: { source: [["名称", "值"], ["甲", 2]] },
    series: [{ type: "bar" }]
  });
  expect((datasetBottom.grid as { bottom: number }).bottom).toBe(54);
});
