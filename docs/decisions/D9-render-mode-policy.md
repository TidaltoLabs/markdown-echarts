---
title: D9 · 动效、底色与宿主布局
type: decision
status: accepted
decision_id: D9
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[D5-layout-layering]]"
  - "[[A1-theme-token-contract]]"
  - "[[M03-render-control]]"
  - "[[05-render-output-preflight]]"
---

# D9 · 动效、底色与宿主布局

## 一、背景

C24 定义显式样式优先，C25 将布局意图交给宿主，C26 区分交互和静态输出。现有 `globalMotionStage` 已注入 Token，但 `renderEChartsBlock` 对所有模式清除动效。ECharts 6 的网格自动边界也存在旧 `containLabel` 兼容分支，见 [[05-render-output-preflight]]。

## 二、选项

| 选项 | 能力 | 代价 |
| --- | --- | --- |
| 用 `layoutMode` 同时控制动效、底色和布局 | 一个字段可切换整套外观 | 宽幅交互和紧凑静态输出会共享不适用的动效与底色 |
| 按输出模式控制动效和底色，宿主尺寸控制布局 | 两种意图可独立设定，兼容现有 SVG 用法 | 需要为终态、尺寸与显式样式分别验收 |

## 三、决定

2026-12-04 用户确认按第二项推进。

- 交互模式从 preset 的 `motion` 获取默认值，保留 `motion.enabledInCard` 的字段名并将其作为交互动效的主题默认开关。宿主 `layoutMode` 只参与布局。显式 `animation: false` 优先，原生和语义主题沿用静态默认。开启交互动效时，延迟和时长沿用 Token 的有界时间范围。
- 宿主通过 `outputMode` 选择交互或静态输出。交互 SVG 和交互 Canvas 共用动效与布局规则。静态 SVG 和 PNG 在全局与系列级关闭动效，确认该次绘制完成后取样，继续支持超时、中止和事件清理。
- 交互画布使用主题底色，内置 preset 默认为透明。静态优先使用主题 `exportBg`，缺省时沿用主题底色。显式 `option.backgroundColor` 继续遵循 C24。
- `layoutMode` 和 `targetWidth` 都由宿主提供，复用 `deriveThemeStats`。宿主启用布局时计算类目标签倾斜、折行与边距，并保留原始类目值、已有标签格式器和显式对齐样式。用户规格规定的数字最小边距取 `Math.max`，百分比、字符串等显式边距沿用既有含义。
- 优先使用 ECharts 6 的网格外边界，区分用户显式的旧布局值与 preset 注入默认值。具体映射由长类目、双轴及 MorphDoc 预览样例验证后固化。

## 四、理由

`interactive` 承载网页操作，`inline-svg`、`svg-image` 和 `png-image` 供 MorphDoc 等宿主生成静态结果。把影响导出的策略放在同一渲染准备流程，现有 Markdown 围栏和 M02 注册表可直接复用。宿主尺寸留在 D5 规定的渲染边界。

## 五、放弃的代价

只给 `layoutMode` 或只给宽度的宿主无法得到完整的尺寸自适应。显式背景可覆盖主题默认的导出底色，用户需为该配置选择可读配色。对 `containLabel` 的兼容路径需要保留回归样例。

## 六、何时可能推翻

若实际宿主不能稳定给出逻辑宽度，重新评估是否增加以容器测量为基础的默认路径。若双轴真实图表在 ECharts 6 外边界模式比现有路径出现更多可见截断，保留现有边界并收缩自动布局范围。

## 七、对文档的影响

决定见 [[ROADMAP]] 的 D-7，实施约束见 [[A1-theme-token-contract]] §十一，交付与验收见 [[M03-render-control]]。
