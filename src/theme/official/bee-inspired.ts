// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_bee_inspired: NativeThemeDefinition = {
  "name": "bee-inspired",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#001727"
        },
        {
          "solid": "#805500"
        },
        {
          "solid": "#ffff00"
        },
        {
          "solid": "#ffd11a"
        },
        {
          "solid": "#f2d71f"
        },
        {
          "solid": "#f2be19"
        },
        {
          "solid": "#f3a81a"
        },
        {
          "solid": "#fff5cc"
        }
      ],
      "title": "#001727"
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)"
    }
  },
  "native": {
    "color": [
      "#001727",
      "#805500",
      "#ffff00",
      "#ffd11a",
      "#f2d71f",
      "#f2be19",
      "#f3a81a",
      "#fff5cc"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#001727"
      }
    },
    "visualMap": {
      "color": [
        "#001727",
        "#805500"
      ]
    },
    "toolbox": {
      "color": [
        "#001727",
        "#001727",
        "#001727",
        "#001727"
      ]
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#001727",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#001727"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#eee",
      "fillerColor": "rgba(200,200,200,0.2)",
      "handleColor": "#001727"
    },
    "timeline": {
      "lineStyle": {
        "color": "#001727"
      },
      "controlStyle": {
        "color": "#001727",
        "borderColor": "#001727"
      }
    },
    "candlestick": {
      "itemStyle": {
        "color": "#f3a81a",
        "color0": "#ffff00"
      },
      "lineStyle": {
        "width": 1,
        "color": "#ffff00",
        "color0": "#f3a81a"
      },
      "areaStyle": {
        "color": "#805500",
        "color0": "#ffff00"
      }
    },
    "chord": {
      "padding": 4,
      "itemStyle": {
        "color": "#f3a81a",
        "borderWidth": 1,
        "borderColor": "rgba(128, 128, 128, 0.5)"
      },
      "lineStyle": {
        "color": "rgba(128, 128, 128, 0.5)"
      },
      "areaStyle": {
        "color": "#805500"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#ffd11a"
      },
      "areaStyle": {
        "color": "#f2be19"
      },
      "label": {
        "color": "#ffd11a"
      }
    },
    "graph": {
      "itemStyle": {
        "color": "#001727"
      },
      "linkStyle": {
        "color": "#001727"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#f2d71f"
            ],
            [
              0.8,
              "#001727"
            ],
            [
              1,
              "#ffff00"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_bee_inspired;
