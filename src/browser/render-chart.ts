import { echartsDomContract } from "../dom-contract.js";
import { normalizeFenceSpecData } from "../normalize-spec.js";
import {
  EChartsFenceError,
  echartsFenceSpecSchema,
  type JsonValue,
  type NormalizedEChartsFenceSpec
} from "../protocol.js";
import type { JsonObject } from "../theme/json.js";
import { applyThemePreset } from "../theme/preset.js";
import {
  resolveTheme,
  type SemanticThemeName
} from "../theme/registry.js";
import { assertSafeNativeTheme } from "../theme/sanitize.js";
import { deriveThemeStats } from "../theme/stats.js";
import { defaultEChartsEngine } from "./engine.js";
import { freezeEChartsSvg } from "./freeze-svg.js";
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
function resolveSemanticTheme(theme: SemanticThemeName) {
  return theme === "dark" ? "dark" : undefined;
}

/**
 * 主题段：解析围栏主题名，产出引擎主题参数与待渲染 option。
 * 语义名保持现有语义；native 主题直通引擎；preset 主题经管线变换 option。
 * 宿主 resolveTheme 回调作为兜底覆盖引擎主题参数。
 */
function resolveChartTheme(
  element: HTMLElement,
  definition: NormalizedEChartsFenceSpec,
  options: RenderEChartsBlockOptions
): {
  engineTheme: string | object | null | undefined;
  option: JsonObject;
} {
  const hostTheme = options.resolveTheme?.(definition.theme, element);
  const resolved = resolveTheme(definition.theme, options.themeRegistry);

  if (resolved.kind === "semantic") {
    return {
      engineTheme: hostTheme ?? resolveSemanticTheme(resolved.name),
      option: definition.option
    };
  }

  if (resolved.definition.kind === "native") {
    return {
      engineTheme:
        hostTheme ?? assertSafeNativeTheme(resolved.definition.native),
      option: definition.option
    };
  }

  return {
    engineTheme: hostTheme,
    option: applyThemePreset(
      definition.option,
      resolved.definition,
      deriveThemeStats(definition.option)
    )
  };
}

/** 关闭全局与系列级动画，保证冻结输出不落在动画中间帧 */
function withAnimationsDisabled(option: JsonObject): JsonObject {
  const disabled: JsonObject = {
    animation: false,
    animationDelay: 0,
    animationDelayUpdate: 0,
    animationDuration: 0,
    animationDurationUpdate: 0
  };
  // 配置归一化已校验非空对象数组，主题变换保留系列的结构。
  const series = option.series as JsonObject[];
  return { ...option, ...disabled, series: series.map((item) => ({ ...item, ...disabled })) };
}

/** 冻结段：校验并克隆 SVG，返回可替换的冻结节点 */
function freezeChart(
  host: HTMLElement,
  outputMode: Exclude<EChartsOutputMode, "interactive">,
  caption: string
): Node {
  const svg = host.querySelector<SVGSVGElement>("svg");
  if (!svg) {
    throw new Error("ECharts 未生成 SVG");
  }
  return freezeEChartsSvg(host, svg, outputMode, caption);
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

async function waitForRender(
  instance: EChartsInstanceLike,
  host: HTMLElement,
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
    await Promise.race([
      completion,
      (async () => {
        await nextFrame(host);
        await nextFrame(host);
        if (!host.querySelector("svg")) {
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

function storeInteractiveChart(
  element: HTMLElement,
  host: HTMLElement,
  instance: EChartsInstanceLike
) {
  let observer: ResizeObserver | undefined;
  const ResizeObserverConstructor =
    element.ownerDocument.defaultView?.ResizeObserver;
  if (ResizeObserverConstructor) {
    observer = new ResizeObserverConstructor(() => instance.resize());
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

    const { definition, host } = prepareRender(element);
    applyChartSize(host, definition);
    const fonts = element.ownerDocument.fonts;
    if (fonts) {
      await fonts.ready;
    }
    throwIfAborted(options.signal);

    const engine = options.engine ?? defaultEChartsEngine;
    const { engineTheme, option } = resolveChartTheme(
      element,
      definition,
      options
    );
    instance = engine.init(host, engineTheme, {
      renderer: "svg",
      useDirtyRect: false
    });

    await waitForRender(
      instance,
      host,
      options.timeoutMs ?? 5_000,
      options.signal,
      () => instance?.setOption(withAnimationsDisabled(option), { notMerge: true })
    );
    throwIfAborted(options.signal);

    if (outputMode === "interactive") {
      return finishInteractive(element, host, instance, startedAt);
    }

    const frozenOutput = freezeChart(
      host,
      outputMode,
      definition.caption ?? "ECharts 图表"
    );
    instance.dispose();
    instance = undefined;
    return finishFrozen(
      element,
      host,
      frozenOutput,
      outputMode,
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
