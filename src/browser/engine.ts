import * as echarts from "echarts/core";
import type {
  EChartsEngine,
  EChartsInstanceLike
} from "./types.js";

let baseRegisteredPromise: Promise<void> | null = null;
const registeredKeys = new Set<string>();
const pendingRegistrations = new Map<string, Promise<void>>();

/**
 * 首次渲染前按需注册基础 SVG 渲染器与高频公共组件（零顶层模块副作用）。
 */
async function ensureBaseRegistered(): Promise<void> {
  if (!baseRegisteredPromise) {
    baseRegisteredPromise = (async () => {
      const [
        {
          AriaComponent,
          AxisPointerComponent,
          DatasetComponent,
          GridComponent,
          LegendComponent,
          TitleComponent,
          TooltipComponent,
          TransformComponent
        },
        { LabelLayout },
        { SVGRenderer }
      ] = await Promise.all([
        import("echarts/components"),
        import("echarts/features"),
        import("echarts/renderers")
      ]);
      echarts.use([
        GridComponent,
        TitleComponent,
        LegendComponent,
        TooltipComponent,
        AxisPointerComponent,
        DatasetComponent,
        TransformComponent,
        AriaComponent,
        LabelLayout,
        SVGRenderer
      ]);
    })().catch(
      /* v8 ignore next 4 -- 弱网动态导入失败防御，正常环境无法触发 */
      (err) => {
        // 失败时清除缓存，防止弱网分片加载失败导致页面生命周期内永久死锁
        baseRegisteredPromise = null;
        throw err;
      }
    );
  }
  await baseRegisteredPromise;
}

async function registerOnce(key: string, loader: () => Promise<unknown>): Promise<void> {
  if (registeredKeys.has(key)) return;
  let pending = pendingRegistrations.get(key);
  if (!pending) {
    pending = loader()
      .then((ext) => {
        /* v8 ignore next 3 -- 防御上游 echarts 缺失指定导出 */
        if (!ext) {
          throw new Error(`未找到 ECharts 扩展导出：${key}`);
        }
        echarts.use(ext as Parameters<typeof echarts.use>[0]);
        registeredKeys.add(key);
      })
      .finally(() => {
        pendingRegistrations.delete(key);
      });
    pendingRegistrations.set(key, pending);
  }
  await pending;
}

const CHART_EXPORT_NAMES: Record<string, string> = {
  line: "LineChart",
  bar: "BarChart",
  pie: "PieChart",
  scatter: "ScatterChart",
  radar: "RadarChart",
  heatmap: "HeatmapChart",
  boxplot: "BoxplotChart",
  candlestick: "CandlestickChart",
  tree: "TreeChart",
  treemap: "TreemapChart",
  sunburst: "SunburstChart",
  graph: "GraphChart",
  sankey: "SankeyChart",
  chord: "ChordChart",
  funnel: "FunnelChart",
  gauge: "GaugeChart",
  pictorialBar: "PictorialBarChart"
};

function normalizeSeriesList(option: Record<string, unknown>): Array<Record<string, unknown>> {
  const rawSeries = option.series;
  const rawList = Array.isArray(rawSeries) ? rawSeries : rawSeries ? [rawSeries] : [];
  return rawList.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
}

function collectSeriesTypes(seriesList: Array<Record<string, unknown>>): Set<string> {
  const types = new Set<string>();
  for (const item of seriesList) {
    if (typeof item.type === "string") {
      types.add(item.type);
    }
  }
  return types;
}

function hasNonEmptyKey(option: Record<string, unknown>, key: string): boolean {
  return option[key] !== undefined && option[key] !== null;
}

function seriesHasKey(seriesList: Array<Record<string, unknown>>, key: string): boolean {
  return seriesList.some((item) => hasNonEmptyKey(item, key));
}

/**
 * 根据 ECharts `option` 动态按需注册所需图表系列与扩展组件，避免首屏全量加载 17 种系列。
 * 已注册类型自动幂等跳过。
 *
 * @param option 待渲染的 ECharts 配置对象
 */
export async function ensureSeriesRegistered(option: unknown): Promise<void> {
  await ensureBaseRegistered();
  if (!option || typeof option !== "object") {
    return;
  }
  const opt = option as Record<string, unknown>;
  const seriesList = normalizeSeriesList(opt);
  const tasks: Promise<void>[] = [];

  for (const type of collectSeriesTypes(seriesList)) {
    const exportName = CHART_EXPORT_NAMES[type];
    if (!exportName) continue;
    tasks.push(
      registerOnce(`chart:${type}`, async () => {
        const charts = (await import("echarts/charts")) as Record<string, unknown>;
        return charts[exportName];
      })
    );
  }

  const componentChecks: Array<[string, boolean, string]> = [
    ["comp:polar", hasNonEmptyKey(opt, "polar"), "PolarComponent"],
    ["comp:radar", hasNonEmptyKey(opt, "radar"), "RadarComponent"],
    ["comp:calendar", hasNonEmptyKey(opt, "calendar"), "CalendarComponent"],
    ["comp:toolbox", hasNonEmptyKey(opt, "toolbox"), "ToolboxComponent"],
    ["comp:dataZoom", hasNonEmptyKey(opt, "dataZoom"), "DataZoomComponent"],
    ["comp:visualMap", hasNonEmptyKey(opt, "visualMap"), "VisualMapComponent"],
    ["comp:markPoint", seriesHasKey(seriesList, "markPoint"), "MarkPointComponent"],
    ["comp:markLine", seriesHasKey(seriesList, "markLine"), "MarkLineComponent"],
    ["comp:markArea", seriesHasKey(seriesList, "markArea"), "MarkAreaComponent"]
  ];

  for (const [key, needed, exportName] of componentChecks) {
    if (needed) {
      tasks.push(
        registerOnce(key, async () => {
          const components = (await import("echarts/components")) as Record<string, unknown>;
          return components[exportName];
        })
      );
    }
  }

  await Promise.all(tasks);
}

/** 获取当前已完成按需注册的系列与组件键列表（供单测与诊断使用）。 */
export function getRegisteredEChartsExtensions(): string[] {
  return Array.from(registeredKeys).sort();
}

export const defaultEChartsEngine: EChartsEngine = {
  init(container, theme, options) {
    return echarts.init(
      container,
      theme,
      options
    ) as unknown as EChartsInstanceLike;
  }
};
