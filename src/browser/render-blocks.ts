import { echartsDomContract } from "../dom-contract.js";
import {
  disposeEChartsBlock,
  renderEChartsBlock
} from "./render-chart.js";
import type {
  EChartsBlockRenderOutcome,
  RenderEChartsBlocksOptions
} from "./types.js";

export async function renderEChartsBlocks(
  root: ParentNode,
  options: RenderEChartsBlocksOptions = {}
) {
  const elements = Array.from(
    root.querySelectorAll<HTMLElement>(
      `.${echartsDomContract.figureClass}[${echartsDomContract.pendingAttribute}]`
    )
  );
  const outcomes = new Array<EChartsBlockRenderOutcome>(
    elements.length
  );
  const concurrency = Math.max(
    1,
    Math.min(options.concurrency ?? (options.outputMode === "png-image" ? 1 : 2), elements.length || 1)
  );
  const queue = elements.entries();

  async function worker() {
    for (const [index, element] of queue) {
      const outcome = await renderEChartsBlock(element, options);
      outcomes[index] = outcome;
      if (!outcome.success && outcome.error) {
        options.onError?.(outcome.error, element, index);
      }
    }
  }

  await Promise.all(
    Array.from({ length: concurrency }, () => worker())
  );
  return outcomes;
}

export function disposeEChartsBlocks(root: ParentNode) {
  const elements = root.querySelectorAll<HTMLElement>(
    `.${echartsDomContract.figureClass}`
  );
  for (const element of elements) {
    disposeEChartsBlock(element);
  }
}
