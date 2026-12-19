// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_caravan: NativeThemeDefinition = {
  "name": "caravan",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#fad089"
        },
        {
          "solid": "#ff9c5b"
        },
        {
          "solid": "#f5634a"
        },
        {
          "solid": "#ed303c"
        },
        {
          "solid": "#3b8183"
        },
        {
          "solid": "#f7826e"
        },
        {
          "solid": "#faac9e"
        },
        {
          "solid": "#fcd5cf"
        }
      ],
      "title": "#fad089"
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)"
    }
  },
  "native": {
    "color": [
      "#fad089",
      "#ff9c5b",
      "#f5634a",
      "#ed303c",
      "#3b8183",
      "#f7826e",
      "#faac9e",
      "#fcd5cf"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#fad089"
      }
    },
    "visualMap": {
      "color": [
        "#fad089",
        "#a2d4e6"
      ]
    },
    "toolbox": {
      "color": [
        "#fad089",
        "#fad089",
        "#fad089",
        "#fad089"
      ]
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#fad089",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#fad089"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#eee",
      "fillerColor": "rgba(144,197,237,0.2)",
      "handleColor": "#fad089"
    },
    "timeline": {
      "lineStyle": {
        "color": "#fad089"
      },
      "controlStyle": {
        "color": "#fad089",
        "borderColor": "#fad089"
      }
    },
    "candlestick": {
      "itemStyle": {
        "color": "#ff9c5b",
        "color0": "#f5634a"
      },
      "lineStyle": {
        "width": 1,
        "color": "#3b8183",
        "color0": "#ed303c"
      },
      "areaStyle": {
        "color": "#fad089",
        "color0": "#ed303c"
      }
    },
    "chord": {
      "padding": 4,
      "itemStyle": {
        "color": "#fad089",
        "borderWidth": 1,
        "borderColor": "rgba(128, 128, 128, 0.5)"
      },
      "lineStyle": {
        "color": "rgba(128, 128, 128, 0.5)"
      },
      "areaStyle": {
        "color": "#ed303c"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#ddd"
      },
      "areaStyle": {
        "color": "#f5634a"
      },
      "label": {
        "color": "#c12e34"
      }
    },
    "graph": {
      "itemStyle": {
        "color": "#f5634a"
      },
      "linkStyle": {
        "color": "#fad089"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#ff9c5b"
            ],
            [
              0.8,
              "#fad089"
            ],
            [
              1,
              "#3b8183"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_caravan;
