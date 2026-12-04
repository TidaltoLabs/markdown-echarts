import { renderEChartsBlocks } from "@tidaltolabs/markdown-echarts/browser";
import "@tidaltolabs/markdown-echarts/styles.css";
import registry from "./generated/chart-themes.mjs";

const chart = document.querySelector("#charts");
window.renderProjectThemeFixture = async (html) => {
  chart.innerHTML = html;
  const [outcome] = await renderEChartsBlocks(chart, { themeRegistry: registry });
  return outcome.success ? "ready" : outcome.error.message;
};
