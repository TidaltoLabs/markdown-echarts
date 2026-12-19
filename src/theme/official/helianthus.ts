// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_helianthus: NativeThemeDefinition = {
  "name": "helianthus",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#44B7D3"
        },
        {
          "solid": "#E42B6D"
        },
        {
          "solid": "#F4E24E"
        },
        {
          "solid": "#FE9616"
        },
        {
          "solid": "#8AED35"
        },
        {
          "solid": "#ff69b4"
        },
        {
          "solid": "#ba55d3"
        },
        {
          "solid": "#cd5c5c"
        },
        {
          "solid": "#ffa500"
        },
        {
          "solid": "#40e0d0"
        },
        {
          "solid": "#E95569"
        },
        {
          "solid": "#ff6347"
        },
        {
          "solid": "#7b68ee"
        },
        {
          "solid": "#00fa9a"
        },
        {
          "solid": "#ffd700"
        },
        {
          "solid": "#6699FF"
        },
        {
          "solid": "#ff6666"
        },
        {
          "solid": "#3cb371"
        },
        {
          "solid": "#b8860b"
        },
        {
          "solid": "#30e0e0"
        }
      ],
      "title": "#8A826D",
      "axisLine": "#6B6455"
    },
    "tooltip": {
      "backgroundColor": "rgba(138,130,109,0.7)"
    }
  },
  "native": {
    "color": [
      "#44B7D3",
      "#E42B6D",
      "#F4E24E",
      "#FE9616",
      "#8AED35",
      "#ff69b4",
      "#ba55d3",
      "#cd5c5c",
      "#ffa500",
      "#40e0d0",
      "#E95569",
      "#ff6347",
      "#7b68ee",
      "#00fa9a",
      "#ffd700",
      "#6699FF",
      "#ff6666",
      "#3cb371",
      "#b8860b",
      "#30e0e0"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#8A826D"
      }
    },
    "dataRange": {
      "x": "right",
      "y": "center",
      "itemWidth": 5,
      "itemHeight": 25,
      "color": [
        "#E42B6D",
        "#F9AD96"
      ],
      "text": [
        "High",
        "Low"
      ],
      "textStyle": {
        "color": "#8A826D"
      }
    },
    "toolbox": {
      "color": [
        "#E95569",
        "#E95569",
        "#E95569",
        "#E95569"
      ],
      "effectiveColor": "#ff4500",
      "itemGap": 8
    },
    "tooltip": {
      "backgroundColor": "rgba(138,130,109,0.7)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#6B6455",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#A6A299"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "rgba(130,197,209,0.6)",
      "fillerColor": "rgba(233,84,105,0.1)",
      "handleColor": "rgba(107,99,84,0.8)"
    },
    "grid": {
      "borderWidth": 0
    },
    "categoryAxis": {
      "axisLine": {
        "lineStyle": {
          "color": "#6B6455"
        }
      },
      "splitLine": {
        "show": false
      }
    },
    "valueAxis": {
      "axisLine": {
        "show": true
      },
      "splitArea": {
        "show": false
      },
      "splitLine": {
        "lineStyle": {
          "color": [
            "#FFF"
          ],
          "type": "dashed"
        }
      }
    },
    "polar": {
      "axisLine": {
        "lineStyle": {
          "color": "#ddd"
        }
      },
      "splitArea": {
        "show": true,
        "areaStyle": {
          "color": [
            "rgba(250,250,250,0.2)",
            "rgba(200,200,200,0.2)"
          ]
        }
      },
      "splitLine": {
        "lineStyle": {
          "color": "#ddd"
        }
      }
    },
    "timeline": {
      "lineStyle": {
        "color": "#6B6455"
      },
      "controlStyle": {
        "color": "#6B6455",
        "borderColor": "#6B6455"
      }
    },
    "line": {
      "smooth": true,
      "symbol": "emptyCircle",
      "symbolSize": 3
    },
    "candlestick": {
      "itemStyle": {
        "color": "#e42B6d",
        "color0": "#44B7d3"
      },
      "lineStyle": {
        "width": 1,
        "color": "#e42B6d",
        "color0": "#44B7d3"
      },
      "areaStyle": {
        "color": "#fe994e",
        "color0": "#e42B6d"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#6b6455"
      },
      "areaStyle": {
        "color": "#ddd"
      },
      "label": {
        "color": "#e42B6d"
      }
    },
    "graph": {
      "itemStyle": {
        "color": "#e42B6d"
      },
      "linkStyle": {
        "color": "#6b6455"
      }
    },
    "chord": {
      "padding": 4,
      "itemStyle": {
        "color": "#e42B6d",
        "borderWidth": 1,
        "borderColor": "rgba(128, 128, 128, 0.5)"
      },
      "lineStyle": {
        "color": "rgba(128, 128, 128, 0.5)"
      },
      "areaStyle": {
        "color": "#6b6455"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#44B7D3"
            ],
            [
              0.8,
              "#6B6455"
            ],
            [
              1,
              "#E42B6D"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_helianthus;
