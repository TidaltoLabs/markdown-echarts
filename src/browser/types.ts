import type {
  NormalizedEChartsFenceSpec
} from "../protocol.js";
import type { CompiledThemeRegistry } from "../theme/compiled-registry.js";

export type EChartsOutputMode =
  | "interactive"
  | "inline-svg"
  | "svg-image"
  | "png-image";

export type EChartsInteractiveRenderer = "svg" | "canvas";

export interface EChartsInstanceLike {
  setOption(option: unknown, options?: { notMerge?: boolean }): void;
  on(eventName: string, handler: () => void): void;
  off(eventName: string, handler: () => void): void;
  resize(): void;
  dispose(): void;
}

export interface EChartsEngine {
  init(
    container: HTMLElement,
    theme: string | object | null | undefined,
    options: {
      renderer: "svg";
      width?: number | string;
      height?: number | string;
      devicePixelRatio?: number;
      useDirtyRect?: boolean;
    }
  ): EChartsInstanceLike;
}

/** Canvas 实例的位图采样能力，与 SVG 引擎的现有契约分开。 */
export interface EChartsCanvasInstanceLike extends EChartsInstanceLike {
  renderToCanvas(options: { pixelRatio: number }): HTMLCanvasElement;
}

/** 可注入的 Canvas 引擎，接收显示容器或离屏画布。 */
export interface EChartsCanvasEngine {
  init(
    container: HTMLElement,
    theme: string | object | null | undefined,
    options: { width?: number; height?: number; devicePixelRatio?: number }
  ): EChartsCanvasInstanceLike;
}

export interface RenderEChartsBlockOptions {
  engine?: EChartsEngine;
  canvasEngine?: EChartsCanvasEngine;
  themeRegistry?: CompiledThemeRegistry;
  outputMode?: EChartsOutputMode;
  interactiveRenderer?: EChartsInteractiveRenderer;
  layoutMode?: "card" | "expanded";
  targetWidth?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  resolveTheme?: (
    theme: NormalizedEChartsFenceSpec["theme"],
    element: HTMLElement
  ) => string | object | null | undefined;
}

export interface RenderEChartsBlocksOptions
  extends RenderEChartsBlockOptions {
  concurrency?: number;
  onError?: (
    error: Error,
    element: HTMLElement,
    index: number
  ) => void;
}

export interface EChartsBlockRenderOutcome {
  element: HTMLElement;
  outputMode: EChartsOutputMode;
  success: boolean;
  durationMs: number;
  error?: Error;
  instance?: EChartsInstanceLike;
}
