import { afterEach, describe, expect, it, vi } from "vitest";
import * as yaml from "yaml";
import {
  EChartsFenceError,
  parseEChartsFence
} from "../src/index.js";

vi.mock("yaml", { spy: true });
afterEach(() => vi.restoreAllMocks());

const validSource = `
version: 1
height: 90mm
theme: document
caption: 年度趋势
option:
  dataset:
    source:
      - [year, sales]
      - [2023, 120]
      - [2024, 180]
  xAxis:
    type: category
  yAxis:
    type: value
  series:
    - type: line
      encode:
        x: year
        y: sales
`;

describe("parseEChartsFence", () => {
  it("解析并规范化有效协议", () => {
    expect(parseEChartsFence(validSource)).toEqual({
      version: 1,
      height: "90mm",
      theme: "document",
      caption: "年度趋势",
      option: {
        dataset: {
          source: [
            ["year", "sales"],
            [2023, 120],
            [2024, 180]
          ]
        },
        xAxis: {
          type: "category"
        },
        yAxis: {
          type: "value"
        },
        series: [
          {
            type: "line",
            encode: {
              x: "year",
              y: "sales"
            }
          }
        ]
      }
    });
  });

  it("补充协议版本、尺寸和直角坐标轴默认值", () => {
    expect(
      parseEChartsFence(`
option:
  series:
    - type: line
      data: [12, 18, 26]
`)
    ).toEqual({
      version: 1,
      height: "80mm",
      theme: "document",
      option: {
        xAxis: {},
        yAxis: {},
        series: [
          {
            type: "line",
            data: [12, 18, 26]
          }
        ]
      }
    });
  });

  it("拒绝 YAML 锚点和别名", () => {
    expect(() =>
      parseEChartsFence(`
version: 1
height: 80mm
option:
  series: &series
    - type: line
  color: *series
`)
    ).toThrow(EChartsFenceError);
  });

  it("拒绝显式 YAML 标签", () => {
    expect(() =>
      parseEChartsFence(`
version: 1
height: 80mm
option:
  series:
    - type: !!str line
`)
    ).toThrow(/不允许使用显式标签/u);
  });

  it("在 YAML 转换前拒绝独立别名", () => {
    expect(() => parseEChartsFence("option: *ref\n")).toThrow(/不允许使用别名/u);
  });

  it("拒绝空围栏并显示根级协议错误", () => {
    expect(() => parseEChartsFence("\n")).toThrow(
      expect.objectContaining({ code: "INVALID_PROTOCOL", message: expect.not.stringContaining("：") })
    );
  });

  it("按 UTF-8 字节数执行围栏长度限制", () => {
    expect(() => parseEChartsFence("中", { maxSourceBytes: 2 })).toThrow(/不能超过 2 字节/u);
  });

  it("拒绝重复键并保留 YAML 解析器的说明", () => {
    expect(() => parseEChartsFence("height: 80mm\nheight: 90mm\n")).toThrow(
      expect.objectContaining({
        code: "INVALID_YAML",
        message: expect.stringContaining("Map keys must be unique")
      })
    );
  });

  it("拒绝 YAML 解析器返回的未知节点", () => {
    const parsed = yaml.parseDocument(validSource);
    Object.defineProperty(parsed, "contents", { value: {} });
    vi.mocked(yaml.parseDocument).mockReturnValueOnce(parsed);
    expect(() => parseEChartsFence(validSource)).toThrow(/无法识别的节点/u);
  });

  it.each([
    [new Error("转换失败"), "转换失败"],
    [null, "ECharts YAML 解析失败"]
  ])("把 YAML 转换异常变成 INVALID_YAML %#", (cause, message) => {
    vi.spyOn(yaml.Document.prototype, "toJS").mockImplementationOnce(() => { throw cause; });
    expect(() => parseEChartsFence(validSource)).toThrow(
      expect.objectContaining({ code: "INVALID_YAML", message, cause })
    );
  });
});
