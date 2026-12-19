import { echartsDomContract } from "../dom-contract.js";
import { normalizeFenceSpecData } from "../normalize-spec.js";
import {
  EChartsFenceError,
  echartsFenceSpecSchema,
  type JsonValue,
  type NormalizedEChartsFenceSpec
} from "../protocol.js";
import {
  resolveThemeAsync,
  type CoreSemanticThemeName
} from "../theme/core-registry.js";
import { assertSafeNativeTheme } from "../theme/sanitize.js";
import type { ThemeDefinition, ThemeStats } from "../theme/schema.js";
import { deriveThemeStats } from "../theme/stats.js";
import { defaultEChartsEngine, ensureSeriesRegistered } from "./engine.js";
import {
  computeExpandedChartDimensions,
  freezeEChartsPng,
  planPngSampling,
  type ChartDimensions
} from "./freeze-png.js";
import { freezeEChartsSvg } from "./freeze-svg.js";
import { prepareChartRenderOptions } from "./render-options.js";
import type {
  EChartsBlockRenderOutcome,
  EChartsInstanceLike,
  EChartsOutputMode,
  RenderEChartsBlockOptions
} from "./types.js";

interface ActiveChart {
  instance: EChartsInstanceLike;
  observer?: ResizeObserver;
}

const activeCharts = new WeakMap<HTMLElement, ActiveChart>();

function abortError() {
  return new DOMException("ECharts 渲染已取消", "AbortError");
}

function throwIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) {
    throw abortError();
  }
}

function normalizeDefinition(value: unknown): NormalizedEChartsFenceSpec {
  const protocolResult = echartsFenceSpecSchema.safeParse(value);
  if (!protocolResult.success) {
    throw new EChartsFenceError(
      "INVALID_PROTOCOL",
      "ECharts 占位节点中的协议无效"
    );
  }
  return normalizeFenceSpecData(protocolResult.data);
}

function readDefinition(element: HTMLElement) {
  const definition = element.querySelector<HTMLElement>(
    `.${echartsDomContract.definitionClass}`
  );
  if (!definition) {
    throw new Error("缺少 ECharts 配置节点");
  }
  try {
    return normalizeDefinition(
      JSON.parse(definition.textContent ?? "")
    );
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("ECharts 配置节点无法解析");
  }
}

/** 解析段：读取配置节点并定位渲染容器 */
function prepareRender(element: HTMLElement) {
  const definition = readDefinition(element);
  const host = element.querySelector<HTMLElement>(
    `.${echartsDomContract.hostClass}`
  );
  if (!host) {
    throw new Error("缺少 ECharts 渲染容器");
  }
  return { definition, host };
}

/** 尺寸段：按围栏声明设置容器高度或宽高比 */
function applyChartSize(
  host: HTMLElement,
  definition: NormalizedEChartsFenceSpec
) {
  host.style.width = "100%";
  if (definition.height !== undefined) {
    host.style.height = definition.height;
    host.style.removeProperty("aspect-ratio");
    return;
  }
  host.style.removeProperty("height");
  host.style.aspectRatio = String(definition.aspectRatio);
}

/** 语义主题名到引擎主题参数的映射：dark 用核心内置主题，其余用引擎默认 */
function resolveSemanticTheme(theme: CoreSemanticThemeName) {
  return theme === "dark" ? "dark" : undefined;
}

/**
 * 分别取得引擎主题参数与用来生成渲染选项的主题契约（官方原生主题按单主题 chunk 动态加载）。
 * @param element 当前图表节点，供宿主主题解析回调使用
 * @param definition 经过校验的围栏配置
 * @param options 带主题注册表和宿主解析回调的渲染选项
 * @returns 引擎主题参数及具体的主题定义
 * @throws EChartsFenceError 主题未知或原生主题非法时抛出
 */
async function resolveChartTheme(
  element: HTMLElement,
  definition: NormalizedEChartsFenceSpec,
  options: RenderEChartsBlockOptions
): Promise<{
  engineTheme: string | object | null | undefined;
  theme?: ThemeDefinition;
}> {
  const hostTheme = options.resolveTheme?.(definition.theme, element);
  const resolved = await resolveThemeAsync(definition.theme, options.themeRegistry);

  if (resolved.kind === "semantic") {
    return {
      engineTheme: hostTheme ?? resolveSemanticTheme(resolved.name)
    };
  }

  if (resolved.definition.kind === "native") {
    return {
      engineTheme:
        hostTheme ?? assertSafeNativeTheme(resolved.definition.native),
      theme: resolved.definition
    };
  }

  return { engineTheme: hostTheme, theme: resolved.definition };
}

/** 冻结段：校验并克隆 SVG，返回可替换的冻结节点 */
function freezeChart(
  host: HTMLElement,
  outputMode: "inline-svg" | "svg-image",
  caption: string
): Node {
  const svg = host.querySelector<SVGSVGElement>("svg");
  if (!svg) {
    throw new Error("ECharts 未生成 SVG");
  }
  return freezeEChartsSvg(host, svg, outputMode, caption);
}

type ChartSession = {
  instance: EChartsInstanceLike;
  preview: "svg" | "canvas";
} | {
  instance: EChartsInstanceLike;
  outputMode: Exclude<EChartsOutputMode, "interactive">;
  desiredSize?: ChartDimensions;
  freeze: (caption: string) => Node | Promise<Node>;
};

/**
 * 创建宿主所选的渲染器，并把静态冻结能力绑定到本次实例。
 * @param host 图表显示容器
 * @param engineTheme 引擎主题参数
 * @param outputMode 静态或交互输出模式
 * @param options 宿主渲染选项
 * @param stats 图表统计，供宽幅导出计算尺寸
 * @returns 当前渲染实例及交互或冻结策略
 * @throws Error 画布尺寸超限、加载渲染器失败或中止时抛出
 */
async function createChartSession(
  host: HTMLElement,
  engineTheme: string | object | null | undefined,
  outputMode: EChartsOutputMode,
  options: RenderEChartsBlockOptions,
  stats: ThemeStats
): Promise<ChartSession> {
  if (outputMode === "png-image" || (outputMode === "interactive" && options.interactiveRenderer === "canvas")) {
    const engine = options.canvasEngine ?? (await import("./canvas-engine.js")).defaultEChartsCanvasEngine;
    throwIfAborted(options.signal);
    if (outputMode === "interactive") {
      return { instance: engine.init(host, engineTheme, {}), preview: "canvas" };
    }
    const logicalSize = options.layoutMode === "expanded"
      ? computeExpandedChartDimensions(stats, host.clientHeight)
      : { width: host.clientWidth, height: host.clientHeight };
    const sampling = planPngSampling({ ...logicalSize, width: options.targetWidth ?? logicalSize.width });
    const canvas = host.ownerDocument.createElement("canvas");
    const instance = engine.init(canvas, engineTheme, {
      width: sampling.width,
      height: sampling.height,
      devicePixelRatio: 1
    });
    return {
      instance,
      outputMode,
      desiredSize: sampling,
      freeze: (caption) => freezeEChartsPng(host, instance, sampling, caption, options.timeoutMs ?? 5_000, options.signal)
    };
  }

  const engine = options.engine ?? defaultEChartsEngine;
  const instance = engine.init(host, engineTheme, { renderer: "svg", useDirtyRect: false });
  if (outputMode === "interactive") {
    return { instance, preview: "svg" };
  }
  return { instance, outputMode, freeze: (caption) => freezeChart(host, outputMode, caption) };
}

/** 交互模式收尾：保留实例与尺寸监听，并标记渲染完成 */
function finishInteractive(
  element: HTMLElement,
  host: HTMLElement,
  instance: EChartsInstanceLike,
  startedAt: number
): EChartsBlockRenderOutcome {
  storeInteractiveChart(element, host, instance);
  element.removeAttribute(echartsDomContract.pendingAttribute);
  element.dataset.echartsRendered = "interactive";
  return {
    element,
    outputMode: "interactive",
    success: true,
    durationMs: performance.now() - startedAt,
    instance
  };
}

/** 冻结模式收尾：把冻结节点替换进容器并标记渲染完成 */
function finishFrozen(
  element: HTMLElement,
  host: HTMLElement,
  frozenOutput: Node,
  outputMode: Exclude<EChartsOutputMode, "interactive">,
  startedAt: number
): EChartsBlockRenderOutcome {
  host.replaceChildren(frozenOutput);
  element.removeAttribute(echartsDomContract.pendingAttribute);
  element.dataset.echartsRendered = outputMode;
  return {
    element,
    outputMode,
    success: true,
    durationMs: performance.now() - startedAt
  };
}

function nextFrame(element: HTMLElement) {
  const requestFrame =
    element.ownerDocument.defaultView?.requestAnimationFrame;
  if (!requestFrame) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    requestFrame(() => resolve());
  });
}

/**
 * 等待引擎完成本次绘制。交互渲染可在绘图节点就绪后提前交付实例。
 * @param instance 当前引擎实例
 * @param interactiveHost 可在动画播完前交付的交互容器
 * @param surface SVG 或 Canvas 的绘图节点标签，静态输出等待终态事件
 * @param timeoutMs 绘制超时
 * @param signal 宿主中止信号
 * @param setOption 发起本次绘制的回调
 * @throws Error 绘制失败、超时或中止时抛出
 */
async function waitForRender(
  instance: EChartsInstanceLike,
  host: HTMLElement,
  surface: "svg" | "canvas" | undefined,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  setOption: () => void
) {
  let finished = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abortHandler: (() => void) | undefined;
  let finishedHandler: () => void;

  const completion = new Promise<void>((resolve, reject) => {
    const finish = () => {
      if (finished) {
        return;
      }
      finished = true;
      resolve();
    };
    const fail = (error: Error) => {
      if (finished) {
        return;
      }
      finished = true;
      reject(error);
    };
    finishedHandler = finish;
    instance.on("finished", finishedHandler);
    timer = setTimeout(
      () => fail(new Error(`ECharts 渲染超过 ${timeoutMs}ms`)),
      timeoutMs
    );
    abortHandler = () => fail(abortError());
    signal?.addEventListener("abort", abortHandler, { once: true });

    try {
      setOption();
    } catch (error) {
      fail(
        error instanceof Error
          ? error
          : new Error("ECharts setOption 失败")
      );
    }
  });

  try {
    if (!surface) {
      await completion;
      return;
    }
    await Promise.race([
      completion,
      (async () => {
        await nextFrame(host);
        await nextFrame(host);
        if (!host.querySelector(surface)) {
          await completion;
        }
      })()
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    if (abortHandler) {
      signal?.removeEventListener("abort", abortHandler);
    }
    // Promise 同步执行器在订阅前总会生成处理器，订阅失败也需要尝试清理。
    instance.off("finished", finishedHandler!);
  }
}

/**
 * 保存交互实例并监听有效的尺寸变化。
 * @param element 标识实例所属关系的图表节点
 * @param host 由浏览器布局的图表容器
 * @param instance 需要随容器调整的 ECharts 实例
 */
function storeInteractiveChart(
  element: HTMLElement,
  host: HTMLElement,
  instance: EChartsInstanceLike
) {
  let observer: ResizeObserver | undefined;
  const ResizeObserverConstructor =
    element.ownerDocument.defaultView?.ResizeObserver;
  if (ResizeObserverConstructor) {
    let width = host.clientWidth;
    let height = host.clientHeight;
    observer = new ResizeObserverConstructor(() => {
      // 首次通知通常只是报告初始化尺寸，重复 resize 会中断入场动画。
      if (host.clientWidth === width && host.clientHeight === height) {
        return;
      }
      width = host.clientWidth;
      height = host.clientHeight;
      instance.resize();
    });
    observer.observe(host);
  }
  const active: ActiveChart = { instance };
  if (observer !== undefined) {
    active.observer = observer;
  }
  activeCharts.set(element, active);
}

function showRenderError(element: HTMLElement, error: Error) {
  element.removeAttribute(echartsDomContract.pendingAttribute);
  element.classList.add(echartsDomContract.errorClass);
  const host = element.querySelector<HTMLElement>(
    `.${echartsDomContract.hostClass}`
  );
  if (host) {
    host.setAttribute("role", "alert");
    host.textContent = `ECharts 图表渲染失败：${error.message}`;
  }
}

export function disposeEChartsBlock(element: HTMLElement) {
  const active = activeCharts.get(element);
  if (!active) {
    return;
  }
  active.observer?.disconnect();
  active.instance.dispose();
  activeCharts.delete(element);
}

/**
 * 通过围栏占位节点生成静态 SVG 或保留交互实例。
 * @param element 含围栏配置的图表节点
 * @param options 宿主指定的模式、主题、引擎、超时和中止信号
 * @returns 渲染结果，失败时包含错误并显示局部占位
 */
export async function renderEChartsBlock(
  element: HTMLElement,
  options: RenderEChartsBlockOptions = {}
): Promise<EChartsBlockRenderOutcome> {
  const startedAt = performance.now();
  const outputMode: EChartsOutputMode =
    options.outputMode ?? "inline-svg";
  let instance: EChartsInstanceLike | undefined;

  try {
    throwIfAborted(options.signal);
    disposeEChartsBlock(element);
    if (options.targetWidth !== undefined &&
      (!Number.isFinite(options.targetWidth) || options.targetWidth <= 0)) {
      throw new Error("ECharts 目标宽度必须是有限正数");
    }

    const { definition, host } = prepareRender(element);
    applyChartSize(host, definition);
    const fonts = element.ownerDocument.fonts;
    if (fonts) {
      await fonts.ready;
    }
    throwIfAborted(options.signal);

    const { engineTheme, theme } = await resolveChartTheme(element, definition, options);
    const stats = deriveThemeStats(definition.option);
    const needsCanvas =
      outputMode === "png-image" || (outputMode === "interactive" && options.interactiveRenderer === "canvas");
    if (needsCanvas ? !options.canvasEngine : !options.engine) {
      await ensureSeriesRegistered(definition.option);
      throwIfAborted(options.signal);
    }
    const session = await createChartSession(host, engineTheme, outputMode, options, stats);
    const chart = session.instance;
    instance = chart;
    throwIfAborted(options.signal);
    const interactive = "preview" in session;
    const desiredSize = interactive ? undefined : session.desiredSize;
    const width = options.targetWidth ?? desiredSize?.width;
    const layout = options.layoutMode && width !== undefined
      ? { mode: options.layoutMode, width, height: desiredSize?.height ?? host.clientHeight }
      : undefined;
    const option = prepareChartRenderOptions(definition.option, theme, outputMode, stats, layout);

    await waitForRender(
      chart,
      host,
      interactive ? session.preview : undefined,
      options.timeoutMs ?? 5_000,
      options.signal,
      () => chart.setOption(option, { notMerge: true })
    );
    throwIfAborted(options.signal);

    if (interactive) {
      return finishInteractive(element, host, chart, startedAt);
    }

    const frozenOutput = await session.freeze(definition.caption ?? "ECharts 图表");
    throwIfAborted(options.signal);
    instance = undefined;
    chart.dispose();
    return finishFrozen(
      element,
      host,
      frozenOutput,
      session.outputMode,
      startedAt
    );
  } catch (error) {
    instance?.dispose();
    const normalizedError =
      error instanceof Error
        ? error
        : new Error("未知 ECharts 渲染错误");
    showRenderError(element, normalizedError);
    return {
      element,
      outputMode,
      success: false,
      durationMs: performance.now() - startedAt,
      error: normalizedError
    };
  }
}

/** 保留 JsonValue 引用，供类型推导使用 */
export type RenderJsonValue = JsonValue;
