import { echartsDomContract } from "../dom-contract.js";
import type { ThemeStats } from "../theme/schema.js";
import type { EChartsCanvasInstanceLike } from "./types.js";

const maxPngPixels = 32_000_000;
const maxPngBytes = 8 * 1024 * 1024;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

interface ChartDimensions {
  width: number;
  height: number;
}

export interface PngSampling extends ChartDimensions {
  pixelRatio: number;
}

/**
 * 由图表统计与宿主的原始高度计算宽幅 PNG 的逻辑尺寸。
 * @param stats 归一化图表的统计
 * @param baseHeight 普通图表的逻辑高度
 * @returns 经过宽幅尺寸范围约束的画布
 */
export function computeExpandedChartDimensions(stats: ThemeStats, baseHeight: number): ChartDimensions {
  const categoryWidth = Math.max(92, Math.round(Math.min(stats.maxCategoryUnits, 14) * 14 + 28));
  const columnChart = stats.hasBarSeries && !stats.isHorizontalBar;
  const width = columnChart
    ? Math.min(2200, Math.max(1360, stats.categoryCount * categoryWidth + 140))
    : 1360;
  const extraHeight = stats.hasTitle ? 40 : 0;
  return { width, height: Math.min(980, Math.max(680, Math.round(baseHeight * 1.7 + extraHeight))) };
}

/**
 * 在分配画布前选择满足像素预算的最高采样倍率。
 * @param dimensions 宿主逻辑尺寸
 * @returns 整数逻辑宽高以及 2× 到 4× 的采样倍率
 * @throws Error 尺寸非法或最低倍率仍超过像素预算时抛出
 */
export function planPngSampling(dimensions: ChartDimensions): PngSampling {
  const width = Math.round(dimensions.width);
  const height = Math.round(dimensions.height);
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new Error("PNG 导出需要有效的图表尺寸");
  }
  for (let pixelRatio = 4; pixelRatio >= 2; pixelRatio -= 0.5) {
    if (Math.floor(width * pixelRatio) * Math.floor(height * pixelRatio) <= maxPngPixels) {
      return { width, height, pixelRatio };
    }
  }
  throw new Error("PNG 导出超过像素上限");
}

/**
 * 等待浏览器编码 PNG，确保取消和超时时不会遗留监听。
 * @param canvas 已绘制完成的画布
 * @param timeoutMs 编码超时
 * @param signal 可选的宿主中止信号
 * @returns 浏览器编码得到的 Blob
 */
function encodePng(canvas: HTMLCanvasElement, timeoutMs: number, signal?: AbortSignal): Promise<Blob> {
  let timer: ReturnType<typeof setTimeout>;
  let abort: () => void;
  return new Promise<Blob>((resolve, reject) => {
    abort = () => reject(new DOMException("ECharts 渲染已取消", "AbortError"));
    timer = setTimeout(() => reject(new Error(`ECharts PNG 编码超过 ${timeoutMs}ms`)), timeoutMs);
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) {
      abort();
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("ECharts PNG 编码失败"));
    }, "image/png");
  }).finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  });
}

/**
 * 校验实际编码的 PNG，再生成可随静态文档传递的图片地址。
 * @param blob 浏览器编码结果
 * @param width 导出像素宽度
 * @param height 导出像素高度
 * @returns 经过 MIME、签名、尺寸和字节预算校验的 Data URL
 * @throws Error 编码内容超限或不是预期尺寸的 PNG 时抛出
 */
async function pngImageSource(blob: Blob, width: number, height: number): Promise<string> {
  if (blob.type !== "image/png" || blob.size < 24 || blob.size > maxPngBytes) {
    throw new Error("ECharts PNG 的格式或文件体积不符合要求");
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const header = new DataView(bytes.buffer);
  if (!pngSignature.every((value, index) => bytes[index] === value) ||
    header.getUint32(8) !== 13 ||
    header.getUint32(12) !== 0x49484452 ||
    header.getUint32(16) !== width || header.getUint32(20) !== height) {
    throw new Error("ECharts PNG 的签名或尺寸无效");
  }
  let data = "";
  for (let start = 0; start < bytes.length; start += 16384) {
    data += String.fromCharCode(...bytes.subarray(start, start + 16384));
  }
  return `data:image/png;base64,${btoa(data)}`;
}

/**
 * 从 Canvas 实例采样并交付静态图片。编码后的画布不再占用导出显存。
 * @param host 静态图片所在的宿主容器
 * @param instance 已完成绘制的 Canvas 实例
 * @param sampling 经过预算限制的采样规格
 * @param label 图片无障碍说明
 * @param timeoutMs 编码超时
 * @param signal 可选的宿主中止信号
 * @returns 可替换图表容器内容的 PNG 图片
 */
export async function freezeEChartsPng(
  host: HTMLElement,
  instance: EChartsCanvasInstanceLike,
  sampling: PngSampling,
  label: string,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<HTMLImageElement> {
  const { pixelRatio } = sampling;
  const width = Math.floor(sampling.width * pixelRatio);
  const height = Math.floor(sampling.height * pixelRatio);
  const canvas = instance.renderToCanvas({ pixelRatio });
  try {
    if (canvas.width !== width || canvas.height !== height) {
      throw new Error("ECharts Canvas 采样尺寸无效");
    }
    const image = host.ownerDocument.createElement("img");
    image.className = `${echartsDomContract.figureClass}-png-image`;
    image.alt = label;
    image.src = await pngImageSource(await encodePng(canvas, timeoutMs, signal), width, height);
    image.style.width = "100%";
    image.style.height = "100%";
    image.style.objectFit = "contain";
    return image;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
