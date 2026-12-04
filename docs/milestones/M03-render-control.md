---
title: M03 · 渲染控制
type: milestone
status: draft
milestone: M03
version_range: 0.4.z
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[01-theme-and-renderer]]"
  - "[[D5-layout-layering]]"
  - "[[A1-theme-token-contract]]"
  - "[[M01-builtin-themes]]"
  - "[[M02-custom-themes]]"
---

# M03 · 渲染控制

## 一、目标

宿主可传入布局渲染选项（`layoutMode` + `targetWidth`）获得类目轴防截断与防遮挡留白；动效与画布底色按输出模式生效；可选 canvas 或 SSR 输出与宽幅离屏导出——四者都不暴露 ECharts 渲染器内部细节，也都不把容器语义写进 YAML 契约。

## 二、非目标（明确不做）

- ❌ 布局渲染选项进入 YAML 契约 —— `layoutMode` 与 `targetWidth` 承载容器语义，只能作为宿主传入的渲染选项（[[D5-layout-layering]]）
- ❌ 卡片容器外壳样式（Tailwind class、顶部高光丝线、状态圆点）—— 宿主 UI 职责，违反 AGENTS §一 公理 3
- ❌ 自定义渲染器（WebGL、3D）—— 超出定位
- ❌ 分页与 PDF —— 能力边界
- ❌ 自定义主题 —— 属于 [[M02-custom-themes]]

## 三、前置调研

> 硬门禁：本节未填完，不得开始写代码，也不得标为「可开工」。

### 3.1 内部调研（每行必须有具体证据）

| 问题 | 结论（模块名 / 接口名 / 决策编号） |
|---|---|
| 复用哪些已有模块 | `src/browser/render-chart.ts` 的 `renderEChartsBlock`、`waitForRender`、`applyChartSize`、`storeInteractiveChart`；`src/browser/engine.ts` 的渲染器注册与 `defaultEChartsEngine`；`src/browser/freeze-svg.ts` 的 `freezeEChartsSvg`；`src/browser/resource-policy.ts` 的 `cloneSafeEChartsSvg`；`src/browser/types.ts` 的 `EChartsOutputMode`、`RenderEChartsBlockOptions`、`EChartsEngine` |
| 哪些接口需改动 | `EChartsOutputMode`（新增 canvas / ssr 语义）；`RenderEChartsBlockOptions`（新增 `layoutMode`、`targetWidth`、动效与底色策略）；`EChartsEngine.init` 的 `renderer` 参数（现硬编码 `svg`）；`render-chart.ts` 的动画强制关闭逻辑与 `backgroundColor` 处理；`waitForRender` 的快速路径；M01 交付的 `stats` 派生接口在此复用 |
| 与既有设计的冲突点 | ① `waitForRender` 的快速路径（两帧后已有 SVG 即返回）在开启动效时会截到动画中间帧，必须改为等 `finished` 事件；② `render-chart.ts` 硬编码 `renderer: "svg"`；③ `useDirtyRect` 仅在 canvas 模式有效；④ 冻结链路依赖 `<svg>` 节点，canvas 需独立分支；⑤ `resource-policy.ts` 的 SVG 清洗对 canvas 不适用，需要位图路径的体积与 MIME 策略；⑥ 现有逻辑**无条件**强制关闭动画并保留用户 `backgroundColor`，与 M01 契约的 `motion` Token 和「画布透明、导出填 `exportBg`」约定冲突，需按输出模式分流；⑦ 冻结输出若沿用透明画布，深色预设（`midnight-glass`）在打印与 PDF 中浅色文字会不可读 |
| 受哪些已落定决策约束 | [[D1-token-option-pipeline]]（管线在渲染期作用）、[[D3-theme-dual-channel]]（双通道）、[[D5-layout-layering]]（布局分层：契约承载纯样式，容器语义由宿主传入）、[[A1-theme-token-contract]]（C1–C27）；[[01-theme-and-renderer]] 的官方结论（canvas 与 SVG 的取舍、SSR、`useDirtyRect` 仅 canvas 有效）；AGENTS §十 |

### 3.2 外部调研

**部分已落盘**：[[01-theme-and-renderer]] 覆盖 canvas 与 SVG 的官方取舍、SSR（`ssr: true` + `renderToSVGString`）、`useDirtyRect` 仅 canvas 有效。

**待补**：canvas 导出的体积上限与 MIME 策略需实测（调研 01 待确认 3）；SSR 在非浏览器环境需要 `setPlatformAPI` 的哪些能力。

### 3.3 设计输入（用户提供的规格）

两份规格（2026-12-04）提供了本里程碑的具体规则：

| 规格内容 | 本里程碑取舍 |
| --- | --- |
| 类目轴防截断与防重叠：字符宽单位估算（非 ASCII 计 1、ASCII 计 0.56）、全量显示（柱图 `count <= 40` 或其他 `count <= 18` 时 `interval: 0, hideOverlap: false`）、自动倾斜（单标签估算像素超过 `slotPx * 0.94` 时 `rotate` 30° / 38°）、自动换行（`expanded: 14` / `card: 10` 单位，最多 3 行） | 全量显示已归 M01（只按类目数判定）；倾斜与换行在本里程碑实现（需 `slotPx` 与档位） |
| 自适应 Grid 边距：`containLabel: true`、`left`（expanded 36 / card 22）、`right`（有 X 轴 `name` 时 `clamp(ceil(maxXNameUnits * fontSize + 34), expanded ? 40 : 24, expanded ? 140 : 96)`）、`top`（按 `hasTitle` / 显式顶部图例 / `hasYAxisName` 分档 card `24/44/54/66/76`、expanded `36/56/68/80/92`，与用户输入取 `Math.max`）、`bottom`（有底部图例 expanded 64 / card 54，无图例 expanded 36 / card 26） | `containLabel` 已归 M01；四边分档在本里程碑实现 |
| 动效：`animation: layoutMode !== 'expanded'`、`animationDuration`（editorial 500 / 玻璃 850）、`animationDurationUpdate: 450`、`animationEasing: 'cubicOut'` | **改为按输出模式判定**：`layoutMode` 是尺寸档位，本包的 `outputMode` 是输出形态；冻结输出（`inline-svg` / `svg-image`）必须关闭动画，interactive 可按主题 `motion` 启用 |
| 画布：`backgroundColor: 'transparent'`，导出时填 `exportBgColor` | **按输出模式分流**：interactive 保持透明（宿主容器承载）；冻结输出填 `exportBg`，否则深色预设在打印与 PDF 中不可读 |
| 宽幅导出：`computeExpandedChartDimensions`（纵向类目图宽度 `clamp(count * max(92, round(min(maxUnits, 14) * 14 + 28)) + 140, 1360, 2200)`、其他固定 1360；高度 `clamp(round(baseHeightPx * 1.7 + extraHeight), 680, 980)`）、放大预览优先 SVG SSR 离屏渲染、高清 PNG 离屏 canvas 4x 超采样（总像素上限 32,000,000，0.5 步长向下封顶，最低 2x） | 纳入本里程碑；与 canvas / SSR 输出路径一起实现 |
| 卡片容器视觉样式（Tailwind class） | **不做**：宿主 UI 职责，见 §二 |

### 3.3 能否开工（逐条勾选，不全通过则不得开工）

```
[ ] 内部四问每行都有具体模块名/接口名/编号 —— 已填，待 M01 完成后复核
[ ] 外部调研已落盘 —— 部分落盘，待补 canvas 体积实测
[ ] 阻塞项已解，或已标注验证方式 —— 依赖 M01 完成
[ ] 非目标已写，且经用户确认 —— 待确认
[x] 数据模型变更已明确（见 §五）
```

**当前判定：不可开工。** 前置为 M01 完成 + canvas 体积策略实测。

### 3.4 依赖

| 依赖的里程碑 / 前置条件 | 说明 |
|---|---|
| [[M01-builtin-themes]] | 变换管线在渲染期作用，主题契约必须先稳定 |

## 四、交付物

### 4.1 动效与画布（按输出模式）

- [ ] 动效按输出模式生效：interactive 可按主题 `motion` Token 启用；`inline-svg` / `svg-image` 强制关闭（去掉现有无条件强制关闭逻辑）
- [ ] 画布底色按输出模式分流：interactive 保持 `transparent`；冻结输出填主题 `exportBg`
- [ ] 冻结前保证动画完成（修掉 `waitForRender` 的快速路径，改为等 `finished` 事件）

### 4.2 布局渲染选项（宿主传入）

- [ ] `RenderEChartsBlockOptions` 新增 `layoutMode`（card / expanded）与 `targetWidth`，不进 YAML 契约
- [ ] 类目轴自动倾斜：字符宽单位估算 + 槽位宽度比较，超挤（`> 1.75x` 或 `count >= 14`）用 38°，否则 30°，配 `align: 'right'` / `verticalAlign: 'top'` / `margin: 10`
- [ ] 类目轴自动换行：超过每行上限（expanded 14 / card 10 单位）折行，最多 3 行，仅在未自定义 `formatter` 时生效
- [ ] 自适应 Grid 四边分档：`left` / `right` / `top` / `bottom` 按规格分档计算，与用户输入数值取 `Math.max`
- [ ] 复用 M01 交付的 `stats` 派生接口，不重复实现

### 4.3 输出路径

- [ ] canvas 输出路径：引擎注册 `CanvasRenderer`、位图导出、体积与 MIME 策略
- [ ] SSR 路径：`ssr: true` + `renderToSVGString`，无浏览器产出 SVG
- [ ] 宽幅离屏导出：`computeExpandedChartDimensions` 逻辑画布尺寸；PNG 离屏 canvas 自适应超采样（目标 4x，总像素上限 32,000,000，0.5 步长向下封顶，最低 2x）

### 4.4 文档

- [ ] `README.md` 与 `docs/USAGE.md` 的渲染章节更新

## 五、数据模型变更

无数据库。契约层变更：

- `EChartsOutputMode` 扩展（canvas / ssr 语义）
- `RenderEChartsBlockOptions` 扩展：`layoutMode`（`card` / `expanded`）、`targetWidth`、动效与底色策略、渲染器选择
- 布局渲染上下文类型（`layoutMode` / `targetWidth`），**不进围栏 YAML 契约**（[[D5-layout-layering]]）
- 动效语义：契约只给语义化输出意图，不暴露 ECharts 的 `animation*` 键；具体时长与缓动来自 M01 契约的 `motion` Token

## 六、测试套件

### 6.1 单元测试（目标 = AGENTS.md 覆盖率设定）

| 测试点 | 说明 |
|---|---|
| 动效契约校验 | 合法与非法取值、默认值 |
| 输出模式映射 | 语义化输出意图 → 渲染器与冻结方式 |
| 体积与 MIME 校验 | canvas 导出超限被拒绝 |

### 6.2 集成测试

| 链路 | 说明 |
|---|---|
| 动效 × 输出模式 | 交互模式开启动效；inline-svg 与 svg-image 强制关闭 |
| canvas 路径 | 位图导出与替换 |
| SSR 路径 | 无 DOM 环境产出 SVG 字符串 |

### 6.3 E2E

| 场景 | 说明 |
|---|---|
| 三种渲染路径 | SVG、canvas、SSR 各自产出可验证结果 |
| 布局选项 | 宿主传入 `layoutMode` 后标签不截断 |

### 6.4 故障注入

| 故障 | 期望行为 |
|---|---|
| 动画未完成时冻结 | 等待 `finished`，不截中间帧 |
| 渲染超时 | 错误占位，不中断其他图表 |
| 中止信号 | 立即停止并释放实例 |
| canvas 导出体积超限 | 拒绝并报明确错误 |
| SSR 环境缺平台 API | 报明确错误而非崩溃 |

## 七、验收门禁

```
—— 文档阶段（尚无代码）——
[ ] 九段结构完整
[ ] 内部调研四问带具体证据
[ ] 外部调研已落盘或已判定不需要
[ ] 交付物每条可验证
[ ] 数据模型变更已明确
[ ] 覆盖率门禁标为 N/A（不写「待达标」）

—— 编码阶段（已有代码交付）——
[ ] 覆盖率达标（阈值以 AGENTS.md §五 为唯一权威，此处不写数字）
[ ] 测试四层齐备：单元 / 集成 / E2E / 故障注入
[ ] 无新增未记录的技术债
[ ] ROADMAP + CHANGELOG 已同步，版本 v0.4.0
[ ] 用户已确认验收
```

## 八、风险与未决

| # | 问题 | 处理方式 |
|---|---|---|
| 1 | 动效开关语义（D-7） | **方向已定**：按输出模式生效（interactive 可启用、冻结输出强制关闭），修正现有无条件强制关闭的过度限制；正式决策记录在本里程碑设计阶段写 |
| 2 | 输出格式暴露方式（D-8） | 契约只给语义化输出意图，渲染器由渲染选项决定；宽幅导出与 SSR 纳入本里程碑 |
| 3 | 布局阶段与能力边界的分层（D-9） | ✅ **已定案**：契约承载纯样式、容器语义由宿主传入，见 [[D5-layout-layering]] |
| 4 | 画布底色按输出模式分流 | 冻结输出必须填 `exportBg`，否则深色预设（`midnight-glass`）在打印与 PDF 中浅色文字不可读；已列入 §4.1 交付物 |
| 5 | canvas 体积上限未定 | 实测后定案（调研 01 待确认 3）；规格给出 PNG 超采样上限 32,000,000 像素可作为参考 |
| 6 | SSR 需要平台 API | 核实 `setPlatformAPI` 的最小能力集 |
| 7 | `stats` 派生接口由 M01 交付 | 接口必须在 M01 稳定，否则本里程碑返工；M01 验收时需确认该接口已冻结 |

## 九、验收记录

<验收时填写：实际覆盖率、未达标项与原因、遗留技术债>
