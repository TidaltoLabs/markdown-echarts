// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_azul: NativeThemeDefinition = {
  "name": "azul",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#f2385a"
        },
        {
          "solid": "#f5a503"
        },
        {
          "solid": "#4ad9d9"
        },
        {
          "solid": "#f7879c"
        },
        {
          "solid": "#c1d7a8"
        },
        {
          "solid": "#4dffd2"
        },
        {
          "solid": "#fccfd7"
        },
        {
          "solid": "#d5f6f6"
        }
      ],
      "title": "#f2385a"
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)"
    }
  },
  "native": {
    "color": [
      "#f2385a",
      "#f5a503",
      "#4ad9d9",
      "#f7879c",
      "#c1d7a8",
      "#4dffd2",
      "#fccfd7",
      "#d5f6f6"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#f2385a"
      }
    },
    "visualMap": {
      "color": [
        "#f2385a",
        "#f5a503"
      ]
    },
    "toolbox": {
      "color": [
        "#f2385a",
        "#f2385a",
        "#f2385a",
        "#f2385a"
      ]
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#f2385a",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#f2385a"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#eee",
      "fillerColor": "rgba(200,200,200,0.2)",
      "handleColor": "#f2385a"
    },
    "timeline": {
      "lineStyle": {
        "color": "#f2385a"
      },
      "controlStyle": {
        "color": "#f2385a",
        "borderColor": "#f2385a"
      }
    },
    "candlestick": {
      "itemStyle": {
        "color": "#f2385a",
        "color0": "#f5a503"
      },
      "lineStyle": {
        "width": 1,
        "color": "#f2385a",
        "color0": "#f5a503"
      },
      "areaStyle": {
        "color": "#c1d7a8",
        "color0": "#4ad9d9"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#f2385a"
      },
      "areaStyle": {
        "color": "#ddd"
      },
      "label": {
        "color": "#c12e34"
      }
    },
    "graph": {
      "itemStyle": {
        "color": "#f2385a"
      },
      "linkStyle": {
        "color": "#f2385a"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#f5a503"
            ],
            [
              0.8,
              "#f2385a"
            ],
            [
              1,
              "#c1d7a8"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_azul;
