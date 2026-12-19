// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_forest: NativeThemeDefinition = {
  "name": "forest",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#313b23"
        },
        {
          "solid": "#494f2b"
        },
        {
          "solid": "#606233"
        },
        {
          "solid": "#d6b77b"
        },
        {
          "solid": "#0e0e0e"
        },
        {
          "solid": "#076278"
        },
        {
          "solid": "#808080"
        },
        {
          "solid": "#e7d5b1"
        }
      ],
      "title": "#313b23"
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)"
    }
  },
  "native": {
    "color": [
      "#313b23",
      "#494f2b",
      "#606233",
      "#d6b77b",
      "#0e0e0e",
      "#076278",
      "#808080",
      "#e7d5b1"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#313b23"
      }
    },
    "visualMap": {
      "color": [
        "#313b23",
        "#494f2b"
      ]
    },
    "toolbox": {
      "color": [
        "#313b23",
        "#313b23",
        "#313b23",
        "#313b23"
      ]
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#313b23",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#313b23"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#eee",
      "fillerColor": "rgba(200,200,200,0.2)",
      "handleColor": "#313b23"
    },
    "timeline": {
      "lineStyle": {
        "color": "#313b23"
      },
      "controlStyle": {
        "color": "#313b23",
        "borderColor": "#313b23"
      }
    },
    "candlestick": {
      "itemStyle": {
        "color": "#494f2b",
        "color0": "#606233"
      },
      "lineStyle": {
        "width": 1,
        "color": "#0e0e0e",
        "color0": "#d6b77b"
      },
      "areaStyle": {
        "color": "#494f2b",
        "color0": "#d6b77b"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#606233"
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
        "color": "#494f2b"
      },
      "linkStyle": {
        "color": "#313b23"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#494f2b"
            ],
            [
              0.8,
              "#313b23"
            ],
            [
              1,
              "0e0e0e"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_forest;
