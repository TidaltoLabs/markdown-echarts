import type { CompiledThemeRegistry } from "../theme/compiled-registry.js";
import { ensureObject, isJsonObject, withDefaults, type JsonObject } from "../theme/json.js";
import { applyThemePreset } from "../theme/preset.js";
import { resolveTheme, resolveThemeReference } from "../theme/registry.js";
import type { PresetThemeDefinition, ThemeDefinition, ThemeStats } from "../theme/schema.js";
import { deriveThemeStats, usesCartesianCoordinates } from "../theme/stats.js";
import { applyChartLayout, type PlotLayout } from "./chart-layout.js";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function toFiniteNumber(raw: unknown): number | null {
  return typeof raw === "number" && Number.isFinite(raw) ? raw : null;
}

/** 净化 richText 模式下的系列色标前缀，避免把 HTML `<span>` 标签透传成纯文本。 */
function sanitizeRichTextMarker(marker: unknown): string {
  if (typeof marker === "string") {
    const trimmed = marker.trim();
    if (trimmed.length > 0 && !trimmed.includes("<")) {
      return marker.endsWith(" ") ? marker : `${marker} `;
    }
  }
  return "● ";
}

function formatCompactNumber(val: number): string {
  return Number.isInteger(val) ? val.toLocaleString("zh-CN") : Number(val.toFixed(2)).toLocaleString("zh-CN");
}

function isPercentFormattedAxis(yAxis: unknown): boolean {
  const axes = Array.isArray(yAxis) ? yAxis : [yAxis];
  return axes.some((ax) => (
    isJsonObject(ax) &&
    isJsonObject(ax.axisLabel) &&
    typeof ax.axisLabel.formatter === "string" &&
    ax.axisLabel.formatter.includes("%")
  ));
}

/** 格式化单条系列提示文本，按模式切换纯文本换行（richText）或转义 HTML。 */
function formatSeriesTooltipRow(
  marker: string,
  seriesName: string,
  valueText: string,
  suffix: string,
  isHtmlMode: boolean
): string {
  if (isHtmlMode) {
    return `<div>${marker}${escapeHtml(seriesName)}: <b>${escapeHtml(valueText)}</b>${suffix}</div>`;
  }
  return `${marker}${seriesName}: ${valueText}${suffix}`;
}

/** 为饼图及同 stack 分层堆叠柱图补充安全原生 Tooltip（展示分层占比与当柱合计）。 */
function injectInteractiveTooltip(option: Record<string, unknown>, rawOption: JsonObject): Record<string, unknown> {
  const rawTooltip = option.tooltip;
  const tooltipObj =
    rawTooltip !== null && typeof rawTooltip === "object" && !Array.isArray(rawTooltip)
      ? (rawTooltip as Record<string, unknown>)
      : {};
  if (tooltipObj.formatter !== undefined || !Array.isArray(rawOption.series)) return option;

  // 安全净化阶段默认强制 `renderMode: "richText"`，该模式下 ECharts 会将 HTML 原样渲染，仅显式 html 模式才输出标签。
  const isHtmlMode = tooltipObj.renderMode === "html";
  const seriesObjs = rawOption.series.filter((item): item is JsonObject => isJsonObject(item));
  const stackCounts = new Map<string, number>();
  for (const s of seriesObjs) {
    if (s.type === "bar" && typeof s.stack === "string" && s.stack.trim() !== "") {
      const k = s.stack.trim();
      stackCounts.set(k, (stackCounts.get(k) ?? 0) + 1);
    }
  }
  const stackedGroups = new Set(
    Array.from(stackCounts.entries())
      .filter(([, cnt]) => cnt >= 2)
      .map(([k]) => k)
  );

  if (stackedGroups.size > 0) {
    const isPercentAxis = isPercentFormattedAxis(rawOption.yAxis) || isPercentFormattedAxis(option.yAxis);
    const stackedSeriesNames = new Set(
      seriesObjs
        .filter((s) => s.type === "bar" && typeof s.stack === "string" && stackedGroups.has(s.stack.trim()))
        .map((s) => String(s.name ?? ""))
    );
    return {
      ...option,
      tooltip: {
        ...tooltipObj,
        trigger: "axis",
        formatter(params: unknown) {
          const items = Array.isArray(params) ? params : [params];
          const first = (items[0] ?? {}) as { axisValueLabel?: unknown; name?: unknown };
          const headerText = String(first.axisValueLabel ?? first.name ?? "");
          let stackedTotal = 0;
          for (const it of items) {
            const p = it as { seriesName?: unknown; value?: unknown };
            const num = toFiniteNumber(p.value);
            if (num !== null && stackedSeriesNames.has(String(p.seriesName ?? ""))) {
              stackedTotal += num;
            }
          }
          const lines: string[] = [];
          if (headerText) {
            lines.push(
              isHtmlMode
                ? `<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(headerText)}</div>`
                : headerText
            );
          }
          for (const it of items) {
            const p = it as { marker?: unknown; seriesName?: unknown; value?: unknown };
            const sName = String(p.seriesName ?? "");
            const num = toFiniteNumber(p.value);
            const marker = isHtmlMode ? (typeof p.marker === "string" ? p.marker : "") : sanitizeRichTextMarker(p.marker);
            if (num === null) {
              lines.push(isHtmlMode ? `<div>${marker}${escapeHtml(sName)}: -</div>` : `${marker}${sName}: -`);
            } else if (isPercentAxis && stackedSeriesNames.has(sName)) {
              lines.push(formatSeriesTooltipRow(marker, sName, `${formatCompactNumber(num)}%`, "", isHtmlMode));
            } else if (stackedSeriesNames.has(sName) && stackedTotal > 0) {
              const pct = ((num / stackedTotal) * 100).toFixed(1);
              lines.push(formatSeriesTooltipRow(marker, sName, formatCompactNumber(num), ` (${pct}%)`, isHtmlMode));
            } else {
              lines.push(formatSeriesTooltipRow(marker, sName, formatCompactNumber(num), "", isHtmlMode));
            }
          }
          if (!isPercentAxis && stackedTotal > 0) {
            const totalText = `合计: ${formatCompactNumber(stackedTotal)}`;
            lines.push(
              isHtmlMode
                ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.3);font-weight:600;">${totalText}</div>`
                : totalText
            );
          }
          return lines.join(isHtmlMode ? "" : "\n");
        }
      }
    };
  }

  // 单系列饼图自动补全数值与百分比 Tooltip
  if (seriesObjs.length === 1 && seriesObjs[0]?.type === "pie") {
    return {
      ...option,
      tooltip: {
        ...tooltipObj,
        trigger: "item",
        formatter(params: unknown) {
          const p = params as { marker?: unknown; seriesName?: unknown; name?: unknown; value?: unknown; percent?: unknown };
          const rawName = String(p.name ?? "");
          const val = toFiniteNumber(p.value);
          const pct = typeof p.percent === "number" && Number.isFinite(p.percent) ? `${p.percent.toFixed(1)}%` : "";
          const valText = val !== null ? formatCompactNumber(val) : "-";
          const marker = isHtmlMode ? (typeof p.marker === "string" ? p.marker : "") : sanitizeRichTextMarker(p.marker);
          const seriesName = typeof p.seriesName === "string" ? p.seriesName : "";
          const titlePrefix = seriesName
            ? (isHtmlMode ? `<div style="font-size:12px;opacity:0.8;margin-bottom:2px;">${escapeHtml(seriesName)}</div>` : `${seriesName}\n`)
            : "";
          const itemLine = isHtmlMode
            ? `<div>${marker}${escapeHtml(rawName)}: <b>${valText}</b>${pct ? ` (${pct})` : ""}</div>`
            : `${marker}${rawName}: ${valText}${pct ? ` (${pct})` : ""}`;
          return `${titlePrefix}${itemLine}`;
        }
      }
    };
  }

  return option;
}

export interface PrepareInteractiveChartOptions {
  theme?: string | ThemeDefinition;
  layout?: PlotLayout;
  themeRegistry?: CompiledThemeRegistry;
  disableAnimationOnExpanded?: boolean;
}

/** 在预设处理前为低密柱图补标签，让预设仍能处理组合图错层。 */
function injectExpandedBarLabels(
  option: JsonObject, stats: ThemeStats, layout: PlotLayout | undefined, preset: PresetThemeDefinition | undefined
): JsonObject {
  const { series } = option;
  if (
    layout?.mode !== "expanded" || layout.autoBarLabels === false ||
    !Array.isArray(series) || !stats.hasBarSeries || !stats.hasCartesianAxes ||
    stats.seriesCount > 2 || stats.categoryCount < 1 || stats.categoryCount > 25
  ) return option;

  if (layout.autoBarLabels !== "all-bars" && series.some((item) => isJsonObject(item) && item.type !== "bar")) {
    return option;
  }
  const staggerLabels = preset !== undefined && series.some((item) =>
    isJsonObject(item) && item.type === "line" &&
    usesCartesianCoordinates(item) && ensureObject(item.label).show === true
  );
  return {
    ...option,
    series: series.map((item) => {
      if (!isJsonObject(item) || item.type !== "bar" || !usesCartesianCoordinates(item)) return item;
      const bar = withDefaults(item, { barMaxWidth: 52 });
      if (bar.label === undefined || isJsonObject(bar.label)) {
        bar.label = withDefaults(ensureObject(bar.label), {
          show: true,
          position: staggerLabels ? undefined : (stats.isHorizontalBar ? "right" : "top"),
          fontSize: 11,
          color: staggerLabels ? undefined : preset?.tokens.colors.axisLabel
        });
      }
      return bar;
    })
  };
}

/** 共享主题步骤，统一交互与浏览器输出的自动标签顺序。 */
export function styleChartOption(
  option: JsonObject, theme: ThemeDefinition | undefined, stats: ThemeStats, layout?: PlotLayout
): JsonObject {
  const preset = theme?.kind === "preset" ? theme : undefined;
  const prepared = injectExpandedBarLabels(option, stats, layout, preset);
  return preset === undefined ? prepared : applyThemePreset(prepared, preset, stats);
}

/** 从已校验的 option 生成可直接交给交互式 ECharts 实例的配置。 */
export function prepareInteractiveChartOption(
  rawOption: JsonObject, options: PrepareInteractiveChartOptions = {}
): Record<string, unknown> {
  const layout = options.layout ?? { mode: "card", width: 540 };
  let theme: ThemeDefinition | undefined;
  if (typeof options.theme === "string") {
    const name = resolveThemeReference(options.theme, options.themeRegistry);
    const resolved = resolveTheme(name, options.themeRegistry);
    if (resolved.kind === "definition") theme = resolved.definition;
  } else {
    theme = options.theme;
  }
  const stats = deriveThemeStats(rawOption);
  const themed = styleChartOption(rawOption, theme, stats, layout);
  const laidOut = applyChartLayout(themed, rawOption, stats, layout);
  const option = injectInteractiveTooltip(laidOut, rawOption);
  if (layout.mode !== "expanded" || options.disableAnimationOnExpanded === false) return option;

  const { series } = option;
  return {
    ...option,
    animation: false,
    ...(Array.isArray(series) ? {
      series: series.map((item) => isJsonObject(item) ? { ...item, animation: false } : item)
    } : {})
  };
}
