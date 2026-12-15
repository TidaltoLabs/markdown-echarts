import { describe, expect, it } from "vitest";
import { applyChartLayout } from "../src/browser/layout.js";
import { prepareChartRenderOptions } from "../src/browser/render-options.js";
import type { JsonObject } from "../src/theme/json.js";
import { resolveTheme } from "../src/theme/registry.js";
import { deriveThemeStats } from "../src/theme/stats.js";

const plot = {
  xAxis: { type: "category", data: ["甲".repeat(24), "乙", "丙"] },
  yAxis: { type: "value" },
  series: [{ type: "bar", data: [2, 3, 4] }]
} satisfies JsonObject;

/** 用真实统计驱动纯布局函数。 */
function layout(option: JsonObject, raw = option, width = 340, mode: "card" | "expanded" = "card") {
  return applyChartLayout(option, raw, deriveThemeStats(raw), { width, mode });
}

/** 获取布局只在运行期添加的轴标签格式器。 */
function label(axis: unknown) {
  return (axis as { axisLabel: { formatter: (value: string) => string } }).axisLabel;
}

describe("宿主图表布局", () => {
  it("保持非笛卡尔图表与残缺坐标轴的已有配置", () => {
    expect(layout({ series: [{ type: "pie" }] })).toEqual({ series: [{ type: "pie" }] });
    const onlyX = { xAxis: { type: "category" } };
    expect(layout(onlyX)).toBe(onlyX);
  });

  it("按槽宽折行与倾斜，保留图表原始类目与数据", () => {
    const output = layout(plot);
    expect(output.xAxis).toMatchObject({
      data: plot.xAxis.data,
      axisLabel: { rotate: 38, align: "right", verticalAlign: "top", margin: 10 }
    });
    const format = label(output.xAxis).formatter;
    expect(format("甲".repeat(24))).toBe(["甲".repeat(10), "甲".repeat(10), "甲".repeat(4)].join("\n"));
    expect(format("甲".repeat(50)).split("\n")).toHaveLength(3);
    expect(format("甲".repeat(50))).toMatch(/…$/u);
    expect(format("AA\nBB")).toBe("AA\nBB");
    expect(format("AA")).toBe("AA");
    expect(output.series).toBe(plot.series);
  });

  it("根据拥挤程度与类目数量选择 30° 或 38°", () => {
    const config = {
      ...plot,
      xAxis: { type: "category", data: ["甲".repeat(12), "乙"] }
    };
    expect(layout(config, config, 270).xAxis).toMatchObject({ axisLabel: { rotate: 30 } });
    const dense = { ...plot, xAxis: { type: "category", data: Array.from({ length: 14 }, () => "甲".repeat(12)) } };
    expect(layout(dense, dense, 1800).xAxis).toMatchObject({ axisLabel: { rotate: 38 } });
    expect(layout(config, config, 1000).xAxis).not.toMatchObject({ axisLabel: { rotate: expect.any(Number) } });
  });

  it("按宽幅规则折行，保持横向柱图类目轴的显式格式", () => {
    const horizontal = {
      xAxis: { type: "value" },
      yAxis: [
        { type: "category", data: [2, { value: "中".repeat(20) }, null] },
        { type: "category", axisLabel: { formatter: "{value}年", rotate: 15 } },
        { type: "category", axisLabel: { rich: {} } },
        null
      ],
      series: plot.series
    } satisfies JsonObject;
    const result = layout(horizontal, horizontal, 1360, "expanded").yAxis as unknown[];
    expect(label(result[0]).formatter("中".repeat(20))).toBe(["中".repeat(14), "中".repeat(6)].join("\n"));
    expect(result[1]).toMatchObject({ axisLabel: { formatter: "{value}年", rotate: 15 } });
    expect(result[2]).toEqual({ type: "category", axisLabel: { rich: {}, fontSize: 12 } });
    expect(result[3]).toBeNull();
  });

  it("区分显式网格与主题默认值，并尊重有单位的边距", () => {
    const option = {
      ...plot,
      title: { text: "收入" },
      legend: [{ show: false, top: 0 }, { top: 8 }, { bottom: 1 }],
      textStyle: { fontSize: 12 },
      xAxis: { ...plot.xAxis, name: "业务领域" },
      yAxis: { ...plot.yAxis, name: "金额" },
      grid: [
        { containLabel: true, top: 102, left: "10%", right: 1, outerBoundsMode: "none" },
        { containLabel: true, left: 17, right: 108 }
      ]
    } satisfies JsonObject;
    const raw = { ...option, grid: [{ ...option.grid[0] }] };
    const result = layout(option, raw);
    // 长类目触发 38° 倾斜及三行折行时，底部网格自动按旋转投影 + 图例高度抬升至 116 防止重叠
    expect(result.grid).toEqual([
      { containLabel: true, top: 102, left: "10%", right: 82, bottom: 116, outerBoundsMode: "none" },
      { top: 76, left: 22, right: 108, bottom: 116, outerBoundsMode: "auto" }
    ]);
    expect(option.grid[1]?.containLabel).toBe(true);
    const expanded = layout(option, raw, 1360, "expanded");
    expect(expanded.grid).toEqual([
      { containLabel: true, top: 102, left: "10%", right: 82, bottom: 78, outerBoundsMode: "none" },
      { top: 92, left: 36, right: 108, bottom: 78, outerBoundsMode: "auto" }
    ]);
    // 短类目（无倾斜无折行）继续保持常规 54/64 基线
    const shortPlot = { ...option, xAxis: { type: "category", data: ["甲", "乙"] } } satisfies JsonObject;
    expect(layout({ ...shortPlot, grid: { bottom: 1 } }).grid).toMatchObject({ bottom: 54 });
    expect(layout({ ...shortPlot, grid: { bottom: 1 } }, shortPlot, 1360, "expanded").grid).toMatchObject({ bottom: 64 });
  });

  it("在 dataset 轴上使用运行期传入的标签，保留显式对齐", () => {
    const source = {
      ...plot,
      xAxis: [{ type: "category", axisLabel: { align: "center", rotate: 0 } }],
      dataset: { source: [["名称", "值"], ["甲", 2]] },
      grid: { containLabel: false, bottom: "8%" }
    } satisfies JsonObject;
    const result = layout(source);
    const axis = (result.xAxis as unknown[])[0];
    expect(axis).toMatchObject({ axisLabel: { align: "center", rotate: 0 } });
    expect(label(axis).formatter("目".repeat(11))).toBe("目".repeat(10) + "\n目");
    expect(result.grid).toMatchObject({ containLabel: false, bottom: "8%" });
  });

  it.each([["card", 108, 48], ["expanded", 114, 64]] as const)(
    "%s 用预设修正后的图例位置和右轴统计计算边距",
    (mode, top, right) => {
      const option = {
        ...plot,
        title: { text: "季度收入", subtext: "按业务类别", top: "12px", textStyle: { fontSize: 20 } },
        legend: { top: "2%" },
        yAxis: [{ name: "收入" }, { name: "利润率" }],
        series: [...plot.series, { type: "line", yAxisIndex: 1, data: [2, 3, 4] }]
      };
      const theme = resolveTheme("aurora-glass");
      if (theme.kind !== "definition") throw new Error("aurora-glass 应解析为预设主题");
      const result = prepareChartRenderOptions(option, theme.definition, "inline-svg", deriveThemeStats(option), {
        mode, width: 640
      });
      expect(result.legend).toMatchObject({ top: 66 });
      expect(result.grid).toMatchObject({ top, right });
      expect(option.legend.top).toBe("2%");
    }
  );

  it("展开档按最终标题复检多个图例，再使用最低图例计算留白", () => {
    const raw = {
      ...plot,
      title: { text: "报告", top: 4, textStyle: { fontSize: 14 } },
      legend: [{ top: "52px" }, null, { top: 120 }, { bottom: 8 }]
    };
    const option = {
      ...raw,
      title: { ...raw.title, top: "40px", subtext: "副标题", textStyle: { fontSize: 24 } }
    };
    const result = layout(option, raw, 1360, "expanded");
    expect(result.legend).toMatchObject([{ top: 100 }, null, { top: 120 }, { bottom: 8 }]);
    expect(result.grid).toMatchObject({ top: 156, bottom: 78 });
    expect(option.legend).toEqual(raw.legend);
    const singleLegend = { ...option, legend: { top: "52px" } };
    expect(layout(singleLegend, raw, 1360, "expanded")).toMatchObject({
      legend: { top: 100 }, grid: { top: 136 }
    });
  });

  it("根据顶部图例的像素位置计算留白，百分比保留查表基线", () => {
    expect(layout({ ...plot, legend: { top: "80px" } }).grid).toMatchObject({ top: 112, bottom: 26 });
    expect(layout({ ...plot, legend: { top: "25%" } }).grid).toMatchObject({ top: 54, bottom: 26 });
    expect(layout({
      ...plot, legend: [{ show: false, top: 500 }, { top: "85%" }, { y: "bottom" }]
    }).grid).toMatchObject({ top: 24, bottom: 116 });
    expect(layout({
      ...plot, xAxis: { type: "category", data: ["甲", "乙"] }, legend: [{ show: false, top: 500 }, { top: "85%" }, { y: "bottom" }]
    }).grid).toMatchObject({ top: 24, bottom: 54 });
  });

  it("右侧单轴也预留空间，显式都靠左的双轴采用常规边距", () => {
    const right = { ...plot, yAxis: { ...plot.yAxis, position: "right" } };
    const left = { ...plot, yAxis: [plot.yAxis, { ...plot.yAxis, position: "left" }] };
    expect(layout(right).grid).toMatchObject({ right: 48 });
    expect(layout(right, right, 1360, "expanded").grid).toMatchObject({ right: 64 });
    expect(layout(left).grid).toMatchObject({ right: 24 });
    expect(layout(left, left, 1360, "expanded").grid).toMatchObject({ right: 40 });
    expect(layout({ ...right, grid: { right: "12%" } }).grid).toMatchObject({ right: "12%" });
  });
});
