# markdown-echarts 跨仓对接与集成契约

`@tidaltolabs/markdown-echarts` 构成了 `markdown-kit` 与 `agent-kit` 之间声明式数据可视化的核心契约仓。

---

## 1. 上下游协作拓扑

```mermaid
flowchart LR
    Py["markdown-echarts-py (Python 工具构图 / YAML 校验)"] -- "v1 YAML 围栏" --> MD["Markdown 文本"]
    MD --> St["markdown-stream / markdown-block-styler"]
    St -- "passthrough 或 RichEchartsSegment" --> EC["@tidaltolabs/markdown-echarts/browser"]
    EC -- "inline-svg / svg-image / png-image (无动画冻结)" --> PDF["@tidaltolabs/paging-engine / @tidaltolabs/paging-pdf"]
    EC -- "interactive SVG/Canvas" --> UI["宿主 Web 工作台 / agent-web-demo"]
```

---

## 2. 分仓关键接缝对齐

1. **与 Python 侧 `markdown-echarts-py` 双向同源**：
   - 双端共享 `ECHARTS_FENCE_VERSION = 1`、`DEFAULT_ECHARTS_FENCE_HEIGHT = "80mm"`、29 项 `allowedTopLevelOptionKeys`、17 种 `supportedEChartsSeriesTypes` 及相同的危险键/XSS 正则规则。
   - 若未来增删顶层 Option 白名单键，必须依据总仓 `AGENTS.md` 规约同步变更双端。
2. **与 `@tidaltolabs/markdown-block-styler` 插件共生**：
   - 在 `markdown-it` 注册链路中同时使用时，务必在 `block-styler` 的围栏表配置 `createPassthroughFenceRule(["echarts"], 100)`，防止代码块样式器吞并 ECharts 专用容器。
3. **与 `@tidaltolabs/paging-pdf` / `morphdoc-server` 分页导出协同**：
   - 打印与 PDF 场景传入 `outputMode: "inline-svg"`、`outputMode: "svg-image"` 或 `"png-image"`，调用前会自动关闭动画并等待 `finished` 事件后通过 `freezeEChartsSvg` / `freezeEChartsPng` 静态快照挂载 DOM，确保无头 Chromium 打印绝不捕获半截过渡动画。
4. **与 `markdown-document` 对接**：
   - `markdown-document` 自动协调 `markdownItECharts` 插件的默认安全容器与 CSP 白名单。
