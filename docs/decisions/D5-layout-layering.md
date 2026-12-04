---
title: D5 · 布局分层：契约承载纯样式，容器语义由宿主传入
type: decision
status: accepted
decision_id: D5
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[D1-token-option-pipeline]]"
  - "[[D3-theme-dual-channel]]"
  - "[[A1-theme-token-contract]]"
  - "[[M01-builtin-themes]]"
  - "[[M03-render-control]]"
  - "[[01-theme-and-renderer]]"
---

# D5 · 布局分层：契约承载纯样式，容器语义由宿主传入

## 一、背景

[[D1-token-option-pipeline]] 的代价表写明：「布局相关阶段依赖 `layoutMode`（card/expanded）与容器像素尺寸，无法全部进入 YAML 契约，需要分层处理（方案待定）」。[[ROADMAP]] 据此把 **D-9（布局阶段与能力边界的分层）** 挂为 M03 待定项。

[[01-theme-and-renderer]] §四 识别出两类布局能力混在一起：Stage 4（字符宽估算、自动倾斜 30°/38°、最多 3 行换行）与 Stage 5（grid 的 left/right/top/bottom 分档）依赖容器尺寸与 `layoutMode`。

2026-12-04 用户提供的两份规格给出了分层形态：

- 《Agent ECharts 主题体系与渲染管线规格》：原则 3「画布与布局解耦」—— 支持 `layoutMode: 'card'`（紧凑态）与 `'expanded'`（宽幅态）双模式；原则 4「画布透明 + 容器承载」—— 玻璃拟态/圆角/阴影/顶部高光丝线由外层卡片容器负责。
- 《ECharts 插件通用主题定义模板》：把 `layoutMode` / `targetWidth` / `stats` 放进 **`ChartRenderContext`**（渲染上下文），而不是 `ChartThemeDefinition`（纯数据主题）；`ChartThemeDefinition.layout` 只放静态策略（`splitLineType` / `hideAxisTick` / `legend.icon` / `grid.containLabel` / `smartCategoryAxis` 阈值 / `grid` 分档基线）。

M01 原非目标把「布局自适应」整体排除，连带把不依赖像素尺寸的纯样式（`splitLineType`、`hideAxisTick`、`hideValueAxisLine`、`legend.icon`、`grid.containLabel`、类目轴全量显示）一起排除了 —— 这是过度保守。

## 二、选项

| 选项 | 优点 | 缺点 |
| --- | --- | --- |
| A. 全部进 YAML 契约（围栏可写 `layoutMode` / `targetWidth`） | 使用者零配置获得完整布局自适应 | 契约承载容器语义；不受信任 Markdown 能声明容器尺寸；与 D1「无法全部进入 YAML 契约」的判断冲突 |
| B. 分层：纯样式进契约（YAML 可写）；容器依赖部分作为宿主渲染选项 | 契约保持纯数据可安全校验；纯样式不被连坐排除；与 D1 判断和两份规格一致 | 两类字段分属不同里程碑；宿主不提供渲染选项时布局自适应退化 |
| C. 全部排除，不做布局自适应 | 实现量最小；完全不碰容器语义 | 放弃智能类目标签与防遮挡留白，长类目轴标签截断与重叠问题留给使用者；D-9 标为「不做」 |

## 三、决定

采用 **B：分层**。判据是**是否依赖容器像素尺寸**：

| 层 | 内容 | 归属 | 传递方式 |
| --- | --- | --- | --- |
| **契约层（纯样式）** | `splitLineType`、`hideAxisTick`、`hideValueAxisLine`、`legend.icon` / `itemWidth` / `itemHeight`、`grid.containLabel`、类目轴全量显示（`interval: 0`，按类目数判定）、`nameTextStyle` | [[M01-builtin-themes]] | 主题定义的一部分，可写进 YAML |
| **渲染上下文（容器依赖）** | `layoutMode`（card / expanded）、`targetWidth`（逻辑像素宽度）、自动倾斜（需 `slotPx`）、自动换行（需档位上限）、`grid` 四边分档 | [[M03-render-control]] | 宿主通过渲染选项传入，不进 YAML 契约 |
| **派生层（纯函数）** | `stats`：`categoryCount`、`hasBarSeries`、`hasPieOrRadar`、`hasTitle`、`hasYAxisName`、`isHorizontalBar`、`seriesCount`、`maxCategoryUnits`、`maxXAxisNameUnits` | [[M01-builtin-themes]] 交付接口，两层共用 | 从 option 派生，不依赖容器 |

规格见 [[A1-theme-token-contract]]。

## 四、理由

1. **与 D1 一致**：D1 说的是「无法**全部**进入 YAML 契约」，本决策给出的正是「哪些进、哪些不进」的具体答案。
2. **契约保持纯数据**：主题定义可 JSON 序列化、可 YAML 书写、可过 zod 与安全校验；容器语义不进入不受信任的 Markdown（AGENTS §一 公理 1、2）。
3. **纯样式不被连坐**：`splitLineType` 与 `containLabel` 与像素尺寸无关，把它们排除是分类错误。
4. **有官方先例**：宿主传入渲染选项是本包既有模式（`RenderEChartsBlockOptions` 已有 `engine` / `outputMode` / `timeoutMs` / `signal` / `resolveTheme`）。
5. **`stats` 是纯函数**：全部可从 option 派生，不需要容器，交付在 M01 供两层共用，避免 M03 重复实现。

## 五、放弃的代价

| 放弃的 | 代价 |
| --- | --- |
| 使用者零配置获得完整布局自适应 | 宿主不提供 `layoutMode` / `targetWidth` 时，自动倾斜、自动换行与 grid 分档不生效，只剩纯样式；需要宿主（[[README]] 提到的 MorphDoc preview-engine）配合 |
| 单里程碑内闭环 | 契约字段在 M01、渲染选项在 M03，跨里程碑协调；`stats` 接口必须在 M01 稳定，否则 M03 返工 |
| M01 的可验证性 | 布局阶段依赖容器尺寸，M01 的 E2E 覆盖不到倾斜/换行/留白效果，只能在 M03 验证 |
| 契约的单一入口纯粹性 | 同一份「布局」概念被拆到两个地方（契约的 `layout` 纯样式 + 渲染选项的 `layoutMode`），文档必须写清边界，否则使用者困惑 |

## 六、何时可能推翻

| 条件 | 推翻什么 |
| --- | --- |
| 宿主普遍无法提供 `targetWidth`（纯静态渲染场景） | 改为按 option 估算容器尺寸，或放弃自动倾斜与 grid 分档（退回选项 C） |
| 使用者强烈要求围栏声明 `layoutMode` | 重新评估是否进契约（需先评估安全与契约纯粹性） |
| `stats` 派生在渲染路径上测出可感知开销 | 缓存派生结果或下推到构建期 |
| 智能类目标签在真实图表上误判率过高 | 收缩为只做全量显示与 `containLabel`，放弃倾斜与换行 |

## 七、对文档的影响

| 文档 | 变更 |
| --- | --- |
| [[M01-builtin-themes]] | 非目标从「布局自适应」收窄为「依赖容器尺寸的布局自适应」；交付物新增 layout 纯样式、`stats` 预分析、Stage 400a |
| [[M03-render-control]] | 范围明确含布局渲染选项（`layoutMode` + `targetWidth`）、自动倾斜与换行、grid 四边分档 |
| [[A1-theme-token-contract]] | 契约 `layout` 字段只含纯样式；渲染上下文类型单列；C25 记录本分层 |
| [[ROADMAP]] | D-9 标为已定案并双链到本文件；M01 与 M03 的一句话目标同步 |
| [[CHANGELOG]] | M01 发版时记一条「新增」，引用 D5 |
