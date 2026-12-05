import MarkdownIt from "markdown-it";
import { markdownItECharts } from "@tidaltolabs/markdown-echarts";
import {
  disposeEChartsBlocks,
  renderEChartsBlocks,
  type EChartsOutputMode
} from "@tidaltolabs/markdown-echarts/browser";
import "@tidaltolabs/markdown-echarts/styles.css";

/** 通过相同的有效围栏对比各主题，按场景加入用户显式样式。 */
function chartFence(theme: string, caption: string, explicitColor?: string) {
  const longCategory = "年度非常长的类目名称，需要在紧凑视图换行";
  return `
\`\`\`echarts
theme: ${theme}
caption: ${caption}
height: ${query.get("scenario") === "wide" ? "980px" : "220px"}
option:
  textStyle: { fontFamily: DejaVu Sans }
  grid: { left: 52, right: 24, top: 24, bottom: 36 }
  xAxis: { type: category, data: [${query.get("scenario") === "layout" ? JSON.stringify(longCategory) : "Q1"}, Q2, Q3] }
  yAxis: { type: value, max: 60, interval: 20 }
  series:
    - type: bar
      data: [24, 51, 36]
${explicitColor ? `      itemStyle: { color: "${explicitColor}" }` : ""}
\`\`\`
`;
}

/** 用同一组归一化数值构造原本会重叠的双轴柱线标签。 */
function dualAxisFence(theme: string) {
  const annotationColor = theme === "midnight-glass" ? "#94a3b8" : "#64748b";
  return `
\`\`\`echarts
theme: ${theme}
caption: ${theme}
height: 340px
option:
  textStyle: { fontFamily: DejaVu Sans }
  title: { text: Revenue and margin, subtext: Quarterly results, top: 9, textStyle: { fontSize: 20 }, subtextStyle: { color: "${annotationColor}" } }
  legend: { top: 6 }
  xAxis: { type: category, data: [Q1, Q2, Q3, Q4] }
  yAxis:
    - { type: value, name: Revenue (k), max: 100, nameTextStyle: { color: "${annotationColor}" } }
    - { type: value, name: Margin (%), max: 100, nameTextStyle: { color: "${annotationColor}" } }
  series:
    - type: bar
      name: Revenue
      data: [32, 64, 48, 80]
      label: { show: true, position: top, formatter: "B {c}" }
    - type: line
      name: Margin
      yAxisIndex: 1
      data: [32, 64, 48, 80]
      label: { show: true, formatter: "L {c}" }
\`\`\`
`;
}

/** 扩展系列夹具共用尺寸与字体，保证 Chromium 渲染基准稳定。 */
function seriesFence(theme: string, caption: string, option: string) {
  return `
\`\`\`echarts
theme: ${theme}
caption: ${caption}
height: 280px
option:
  textStyle: { fontFamily: DejaVu Sans }
${option}
\`\`\`
`;
}

/** 漏斗与桑基共用可视基准和真实悬浮验证样例。 */
function flowFences() {
  return seriesFence("aurora-glass", "Funnel", `  title: { text: Conversion funnel }
  tooltip: { formatter: "{b}: {c} leads" }
  series:
    - type: funnel
      name: Conversion
      top: 44
      bottom: 16
      label: { show: true, position: inside }
      data:
        - { name: Visitors, value: 120 }
        - { name: Signups, value: 96 }
        - { name: Trials, value: 70 }
        - { name: Subscribers, value: 48 }`)
    + seriesFence("midnight-glass", "Sankey", `  title: { text: Publishing flow }
  tooltip: { formatter: "{b}: {c} units" }
  series:
    - type: sankey
      name: Publishing
      left: 28
      right: 110
      top: 46
      bottom: 18
      label: { color: "#e2e8f0" }
      data:
        - { name: Drafts }
        - { name: Reviewed }
        - { name: Published }
        - { name: Deferred }
      links:
        - { source: Drafts, target: Reviewed, value: 90 }
        - { source: Reviewed, target: Published, value: 64 }
        - { source: Reviewed, target: Deferred, value: 26 }`);
}

/** 将缺省边界和完整中文外侧标签一起交给图表运行时。 */
function seriesBoundsFences() {
  return seriesFence("aurora-glass", "Sankey bounds", `  animation: false
  title: { text: Source availability, subtext: Recovery pipeline }
  series:
    - type: sankey
      itemStyle: { color: "#21689f" }
      data:
        - { name: Source }
        - { name: "数据源不可用(需运维介入)" }
      links: [{ source: Source, target: "数据源不可用(需运维介入)", value: 10 }]`)
    + seriesFence("aurora-glass", "Funnel bounds", `  animation: false
  title: { text: Collection funnel, subtext: Sample results }
  legend: { top: 6, data: [Collected] }
  series:
    - type: funnel
      data:
        - { name: "自动检查命中设备总量", value: 99, itemStyle: { color: "#316ad1" } }
        - { name: Collected, value: 14 }`)
    + seriesFence("aurora-glass", "Treemap bounds", `  animation: false
  title: { text: Device groups, subtext: Relative size }
  series:
    - type: treemap
      name: All devices
      data:
        - { name: Primary, value: 7, itemStyle: { color: "#2d9166" } }
        - { name: Backup, value: 4 }`);
}

/** 检查层级图的分隔效果，以及深浅主题的散点填充和描边。 */
function hierarchyAndScatterFences() {
  const hierarchy = `      data:
        - name: Capture
          children: [{ name: Web, value: 16 }, { name: Desktop, value: 14 }]
        - name: Output
          children: [{ name: PDF, value: 20 }, { name: SVG, value: 12 }]`;
  const scatter = `  title: { text: Sample distribution }
  xAxis: { type: value, min: 0, max: 10 }
  yAxis: { type: value, min: 0, max: 10 }
  series:
    - type: scatter
      symbolSize: 24
      data: [[2, 3], [5, 7], [8, 4]]`;
  return seriesFence("midnight-glass", "Treemap", `  title: { text: Content breakdown }
  series:
    - type: treemap
      top: 44
      bottom: 16
      breadcrumb: { show: false }
${hierarchy}`)
    + seriesFence("midnight-glass", "Sunburst", `  title: { text: Content breakdown }
  series:
    - type: sunburst
      center: ["50%", "55%"]
      radius: ["19%", "78%"]
${hierarchy}`)
    + seriesFence("aurora-glass", "Light scatter", scatter)
    + seriesFence("midnight-glass", "Dark scatter", scatter);
}

const query = new URLSearchParams(location.search);
const requestedMode = query.get("mode");
const outputMode: EChartsOutputMode = requestedMode === "interactive" || requestedMode === "svg-image" || requestedMode === "png-image"
  ? requestedMode
  : "inline-svg";
const markdown = new MarkdownIt().use(markdownItECharts);
const charts = document.querySelector<HTMLElement>("#charts")!;
const dispose = document.querySelector<HTMLButtonElement>("#dispose")!;
const themes = ["vintage", "dark-classic", "aurora-glass", "midnight-glass", "editorial"];
const scenario = query.get("scenario");

let source: string;
if (query.get("scenario") === "compatibility") {
  source = chartFence("unknown", "Unknown theme")
    + chartFence("aurora-glass", "Explicit preset style", "#db2777")
    + chartFence("vintage", "Explicit native style", "#15803d");
} else if (query.get("scenario") === "dual-axis") {
  source = dualAxisFence("aurora-glass") + dualAxisFence("midnight-glass");
} else if (query.get("scenario") === "flow") {
  source = flowFences();
} else if (scenario === "series-bounds") {
  source = seriesBoundsFences();
} else if (query.get("scenario") === "hierarchy-and-scatter") {
  source = hierarchyAndScatterFences();
} else if (scenario === "bottom-margin") {
  source = ["10%", "24%"].map(bottom => seriesFence("aurora-glass", bottom, `  grid: { bottom: "${bottom}" }
  legend: { bottom: 8 }
  xAxis: { type: category, data: [North, Central, South] }
  yAxis: { type: value, max: 100 }
  series:
    - { type: bar, name: Revenue, data: [24, 51, 36] }`)).join("");
} else if (scenario === "wide-horizontal") {
  const categories = Array.from({ length: 20 }, (_, index) => `Category ${index + 1}`);
  source = seriesFence("aurora-glass", "Expanded horizontal chart", `  xAxis: { type: value }
  yAxis: { type: category, data: ${JSON.stringify(categories)} }
  series:
    - type: bar
      data: ${JSON.stringify(categories.map((_, index) => index + 1))}`);
} else if (outputMode === "inline-svg") {
  source = themes.map((theme) => chartFence(theme, theme)).join("")
    + chartFence("dark", "dark");
} else {
  source = chartFence("aurora-glass", "aurora-glass");
}

charts.innerHTML = markdown.render(source);
for (const figure of charts.querySelectorAll("figure")) {
  const caption = figure.querySelector("figcaption")?.textContent;
  if (caption && ["midnight-glass", "Sankey", "Treemap", "Sunburst", "Dark scatter"].includes(caption)) {
    figure.classList.add("dark-preview");
  }
}
if (query.get("scenario") === "motion") {
  const heights = new Set<number>();
  const deadline = performance.now() + 3_000;
  const sample = () => {
    const bar = charts.querySelector<SVGPathElement>('svg path[fill^="url(#"]');
    const height = bar?.getBBox().height;
    if (height !== undefined && height > 0) {
      heights.add(height);
      charts.dataset.barHeights = String(heights.size);
    }
    if (heights.size < 3 && performance.now() < deadline) {
      requestAnimationFrame(sample);
    }
  };
  requestAnimationFrame(sample);
}
const requestedWidth = query.get("targetWidth");
const layoutMode = scenario === "wide" || scenario === "wide-horizontal" || query.get("layoutMode") === "expanded"
  ? "expanded"
  : "card";
if (scenario === "layout" || scenario === "series-bounds") {
  charts.style.width = scenario === "layout" ? "320px" : `${Number(requestedWidth ?? 320) + 22}px`;
  charts.style.gridTemplateColumns = "minmax(0, 1fr)";
}
const outcomes = await renderEChartsBlocks(charts, {
  outputMode,
  concurrency: 1,
  ...(query.get("renderer") === "canvas" ? { interactiveRenderer: "canvas" as const } : {}),
  ...(requestedWidth ? { layoutMode, targetWidth: Number(requestedWidth) } : {}),
  ...(scenario === "wide-horizontal" ? { layoutMode } : {})
});
charts.dataset.state = outcomes.every(({ success }) => success) ? "ready" : "error";

if (outputMode === "interactive") {
  dispose.hidden = false;
  dispose.addEventListener("click", () => disposeEChartsBlocks(charts));
}
