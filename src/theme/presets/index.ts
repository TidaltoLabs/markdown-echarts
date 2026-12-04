import type { PresetThemeSource } from "../schema.js";

/**
 * 自研预设。
 * Token 值取自用户提供的《Agent ECharts 主题体系与渲染管线规格》与
 * 《ECharts 插件通用主题定义模板》；editorial 通过 extends 只声明差异块。
 */

/** 通用字体栈 */
const fontFamily =
  "'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', system-ui, -apple-system, sans-serif";

/** 玻璃主题共用的系列外观与布局策略 */
const glassSeries = {
  bar: {
    borderRadius: [7, 7, 0, 0] as [number, number, number, number],
    maxWidth: 36,
    fillMode: "gradient" as const,
    shadow: true,
    shadowBlur: 10,
    shadowOffsetY: 4
  },
  line: {
    smooth: true,
    width: 3,
    symbol: "circle",
    symbolSize: 7,
    symbolBorderWidth: 2,
    glow: true,
    areaFillMode: "auto-sparse" as const,
    autoAreaMaxSeries: 2
  },
  pie: {
    radius: ["42%", "70%"] as [string, string],
    borderRadius: 7,
    borderWidth: 2,
    padAngle: 2,
    shadow: true,
    shadowBlur: 12,
    shadowColor: "rgba(15, 23, 42, 0.14)"
  },
  radar: {
    areaOpacity: 0.24
  }
};

/** 玻璃主题共用的布局纯样式 */
const glassLayout = {
  splitLineType: "dashed" as const,
  hideAxisTick: true,
  hideValueAxisLine: true,
  legendIcon: "roundRect",
  containLabel: true,
  forceAllBarMax: 40,
  forceAllGeneralMax: 18
};

/** 极光玻璃：亮色毛玻璃、渐变圆角柱与曲线光晕，作为 editorial 的继承基线 */
const auroraGlass: PresetThemeSource = {
  name: "aurora-glass",
  version: 1,
  kind: "preset",
  meta: {
    label: "极光玻璃",
    description: "亮色毛玻璃、渐变圆角柱与曲线光晕",
    mode: "light"
  },
  tokens: {
    typography: {
      fontFamily,
      titleSize: 14,
      titleWeight: 600,
      labelSize: 11,
      tooltipSize: 12
    },
    colors: {
      canvasBg: "transparent",
      exportBg: "#ffffff",
      title: "#0f172a",
      legend: "#475569",
      axisLabel: "#64748b",
      axisLine: "#cbd5e1",
      splitLine: "rgba(148, 163, 184, 0.22)",
      surfaceStroke: "#ffffff",
      palette: [
        {
          solid: "#2563eb",
          gradientStart: "#60a5fa",
          gradientEnd: "#3b82f6",
          glow: "rgba(59, 130, 246, 0.28)"
        },
        {
          solid: "#0284c7",
          gradientStart: "#38bdf8",
          gradientEnd: "#0ea5e9",
          glow: "rgba(14, 165, 233, 0.26)"
        },
        {
          solid: "#059669",
          gradientStart: "#34d399",
          gradientEnd: "#10b981",
          glow: "rgba(16, 185, 129, 0.24)"
        },
        {
          solid: "#7c3aed",
          gradientStart: "#a78bfa",
          gradientEnd: "#8b5cf6",
          glow: "rgba(139, 92, 246, 0.24)"
        },
        {
          solid: "#d97706",
          gradientStart: "#fbbf24",
          gradientEnd: "#f59e0b",
          glow: "rgba(245, 158, 11, 0.24)"
        },
        {
          solid: "#db2777",
          gradientStart: "#f472b6",
          gradientEnd: "#ec4899",
          glow: "rgba(236, 72, 153, 0.24)"
        }
      ],
      darkMode: false
    },
    tooltip: {
      backgroundColor: "rgba(255, 255, 255, 0.86)",
      borderColor: "rgba(148, 163, 184, 0.28)",
      borderWidth: 1,
      textColor: "#0f172a",
      extraCssText:
        "backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-radius: 12px; box-shadow: 0 10px 28px -6px rgba(15, 23, 42, 0.16);"
    },
    series: glassSeries,
    motion: {
      enabledInCard: true,
      duration: 850,
      updateDuration: 450,
      easing: "cubicOut"
    },
    layout: glassLayout
  }
};

/** 深空霓虹：深色毛玻璃、高饱和霓虹渐变、较强发光阴影 */
const midnightGlass: PresetThemeSource = {
  name: "midnight-glass",
  version: 1,
  kind: "preset",
  meta: {
    label: "深空霓虹",
    description: "深色毛玻璃、高饱和霓虹渐变、较强发光阴影",
    mode: "dark"
  },
  tokens: {
    typography: {
      fontFamily,
      titleSize: 14,
      titleWeight: 600,
      labelSize: 11,
      tooltipSize: 12
    },
    colors: {
      canvasBg: "transparent",
      exportBg: "#0f172a",
      title: "#f8fafc",
      legend: "#cbd5e1",
      axisLabel: "#94a3b8",
      axisLine: "rgba(148, 163, 184, 0.25)",
      splitLine: "rgba(148, 163, 184, 0.14)",
      surfaceStroke: "#0f172a",
      palette: [
        {
          solid: "#22d3ee",
          gradientStart: "#67e8f9",
          gradientEnd: "#38bdf8",
          glow: "rgba(56, 189, 248, 0.45)"
        },
        {
          solid: "#818cf8",
          gradientStart: "#a5b4fc",
          gradientEnd: "#818cf8",
          glow: "rgba(129, 140, 248, 0.42)"
        },
        {
          solid: "#ec4899",
          gradientStart: "#f9a8d4",
          gradientEnd: "#f472b6",
          glow: "rgba(244, 114, 182, 0.40)"
        },
        {
          solid: "#10b981",
          gradientStart: "#6ee7b7",
          gradientEnd: "#34d399",
          glow: "rgba(52, 211, 153, 0.40)"
        },
        {
          solid: "#f59e0b",
          gradientStart: "#fde68a",
          gradientEnd: "#fbbf24",
          glow: "rgba(251, 191, 36, 0.36)"
        }
      ],
      darkMode: true
    },
    tooltip: {
      backgroundColor: "rgba(15, 23, 42, 0.82)",
      borderColor: "rgba(148, 163, 184, 0.22)",
      borderWidth: 1,
      textColor: "#f8fafc",
      extraCssText:
        "backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-radius: 12px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.48);"
    },
    series: glassSeries,
    motion: {
      enabledInCard: true,
      duration: 850,
      updateDuration: 450,
      easing: "cubicOut"
    },
    layout: glassLayout
  }
};

/** 简约研报：继承极光玻璃，只声明差异 —— 纯色平涂、克制圆角、无发光 */
const editorial: PresetThemeSource = {
  name: "editorial",
  version: 1,
  kind: "preset",
  extends: "aurora-glass",
  meta: {
    label: "简约研报",
    description: "极简平涂、低饱和出版色系、克制圆角、无发光与默认面积填充",
    mode: "light"
  },
  tokens: {
    colors: {
      legend: "#334155",
      axisLine: "#94a3b8",
      splitLine: "rgba(203, 213, 225, 0.55)",
      palette: [
        {
          solid: "#1e40af",
          gradientStart: "#2563eb",
          gradientEnd: "#1d4ed8",
          glow: "rgba(29, 78, 216, 0.12)"
        },
        {
          solid: "#0f766e",
          gradientStart: "#14b8a6",
          gradientEnd: "#0f766e",
          glow: "rgba(15, 118, 110, 0.12)"
        },
        {
          solid: "#b45309",
          gradientStart: "#d97706",
          gradientEnd: "#b45309",
          glow: "rgba(180, 83, 9, 0.12)"
        },
        {
          solid: "#be123c",
          gradientStart: "#e11d48",
          gradientEnd: "#be123c",
          glow: "rgba(190, 18, 60, 0.12)"
        },
        {
          solid: "#4338ca",
          gradientStart: "#6366f1",
          gradientEnd: "#4338ca",
          glow: "rgba(67, 56, 202, 0.12)"
        }
      ]
    },
    tooltip: {
      backgroundColor: "rgba(255, 255, 255, 0.96)",
      borderColor: "#e2e8f0",
      textColor: "#1e293b",
      extraCssText:
        "border-radius: 8px; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);"
    },
    series: {
      bar: {
        borderRadius: [4, 4, 0, 0] as [number, number, number, number],
        fillMode: "solid" as const,
        shadow: false
      },
      line: {
        glow: false,
        areaFillMode: "explicit-only" as const
      },
      pie: {
        borderRadius: 3,
        padAngle: 0,
        shadow: false
      },
      radar: {
        areaOpacity: 0.14
      }
    },
    motion: {
      duration: 500
    }
  }
};

/** 内置预设源定义；extends 继承由注册表解析 */
export const presetThemeSources: readonly PresetThemeSource[] = [
  auroraGlass,
  midnightGlass,
  editorial
];
