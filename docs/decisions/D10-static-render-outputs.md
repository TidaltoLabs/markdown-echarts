---
title: D10 · 宿主选择 SVG、静态 PNG 与交互输出
type: decision
status: accepted
decision_id: D10
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[D9-render-mode-policy]]"
  - "[[05-render-output-preflight]]"
  - "[[M03-render-control]]"
  - "[[A1-theme-token-contract]]"
---

# D10 · 宿主选择 SVG、静态 PNG 与交互输出

## 一、背景

ECharts 6.1.0 完整包默认用 Canvas，支持 SVG。按需入口必须注册要使用的渲染器。markdown-echarts 当前显式选 SVG，并用 `inline-svg` 作为默认输出。MorphDoc 当前也在预览引擎的 `renderEChartsBlocks` 调用中传入 `inline-svg`。[ECharts 6.1.0 源码](https://github.com/apache/echarts/blob/6.1.0/src/core/echarts.ts) · [ECharts 按需引入指南](https://echarts.apache.org/handbook/en/basics/import/#shrinking-bundle-size)

2026-12-04 用户把 M03 交付范围确定为浏览器渲染。MorphDoc 通过宿主渲染管线选择静态 SVG 或 PNG，网页可选择交互模式和尺寸自适应。Node SVG SSR 延后，实验记录见 [[05-render-output-preflight]]。

## 二、选项

| 选项 | 能力 | 代价 |
| --- | --- | --- |
| 宿主通过现有 `outputMode` 选择产物 | SVG、PNG 与交互模式沿用同一个宿主入口 | 库内需要单独处理 Canvas 编码与释放 |
| 宿主选择 ECharts 渲染器后自行编码 | 宿主可直接调用引擎 | 图表冻结、资源校验和异常处理需由各宿主重复实现 |
| 独立提供 PNG 导出入口 | 宿主可直接拿到二进制文件 | 文档预览还需把结果挂回图表占位 |

## 三、决定

2026-12-04 用户确认沿用 `renderEChartsBlock` 与 `renderEChartsBlocks` 的 `outputMode`，由宿主选择交付形态。围栏继续提供图表数据、样式与主题。

| 使用场景 | 宿主选项 | 渲染与输出 |
| --- | --- | --- |
| MorphDoc 静态矢量图 | `inline-svg`（默认）或 `svg-image` | SVG，关闭动效 |
| MorphDoc 静态位图 | `png-image` | 按需加载 Canvas，绘制完成后编码为 PNG 图片，关闭动效 |
| 网页交互 | `interactive` | 默认使用 SVG。宿主可用 `interactiveRenderer: "canvas"` 选择 Canvas。两条路径都持有交互实例，按主题应用动效，并可使用 `layoutMode` 与 `targetWidth` |

`interactiveRenderer` 只用于 `interactive`。静态输出由 `outputMode` 确定渲染器。SVG 和 Canvas 共用主题解析、布局计算、实例生命周期与错误处理。默认 SVG 路径继续使用现有 SVG 引擎接口，`png-image` 和交互 Canvas 共用按需加载、可注入的 Canvas 适配器。宽幅 PNG 复用类目统计与宽幅尺寸规则，默认按单图导出，在分配前限制 32,000,000 像素，在编码后验证 `image/png`、签名、尺寸和 8 MiB 字节预算。

## 四、理由

让宿主选择需要交付的图表格式，可以在同一条 MorphDoc 渲染管线上替换输出，网页也能使用现有交互入口。按需加载的 Canvas 路径复用 ECharts 同伴依赖和浏览器编码 API。

## 五、放弃的代价

PNG 宿主承担位图采样与编码耗时，超限时可选择较小的导出尺寸。交互 Canvas 新增一条实例创建、调整尺寸和释放的回归路径。Node SVG SSR 需要将来单独确定调用契约和静态 SVG 校验方案。

## 六、何时可能推翻

MorphDoc 需要在无浏览器的进程中生成图表时，再评审 Node SVG SSR。若网页宿主测出交互渲染瓶颈，按图表类型和实际数据量评估默认渲染器。若常用 PNG 样例触发字节上限，依据实际尺寸、耗时与输出质量调整默认预算。

## 七、对文档的影响

[[ROADMAP]] 和 [[M03-render-control]] 同步浏览器范围，旧 SSR 调研作为证据保存在 [[05-render-output-preflight]]。实现通过后更新 [[A1-theme-token-contract]] 和 [[USAGE]]，验收时同步 [[CHANGELOG]]。
