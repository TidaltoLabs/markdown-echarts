---
title: 06 · 非笛卡尔系列边界
type: research-report
status: completed
updated: 2026-12-06
related: ["[[M04-strict-theme-stats]]"]
---

# 06 · 非笛卡尔系列边界

> 方法：核对 2026-12-06 锁定的 Apache ECharts 6.1.0 系列模型、布局合并源码和 markdown-echarts `v0.5.1` 公开布局入口。

## 零、结论

- [官方] 桑基图的模型默认 `right: '20%'`，标签默认 `position: 'right'`。 [桑基图系列模型](https://github.com/apache/echarts/blob/6.1.0/src/chart/sankey/SankeySeries.ts)
- [官方] 漏斗图的右边距为 `right: 80`，默认标签用 `position: 'outer'`，引导线为 `length: 20`。 [漏斗图系列模型](https://github.com/apache/echarts/blob/6.1.0/src/chart/funnel/FunnelSeries.ts)
- [推断] 固定比例适合短标签。以比例和引擎默认值为基准，再用逻辑宽度、默认字号和字符宽单位给右侧长标签留白，可在纯 option 布局层完成，无需浏览器字体测量或新依赖。

## 一、绘图矩形

- [官方] 矩形树图采用 `top: tokens.size.xxxl` 与 `bottom: tokens.size.xxxl`，面包屑默认 `height: 22`。 [矩形树图系列模型](https://github.com/apache/echarts/blob/6.1.0/src/chart/treemap/TreemapSeries.ts)
- [官方] 布局合并在同一方向上要求 `enoughParamNumber = 2`。该方向上的新参数已足够时，直接使用新配置 `return newParams`。 [布局合并源码](https://github.com/apache/echarts/blob/6.1.0/src/util/layout.ts)
- [推断] 一侧边距与尺寸一起决定另一侧的位置。保留显式 `height` 对整个纵向布局的控制权。桑基图的显式 `right` 或 `width`，以及漏斗图的显式 `left`、`right` 或 `width`，继续优先。

## 二、接入代价

- [推断] 复用 [[D5-layout-layering]] 的宿主尺寸契约和已有标题、图例及文本宽度工具。补丁只使用 ECharts 原生定位属性，在交互与静态模式共用的纯布局阶段生效。消费者继续按已发布的同伴依赖方式安装 ECharts。

## 三、对前序的修订

- [官方] 设计稿的漏斗图 `left: '10%'` 与 `width: '80%'` 属于早期位置假设。锁定版本的模型使用 `left: 80` 与 `right: 80`。 [漏斗图系列模型](https://github.com/apache/echarts/blob/6.1.0/src/chart/funnel/FunnelSeries.ts)
- [推断] `20%` 作为桑基图基准，`22%` 和原生 `80px` 作为漏斗图右边距基准。矩形树图让默认底部继续容纳面包屑。为超长标签增加留白时同时保留可绘制宽度。

## 四、待确认

- [待确认] 字宽估算可让验收样例的中文长标签在右边界内完整呈现。发布前在真实 Chromium 检查卡片与展开态 SVG 元素边界、PNG 输出并对照快照。
