import { init, type EChartsOption } from "echarts";
import {
  normalizeAndValidateEChartsOption,
  prepareInteractiveChartOption,
  validateAndApplyEChartsOptionDefaults
} from "@tidaltolabs/markdown-echarts";

const base = {
  title: { text: "Quarterly revenue", subtext: "Report" },
  legend: { top: 6 },
  xAxis: { type: "category", data: ["Q1", "Q2", "Q3"] },
  yAxis: { type: "value", max: 100 }
};
const bar = { type: "bar", name: "Revenue", data: [24, 51, 36], label: { formatter: "B {c}" } };
const samples = [
  { selector: "#columns", series: [bar], autoBarLabels: "pure-bar" },
  {
    selector: "#combo", autoBarLabels: "all-bars",
    series: [bar, { type: "line", name: "Margin", data: bar.data, label: { show: true, formatter: "L {c}" } }]
  }
] as const;

await document.fonts.ready;
for (const { selector, series, autoBarLabels } of samples) {
  const host = document.querySelector<HTMLElement>(selector)!;
  const input = validateAndApplyEChartsOptionDefaults(normalizeAndValidateEChartsOption({ ...base, series }));
  const option = prepareInteractiveChartOption(input, {
    theme: "aurora-glass",
    layout: { width: host.clientWidth, mode: "expanded", fontFamily: "DejaVu Sans", autoBarLabels }
  });
  init(host, undefined, { renderer: "svg" }).setOption(option as EChartsOption);
}
document.querySelector("#charts")!.setAttribute("data-state", "ready");
