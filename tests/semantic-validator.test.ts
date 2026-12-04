import { describe, expect, it } from "vitest";
import {
  normalizeAndValidateEChartsOption,
  validateAndApplyEChartsOptionDefaults
} from "../src/index.js";

function validate(option: Record<string, unknown>) {
  return validateAndApplyEChartsOptionDefaults(
    normalizeAndValidateEChartsOption(option)
  );
}

describe("ECharts 系列语义验证", () => {
  it("允许从 dataset.source 取数并补充坐标轴", () => {
    expect(
      validate({
        dataset: {
          source: [
            ["name", "value"],
            ["A", 12]
          ]
        },
        series: [{ type: "bar" }]
      })
    ).toMatchObject({
      xAxis: {},
      yAxis: {},
      series: [{ type: "bar" }]
    });
  });

  it("缺少所有数据来源时报告精确路径", () => {
    expect(() =>
      validate({
        series: [{ type: "line" }]
      })
    ).toThrow(
      /option\.series\.0\.data 必须是非空数组/u
    );
  });

  it("只有表头或空列的 dataset 不算有效数据", () => {
    expect(() =>
      validate({
        dataset: {
          source: [["name", "value"]]
        },
        series: [{ type: "bar" }]
      })
    ).toThrow(/必须是非空数组/u);

    expect(() =>
      validate({
        dataset: {
          source: {
            name: [],
            value: []
          }
        },
        series: [{ type: "bar" }]
      })
    ).toThrow(/必须是非空数组/u);
  });

  it("散点图要求二维坐标", () => {
    expect(() =>
      validate({
        series: [{ type: "scatter", data: [12] }]
      })
    ).toThrow(
      /option\.series\.0\.data\.0 必须是至少包含两个坐标值/u
    );
  });

  it("饼图要求有限数值", () => {
    expect(() =>
      validate({
        series: [
          {
            type: "pie",
            data: [{ name: "A", value: "12" }]
          }
        ]
      })
    ).toThrow(
      /option\.series\.0\.data\.0\.value 必须是有限数值/u
    );
  });

  it("雷达图要求指标并校验数据维数", () => {
    expect(() =>
      validate({
        series: [
          {
            type: "radar",
            data: [{ value: [12, 18] }]
          }
        ]
      })
    ).toThrow(/option\.radar\.indicator/u);

    expect(() =>
      validate({
        radar: {
          indicator: [
            { name: "质量" },
            { name: "速度" },
            { name: "成本" }
          ]
        },
        series: [
          {
            type: "radar",
            data: [{ value: [12, 18] }]
          }
        ]
      })
    ).toThrow(/至少包含 3 个指标值/u);
  });

  it("热力图区分直角坐标系与日历坐标系", () => {
    expect(
      validate({
        series: [
          {
            type: "heatmap",
            data: [[0, 1, 20]]
          }
        ]
      })
    ).toMatchObject({ xAxis: {}, yAxis: {} });

    expect(() =>
      validate({
        series: [
          {
            type: "heatmap",
            coordinateSystem: "calendar",
            data: [["2026-01-01", 20]]
          }
        ]
      })
    ).toThrow(/option\.calendar/u);
  });

  it("箱线图要求五数数据", () => {
    expect(() =>
      validate({
        series: [
          {
            type: "boxplot",
            data: [[1, 2, 3, 4]]
          }
        ]
      })
    ).toThrow(/五元数组/u);
  });

  it("K 线图要求 OHLC 四元数据", () => {
    expect(() =>
      validate({
        series: [
          {
            type: "candlestick",
            data: [[20, 18, 16]]
          }
        ]
      })
    ).toThrow(/四元数组/u);
  });

  it("极坐标折线图要求完整极坐标组件", () => {
    expect(() =>
      validate({
        series: [
          {
            type: "line",
            coordinateSystem: "polar",
            data: [[10, 20]]
          }
        ]
      })
    ).toThrow(/option\.polar/u);
  });

  it("支持树图并校验递归 children 结构", () => {
    expect(
      validate({
        series: [
          {
            type: "tree",
            data: [
              {
                name: "根节点",
                children: [{ name: "子节点" }]
              }
            ]
          }
        ]
      })
    ).toMatchObject({
      series: [{ type: "tree" }]
    });

    expect(() =>
      validate({
        series: [
          {
            type: "tree",
            data: [{ name: "根节点", children: "错误" }]
          }
        ]
      })
    ).toThrow(/data\.0\.children 必须是数组/u);
  });

  it("矩形树图和旭日图要求叶节点数值", () => {
    for (const type of ["treemap", "sunburst"]) {
      expect(
        validate({
          series: [
            {
              type,
              data: [
                {
                  name: "分类",
                  children: [{ name: "项目", value: 12 }]
                }
              ]
            }
          ]
        })
      ).toMatchObject({ series: [{ type }] });

      expect(() =>
        validate({
          series: [
            {
              type,
              data: [{ name: "无数值叶节点" }]
            }
          ]
        })
      ).toThrow(/data\.0\.value 必须是有限数值/u);
    }
  });

  it("关系图默认选择可渲染布局并校验边引用", () => {
    expect(
      validate({
        series: [
          {
            type: "graph",
            data: [{ name: "A" }, { name: "B" }],
            links: [{ source: "A", target: "B" }]
          }
        ]
      })
    ).toMatchObject({
      series: [{ type: "graph", layout: "force" }]
    });

    expect(
      validate({
        series: [
          {
            type: "graph",
            data: [
              { name: "A", x: 10, y: 20 },
              { name: "B", x: 30, y: 40 }
            ]
          }
        ]
      })
    ).toMatchObject({
      series: [{ type: "graph", layout: "none" }]
    });

    expect(() =>
      validate({
        series: [
          {
            type: "graph",
            nodes: [{ name: "A" }],
            edges: [{ source: "A", target: "B" }]
          }
        ]
      })
    ).toThrow(/edges\.0\.target 必须引用已存在的节点/u);
  });

  it("桑基图和和弦图要求有效节点、关系边和权重", () => {
    for (const type of ["sankey", "chord"]) {
      expect(
        validate({
          series: [
            {
              type,
              data: [{ name: "A" }, { name: "B" }],
              links: [
                { source: "A", target: "B", value: 12 }
              ]
            }
          ]
        })
      ).toMatchObject({ series: [{ type }] });

      expect(() =>
        validate({
          series: [
            {
              type,
              data: [{ name: "A" }, { name: "B" }],
              links: [{ source: "A", target: "B" }]
            }
          ]
        })
      ).toThrow(/links\.0\.value 必须是非负有限数值/u);
    }
  });

  it("漏斗图和仪表盘要求有限数值", () => {
    for (const type of ["funnel", "gauge"]) {
      expect(
        validate({
          series: [
            {
              type,
              data: [{ name: "完成率", value: 72 }]
            }
          ]
        })
      ).toMatchObject({ series: [{ type }] });

      expect(() =>
        validate({
          series: [
            {
              type,
              data: [{ name: "完成率", value: "72" }]
            }
          ]
        })
      ).toThrow(/data\.0\.value 必须是有限数值/u);
    }
  });

  it("象形柱图复用柱图数据和坐标轴默认值", () => {
    expect(
      validate({
        series: [
          {
            type: "pictorialBar",
            symbol: "path://M0,0 L10,0 L10,10 Z",
            data: [12, 18]
          }
        ]
      })
    ).toMatchObject({
      xAxis: {},
      yAxis: {},
      series: [{ type: "pictorialBar" }]
    });
  });
});

describe("数据来源边界", () => {
  it.each([
    { source: [["A", 1]] },
    { source: { name: ["A"], value: [1] } }
  ])("认可有实际数据行的来源 %#", (dataset) => {
    expect(validate({ dataset, series: [{ type: "bar" }] })).toMatchObject({
      xAxis: {},
      yAxis: {}
    });
  });

  it.each([
    { dataset: { source: [] }, series: [{ type: "bar" }] },
    { dataset: [{ source: [["A", 1]] }], series: [{ type: "bar", datasetIndex: 2 }] },
    { dataset: [{ transform: { type: "sort" }, fromDatasetIndex: 0 }], series: [{ type: "bar" }] },
    { dataset: [{ transform: { type: "filter" }, fromDatasetIndex: -1 }], series: [{ type: "line" }] }
  ])("拒绝空来源、缺失索引或无源转换 %#", (option) => {
    expect(() => validate(option)).toThrow(/series\.0\.data 必须是非空数组/u);
  });

  it.each([0, undefined, 0.5])("沿合法索引或回退路径识别转换的上游数据 %#", (upstream) => {
    const transform = {
      transform: { type: "filter" },
      ...(upstream === undefined ? {} : { fromDatasetIndex: upstream })
    };
    const option = {
      dataset: [{ source: [["A", 1]] }, transform],
      series: [{ type: "scatter", datasetIndex: 1 }]
    };
    expect(validate(option)).toMatchObject({ xAxis: {}, yAxis: {} });
  });

  it.each(["pie", "radar", "gauge"])("允许 %s 通过 dataset 提供数据", (type) => {
    const option = {
      dataset: { source: [["A", 1]] },
      radar: [{}, { indicator: [{ name: "A" }] }],
      series: [{ type }]
    };
    expect(validate(option).series).toEqual(option.series);
  });

  it("分数 datasetIndex 回退到首个来源", () => {
    const series = [{ type: "line", datasetIndex: 1.5 }];
    expect(validate({ dataset: { source: [1] }, series }).series).toEqual(series);
  });

  it("保留对象形式的数据，直接元组校验仅检查数组形式", () => {
    const series = [{ type: "scatter", data: { value: [1, 2] } }];
    expect(validate({ series }).series).toEqual(series);
  });

  it("独立语义校验跳过缺失系列和无法识别的条目", () => {
    const emptyOption = { title: { text: "图表" } };
    const unknownOption = { series: [null, {}, { type: "unknown" }] };
    expect(validateAndApplyEChartsOptionDefaults(emptyOption)).toBe(emptyOption);
    expect(validateAndApplyEChartsOptionDefaults(unknownOption)).toBe(unknownOption);
  });
});

describe("坐标系、数值与层级边界", () => {
  it("接收完整极坐标和日历散点坐标系", () => {
    const polar = { type: "line", coordinateSystem: "polar", data: [1] };
    const calendar = {
      type: "scatter", coordinateSystem: "calendar", data: [["2026-12-01", 2]]
    };
    const option = { polar: {}, angleAxis: {}, radiusAxis: {}, calendar: {}, series: [polar, calendar] };
    expect(validate(option)).toEqual(option);
  });

  it("拒绝热力图使用未支持的坐标系", () => {
    expect(() => validate({
      series: [{ type: "heatmap", coordinateSystem: "polar", data: [[1, 2, 3]] }]
    })).toThrow(/coordinateSystem 暂不支持 polar/u);
  });

  it("折线报告未支持的坐标系名称", () => {
    expect(() => validate({
      series: [{ type: "line", coordinateSystem: "calendar", data: [1] }]
    })).toThrow(/option\.series\.0\.coordinateSystem 暂不支持 calendar/u);
  });

  it("饼图接受有限数值，独立语义入口报告非有限值的位置", () => {
    expect(validate({ series: [{ type: "pie", data: [0, { value: 2 }] }] }).series)
      .toEqual([{ type: "pie", data: [0, { value: 2 }] }]);
    expect(() => validateAndApplyEChartsOptionDefaults({
      series: [{ type: "pie", data: [Infinity] }]
    })).toThrow(/data\.0\.value 必须是有限数值/u);
  });

  it.each([
    [[], /data 必须是非空层级节点数组/u],
    [[null], /data\.0 必须是层级节点对象/u],
    [[{ value: [] }], /data\.0\.value 必须是有限数值/u],
    [[{ value: ["2"] }], /data\.0\.value 必须是有限数值/u]
  ] as const)("拒绝无效层级数据 %#", (data, message) => {
    expect(() => validate({ series: [{ type: "treemap", data }] })).toThrow(message);
  });

  it("层级叶节点接受非空数组形式的有限数值", () => {
    const series = [{ type: "sunburst", data: [{ value: [1, 2] }] }];
    expect(validate({ series }).series).toEqual(series);
  });
});

describe("关系系列边界", () => {
  it("按名称、标识、数值和索引解析端点", () => {
    const series = [{
      type: "graph",
      coordinateSystem: "none",
      layout: "circular",
      nodes: [{ id: "a" }, { id: 9, name: 10 }, "C", 15],
      edges: [{ source: "a", target: 0 }, { source: 9, target: 10 }, { source: "C", target: 15 }]
    }];
    expect(validate({ series }).series).toEqual(series);
  });

  it.each([null, [], false])("拒绝无效的关系节点 %#", (node) => {
    expect(() => validate({ series: [{ type: "graph", nodes: [node] }] }))
      .toThrow(/nodes\.0 必须是节点对象/u);
  });

  it.each([null, 0.5, -1, 1])("拒绝无效的关系边起点 %#", (source) => {
    expect(() => validate({
      series: [{ type: "graph", data: ["A"], links: [{ source, target: "A" }] }]
    })).toThrow(/links\.0\.source 必须引用已存在的节点/u);
  });

  it("拒绝非对象关系边和缺少关系边的桑基图", () => {
    expect(() => validate({ series: [{ type: "graph", data: ["A"], links: [1] }] }))
      .toThrow(/links\.0 必须是关系边对象/u);
    expect(() => validate({ series: [{ type: "sankey", data: ["A"] }] }))
      .toThrow(/links 必须是非空关系边数组/u);
  });

  it.each(["graph", "sankey", "chord"])("拒绝 %s 的不支持坐标系", (type) => {
    expect(() => validate({ series: [{ type, coordinateSystem: "polar" }] }))
      .toThrow(/coordinateSystem 暂不支持 polar/u);
  });
});
