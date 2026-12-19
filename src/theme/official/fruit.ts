// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_fruit: NativeThemeDefinition = {
  "name": "fruit",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#ffcb6a"
        },
        {
          "solid": "#ffa850"
        },
        {
          "solid": "#ffe2c4"
        },
        {
          "solid": "#e5834e"
        },
        {
          "solid": "#ffb081"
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
      "title": "#ffcb6a"
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)"
    }
  },
  "native": {
    "color": [
      "#ffcb6a",
      "#ffa850",
      "#ffe2c4",
      "#e5834e",
      "#ffb081",
      "#f7826e",
      "#faac9e",
      "#fcd5cf"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#ffcb6a"
      }
    },
    "visualMap": {
      "color": [
        "#ffcb6a",
        "#ffa850"
      ]
    },
    "toolbox": {
      "color": [
        "#ffcb6a",
        "#ffcb6a",
        "#ffcb6a",
        "#ffcb6a"
      ]
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#ffcb6a",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#ffcb6a"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#eee",
      "fillerColor": "rgba(200,200,200,0.2)",
      "handleColor": "#ffcb6a"
    },
    "timeline": {
      "lineStyle": {
        "color": "#ffcb6a"
      },
      "controlStyle": {
        "color": "#ffcb6a",
        "borderColor": "#ffcb6a"
      }
    },
    "candlestick": {
      "itemStyle": {
        "color": "#ffa850",
        "color0": "#ffe2c4"
      },
      "lineStyle": {
        "width": 1,
        "color": "#ffb081",
        "color0": "#e5834e"
      },
      "areaStyle": {
        "color": "#e5834e",
        "color0": "#fcd5cf"
      }
    },
    "chord": {
      "padding": 4,
      "itemStyle": {
        "color": "#fcd5cf",
        "borderWidth": 1,
        "borderColor": "rgba(128, 128, 128, 0.5)"
      },
      "lineStyle": {
        "color": "rgba(128, 128, 128, 0.5)"
      },
      "areaStyle": {
        "color": "#e5834e"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#ffe2c4"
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
        "color": "#ffcb6a"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#ffa850"
            ],
            [
              0.8,
              "#ffcb6a"
            ],
            [
              1,
              "#ffb081"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_fruit;
