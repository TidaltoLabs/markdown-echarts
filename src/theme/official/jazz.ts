// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_jazz: NativeThemeDefinition = {
  "name": "jazz",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#e9e0d1"
        },
        {
          "solid": "#91a398"
        },
        {
          "solid": "#33605a"
        },
        {
          "solid": "#070001"
        },
        {
          "solid": "#68462b"
        },
        {
          "solid": "#58a79c"
        },
        {
          "solid": "#abd3ce"
        },
        {
          "solid": "#eef6f5"
        }
      ],
      "title": "#e9e0d1"
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)"
    }
  },
  "native": {
    "color": [
      "#e9e0d1",
      "#91a398",
      "#33605a",
      "#070001",
      "#68462b",
      "#58a79c",
      "#abd3ce",
      "#eef6f5"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#e9e0d1"
      }
    },
    "visualMap": {
      "color": [
        "#e9e0d1",
        "#91a398"
      ]
    },
    "toolbox": {
      "color": [
        "#e9e0d1",
        "#e9e0d1",
        "#e9e0d1",
        "#e9e0d1"
      ]
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#e9e0d1",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#e9e0d1"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#eee",
      "fillerColor": "rgba(200,200,200,0.2)",
      "handleColor": "#e9e0d1"
    },
    "timeline": {
      "lineStyle": {
        "color": "#e9e0d1"
      },
      "controlStyle": {
        "color": "#e9e0d1",
        "borderColor": "#e9e0d1"
      }
    },
    "candlestick": {
      "itemStyle": {
        "color": "#91a398",
        "color0": "#33605a"
      },
      "lineStyle": {
        "width": 1,
        "color": "#68462b",
        "color0": "#070001"
      },
      "areaStyle": {
        "color": "#91a398",
        "color0": "#abd3ce"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#c12e34"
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
        "color": "#33605a"
      },
      "linkStyle": {
        "color": "#e9e0d1"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#91a398"
            ],
            [
              0.8,
              "#e9e0d1"
            ],
            [
              1,
              "#68462b"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_jazz;
