import { describe, expect, it } from "vitest";
import {
  defaultEChartsSecurityLimits,
  normalizeAndValidateEChartsOption,
  validateChartOptionSecurity
} from "../src/index.js";

describe("normalizeAndValidateEChartsOption", () => {
  it("接受首版系列和内置数据转换", () => {
    const normalized = normalizeAndValidateEChartsOption({
        dataset: {
          source: [
            ["name", "value"],
            ["A", 1]
          ],
          transform: {
            type: "sort",
            config: {
              dimension: "value",
              order: "desc"
            }
          }
        },
        series: [
          {
            type: "bar",
            encode: {
              x: "name",
              y: "value"
            }
          }
        ]
      });

    expect(normalized).toMatchObject({
      series: [{ type: "bar" }]
    });
    expect(Object.getPrototypeOf(normalized)).toBe(
      Object.prototype
    );
    expect(normalized.hasOwnProperty("series")).toBe(true);
  });

  it("拒绝不支持的系列", () => {
    expect(() =>
      normalizeAndValidateEChartsOption({
        series: [{ type: "custom" }]
      })
    ).toThrow(/暂不支持 custom/u);
  });

  it("接受第二阶段系列和安全的内嵌矢量路径", () => {
    const types = [
      "tree",
      "treemap",
      "sunburst",
      "graph",
      "sankey",
      "chord",
      "funnel",
      "gauge",
      "pictorialBar"
    ];
    expect(
      normalizeAndValidateEChartsOption({
        series: types.map((type) => ({
          type,
          ...(type === "pictorialBar"
            ? { symbol: "path://M0,0 L10,0 L10,10 Z" }
            : {})
        }))
      }).series
    ).toHaveLength(types.length);
  });

  it("限制层级节点和关系边数量", () => {
    const limits = {
      ...defaultEChartsSecurityLimits,
      maxHierarchyNodes: 2,
      maxGraphEdges: 1
    };
    expect(() =>
      normalizeAndValidateEChartsOption(
        {
          series: [
            {
              type: "tree",
              data: [
                {
                  children: [{ value: 1 }, { value: 2 }]
                }
              ]
            }
          ]
        },
        limits
      )
    ).toThrow(/层级节点数量不能超过 2/u);

    expect(() =>
      normalizeAndValidateEChartsOption(
        {
          series: [
            {
              type: "graph",
              data: [{ name: "A" }, { name: "B" }],
              links: [
                { source: "A", target: "B" },
                { source: "B", target: "A" }
              ]
            }
          ]
        },
        limits
      )
    ).toThrow(/边数量不能超过 1/u);
  });

  it("拒绝外部资源和危险链接", () => {
    expect(() =>
      normalizeAndValidateEChartsOption({
        title: {
          text: "示例",
          subtext: "https://example.com/chart"
        },
        series: [{ type: "line" }]
      })
    ).toThrow(/危险 URL/u);
  });

  it("拒绝 HTML formatter", () => {
    expect(() =>
      normalizeAndValidateEChartsOption({
        tooltip: {
          formatter: "<img src=x onerror=alert(1)>"
        },
        series: [{ type: "line" }]
      })
    ).toThrow(/不含 HTML/u);
  });

  it("拒绝原型污染属性", () => {
    const option = JSON.parse(
      '{"series":[{"type":"line"}],"__proto__":{"polluted":true}}'
    );
    expect(() => normalizeAndValidateEChartsOption(option)).toThrow(
      /禁止属性/u
    );
  });

  it.each([
    [null, /option 必须是普通对象/u],
    [[], /option 必须是普通对象/u],
    [false, /option 必须是普通对象/u],
    [Infinity, /option 必须是有限数值/u],
    [new Date(0), /option 必须是普通对象/u],
    [{ series: [{ type: "bar", data: [undefined] }] }, /data\.0 只能包含 JSON/u],
    [{ series: [], graphic: {} }, /option\.graphic 暂不在/u],
    [{ series: [] }, /series 必须是非空数组/u],
    [{ series: [null] }, /series\.0 必须是对象/u],
    [{ series: [[]] }, /series\.0 必须是对象/u],
    [{ series: [false] }, /series\.0 必须是对象/u],
    [{ series: [{}] }, /series\.0\.type 暂不支持 undefined/u],
    [{ series: [{ type: "bar", label: { formatter: "A > B" } }] }, /不含 HTML/u]
  ] as const)("拒绝不合约的 option %#", (option, message) => {
    expect(() => normalizeAndValidateEChartsOption(option)).toThrow(message);
  });

  it.each([
    [{ maxNodes: 1 }, { series: [{ type: "bar" }] }, /节点数量不能超过 1/u],
    [{ maxDepth: 0 }, { series: [{ type: "bar" }] }, /嵌套深度不能超过 0/u],
    [{ maxStringLength: 2 }, { series: [{ type: "bar" }] }, /字符串长度不能超过 2/u],
    [{ maxArrayLength: 0 }, { series: [{ type: "bar" }] }, /数组长度不能超过 0/u],
    [{ maxObjectKeys: 0 }, { series: [{ type: "bar" }] }, /属性数量不能超过 0/u],
    [{ maxSeries: 0 }, { series: [{ type: "bar" }] }, /series 数量不能超过 0/u],
    [{ maxGraphNodes: 1 }, { series: [{ type: "graph", data: ["A"], nodes: ["B"] }] }, /节点数量不能超过 1/u]
  ] as const)("执行自定义规模上限 %#", (limits, option, message) => {
    expect(() => normalizeAndValidateEChartsOption(option, {
      ...defaultEChartsSecurityLimits,
      ...limits
    })).toThrow(message);
  });

  it("保留空原型对象数据及允许的 toolbox 功能", () => {
    const option = Object.assign(Object.create(null), {
      series: [{ type: "bar", data: [1, null, false] }],
      toolbox: { feature: { restore: { show: false } } }
    });
    expect(normalizeAndValidateEChartsOption(option)).toEqual({ ...option });
  });

  it("只检查工具箱对象里已声明的功能键", () => {
    const option = {
      series: [{ type: "bar" }],
      toolbox: [null, [], false, {}, { feature: null }, { feature: [] }, { feature: false }]
    };
    expect(normalizeAndValidateEChartsOption(option)).toEqual(option);
    expect(() => normalizeAndValidateEChartsOption({
      ...option,
      toolbox: [{ feature: { unsupported: {} } }]
    })).toThrow(/option\.toolbox\.feature\.unsupported 不允许/u);
  });

  it.each([null, [[]], false, { type: "unsupported" }])(
    "拒绝无效的数据转换 %#",
    (transform) => {
      expect(() => normalizeAndValidateEChartsOption({
        dataset: { transform },
        series: [{ type: "bar" }]
      })).toThrow(/option\.dataset\.transform 只允许内置 filter 或 sort/u);
    }
  );

  it("validateChartOptionSecurity 兼容普通 JSON 元数据并拦截 JS/HTML/协议载荷", () => {
    expect(validateChartOptionSecurity({ caption: "合格率 >= 90%", label: "< 50 人" })).toBeNull();
    expect(validateChartOptionSecurity(null)).toMatch(/普通对象/u);
    expect(validateChartOptionSecurity([])).toMatch(/普通对象/u);
    expect(validateChartOptionSecurity({ label: "<img src=x onerror=alert(1)>" })).toMatch(/禁止/u);
    expect(validateChartOptionSecurity({ title: "function() { return 1; }" })).toMatch(/禁止/u);
    expect(validateChartOptionSecurity({ link: "vbscript:alert(1)" })).toMatch(/禁止属性/u);
  });
});
