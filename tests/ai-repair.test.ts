import { describe, expect, it } from "vitest";
import { parseEChartsFence, repairAiEChartsYaml } from "../src/index.js";

describe("markdown-echarts AI 启发式容错修复", () => {
  it("应剥离围栏、清除零宽字符/Tab 并修复顶级与嵌套全角冒号", () => {
    const raw = [
      "```echarts",
      "\u200bversion： 1",
      "option：",
      "\txAxis:",
      "\t\ttype: category",
      "\t\tdata: ['A', 'B']",
      "\tyAxis:",
      "\t\ttype: value",
      "\tseries:",
      "\t\ttype: bar",
      "\t\tdata: [10, 20]",
      "```"
    ].join("\n");

    const repaired = repairAiEChartsYaml(raw);
    expect(repaired).toContain("version: 1");
    expect(repaired).toContain("option:");
    expect(repaired).not.toContain("```");

    const parsed = parseEChartsFence(raw);
    expect(parsed.option.series).toEqual([{ type: "bar", data: [10, 20] }]);
  });

  it("当 repairAiYaml 为 false 时应跳过预清洗直接严格解析", () => {
    const plain = "version: 1\noption:\n  xAxis:\n    type: category\n    data: ['A']\n  yAxis:\n    type: value\n  series:\n    - type: bar\n      data: [1]\n";
    expect(parseEChartsFence(plain, { repairAiYaml: false }).theme).toBe("document");
    expect(() =>
      parseEChartsFence("version： 1\noption:\n  series:\n    - type: bar\n      data: [1]", {
        repairAiYaml: false
      })
    ).toThrow();
  });
});
