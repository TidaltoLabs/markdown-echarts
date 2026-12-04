import { ensureObject, withDefaults, type JsonObject } from "../json.js";
import type { ThemePipelineStage } from "../pipeline.js";

/** 紧凑卡片档的图例与标题尺寸：规格常量，契约未暴露这些字段 */
const legendItemWidth = 12;
const legendItemHeight = 8;
const legendBottom = 8;
const titleTop = 4;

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
      const title = ensureObject(option.title);
      const nextTitle = withDefaults(title, {
        left: "center",
        top: titleTop
      });
      nextTitle.textStyle = withDefaults(ensureObject(title.textStyle), {
        color: tokens.colors.title,
        fontWeight: tokens.typography.titleWeight,
        fontSize: tokens.typography.titleSize,
        fontFamily: tokens.typography.fontFamily
      });
      next.title = nextTitle;
    }

    const legend = ensureObject(option.legend);
    const legendDeclared = option.legend !== undefined;
    const shouldShow =
      legend.show !== false &&
      (legendDeclared || stats.seriesCount > 1 || stats.hasPieOrRadar);
    if (shouldShow) {
      const nextLegend = withDefaults(legend, {
        icon: tokens.layout.legendIcon,
        itemWidth: legendItemWidth,
        itemHeight: legendItemHeight
      });
      nextLegend.textStyle = withDefaults(ensureObject(legend.textStyle), {
        color: tokens.colors.legend,
        fontSize: tokens.typography.labelSize
      });
      if (legend.bottom === undefined) {
        const explicitTop =
          legend.top !== undefined && legend.top !== "auto";
        if (explicitTop) {
          nextLegend.bottom = "auto";
        } else {
          nextLegend.top = "auto";
          nextLegend.bottom = legendBottom;
        }
      }
      next.legend = nextLegend;
    }

    const tooltip = ensureObject(option.tooltip);
    const nextTooltip = withDefaults(tooltip, {
      trigger: stats.hasPieOrRadar ? "item" : "axis",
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
