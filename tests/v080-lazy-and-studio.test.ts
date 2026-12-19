import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ensureSeriesRegistered,
  getRegisteredEChartsExtensions
} from "../src/browser/engine.js";
import { resolvePresetSourceMetadata } from "../src/theme/core-metadata.js";
import {
  describeCoreEChartsThemes,
  listCoreThemes,
  resolveCoreThemeReference,
  resolveThemeAsync
} from "../src/theme/core-registry.js";
import { loadOfficialTheme } from "../src/theme/official/loader.js";
import { officialThemeMetadata } from "../src/theme/official/metadata.js";
import {
  appendEChartsSampleSeries,
  appendEChartsSeries,
  DEFAULT_ECHARTS_TEMPLATES,
  inspectEChartsYaml,
  patchEChartsYaml
} from "../src/studio/index.js";
import "../src/register-all.js";

describe("markdown-echarts v0.8.0 按需注册、主题拆分与 ./studio", () => {
  it("ensureSeriesRegistered 仅注册 option 实际用到的系列与扩展组件并支持幂等并发去重", async () => {
    await ensureSeriesRegistered(null);
    await ensureSeriesRegistered({});
    await ensureSeriesRegistered({ series: [null, {}] });
    await ensureSeriesRegistered({
      series: [{ type: "pie", data: [{ name: "A", value: 10 }] }]
    });
    const afterPie = getRegisteredEChartsExtensions();
    expect(afterPie).toContain("chart:pie");
    expect(afterPie).not.toContain("chart:chord");
    expect(afterPie).not.toContain("chart:candlestick");

    // 覆盖单对象 series、未知系列、幂等重入与全部扩展组件
    await Promise.all([
      ensureSeriesRegistered({
        series: { type: "unknown-chart-type", markLine: { data: [] } }
      }),
      ensureSeriesRegistered({
        polar: {},
        radar: { indicator: [{ name: "Q1", max: 100 }] },
        calendar: {},
        toolbox: {},
        dataZoom: [],
        visualMap: {},
        series: [
          { type: "line", markPoint: {}, markLine: {}, markArea: {} },
          { type: "bar" },
          { type: "scatter" },
          { type: "radar" },
          { type: "heatmap" },
          { type: "boxplot" },
          { type: "candlestick" },
          { type: "tree" },
          { type: "treemap" },
          { type: "sunburst" },
          { type: "graph" },
          { type: "sankey" },
          { type: "chord" },
          { type: "funnel" },
          { type: "gauge" },
          { type: "pictorialBar" }
        ]
      }),
      ensureSeriesRegistered({
        polar: {},
        series: [{ type: "line" }]
      })
    ]);
    await ensureSeriesRegistered({ series: [{ type: "pie" }] });
    // 并发加载同一官方主题触发 in-flight 去重
    const [m1, m2] = await Promise.all([loadOfficialTheme("macarons"), loadOfficialTheme("macarons")]);
    expect(m1).toBe(m2);

    const allExts = getRegisteredEChartsExtensions();
    expect(allExts).toContain("chart:chord");
    expect(allExts).toContain("comp:visualMap");
    expect(allExts).toContain("comp:markArea");
  });

  it("core-registry 轻量元数据、编译期注册表与全 36 套按需加载官方主题结果一致", async () => {
    const metas = describeCoreEChartsThemes();
    expect(metas.length).toBeGreaterThanOrEqual(42);
    expect(listCoreThemes().length).toBe(metas.length);

    expect(resolveCoreThemeReference("tech-blue")).toBe("tech-blue");
    expect(() => resolveCoreThemeReference("no-such-theme-xyz")).toThrow(/未知主题/);
    expect(() => resolveCoreThemeReference("./missing.yaml")).toThrow(/未知主题引用/);
    expect(() => resolveCoreThemeReference("InvalidName!")).toThrow(/语法无效/);
    expect(() =>
      resolveCoreThemeReference("foo", { version: 2 } as never)
    ).toThrow(/不支持的编译期主题注册表版本/);
    await expect(resolveThemeAsync("BadName!")).rejects.toThrow(/语法无效/);
    await expect(resolveThemeAsync("no-such-theme-xyz")).rejects.toThrow(/未知主题/);

    // 编译期注册表覆盖 native / preset / alias / path 分支
    const customRegistry = {
      version: 1 as const,
      aliases: { myAlias: "custom-nat" },
      paths: { "./custom.yaml": "custom-nat" },
      themes: {
        "custom-nat": {
          name: "custom-nat",
          version: 1 as const,
          kind: "native" as const,
          tokens: {},
          native: { darkMode: true, backgroundColor: "#222222" }
        },
        "custom-nat-empty": {
          name: "custom-nat-empty",
          version: 1 as const,
          kind: "native" as const,
          tokens: {},
          native: {}
        },
        "custom-preset": {
          name: "custom-preset",
          version: 1 as const,
          kind: "preset" as const,
          meta: { label: "自定义预设", mode: "dark" as const },
          tokens: {
            colors: {
              canvasBg: "transparent",
              text: "#fff",
              mutedText: "#aaa",
              gridLine: "#333",
              axisLine: "#555",
              tooltipBg: "#111",
              tooltipBorder: "#333",
              tooltipText: "#fff",
              palette: [{ solid: "#4f46e5" }]
            },
            typography: { fontFamily: "sans-serif" },
            geometry: { barRadius: 4, lineWidth: 2, symbolSize: 6 }
          }
        },
        "custom-preset-light": {
          name: "custom-preset-light",
          version: 1 as const,
          kind: "preset" as const,
          meta: { label: "亮预设", mode: "light" as const },
          tokens: {
            colors: {
              canvasBg: "#fafafa",
              text: "#111",
              mutedText: "#666",
              gridLine: "#eee",
              axisLine: "#ccc",
              tooltipBg: "#fff",
              tooltipBorder: "#ddd",
              tooltipText: "#111",
              palette: [{ solid: "#2563eb" }]
            },
            typography: { fontFamily: "sans-serif" },
            geometry: { barRadius: 4, lineWidth: 2, symbolSize: 6 }
          }
        },
        "custom-preset-export": {
          name: "custom-preset-export",
          version: 1 as const,
          kind: "preset" as const,
          meta: { label: "显式导出底", mode: "light" as const },
          tokens: {
            colors: {
              canvasBg: "transparent",
              exportBg: "#f8fafc",
              text: "#111",
              mutedText: "#666",
              gridLine: "#eee",
              axisLine: "#ccc",
              tooltipBg: "#fff",
              tooltipBorder: "#ddd",
              tooltipText: "#111",
              palette: [{ solid: "#2563eb" }]
            },
            typography: { fontFamily: "sans-serif" },
            geometry: { barRadius: 4, lineWidth: 2, symbolSize: 6 }
          }
        }
      }
    };
    expect(resolveCoreThemeReference("myAlias", customRegistry)).toBe("custom-nat");
    expect(resolveCoreThemeReference("./custom.yaml", customRegistry)).toBe("custom-nat");
    expect(listCoreThemes(customRegistry).some((m) => m.name === "custom-nat")).toBe(true);
    expect(describeCoreEChartsThemes(customRegistry).some((m) => m.name === "custom-nat")).toBe(true);
    expect((await resolveThemeAsync("custom-nat", customRegistry)).kind).toBe("definition");

    // 校验全 36 套官方主题动态加载、缓存命中与未知主题
    expect(await loadOfficialTheme("toString")).toBeUndefined();
    expect(await loadOfficialTheme("not-found")).toBeUndefined();
    for (const meta of officialThemeMetadata) {
      const loaded = await loadOfficialTheme(meta.name);
      expect(loaded?.name).toBe(meta.name);
    }
    const resolved1 = await resolveThemeAsync("tech-blue");
    const resolved2 = await resolveThemeAsync("tech-blue");
    expect(resolved1.kind).toBe("definition");
    expect(resolved2).toBeDefined();
    expect((await resolveThemeAsync("dark")).kind).toBe("semantic");
    expect((await resolveThemeAsync("editorial")).kind).toBe("definition");
  });

  it("./studio 支持保留注释、无 option 包装、四向图例、双 Y 轴、追加系列与安全退化", () => {
    expect(DEFAULT_ECHARTS_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    for (const tpl of DEFAULT_ECHARTS_TEMPLATES) {
      const inspected = inspectEChartsYaml(tpl.code);
      expect(inspected.height).toBeTruthy();
      expect(inspected.theme).toBeTruthy();
    }

    const bareYaml = [
      "# 自定义图表注释",
      "customUnknownMeta: keep-me",
      "xAxis:",
      "  type: category",
      "  data: [一月, 二月, 三月]",
      "yAxis:",
      "  type: value",
      "series:",
      "  - name: 销量",
      "    type: bar",
      "    data: [10, 20, 30]"
    ].join("\n");

    const wrapped = patchEChartsYaml(bareYaml, {
      titleText: "月度统计: 2026",
      titleSubtext: "副标题",
      caption: "图 1",
      height: "58mm",
      theme: "light",
      xAxisName: "月份",
      yAxisName: "件数",
      dataLabelShow: true
    });
    expect(wrapped).toContain("# 自定义图表注释");
    expect(wrapped).toContain("option:");

    const state1 = inspectEChartsYaml(wrapped);
    expect(state1.titleText).toBe("月度统计: 2026");
    expect(state1.xAxisName).toBe("月份");
    expect(state1.yAxisName).toBe("件数");
    expect(state1.dataLabelShow).toBe(true);

    const leftLegend = patchEChartsYaml(wrapped, { legendShow: true, legendPosition: "left" });
    expect(inspectEChartsYaml(leftLegend).legendPosition).toBe("left");
    const rightLegend = patchEChartsYaml(leftLegend, { legendPosition: "right" });
    expect(inspectEChartsYaml(rightLegend).legendPosition).toBe("right");
    const bottomLegend = patchEChartsYaml(rightLegend, { legendPosition: "bottom" });
    expect(inspectEChartsYaml(bottomLegend).legendPosition).toBe("bottom");
    const topHidden = patchEChartsYaml(bottomLegend, { legendShow: false, legendPosition: "top" });
    expect(inspectEChartsYaml(topHidden).legendShow).toBe(false);

    const dual = patchEChartsYaml(wrapped, {
      dualYAxis: true,
      yAxisName: "金额（万元）",
      yAxisRightName: "增速（%）",
      dataLabelShow: false,
      titleSubtext: ""
    });
    expect(inspectEChartsYaml(dual).dualYAxis).toBe(true);
    const backSingle = patchEChartsYaml(dual, { dualYAxis: false, yAxisName: "单轴指标" });
    expect(inspectEChartsYaml(backSingle).dualYAxis).toBe(false);

    const withSecond = appendEChartsSeries(wrapped);
    expect(inspectEChartsYaml(withSecond).seriesCount).toBe(2);
    expect(appendEChartsSampleSeries("option:\n  title:\n    text: 空")).toContain("text: 空");

    const pie = [
      "option:",
      "  series:",
      "    - name: 占比",
      "      type: pie",
      "      data:",
      "        - name: A",
      "          value: 40",
      "        - name: B",
      "          value: 60"
    ].join("\n");
    expect(appendEChartsSampleSeries(pie)).toContain("- name: 其他新增项");
  });

  it("./studio 可达依赖图零 zod 导入且纯元数据预设背景色回退准确", () => {
    expect(
      resolvePresetSourceMetadata({
        name: "orphan-light",
        version: 1,
        kind: "preset",
        meta: { label: "浅色孤立", mode: "light" },
        tokens: {}
      } as never)
    ).toEqual({ darkMode: false, defaultBackground: "#ffffff" });
    expect(
      resolvePresetSourceMetadata({
        name: "orphan-dark",
        version: 1,
        kind: "preset",
        meta: { label: "深色孤立", mode: "dark" },
        tokens: {}
      } as never)
    ).toEqual({ darkMode: true, defaultBackground: "#0f172a" });
    expect(
      resolvePresetSourceMetadata({
        name: "missing-base",
        version: 1,
        kind: "preset",
        extends: "does-not-exist",
        meta: { label: "缺失基线", mode: "light" },
        tokens: {}
      } as never)
    ).toEqual({ darkMode: false, defaultBackground: "#ffffff" });

    // 从 src/studio/index.ts 静态 BFS 扫描全部可达相对模块，断言零运行时 zod / schema / core-registry 导入
    const rootDir = dirname(fileURLToPath(import.meta.url));
    const entry = resolve(rootDir, "../src/studio/index.ts");
    const visited = new Set<string>();
    const queue = [entry];
    const importRe = /^\s*(?:import|export)\s+(?!type\b)(?:[^"']*?\s+from\s+)?["']([^"']+)["']/gmu;
    while (queue.length > 0) {
      const file = queue.pop()!;
      if (visited.has(file)) continue;
      visited.add(file);
      const code = readFileSync(file, "utf8");
      for (const m of code.matchAll(importRe)) {
        const spec = m[1]!;
        expect(spec).not.toBe("zod");
        expect(spec).not.toContain("core-registry");
        expect(spec).not.toContain("/schema");
        if (spec.startsWith(".")) {
          const target = resolve(dirname(file), spec.replace(/\.js$/u, ".ts"));
          queue.push(target);
        }
      }
    }
    expect(visited.size).toBeGreaterThanOrEqual(4);
  });
});
