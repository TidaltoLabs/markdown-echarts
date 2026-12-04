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
  return `
\`\`\`echarts
theme: ${theme}
caption: ${caption}
height: 220px
option:
  textStyle: { fontFamily: DejaVu Sans }
  grid: { left: 52, right: 24, top: 24, bottom: 36 }
  xAxis: { type: category, data: [Q1, Q2, Q3] }
  yAxis: { type: value, max: 60, interval: 20 }
  series:
    - type: bar
      data: [24, 51, 36]
${explicitColor ? `      itemStyle: { color: "${explicitColor}" }` : ""}
\`\`\`
`;
}

const query = new URLSearchParams(location.search);
const requestedMode = query.get("mode");
const outputMode: EChartsOutputMode = requestedMode === "interactive" || requestedMode === "svg-image"
  ? requestedMode
  : "inline-svg";
const markdown = new MarkdownIt().use(markdownItECharts);
const charts = document.querySelector<HTMLElement>("#charts")!;
const dispose = document.querySelector<HTMLButtonElement>("#dispose")!;
const themes = ["vintage", "dark-classic", "aurora-glass", "midnight-glass", "editorial"];

let source: string;
if (query.get("scenario") === "compatibility") {
  source = chartFence("unknown", "Unknown theme")
    + chartFence("aurora-glass", "Explicit preset style", "#db2777")
    + chartFence("vintage", "Explicit native style", "#15803d");
} else if (outputMode === "inline-svg") {
  source = themes.map((theme) => chartFence(theme, theme)).join("")
    + chartFence("dark", "dark");
} else {
  source = chartFence("aurora-glass", "aurora-glass");
}

charts.innerHTML = markdown.render(source);
for (const figure of charts.querySelectorAll("figure")) {
  if (figure.querySelector("figcaption")?.textContent === "midnight-glass") {
    figure.classList.add("dark-preview");
  }
}
const outcomes = await renderEChartsBlocks(charts, { outputMode, concurrency: 1 });
charts.dataset.state = outcomes.every(({ success }) => success) ? "ready" : "error";

if (outputMode === "interactive") {
  dispose.hidden = false;
  dispose.addEventListener("click", () => disposeEChartsBlocks(charts));
}
