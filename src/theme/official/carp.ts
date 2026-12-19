// 本文件由官方主题拆分脚本生成，数据源自 echarts@6.1.0 theme/（Apache License 2.0）。
import type { NativeThemeDefinition } from "../schema.js";

export const theme_carp: NativeThemeDefinition = {
  "name": "carp",
  "version": 1,
  "kind": "native",
  "tokens": {
    "colors": {
      "palette": [
        {
          "solid": "#f0d8A8"
        },
        {
          "solid": "#3d1c00"
        },
        {
          "solid": "#86b8b1"
        },
        {
          "solid": "#f2d694"
        },
        {
          "solid": "#fa2a00"
        },
        {
          "solid": "#ff8066"
        },
        {
          "solid": "#ffd5cc"
        },
        {
          "solid": "#f9edd2"
        }
      ],
      "title": "#f0d8A8"
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)"
    }
  },
  "native": {
    "color": [
      "#f0d8A8",
      "#3d1c00",
      "#86b8b1",
      "#f2d694",
      "#fa2a00",
      "#ff8066",
      "#ffd5cc",
      "#f9edd2"
    ],
    "title": {
      "textStyle": {
        "fontWeight": "normal",
        "color": "#f0d8A8"
      }
    },
    "visualMap": {
      "color": [
        "#f0d8A8",
        "#3d1c00"
      ]
    },
    "toolbox": {
      "color": [
        "#f0d8A8",
        "#f0d8A8",
        "#f0d8A8",
        "#f0d8A8"
      ]
    },
    "tooltip": {
      "backgroundColor": "rgba(0,0,0,0.5)",
      "axisPointer": {
        "type": "line",
        "lineStyle": {
          "color": "#f0d8A8",
          "type": "dashed"
        },
        "crossStyle": {
          "color": "#f0d8A8"
        },
        "shadowStyle": {
          "color": "rgba(200,200,200,0.3)"
        }
      }
    },
    "dataZoom": {
      "dataBackgroundColor": "#eee",
      "fillerColor": "rgba(200,200,200,0.2)",
      "handleColor": "#f0d8A8"
    },
    "timeline": {
      "lineStyle": {
        "color": "#f0dba8"
      },
      "controlStyle": {
        "color": "#f0dba8",
        "borderColor": "#f0dba8"
      }
    },
    "candlestick": {
      "itemStyle": {
        "color": "#3d1c00",
        "color0": "#86b8b1"
      },
      "lineStyle": {
        "width": 1,
        "color": "#fa2a00",
        "color0": "#f2d694"
      },
      "areaStyle": {
        "color": "#f0d8A8",
        "color0": "#86b8b1"
      }
    },
    "map": {
      "itemStyle": {
        "color": "#ddd"
      },
      "areaStyle": {
        "color": "#86b8b1"
      },
      "label": {
        "color": "#c12e34"
      }
    },
    "graph": {
      "itemStyle": {
        "color": "#3d1c00"
      },
      "linkStyle": {
        "color": "#f0d8A8"
      }
    },
    "gauge": {
      "axisLine": {
        "lineStyle": {
          "color": [
            [
              0.2,
              "#3d1c00"
            ],
            [
              0.8,
              "#f0d8A8"
            ],
            [
              1,
              "#fa2a00"
            ]
          ],
          "width": 8
        }
      }
    }
  }
};

export default theme_carp;
