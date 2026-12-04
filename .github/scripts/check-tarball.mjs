import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [archive] = process.argv.slice(2);
if (!archive) {
  throw new Error("请指定待验证的 npm 压缩包路径");
}

const consumer = mkdtempSync(join(tmpdir(), "markdown-echarts-consumer-"));
try {
  writeFileSync(join(consumer, "package.json"), '{"private":true,"type":"module"}\n');
  execFileSync("pnpm", ["add", "--ignore-scripts", resolve(archive)], {
    cwd: consumer,
    stdio: "inherit"
  });
  mkdirSync(join(consumer, "themes"));
  writeFileSync(join(consumer, "themes", "brand.yaml"), [
    "kind: preset", "name: brand-theme", "extends: aurora-glass",
    "meta: { label: 品牌主题, mode: light, aliases: [brand] }", ""
  ].join("\n"));
  execFileSync("pnpm", [
    "exec", "markdown-echarts", "compile-themes", "--themes", "themes",
    "--out", "generated/chart-themes.mjs"
  ], { cwd: consumer, stdio: "inherit" });
  execFileSync(process.execPath, ["--input-type=module", "-"], {
    cwd: consumer,
    stdio: ["pipe", "inherit", "inherit"],
    input: `
      import assert from "node:assert/strict";
      import { readFileSync } from "node:fs";
      import { markdownItECharts, parseEChartsFence } from "@tidaltolabs/markdown-echarts";
      import { renderEChartsBlocks } from "@tidaltolabs/markdown-echarts/browser";
      import { compileThemes } from "@tidaltolabs/markdown-echarts/build";
      import registry from "./generated/chart-themes.mjs";

      assert.equal(typeof markdownItECharts, "function");
      assert.equal(typeof renderEChartsBlocks, "function");
      assert.equal(typeof compileThemes, "function");
      assert.equal(registry.paths["./themes/brand.yaml"], "brand-theme");
      const fence = "theme: brand\\noption:\\n  series: [{type: bar, data: [1]}]\\n";
      assert.equal(parseEChartsFence(fence, { themeRegistry: registry }).theme, "brand-theme");
      assert.match(readFileSync("./generated/chart-themes.d.mts", "utf8"), /CompiledThemeRegistry/u);
      const browserEntry = new URL(import.meta.resolve("@tidaltolabs/markdown-echarts/browser"));
      const browserTypes = new URL("./browser/types.d.ts", browserEntry);
      assert.match(readFileSync(browserTypes, "utf8"), /"png-image"/u);
      assert.match(readFileSync(browserTypes, "utf8"), /interactiveRenderer/u);
      const canvasEntry = new URL("./browser/canvas-engine.js", browserEntry);
      const { defaultEChartsCanvasEngine } = await import(canvasEntry.href);
      assert.equal(typeof defaultEChartsCanvasEngine.init, "function");
      const styles = new URL(import.meta.resolve("@tidaltolabs/markdown-echarts/styles.css"));
      assert.match(readFileSync(styles, "utf8"), /\\.md-echarts-host/u);
      assert.match(readFileSync(styles, "utf8"), /\\.md-echarts-png-image/u);
    `
  });
  console.log("已从 npm 压缩包验证 Markdown、浏览器、样式、构建 API 与 CLI");
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
