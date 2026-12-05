import { ensureObject, isJsonObject, withDefaults, type JsonObject } from "../json.js";
import type { ThemePipelineStage } from "../pipeline.js";
import type { PresetTokens } from "../schema.js";
import { defaultTitleTop, keepLegendBelowTitle, safeLegendTop } from "../title-legend-layout.js";

/** 紧凑卡片档的图例与标题尺寸：规格常量，契约未暴露这些字段 */
const legendItemWidth = 12;
const legendItemHeight = 8;
const legendBottom = 8;

/** 为单个标题补齐主题外观，保留显式字号和位置。 */
function styleTitle(title: JsonObject, tokens: PresetTokens): JsonObject {
  const next = withDefaults(title, { left: "center", top: defaultTitleTop });
  next.textStyle = withDefaults(ensureObject(title.textStyle), {
    color: tokens.colors.title,
    fontWeight: tokens.typography.titleWeight,
    fontSize: tokens.typography.titleSize,
    fontFamily: tokens.typography.fontFamily
  });
  return next;
}

/** 为可见图例补齐外观和默认位置，并给上方标题留出空间。 */
function styleLegend(legend: JsonObject, tokens: PresetTokens, minTop: number): JsonObject {
  if (legend.show === false) return legend;
  const next = withDefaults(legend, {
    icon: tokens.layout.legendIcon,
    itemWidth: legendItemWidth,
    itemHeight: legendItemHeight
  });
  next.textStyle = withDefaults(ensureObject(legend.textStyle), {
    color: tokens.colors.legend,
    fontSize: tokens.typography.labelSize
  });
  if (legend.bottom === undefined && legend.y !== "bottom") {
    const explicitTop = legend.top !== undefined && legend.top !== "auto";
    if (explicitTop) {
      next.bottom = "auto";
    } else {
      next.top = "auto";
      next.bottom = legendBottom;
    }
  }
  return keepLegendBelowTitle(next, minTop);
}

/**
 * Stage 300 · 标题、图例与 tooltip 外观。
 * 标题仅在原配置已声明时注入；图例按可见判定决定是否创建。
 */
export const chromeComponentsStage: ThemePipelineStage = {
  name: "chrome-components",
  order: 300,
  apply(option, { definition, stats }) {
    const { tokens } = definition;
    const next: JsonObject = { ...option };

    if (option.title !== undefined) {
      next.title = Array.isArray(option.title)
        ? option.title.map((title) => isJsonObject(title) ? styleTitle(title, tokens) : title)
        : styleTitle(ensureObject(option.title), tokens);
    }

    if (option.legend !== undefined || stats.seriesCount > 1 || stats.hasPieOrRadar) {
      const minTop = safeLegendTop(next.title, tokens.typography.titleSize);
      next.legend = Array.isArray(option.legend)
        ? option.legend.map((legend) => isJsonObject(legend) ? styleLegend(legend, tokens, minTop) : legend)
        : styleLegend(ensureObject(option.legend), tokens, minTop);
    }

    const tooltip = ensureObject(option.tooltip);
    const nextTooltip = withDefaults(tooltip, {
      trigger: stats.preferItemTooltip ? "item" : "axis",
      backgroundColor: tokens.tooltip.backgroundColor,
      borderColor: tokens.tooltip.borderColor,
      borderWidth: tokens.tooltip.borderWidth
    });
    nextTooltip.textStyle = withDefaults(ensureObject(tooltip.textStyle), {
      color: tokens.tooltip.textColor,
      fontSize: tokens.typography.tooltipSize
    });
    next.tooltip = nextTooltip;

    return next;
  }
};
