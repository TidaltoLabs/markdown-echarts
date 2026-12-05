import type { CompiledThemeRegistry } from "../theme/compiled-registry.js";
import { ensureObject, isJsonObject, withDefaults, type JsonObject } from "../theme/json.js";
import { applyThemePreset } from "../theme/preset.js";
import { resolveTheme, resolveThemeReference } from "../theme/registry.js";
import type { PresetThemeDefinition, ThemeDefinition, ThemeStats } from "../theme/schema.js";
import { deriveThemeStats, usesCartesianCoordinates } from "../theme/stats.js";
import { applyChartLayout, type PlotLayout } from "./chart-layout.js";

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
    !Array.isArray(series) || !stats.hasBarSeries || stats.hasCartesianAxes === false ||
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
  const option = applyChartLayout(themed, rawOption, stats, layout);
  if (layout.mode !== "expanded" || options.disableAnimationOnExpanded === false) return option;

  const { series } = themed;
  return {
    ...option,
    animation: false,
    ...(Array.isArray(series) ? {
      series: series.map((item) => isJsonObject(item) ? { ...item, animation: false } : item)
    } : {})
  };
}
