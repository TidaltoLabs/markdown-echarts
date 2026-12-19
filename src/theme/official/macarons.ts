// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_macarons: NativeThemeDefinition = {
  "name": "macarons",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#2ec7c9"
        },
        {
          "solid": "#b6a2de"
        },
        {
          "solid": "#5ab1ef"
        },
        {
          "solid": "#ffb980"
        },
        {
          "solid": "#d87a80"
        },
        {
          "solid": "#8d98b3"
        },
        {
          "solid": "#e5cf0d"
        },
        {
          "solid": "#97b552"
        },
        {
          "solid": "#95706d"
        },
        {
          "solid": "#dc69aa"
        },
        {
          "solid": "#07a2a4"
        },
        {
          "solid": "#9a7fd1"
        },
        {
          "solid": "#588dd5"
        },
        {
          "solid": "#f5994e"
        },
        {
          "solid": "#c05050"
        },
        {
          "solid": "#59678c"
        },
        {
          "solid": "#c9ab00"
        },
        {
          "solid": "#7eb00a"
        },
        {
          "solid": "#6f5553"
        },
        {
          "solid": "#c14089"
        }
      ],
      "title": "#008acd",
      "axisLine": "#008acd"
    },
    "tooltip": {
      "backgroundColor": "rgba(50,50,50,0.5)",
      "textColor": "#FFF"
    }
  },
  "native": {
    "color": [
      "#2ec7c9",
      "#b6a2de",
      "#5ab1ef",
      "#ffb980",
      "#d87a80",
      "#8d98b3",
      "#e5cf0d",
      "#97b552",
      "#95706d",
      "#dc69aa",
      "#07a2a4",
      "#9a7fd1",
      "#588dd5",
      "#f5994e",
      "#c05050",
      "#59678c",
      "#c9ab00",
      "#7eb00a",
      "#6f5553",
      "#c14089"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#008acd"
      }
    },
    "visualMap": {
      "itemWidth": 15,
      "color": [
        "#5ab1ef",
        "#e0ffff"
      ]
    },
    "toolbox": {
      "iconStyle": {
        "borderColor": "#2ec7c9"
      }
    },
    "tooltip": {
      "borderWidth": 0,
      "backgroundColor": "rgba(50,50,50,0.5)",
      "textStyle": {
        "color": "#FFF"
      },
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#008acd"
        },
        "crossStyle": {
          "color": "#008acd"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.2)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#efefff",
      "fillerColor": "rgba(182,162,222,0.2)",
      "handleColor": "#008acd"
    },
    "grid": {
      "borderColor": "#eee"
    },
    "categoryAxis": {
      "axisLine": {
        "lineStyle": {
          "color": "#008acd"
        }
      },
      "splitLine": {
        "lineStyle": {
          "color": [
            "#eee"
          ]
        }
      }
    },
    "valueAxis": {
      "axisLine": {
        "lineStyle": {
          "color": "#008acd"
        }
      },
      "splitArea": {
        "show": true,
        "areaStyle": {
          "color": [
            "rgba(250,250,250,0.1)",
            "rgba(200,200,200,0.1)"
          ]
        }
      },
      "splitLine": {
        "lineStyle": {
          "color": [
            "#eee"
          ]
        }
      }
    },
    "timeline": {
      "lineStyle": {
        "color": "#008acd"
      },
      "controlStyle": {
        "color": "#008acd",
        "borderColor": "#008acd"
      },
      "symbol": "emptyCircle",
      "symbolSize": 3
    },
    "line": {
      "smooth": true,
      "symbol": "emptyCircle",
      "symbolSize": 3
    },
    "candlestick": {
      "itemStyle": {
        "color": "#d87a80",
        "color0": "#2ec7c9"
      },
      "lineStyle": {
        "width": 1,
        "color": "#d87a80",
        "color0": "#2ec7c9"
      },
      "areaStyle": {
        "color": "#2ec7c9",
        "color0": "#b6a2de"
      }
    },
    "scatter": {
      "symbol": "circle",
      "symbolSize": 4
    },
    "map": {
      "itemStyle": {
        "color": "#ddd"
      },
      "areaStyle": {
        "color": "#fe994e"
      },
      "label": {
        "color": "#d87a80"
      }
    },
    "graph": {
      "itemStyle": {
        "color": "#d87a80"
      },
      "linkStyle": {
        "color": "#2ec7c9"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#2ec7c9"
            ],
            [
              0.8,
              "#5ab1ef"
            ],
            [
              1,
              "#d87a80"
            ]
          ],
          "width": 10
        }
      },
      "axisTick": {
        "splitNumber": 10,
        "length": 15,
        "lineStyle": {
          "color": "auto"
        }
      },
      "splitLine": {
        "length": 22,
        "lineStyle": {
          "color": "auto"
        }
      },
      "pointer": {
        "width": 5
      }
    }
  }
};

export default theme_macarons;
