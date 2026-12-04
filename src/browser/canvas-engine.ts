import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsCanvasEngine, EChartsCanvasInstanceLike } from "./types.js";

use([CanvasRenderer]);

/** 仅在需要交互 Canvas 或 PNG 时加载的引擎适配器。 */
export const defaultEChartsCanvasEngine: EChartsCanvasEngine = {
  init(container, theme, options) {
    return init(container, theme, {
      renderer: "canvas",
      ...options
    }) as unknown as EChartsCanvasInstanceLike;
  }
};
