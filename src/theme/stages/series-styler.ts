import type { JsonValue } from "../../protocol.js";
import {
  ensureObject,
  isJsonObject,
  withDefaults,
  type JsonObject
} from "../json.js";
import type { ThemePipelineStage } from "../pipeline.js";
import type {
  PresetTokens,
  ThemeColorSwatch,
  ThemeStats
} from "../schema.js";
import { usesCartesianCoordinates } from "../stats.js";

/** 折线光晕的阴影模糊半径：规格常量，契约未暴露该字段 */
const lineGlowShadowBlur = 10;
const labelLayoutSeriesTypes = ["bar", "line", "scatter", "pictorialBar"];

/** 补齐系列级图元样式，保留用户设置及数据项的独立样式。 */
function withItemStyleDefaults(series: JsonObject, defaults: JsonObject): JsonObject {
  return { ...series, itemStyle: withDefaults(ensureObject(series.itemStyle), defaults) };
}

/** 垂直线性渐变：从上到下 */
function verticalGradient(start: string, end: string): JsonObject {
  return {
    type: "linear",
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: start },
      { offset: 1, color: end }
    ]
  };
}

/** 柱图：最大宽度、圆角、渐变或纯色填充与发光阴影 */
function applyBarStyle(
  series: JsonObject,
  swatch: ThemeColorSwatch,
  tokens: PresetTokens
): JsonObject {
  const bar = tokens.series.bar;
  if (bar === undefined) {
    return series;
  }
  const next = withDefaults(series, { barMaxWidth: bar.maxWidth });
  const color =
    bar.fillMode === "gradient" &&
    swatch.gradientStart !== undefined &&
    swatch.gradientEnd !== undefined
      ? verticalGradient(swatch.gradientStart, swatch.gradientEnd)
      : swatch.solid;
  const styleDefaults: Record<string, JsonValue | undefined> = {
    color,
    borderRadius: bar.borderRadius
  };
  if (bar.shadow) {
    styleDefaults.shadowBlur = bar.shadowBlur;
    styleDefaults.shadowOffsetY = bar.shadowOffsetY;
    styleDefaults.shadowColor = swatch.glow;
  }
  next.itemStyle = withDefaults(
    ensureObject(series.itemStyle),
    styleDefaults
  );
  return next;
}

/** 折线：平滑、拐点、线宽与光晕，以及按条件注入的面积渐变 */
function applyLineStyle(
  series: JsonObject,
  swatch: ThemeColorSwatch,
  tokens: PresetTokens,
  stats: ThemeStats
): JsonObject {
  const line = tokens.series.line;
  if (line === undefined) {
    return series;
  }
  const next = withDefaults(series, {
    smooth: line.smooth,
    symbol: line.symbol,
    symbolSize: line.symbolSize
  });

  const lineStyleDefaults: Record<string, JsonValue | undefined> = {
    width: line.width
  };
  if (line.glow) {
    lineStyleDefaults.shadowBlur = lineGlowShadowBlur;
    lineStyleDefaults.shadowColor = swatch.glow;
  }
  next.lineStyle = withDefaults(
    ensureObject(series.lineStyle),
    lineStyleDefaults
  );

  next.itemStyle = withDefaults(ensureObject(series.itemStyle), {
    color: swatch.solid,
    borderWidth: line.symbolBorderWidth,
    borderColor: tokens.colors.surfaceStroke
  });

  const explicitArea = series.areaStyle !== undefined;
  const autoArea =
    line.glow &&
    line.areaFillMode === "auto-sparse" &&
    stats.seriesCount <= (line.autoAreaMaxSeries ?? 2);
  if (line.areaFillMode !== "never" && (explicitArea || autoArea)) {
    next.areaStyle = withDefaults(ensureObject(series.areaStyle), {
      color: verticalGradient(
        swatch.glow ?? swatch.solid,
        "rgba(255, 255, 255, 0)"
      )
    });
  }
  return next;
}

/** 饼图：半径、间隙角度、描边隔离色、圆角与浮层阴影 */
function applyPieStyle(
  series: JsonObject,
  tokens: PresetTokens
): JsonObject {
  const pie = tokens.series.pie;
  if (pie === undefined) {
    return series;
  }
  const next = withDefaults(series, {
    radius: pie.radius,
    padAngle: pie.padAngle
  });
  const styleDefaults: Record<string, JsonValue | undefined> = {
    borderColor: tokens.colors.surfaceStroke,
    borderWidth: pie.borderWidth,
    borderRadius: pie.borderRadius
  };
  if (pie.shadow) {
    styleDefaults.shadowBlur = pie.shadowBlur;
    styleDefaults.shadowColor = pie.shadowColor;
  }
  next.itemStyle = withDefaults(
    ensureObject(series.itemStyle),
    styleDefaults
  );
  return next;
}

/** 雷达图：区域填充透明度 */
function applyRadarStyle(
  series: JsonObject,
  tokens: PresetTokens
): JsonObject {
  const radar = tokens.series.radar;
  if (radar === undefined) {
    return series;
  }
  const next: JsonObject = { ...series };
  next.areaStyle = withDefaults(ensureObject(series.areaStyle), {
    opacity: radar.areaOpacity
  });
  return next;
}

/** 筛选显式开启数据标签且使用直角坐标的系列。 */
function hasCartesianLabel(series: JsonValue): series is JsonObject {
  return isJsonObject(series) &&
    labelLayoutSeriesTypes.some((type) => type === series.type) &&
    usesCartesianCoordinates(series) && ensureObject(series.label).show === true;
}

/** 为多系列标签补齐防重叠配置，并沿柱形几何错开柱线标签。 */
function applySeriesLabel(
  series: JsonObject,
  hasComboLabels: boolean,
  horizontal: boolean,
  surfaceStroke: string
): JsonObject {
  const next = withDefaults(series, { labelLayout: { hideOverlap: true } });
  if (!hasComboLabels) return next;

  const label = ensureObject(series.label);
  if (series.type === "bar") {
    const { position } = label;
    if (position === undefined || position === "top" || position === "outside") {
      next.label = withDefaults({ ...label, position: horizontal ? "insideLeft" : "insideBottom" }, {
        distance: 10,
        color: "#ffffff",
        fontWeight: 600,
        textShadowBlur: 3,
        textShadowColor: "rgba(15, 23, 42, 0.35)"
      });
    }
  } else if (series.type === "line") {
    next.label = withDefaults(label, {
      position: "top",
      distance: 8,
      textBorderColor: surfaceStroke,
      textBorderWidth: 3
    });
  }
  return next;
}

/**
 * Stage 200 · 系列视觉增强。
 * 按系列下标循环取色板槽位，按系列类型注入外观；
 * 目标路径已显式存在时跳过，尊重用户样式。
 */
export const seriesStylerStage: ThemePipelineStage = {
  name: "series-styler",
  order: 200,
  apply(option, { definition, stats }) {
    const series = option.series;
    if (!Array.isArray(series)) {
      return option;
    }
    const { tokens } = definition;
    const palette = tokens.colors.palette;
    const labeledSeries = new Set(stats.hasCartesianAxes && stats.seriesCount > 1
      ? series.filter(hasCartesianLabel)
      : []);
    const labeledTypes = new Set(Array.from(labeledSeries, (item) => item.type));
    const hasComboLabels = labeledTypes.has("bar") && labeledTypes.has("line");
    return {
      ...option,
      series: series.map((item, index) => {
        if (!isJsonObject(item)) {
          return item;
        }
        const swatch = palette[index % palette.length];
        if (swatch === undefined) {
          return item;
        }
        const styled = labeledSeries.has(item)
          ? applySeriesLabel(item, hasComboLabels, stats.isHorizontalBar, tokens.colors.surfaceStroke)
          : item;
        switch (styled.type) {
          case "bar":
            return applyBarStyle(styled, swatch, tokens);
          case "line":
            return applyLineStyle(styled, swatch, tokens, stats);
          case "pie":
            return applyPieStyle(styled, tokens);
          case "radar":
            return applyRadarStyle(styled, tokens);
          case "funnel":
            return withItemStyleDefaults(styled, { borderColor: tokens.colors.surfaceStroke, borderWidth: 1.5 });
          case "treemap":
          case "sunburst":
            return withItemStyleDefaults(styled, { borderColor: tokens.colors.surfaceStroke, borderWidth: 1 });
          case "sankey":
            return {
              ...styled,
              lineStyle: withDefaults(ensureObject(styled.lineStyle), {
                color: "gradient", curveness: 0.5, opacity: 0.35
              })
            };
          case "scatter":
            return withItemStyleDefaults(styled, {
              color: swatch.solid, opacity: 0.75, borderColor: tokens.colors.surfaceStroke, borderWidth: 1
            });
          default:
            return styled;
        }
      })
    };
  }
};
