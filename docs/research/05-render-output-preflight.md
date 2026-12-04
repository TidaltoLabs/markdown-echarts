---
title: M03 · Canvas 导出与 SVG SSR 前置调研
type: research-report
status: completed
updated: 2026-12-04
related:
  - "[[01-theme-and-renderer]]"
  - "[[M03-render-control]]"
  - "[[D9-render-mode-policy]]"
  - "[[D10-static-render-outputs]]"
  - "[[A1-theme-token-contract]]"
---

# 05 · Canvas 导出与 SVG SSR 前置调研

本轮在已验收的 `v0.3.0` 基线上取证。ECharts、zrender 均为 6.1.0，Playwright 为 1.65.0。实测记录与工程建议分别标明，取证日期为 2026-12-04。

2026-12-04 范围校准：M03 交付浏览器静态 SVG、PNG 与网页交互。SSR 及 XML 解析保留为已完成的技术探查，后续支持边界以 [[D10-static-render-outputs]] 为准。

## 零、实测结论

- [待确认] 已实测 `2200 × 980` 逻辑像素以 3.5× 导出时为 26,411,000 像素，以 4× 导出时为 34,496,000 像素。macOS arm64 和 Linux x64 容器中的 Chromium 均成功生成并解码这两个尺寸的 PNG。在规格上限内，图表样本的最大文件为 4,088,114 字节。
- [待确认] 已实测只有 3,240,000 像素的高熵对照生成了 11,148,291 字节的 PNG。空画布的 `toBlob` 回调给出 `null`。像素预算与压缩文件预算需分别判断，候选策略见 §二。
- [待确认] 已实测 macOS 的 Node 22.23.5、26.13.1 和 Linux x64 的 Node 26.13.1 均直接生成语义名、官方原生、内置 preset 和项目 preset 的 SVG。默认路径无需 `setPlatformAPI`。单独安装 `measureText` 探针时观察到测宽调用，`createCanvas` 和 `loadImage` 均为零。
- [待确认] 已实测四份静态 SSR 样本均含 `:hover` 样式。隔离验证使用 `@xmldom/xmldom 0.9.12` 移除样式，两个 Node 版本各四份 SVG 均可在 Chromium 解码，保留中英文、转义字符和项目主题渐变。
- [待确认] 已实测 ECharts 6.1.0 的 `grid.containLabel: true` 会进入兼容分支。380 × 240 样例中，保留该字段时 `outerBoundsMode: auto` 与 `none` 得到相同绘图区。只使用 `outerBoundsMode` 时，`auto`、`same`、`none` 产生不同布局。

## 一、官方证据

| 来源 | 原文摘录与适用范围 |
| --- | --- |
| [官方] SVG SSR | “we don't need a container to display the rendered content”。SSR 可在初始化时传入空容器，明确尺寸，再用 `renderToSVGString` 输出。图片加载的 `setPlatformAPI` 示例在 Canvas SSR 章节。见 [Apache ECharts SSR 指南](https://echarts.apache.org/handbook/en/how-to/cross-platform/server/)。 |
| [官方] ECharts Canvas 输出 | `return painter.getRenderedCanvas({`。`renderToCanvas` 可从 Canvas 渲染器取得画布，再调用浏览器编码接口。见 [ECharts 6.1.0 核心源码](https://github.com/apache/echarts/blob/6.1.0/src/core/echarts.ts)。 |
| [官方] Canvas 编码 | “User agents must support PNG”。`toBlob` 回调可为空，非 origin-clean 画布会拒绝读取。见 [HTML Living Standard](https://html.spec.whatwg.org/multipage/canvas.html#serialising-bitmaps-to-a-file)。 |
| [官方] SSR 字体 | “Text width map used for environment there is no canvas”。zrender 提供无 Canvas 环境的字符宽度估算。见 [zrender 6.1.0 平台源码](https://github.com/ecomfe/zrender/blob/6.1.0/src/core/platform.ts)。 |
| [官方] 网格留白 | “overflow prevention and axis name/label overlap prevention are now enabled by default”。锁定版本中 `containLabel` 有独立的兼容分支。见 [ECharts 迁移说明](https://echarts.apache.org/handbook/en/basics/release-note/v6-upgrade-guide/) 与 [6.1.0 Grid 源码](https://github.com/apache/echarts/blob/6.1.0/src/coord/cartesian/Grid.ts)。 |
| [官方] Node XML 解析候选 | “XML DOM Level 2 Core”。`@xmldom/xmldom` 提供 XML 解析与序列化。已核查 0.9.12 的 npm manifest，无间接运行时依赖，MIT。见 [xmldom 官方源码与文档](https://github.com/xmldom/xmldom) 与 [0.9.12 包信息](https://www.npmjs.com/package/@xmldom/xmldom/v/0.9.12)。 |

## 二、Canvas 样本与候选上限

Chromium 158.0.8127.18。macOS 为 arm64，Linux 使用 CI 同款 Playwright Noble 镜像在 Docker 中执行 linux/amd64。使用未挂载的画布、ECharts 的 Canvas 渲染器和固定数据，单图串行编码。预热一次后，每个规格内样本重复三次，表中耗时为中位数。为对照像素上限，超规格的一组只跑一次。

| 样本 | 逻辑尺寸 × 倍率 | 实际像素 | PNG 字节 macOS / Linux | 渲染到 Canvas 毫秒 macOS / Linux | `toBlob` 毫秒 macOS / Linux |
| --- | --- | ---: | ---: | ---: | ---: |
| 32 类目渐变、阴影柱图 | 1360 × 680 × 4 | 14,796,800 | 3,229,256 / 3,169,507 | 11 / 125 | 148 / 244 |
| 同一柱图 | 2200 × 980 × 3.5 | 26,411,000 | 4,088,114 / 4,027,487 | 13 / 63 | 232 / 341 |
| 4000 点散点图 | 2200 × 980 × 3.5 | 26,411,000 | 2,641,261 / 2,642,936 | 42 / 171 | 131 / 174 |
| 6500 单元热力图 | 2200 × 980 × 3.5 | 26,411,000 | 690,449 / 692,741 | 43 / 144 | 105 / 132 |
| 同一热力图 | 2000 × 980 × 4 | 31,360,000 | 789,414 / 792,859 | 40 / 113 | 122 / 145 |
| 超规格对照柱图 | 2200 × 980 × 4 | 34,496,000 | 5,210,045 / 5,137,317 | 17 / 77 | 300 / 416 |

检查 PNG 的 8 字节签名、Blob MIME 和 `createImageBitmap` 解码尺寸。同画布的 Data URL 符合 `22 + 4 × ceil(PNG 字节 / 3)` 的字符数。规格内最大 PNG 对应 5,450,842 字符。上述耗时反映这组硬件、浏览器和数据，包含编码等待及宿主调度。没有测量并发峰值内存或移动设备。

- [推断] 采用规格的 32,000,000 像素作为**分配前**的上限。倍率从 4× 以 0.5× 递减，最低 2×。2× 仍超限就报告错误。以实际整数输出尺寸再校验一次，避免取整越界。32,000,000 个 RGBA8 像素仅一份缓冲即约 122 MiB，导出默认单图串行，不能用 PNG 文件大小估算运行内存。
- [推断] `image/png` 另设 **8 MiB**（8,388,608 字节）候选上限。它覆盖两平台的实测图表样本，高熵对照可穿过像素门禁却会触发字节门禁。优先返回 Blob，调用方仅在需要时编码内联字符串。编码失败、MIME 或签名不符、尺寸和体积超限都应返回可辨识错误。
- [未找到] ECharts 和 HTML 标准未给出适用所有浏览器、设备及图表的统一像素或编码字节上限。以上数值分别来自用户规格和本项目样本，属于库的预算。

## 三、SVG SSR 与布局校准

无 `window`、`document` 和 `DOMParser` 的 Node 进程加载锁定的 ECharts 模块，用 M02 公开 API 解析围栏和应用主题。四种样例为亮色柱形图、`midnight-glass` 柱形图、按项目路径引用的渐变柱形图和 `vintage` 饼图。校验 `viewBox`、文字转义、渐变、尺寸和实例释放。两版 macOS Node 的项目样例原始 SVG 内容相同，Linux Node 的四份 SVG 字节数与 macOS 一致。隔离进程注入计数版 `measureText` 再测一次。

- [推断] 提供 Node-only SVG 导出子入口。默认使用 ECharts 的估算测宽，库不调用全局 `setPlatformAPI`。服务端需要精确字体度量时，由宿主选择注入独立引擎。现行主题与围栏安全策略已经限制图片资源，Node 导出不需要为资源加载配置 I/O。
- [推断] SSR 字符串交付前使用严格 XML 解析和静态 SVG 策略。隔离原型拒绝格式错误、DOCTYPE、错误命名空间和外部引用，移除悬停样式，保留片段引用与渐变。项目 preset 的 5867 字节 SVG 处理后为 4022 字节，Chromium 仍可按 2200 × 980 解码。浏览器的现有 SVG 校验依赖 DOM API，后续应提取共用的名称与资源规则。
- [推断] 若未来重新评审 SSR，可将 `@xmldom/xmldom` 作为 XML 解析与序列化候选。`saxes 6.0.0` 的隔离验证同样通过，上游仓库已归档，且需另写序列化。`@rgrove/parse-xml 5.2.0` 的 npm manifest 要求 Node ≥ 22.12，项目最低版本为 Node 22，且还需选择序列化路径。[saxes 上游](https://github.com/lddubeau/saxes) · [parse-xml 上游](https://github.com/rgrove/parse-xml)
- [推断] 宿主显式启用自动布局时优先用 ECharts 6 的外边界。应区分用户显式传入的 `containLabel` 与预设生成的默认值，并用双轴和长类目截图校验。未提供布局选项时沿用现有预设路径。

## 四、对前序的修订

| 原记录 | 本轮补充 | 应用位置 |
| --- | --- | --- |
| [[01-theme-and-renderer]] §六 第 3 项 | 已实测 PNG 像素、字节、耗时和签名，候选上限见 §二。 | [[M03-render-control]]、[[D10-static-render-outputs]] |
| [[01-theme-and-renderer]] §六 第 4 项 | 已验证 Node 无 DOM 的 SVG SSR 能力，暂存后续选型所需的字符串安全边界。 | [[M03-render-control]]、[[D10-static-render-outputs]] |
| [[A1-theme-token-contract]] C25 的网格实现 | 静态布局 Token 继续适用，显式宿主布局需避免进入 ECharts 的旧 `containLabel` 兼容分支。 | [[D9-render-mode-policy]] |

## 五、实现阶段待确认

- [待确认] 在真实 MorphDoc 预览中核对静态 SVG 与 PNG 的尺寸和主题。网页交互使用真实 Chromium 核对中文长标签、字体和显式样式。
- [待确认] 将编码失败、空 Blob、字节超限和中止写入故障注入测试。用 Playwright 验证 4× 降档与 PNG 解码。对本轮未覆盖的浏览器，保留运行时错误处理。
