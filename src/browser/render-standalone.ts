import {
  planStandaloneEChartsGeometry,
  type StandaloneEChartsGeometryInput,
  type StandaloneEChartsGeometryLimits,
  type StandaloneEChartsGeometryPlan
} from "../layout/standalone-geometry.js";
import { parseEChartsFence, type ParseEChartsFenceOptions } from "../parse-yaml.js";
import type { NormalizedEChartsFenceSpec } from "../protocol.js";
import type { CompiledThemeRegistry } from "../theme/compiled-registry.js";
import {
  describeCoreEChartsThemes,
  resolveCoreThemeReference,
  resolveThemeAsync,
  type CoreSemanticThemeName
} from "../theme/core-registry.js";
import { assertSafeNativeTheme } from "../theme/sanitize.js";
import type { ThemeDefinition } from "../theme/schema.js";
import { deriveThemeStats } from "../theme/stats.js";
import { defaultEChartsEngine, ensureSeriesRegistered } from "./engine.js";
import { prepareChartRenderOptions } from "./render-options.js";
import { cloneSafeEChartsSvg } from "./resource-policy.js";
import type { EChartsEngine, EChartsInstanceLike } from "./types.js";

const UNSAFE_COLOR_PATTERN = /[<>"';()\\]/u;

export interface RenderStandaloneEChartsOptions extends StandaloneEChartsGeometryInput {
  /** 可选主题名覆写（如不传则使用围栏声明或默认 "document"） */
  theme?: string | undefined;
  /** 可选编译期主题注册表 */
  themeRegistry?: CompiledThemeRegistry | undefined;
  /** 可选宿主主题解析钩子 */
  resolveTheme?: ((theme: NormalizedEChartsFenceSpec["theme"], host: HTMLElement) => string | object | null | undefined) | undefined;
  /** 可选输出背景色；传入 "transparent" 强制透明底 */
  backgroundColor?: string | undefined;
  /** 可选布局模式（"card" | "expanded"） */
  layoutMode?: "card" | "expanded" | undefined;
  /** 渲染超时时间（ms，默认 10000） */
  timeoutMs?: number | undefined;
  /** 可选解析安全限制 */
  parseOptions?: ParseEChartsFenceOptions | undefined;
  /** 可选物理像素安全边界 */
  limits?: StandaloneEChartsGeometryLimits | undefined;
  /** 可选中止信号 */
  signal?: AbortSignal | undefined;
  /** 可选自定义 SVG ECharts 引擎（测试注入用） */
  engine?: EChartsEngine | undefined;
}

export interface StandaloneEChartsRenderResult {
  spec: NormalizedEChartsFenceSpec;
  theme: string;
  backgroundColor: string;
  geometry: StandaloneEChartsGeometryPlan;
  svg: string;
  durationMs: number;
}

function abortError(): DOMException {
  return new DOMException("ECharts 渲染已取消", "AbortError");
}

function resolveSemanticTheme(theme: CoreSemanticThemeName): string | undefined {
  return theme === "dark" ? "dark" : undefined;
}

function normalizeBackgroundOverride(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (UNSAFE_COLOR_PATTERN.test(trimmed)) {
    throw new Error("backgroundColor 包含非法字符");
  }
  return trimmed;
}

async function resolveChartTheme(
  host: HTMLElement,
  themeName: string,
  options: RenderStandaloneEChartsOptions
): Promise<{
  engineTheme: string | object | null | undefined;
  theme?: ThemeDefinition;
}> {
  const hostTheme = options.resolveTheme?.(themeName, host);
  const resolved = await resolveThemeAsync(themeName, options.themeRegistry);

  if (resolved.kind === "semantic") {
    return {
      engineTheme: hostTheme ?? resolveSemanticTheme(resolved.name)
    };
  }

  if (resolved.definition.kind === "native") {
    return {
      engineTheme: hostTheme ?? assertSafeNativeTheme(resolved.definition.native),
      theme: resolved.definition
    };
  }

  return { engineTheme: hostTheme, theme: resolved.definition };
}

function serializeStandaloneSvg(
  source: SVGSVGElement,
  width: number,
  height: number
): string {
  const safeSvg = cloneSafeEChartsSvg(source);
  safeSvg.removeAttribute("style");
  if (!safeSvg.getAttribute("xmlns")) {
    safeSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  }
  safeSvg.setAttribute("width", String(width));
  safeSvg.setAttribute("height", String(height));
  if (!safeSvg.getAttribute("viewBox")) {
    safeSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
  return new XMLSerializer().serializeToString(safeSvg);
}

async function waitForStandaloneRender(
  instance: EChartsInstanceLike,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  setOption: () => void
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abortHandler: (() => void) | undefined;
  let finishedHandler: () => void;

  const completion = new Promise<void>((resolve, reject) => {
    const finish = () => {
      resolve();
    };
    const fail = (err: Error) => {
      reject(err);
    };
    finishedHandler = finish;
    instance.on("finished", finishedHandler);
    timer = setTimeout(() => fail(new Error(`ECharts 渲染超过 ${timeoutMs}ms`)), timeoutMs);
    if (signal) {
      abortHandler = () => fail(abortError());
      signal.addEventListener("abort", abortHandler, { once: true });
    }

    try {
      setOption();
    } catch (err) {
      fail(err instanceof Error ? err : new Error("ECharts setOption 失败"));
    }
  });

  try {
    await completion;
  } finally {
    clearTimeout(timer);
    if (abortHandler) signal!.removeEventListener("abort", abortHandler);
    instance.off("finished", finishedHandler!);
  }
}

/**
 * 在浏览器 DOM 容器中独立渲染单个 ECharts YAML 围栏或已规范化契约，输出可独立导出的安全 SVG 与几何规划。
 *
 * @param host 用于承载 ECharts 实例的空容器元素
 * @param source ECharts YAML 围栏字符串或已校验的 NormalizedEChartsFenceSpec
 * @param options 主题、尺寸、超分倍率、背景色与安全限制选项
 * @returns 规范化契约、几何规划、安全 SVG 字符串及渲染耗时
 */
export async function renderStandaloneECharts(
  host: HTMLElement,
  source: string | NormalizedEChartsFenceSpec,
  options: RenderStandaloneEChartsOptions = {}
): Promise<StandaloneEChartsRenderResult> {
  const startedAt = performance.now();
  if (options.signal?.aborted) {
    throw abortError();
  }

  const parsedSpec =
    typeof source === "string"
      ? parseEChartsFence(source, {
          ...options.parseOptions,
          ...(options.themeRegistry ? { themeRegistry: options.themeRegistry } : {})
        })
      : source;

  const targetTheme = options.theme
    ? resolveCoreThemeReference(options.theme, options.themeRegistry)
    : parsedSpec.theme;

  const spec: NormalizedEChartsFenceSpec =
    targetTheme === parsedSpec.theme ? parsedSpec : { ...parsedSpec, theme: targetTheme };

  const stats = deriveThemeStats(spec.option);
  const geometry = planStandaloneEChartsGeometry(
    stats,
    {
      width: options.width,
      height: options.height,
      outputWidth: options.outputWidth,
      outputHeight: options.outputHeight,
      scale: options.scale,
      padding: options.padding,
      autoExpand: options.autoExpand
    },
    options.limits
  );

  host.replaceChildren();
  host.style.width = `${geometry.logicalWidth}px`;
  host.style.height = `${geometry.logicalHeight}px`;

  const fonts = host.ownerDocument.fonts;
  if (fonts) {
    await fonts.ready;
  }
  if (options.signal?.aborted) {
    throw abortError();
  }

  const { engineTheme, theme } = await resolveChartTheme(host, spec.theme, options);
  const layout = {
    mode: options.layoutMode ?? "expanded",
    width: geometry.logicalWidth,
    height: geometry.logicalHeight
  } as const;

  const preparedOption = prepareChartRenderOptions(
    spec.option,
    theme,
    "inline-svg",
    stats,
    layout
  );

  const explicitBg = normalizeBackgroundOverride(options.backgroundColor);
  if (explicitBg !== undefined) {
    preparedOption.backgroundColor = explicitBg;
  }

  const themeMeta = describeCoreEChartsThemes(options.themeRegistry).find(
    (item) => item.name === spec.theme
  )!;
  const resolvedBg =
    explicitBg ??
    (typeof preparedOption.backgroundColor === "string" && preparedOption.backgroundColor.trim()
      ? preparedOption.backgroundColor
      : themeMeta.defaultBackground);

  const engine = options.engine ?? defaultEChartsEngine;
  if (!options.engine) {
    await ensureSeriesRegistered(preparedOption);
    /* v8 ignore next 3 -- 动态加载分片期间外部中止的竞态防御 */
    if (options.signal?.aborted) {
      throw abortError();
    }
  }
  let instance: EChartsInstanceLike | undefined;
  try {
    instance = engine.init(host, engineTheme, {
      renderer: "svg",
      width: geometry.logicalWidth,
      height: geometry.logicalHeight,
      useDirtyRect: false
    });

    await waitForStandaloneRender(
      instance,
      options.timeoutMs ?? 10_000,
      options.signal,
      () => instance!.setOption(preparedOption, { notMerge: true })
    );

    const svgElement = host.querySelector<SVGSVGElement>("svg");
    if (!svgElement) {
      throw new Error("ECharts 未生成 SVG 节点");
    }

    const svg = serializeStandaloneSvg(
      svgElement,
      geometry.logicalWidth,
      geometry.logicalHeight
    );

    return {
      spec,
      theme: spec.theme,
      backgroundColor: resolvedBg,
      geometry,
      svg,
      durationMs: performance.now() - startedAt
    };
  } finally {
    instance?.dispose();
  }
}
