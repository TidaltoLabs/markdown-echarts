import { describe, expect, it } from "vitest";
import { applyChartLayout } from "../src/browser/layout.js";
import type { JsonObject } from "../src/theme/json.js";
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
    expect(result[2]).toEqual(horizontal.yAxis[2]);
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
    expect(result.grid).toEqual([
      { containLabel: true, top: 102, left: "10%", right: 82, bottom: 54, outerBoundsMode: "none" },
      { top: 76, left: 22, right: 108, bottom: 54, outerBoundsMode: "auto" }
    ]);
    expect(option.grid[1]?.containLabel).toBe(true);
    const expanded = layout(option, raw, 1360, "expanded");
    expect(expanded.grid).toEqual([
      { containLabel: true, top: 102, left: "10%", right: 82, bottom: 64, outerBoundsMode: "none" },
      { top: 92, left: 36, right: 108, bottom: 64, outerBoundsMode: "auto" }
    ]);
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
});
