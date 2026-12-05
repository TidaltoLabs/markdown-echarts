// @vitest-environment happy-dom

import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { describe, expect, it, vi } from "vitest";
import {
  disposeEChartsBlocks,
  renderEChartsBlocks,
  type EChartsCanvasEngine,
  type EChartsCanvasInstanceLike
} from "../src/browser.js";
import {
  computeExpandedChartDimensions,
  freezeEChartsPng,
  planPngSampling
} from "../src/browser/freeze-png.js";
import { deriveThemeStats } from "../src/theme/stats.js";

vi.mock("echarts/core", () => ({ init: vi.fn(), use: vi.fn() }));

/** 构造可通过围栏定义和安全校验的图表占位。 */
function makeChart(height = 220, bottom?: string) {
  const option = {
    ...(bottom === undefined ? {} : { grid: { bottom }, legend: { bottom: 8 } }),
    xAxis: { type: "category", data: ["甲", "乙"] },
    yAxis: { type: "value" },
    series: [{ type: "bar", data: [2, 3] }]
  };
  const definition = { version: 1, theme: "aurora-glass", height: `${height}px`, option };
  document.body.innerHTML = '<figure class="md-echarts" data-echarts-pending="true"><div class="md-echarts-host"></div><pre class="md-echarts-definition" hidden></pre></figure>';
  const host = document.querySelector<HTMLElement>(".md-echarts-host")!;
  document.querySelector("pre")!.textContent = JSON.stringify(definition);
  Object.defineProperties(host, {
    clientWidth: { value: 400 },
    clientHeight: { value: height }
  });
  return host;
}

/** 构造虚拟浏览器编码头，真实 PNG 解码由 Playwright 验证。 */
function pngBlob(width: number, height: number, fail?: "signature" | "length" | "header") {
  const bytes = new Uint8Array(24);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = new DataView(bytes.buffer);
  chunks.setUint32(8, fail === "length" ? 7 : 13);
  chunks.setUint32(12, fail === "header" ? 0 : 0x49484452);
  chunks.setUint32(16, width);
  chunks.setUint32(20, height);
  if (fail === "signature") bytes[0] = 0;
  return new Blob([bytes], { type: "image/png" });
}

/** 用可注入的 Canvas 替身控制完成事件及编码结果。 */
function fakeCanvasEngine() {
  const handlers = new Map<string, () => void>();
  const output = document.createElement("canvas");
  const setOption = vi.fn();
  const dispose = vi.fn();
  const resize = vi.fn();
  const renderToCanvas = vi.fn(() => output);
  const adapter = vi.fn<EChartsCanvasEngine["init"]>((element, _theme, options) => {
    if (!(element instanceof HTMLCanvasElement)) {
      element.append(document.createElement("canvas"));
      dispose.mockImplementation(() => element.replaceChildren());
    }
    renderToCanvas.mockImplementation(({ pixelRatio }) => {
      output.width = Math.floor((options.width ?? 1) * pixelRatio);
      output.height = Math.floor((options.height ?? 1) * pixelRatio);
      output.toBlob = (done) => done(pngBlob(output.width, output.height));
      return output;
    });
    return {
      setOption(option) {
        setOption(option);
        handlers.get("finished")?.();
      },
      on(name, handler) { handlers.set(name, handler); },
      off(name) { handlers.delete(name); },
      resize,
      dispose,
      renderToCanvas
    };
  });
  return { engine: { init: adapter }, adapter, setOption, dispose, renderToCanvas, output };
}

describe("Canvas 浏览器输出", () => {
  it("交互 Canvas 按需注册默认引擎并沿用主题动效", async () => {
    const host = makeChart();
    const { adapter, setOption, dispose } = fakeCanvasEngine();
    vi.mocked(init).mockImplementation((element, theme) =>
      adapter(element as HTMLElement, theme, {}) as unknown as ReturnType<typeof init>);
    const [result] = await renderEChartsBlocks(document, {
      outputMode: "interactive",
      interactiveRenderer: "canvas"
    });
    expect(result?.success, result?.error?.message).toBe(true);
    expect(use).toHaveBeenCalledWith([CanvasRenderer]);
    expect(init).toHaveBeenCalledWith(host, undefined, { renderer: "canvas" });
    expect(setOption.mock.calls[0]?.[0]).toMatchObject({ animation: true });
    expect(host.querySelector("canvas")).not.toBeNull();
    disposeEChartsBlocks(document);
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("静态 PNG 使用独立画布，读取采样结果后释放内存", async () => {
    const host = makeChart();
    const { engine, adapter, setOption, dispose, renderToCanvas, output } = fakeCanvasEngine();
    const [result] = await renderEChartsBlocks(document, { outputMode: "png-image", canvasEngine: engine });
    expect(result?.success, result?.error?.message).toBe(true);
    expect(adapter.mock.calls[0]).toEqual([expect.any(HTMLCanvasElement), undefined,
      { width: 400, height: 220, devicePixelRatio: 1 }]);
    expect(renderToCanvas).toHaveBeenCalledWith({ pixelRatio: 4 });
    expect(setOption.mock.calls[0]?.[0]).toMatchObject({ animation: false, backgroundColor: "#ffffff" });
    expect(host.querySelector("img")?.src).toMatch(/^data:image\/png;base64,/u);
    expect(dispose).toHaveBeenCalledOnce();
    expect([output.width, output.height]).toEqual([0, 0]);
  });

  it("宽幅 PNG 计算逻辑尺寸，宿主可指定采样宽度", async () => {
    makeChart();
    const { engine, adapter } = fakeCanvasEngine();
    const [result] = await renderEChartsBlocks(document, {
      outputMode: "png-image", canvasEngine: engine, layoutMode: "expanded", targetWidth: 1000
    });
    expect(result?.success, result?.error?.message).toBe(true);
    expect(adapter.mock.calls[0]?.[2]).toEqual({ width: 1000, height: 680, devicePixelRatio: 1 });
  });

  it("宽幅 PNG 按离屏画布高度而不是显示容器高度处理百分比边距", async () => {
    makeChart(550, "8%");
    const { engine, adapter, setOption } = fakeCanvasEngine();
    const [result] = await renderEChartsBlocks(document, {
      outputMode: "png-image", canvasEngine: engine, layoutMode: "expanded"
    });
    expect(result?.success, result?.error?.message).toBe(true);
    expect(adapter.mock.calls[0]?.[2]).toMatchObject({ height: 935 });
    expect(setOption.mock.calls[0]?.[0]).toMatchObject({ grid: { bottom: "8%" } });
  });

  it("交互 Canvas 按显示容器真实高度保护底部图例", async () => {
    makeChart(220, "20%");
    const { engine, setOption } = fakeCanvasEngine();
    const [result] = await renderEChartsBlocks(document, {
      outputMode: "interactive", interactiveRenderer: "canvas", canvasEngine: engine,
      layoutMode: "card", targetWidth: 400
    });
    expect(result?.success, result?.error?.message).toBe(true);
    expect(setOption.mock.calls[0]?.[0]).toMatchObject({ grid: { bottom: 54 } });
    disposeEChartsBlocks(document);
  });

  it.each([0, Number.NaN])("拒绝无效的目标宽度 %s", async (targetWidth) => {
    makeChart();
    const [result] = await renderEChartsBlocks(document, { targetWidth });
    expect(result?.error?.message).toContain("有限正数");
  });

  it("计算扩展尺寸并分档修正采样倍率", () => {
    const column = deriveThemeStats({
      title: {},
      xAxis: { type: "category", data: Array.from({ length: 20 }, () => "甲".repeat(14)) },
      yAxis: { type: "value" }, series: [{ type: "bar" }]
    });
    expect(computeExpandedChartDimensions(column, 540)).toEqual({ width: 2200, height: 974 });
    expect(computeExpandedChartDimensions(deriveThemeStats({ series: [{ type: "pie" }] }), 640))
      .toEqual({ width: 1360, height: 980 });
    const horizontal = { ...column, isHorizontalBar: true };
    expect(computeExpandedChartDimensions(horizontal, 200)).toEqual({ width: 1360, height: 680 });
    expect(planPngSampling({ width: 2200, height: 980 })).toEqual({ width: 2200, height: 980, pixelRatio: 3.5 });
    expect(() => planPngSampling({ width: 0, height: 1 })).toThrow("有效的图表尺寸");
    expect(() => planPngSampling({ width: 1, height: Infinity })).toThrow("有效的图表尺寸");
    expect(() => planPngSampling({ width: 1, height: 0 })).toThrow("有效的图表尺寸");
    expect(() => planPngSampling({ width: 8000, height: 8000 })).toThrow("像素上限");
  });
});

/** 为测试编码及清理分支提供最小 Canvas 实例和画布。 */
function encodingCase(toBlob: HTMLCanvasElement["toBlob"], width = 20) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = 20;
  canvas.toBlob = toBlob;
  const instance = { renderToCanvas: () => canvas } as unknown as EChartsCanvasInstanceLike;
  const run = (signal?: AbortSignal) => freezeEChartsPng(
    document.createElement("div"), instance, { width: 10, height: 10, pixelRatio: 2 }, "图表", 15, signal
  );
  return { canvas, run };
}

describe("PNG 编码校验和故障清理", () => {
  it.each([
    [new Blob([], { type: "image/jpeg" }), "格式或文件体积"],
    [new Blob([], { type: "image/png" }), "格式或文件体积"],
    [new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: "image/png" }), "格式或文件体积"],
    [pngBlob(20, 20, "signature"), "签名或尺寸"],
    [pngBlob(20, 20, "length"), "签名或尺寸"],
    [pngBlob(20, 20, "header"), "签名或尺寸"],
    [pngBlob(10, 20), "签名或尺寸"],
    [pngBlob(20, 10), "签名或尺寸"]
  ] as const)("拒绝不符合静态图像契约的编码结果 %#", async (blob, message) => {
    const { run, canvas } = encodingCase((done) => done(blob));
    await expect(run()).rejects.toThrow(message);
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
  });

  it("拒绝 Canvas 采样尺寸与编码前预算不符", async () => {
    const { run } = encodingCase(vi.fn(), 21);
    await expect(run()).rejects.toThrow("采样尺寸无效");
  });

  it.each([
    [(done: BlobCallback) => done(null), "编码失败"],
    [() => {}, "PNG 编码超过"],
    [() => { throw new Error("画布不可读"); }, "画布不可读"]
  ] as const)("报告浏览器编码错误或超时并清理画布 %#", async (encode, message) => {
    const { run, canvas } = encodingCase(encode);
    await expect(run()).rejects.toThrow(message);
    expect(canvas.width).toBe(0);
  });

  it.each([true, false])("取消等待中的编码并清理画布 %#", async (beforeStart) => {
    const controller = new AbortController();
    const { run, canvas } = encodingCase(() => controller.abort());
    if (beforeStart) controller.abort();
    await expect(run(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(canvas.width).toBe(0);
  });
});
