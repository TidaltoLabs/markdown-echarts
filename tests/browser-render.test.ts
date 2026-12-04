// @vitest-environment happy-dom

import MarkdownIt from "markdown-it";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  markdownItECharts
} from "../src/index.js";
import {
  disposeEChartsBlocks,
  renderEChartsBlock,
  renderEChartsBlocks,
  type EChartsEngine,
  type EChartsInstanceLike
} from "../src/browser.js";

afterEach(() => vi.unstubAllGlobals());

function createDocumentWithChart() {
  const markdown = new MarkdownIt().use(markdownItECharts);
  document.body.innerHTML = markdown.render(`
\`\`\`echarts
version: 1
height: 80mm
caption: 测试图表
option:
  xAxis:
    type: category
    data: [A, B]
  yAxis:
    type: value
  series:
    - type: bar
      data: [1, 2]
\`\`\`
`);
}

function fakeEngine(
  configureSvg?: (svg: SVGSVGElement) => void
) {
  const dispose = vi.fn();
  const resize = vi.fn();
  const setOption = vi.fn();
  const init = vi.fn(
    (container: HTMLElement): EChartsInstanceLike => {
      dispose.mockImplementation(() => container.replaceChildren());
      const handlers = new Map<string, () => void>();
      return {
        setOption(option, setOptionOptions) {
          setOption(option, setOptionOptions);
          const svg = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
          );
          svg.setAttribute("viewBox", "0 0 400 300");
          const text = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "text"
          );
          text.textContent = "测试图表";
          svg.append(text);
          configureSvg?.(svg);
          container.replaceChildren(svg);
          handlers.get("finished")?.();
        },
        on(eventName, handler) {
          handlers.set(eventName, handler);
        },
        off(eventName) {
          handlers.delete(eventName);
        },
        resize,
        dispose
      };
    }
  );
  return {
    engine: { init } satisfies EChartsEngine,
    init,
    dispose,
    resize,
    setOption
  };
}

/** 注入引擎生命周期异常，断言渲染器能清理实例。 */
function engineWith(overrides: Partial<EChartsInstanceLike>): EChartsEngine {
  return {
    init: () => ({
      setOption: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn(),
      ...overrides
    })
  };
}

describe("浏览器 ECharts 渲染", () => {
  it("生成安全的内联 SVG 并释放实例", async () => {
    createDocumentWithChart();
    const { engine, init, dispose } = fakeEngine();

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]?.success).toBe(true);
    expect(init).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      undefined,
      expect.objectContaining({ renderer: "svg" })
    );
    expect(document.querySelector(".md-echarts-host svg")).not.toBeNull();
    expect(dispose).toHaveBeenCalledOnce();
    expect(
      document.querySelector(".md-echarts")?.getAttribute(
        "data-echarts-pending"
      )
    ).toBeNull();
  });

  it("语义主题的交互图表仍默认关闭全局与系列动画", async () => {
    createDocumentWithChart();
    const { engine, setOption } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "interactive"
    });

    expect(setOption).toHaveBeenCalledWith(
      expect.objectContaining({
        animation: false,
        animationDelay: 0,
        animationDelayUpdate: 0,
        animationDuration: 0,
        animationDurationUpdate: 0,
        series: [
          expect.objectContaining({
            animation: false,
            animationDelay: 0,
            animationDelayUpdate: 0,
            animationDuration: 0,
            animationDurationUpdate: 0
          })
        ]
      }),
      { notMerge: true }
    );
  });

  it("生成 SVG Data URL 图片", async () => {
    createDocumentWithChart();
    const { engine } = fakeEngine();

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "svg-image"
    });

    expect(outcomes[0]?.success).toBe(true);
    const image = document.querySelector<HTMLImageElement>(
      ".md-echarts-svg-image"
    );
    expect(image?.src).toMatch(/^data:image\/svg\+xml/u);
    expect(image?.alt).toBe("测试图表");
  });

  it("交互模式保留实例并支持统一销毁", async () => {
    createDocumentWithChart();
    const { engine, dispose } = fakeEngine();

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "interactive"
    });

    expect(outcomes[0]?.instance).toBeDefined();
    expect(dispose).not.toHaveBeenCalled();
    disposeEChartsBlocks(document);
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("拒绝渲染器产生的外部 SVG 资源", async () => {
    createDocumentWithChart();
    const onError = vi.fn();
    const { engine } = fakeEngine((svg) => {
      const image = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "image"
      );
      image.setAttribute("href", "https://example.com/chart.png");
      svg.append(image);
    });

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg",
      onError
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(document.querySelector(".md-echarts-error")).not.toBeNull();
    expect(document.body.textContent).toContain("外部 SVG 链接");
  });

  it("空文档没有渲染任务", async () => {
    document.body.replaceChildren();
    expect(await renderEChartsBlocks(document)).toEqual([]);
  });

  it("通过默认引擎渲染真实 ECharts SVG", async () => {
    createDocumentWithChart();
    const host = document.querySelector<HTMLElement>(".md-echarts-host")!;
    Object.defineProperties(host, {
      clientWidth: { value: 400 },
      clientHeight: { value: 300 }
    });

    const [outcome] = await renderEChartsBlocks(document);

    expect(outcome?.success, outcome?.error?.message).toBe(true);
    expect(host.querySelector("svg path")).not.toBeNull();
  });

  it("使用宽高比，并等待字体就绪后再创建引擎", async () => {
    createDocumentWithChart();
    const figure = document.querySelector<HTMLElement>("figure")!;
    const definition = figure.querySelector(".md-echarts-definition")!;
    const config = JSON.parse(definition.textContent!);
    delete config.height;
    definition.textContent = JSON.stringify({ ...config, aspectRatio: 2 });
    const { engine, init } = fakeEngine();
    const fontDescriptor = Object.getOwnPropertyDescriptor(document, "fonts");
    let finishLoading!: () => void;
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { ready: new Promise<void>((resolve) => { finishLoading = resolve; }) }
    });

    const rendered = renderEChartsBlock(figure, { engine });
    try {
      expect(init).not.toHaveBeenCalled();
      const host = figure.querySelector<HTMLElement>(".md-echarts-host")!;
      expect(host.style.aspectRatio).toBe("2 / 1");
      expect(host.style.height).toBe("");
    } finally {
      finishLoading();
      if (fontDescriptor) {
        Object.defineProperty(document, "fonts", fontDescriptor);
      } else {
        Reflect.deleteProperty(document, "fonts");
      }
    }
    expect((await rendered).success).toBe(true);
  });

  it("缺少渲染容器时标记错误图表", async () => {
    createDocumentWithChart();
    const figure = document.querySelector<HTMLElement>("figure")!;
    figure.querySelector(".md-echarts-host")!.remove();

    const outcome = await renderEChartsBlock(figure);

    expect(outcome.error?.message).toBe("缺少 ECharts 渲染容器");
    expect(figure.classList.contains("md-echarts-error")).toBe(true);
  });

  it.each([
    [() => null, /JSON/u],
    [() => { throw null; }, /ECharts 配置节点无法解析/u]
  ] as const)("处理配置内容缺失或宿主读取失败 %#", async (readText, message) => {
    createDocumentWithChart();
    const definition = document.querySelector(".md-echarts-definition")!;
    Object.defineProperty(definition, "textContent", { get: readText });
    const [outcome] = await renderEChartsBlocks(document);
    expect(outcome?.error?.message).toMatch(message);
  });

  it("引擎完成后没有 SVG 时报告明确错误并释放实例", async () => {
    createDocumentWithChart();
    const dispose = vi.fn();
    const engine = engineWith({ on: (_event, finished) => finished(), dispose });

    const [outcome] = await renderEChartsBlocks(document, { engine });

    expect(outcome?.error?.message).toBe("ECharts 未生成 SVG");
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("静态 SVG 等待引擎绘制终态再冻结", async () => {
    createDocumentWithChart();
    const element = document.querySelector<HTMLElement>("figure")!;
    const host = element.querySelector<HTMLElement>(".md-echarts-host")!;
    let finished!: () => void;
    let firstFrame!: () => void;
    const drawn = new Promise<void>((resolve) => { firstFrame = resolve; });
    const engine = engineWith({
      on: (_name, callback) => { finished = callback; },
      setOption: () => {
        host.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg"><text>初始帧</text></svg>';
        firstFrame();
      }
    });
    const result = renderEChartsBlock(element, { engine });
    await drawn;
    for (let frame = 0; frame < 3; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    expect(element.hasAttribute("data-echarts-pending")).toBe(true);
    host.querySelector("text")!.textContent = "终态";
    finished();
    expect((await result).success).toBe(true);
    expect(host.querySelector("text")?.textContent).toBe("终态");
  });

  it("订阅完成事件失败时释放引擎并尝试卸载监听", async () => {
    createDocumentWithChart();
    const cause = new Error("订阅失败");
    const dispose = vi.fn();
    const off = vi.fn();
    const engine = engineWith({ on: () => { throw cause; }, off, dispose });

    const [outcome] = await renderEChartsBlocks(document, { engine });

    expect(outcome?.error).toBe(cause);
    expect(off).toHaveBeenCalledWith("finished", expect.any(Function));
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("保留引擎 setOption 抛出的 Error 对象", async () => {
    createDocumentWithChart();
    const cause = new Error("样式无效");
    const engine = engineWith({ setOption: () => { throw cause; } });

    const [outcome] = await renderEChartsBlocks(document, { engine });

    expect(outcome?.error).toBe(cause);
  });

  it("渲染期间取消时卸载监听并释放实例", async () => {
    createDocumentWithChart();
    const controller = new AbortController();
    const removeListener = vi.spyOn(controller.signal, "removeEventListener");
    const off = vi.fn();
    const dispose = vi.fn();
    const engine = engineWith({ setOption: () => controller.abort(), off, dispose });

    const [outcome] = await renderEChartsBlocks(document, {
      engine,
      signal: controller.signal
    });

    expect(outcome?.error?.name).toBe("AbortError");
    expect(removeListener).toHaveBeenCalledWith("abort", expect.any(Function));
    expect(off).toHaveBeenCalledWith("finished", expect.any(Function));
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("宿主没有动画帧及尺寸监听 API 时仍能渲染和释放实例", async () => {
    vi.stubGlobal("requestAnimationFrame", undefined);
    vi.stubGlobal("ResizeObserver", undefined);
    createDocumentWithChart();
    const { engine, dispose } = fakeEngine();

    const [outcome] = await renderEChartsBlocks(document, { engine, outputMode: "interactive" });

    expect(outcome?.success).toBe(true);
    disposeEChartsBlocks(document);
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("交互模式把尺寸变化交给引擎，销毁时断开监听", async () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    let onResize!: () => void;
    vi.stubGlobal("ResizeObserver", class {
      constructor(onChange: () => void) { onResize = onChange; }
      observe = observe;
      disconnect = disconnect;
    });
    createDocumentWithChart();
    const { engine, resize } = fakeEngine();

    const [outcome] = await renderEChartsBlocks(document, { engine, outputMode: "interactive" });

    expect(outcome?.success).toBe(true);
    const host = document.querySelector<HTMLElement>(".md-echarts-host")!;
    expect(observe).toHaveBeenCalledWith(host);
    onResize();
    expect(resize).not.toHaveBeenCalled();
    Object.defineProperty(host, "clientHeight", { value: 310 });
    onResize();
    expect(resize).toHaveBeenCalledOnce();
    Object.defineProperty(host, "clientWidth", { value: 460 });
    onResize();
    expect(resize).toHaveBeenCalledTimes(2);
    onResize();
    expect(resize).toHaveBeenCalledTimes(2);
    disposeEChartsBlocks(document);
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
