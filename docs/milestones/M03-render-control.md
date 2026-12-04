---
title: M03 · 渲染控制
type: milestone
status: completed
milestone: M03
version_range: 0.4.z
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[01-theme-and-renderer]]"
  - "[[D5-layout-layering]]"
  - "[[05-render-output-preflight]]"
  - "[[D9-render-mode-policy]]"
  - "[[D10-static-render-outputs]]"
  - "[[A1-theme-token-contract]]"
  - "[[M01-builtin-themes]]"
  - "[[M02-custom-themes]]"
---

# M03 · 渲染控制

## 一、目标

宿主通过渲染选项选择静态 SVG、静态 PNG 或网页交互图表。交互模式支持 SVG 与 Canvas，可按主题运行动效，宿主可用 `layoutMode` 和 `targetWidth` 启用尺寸自适应。静态 PNG 支持宽幅离屏采样。

## 二、非目标（明确不做）

- ❌ 布局渲染选项进入 YAML 契约 —— `layoutMode` 与 `targetWidth` 承载容器语义，只能作为宿主传入的渲染选项（[[D5-layout-layering]]）
- ❌ 卡片容器外壳样式（Tailwind class、顶部高光丝线、状态圆点）—— 宿主 UI 职责，违反 AGENTS §一 公理 3
- ❌ 自定义渲染器（WebGL、3D）—— 超出定位
- ❌ 分页与 PDF —— 能力边界
- ❌ 自定义主题 —— 属于 [[M02-custom-themes]]
- Node SVG SSR 延后。当前宿主使用浏览器渲染管线生成矢量图或位图，SSR 实验记录见 [[05-render-output-preflight]]。

## 三、前置调研

> 硬门禁：本节未填完，不得开始写代码，也不得标为「可开工」。

### 3.1 内部调研（每行必须有具体证据）

| 问题 | 结论（模块名 / 接口名 / 决策编号） |
|---|---|
| 复用哪些已有模块 | `normalize-spec.ts` 的 `normalizeFenceSpecData`、`theme/registry.ts` 的 `resolveTheme`、`theme/preset.ts` 的 `applyThemePreset`、`theme/stats.ts` 的 `deriveThemeStats`。浏览器沿用 `renderEChartsBlock`、`waitForRender`、`freezeEChartsSvg` 及 `cloneSafeEChartsSvg` 的资源限制。 |
| 哪些接口需改动 | `RenderEChartsBlockOptions` 的候选选项包括 `layoutMode`、`targetWidth` 与 `interactiveRenderer`。宿主通过 `EChartsOutputMode` 的 `png-image` 候选选择静态 PNG，宽幅尺寸与可注入引擎边界见 [[D10-static-render-outputs]]。 |
| 与既有设计的冲突点 | C24 的显式样式优先与 C26 的静态动效强制关闭须落实到同一合并顺序。现行 `waitForRender` 用 SVG 节点可见作快路径，Canvas 编码前需确认本次绘制结束。C25 的 `containLabel` 静态默认与 ECharts 6 外边界存在兼容分支。 |
| 受哪些已落定决策约束 | [[D1-token-option-pipeline]] 的渲染期管线、D-1 的 [[D3-theme-dual-channel]]、D-9 的 [[D5-layout-layering]]、D-6 的 [[D8-theme-build-cli]] 及 [[A1-theme-token-contract]] C14–C16、C24–C27、C29。新设计对应 D-7 与 D-8，状态见 [[ROADMAP]]。 |

### 3.2 外部调研

[[01-theme-and-renderer]] 核对渲染器的官方能力。[[05-render-output-preflight]] 补齐真实 Chromium 的 Canvas 像素、PNG 编码与耗时，另保留已验证的 SSR 证据供未来评审。候选网格和 PNG 预算分别见 [[D9-render-mode-policy]]、[[D10-static-render-outputs]]。

### 3.3 设计输入（用户提供的规格）

两份规格（2026-12-04）提供了本里程碑的具体规则：

| 规格内容 | 本里程碑取舍 |
| --- | --- |
| 类目轴防截断与防重叠：字符宽单位估算（非 ASCII 计 1、ASCII 计 0.56）、全量显示（柱图 `count <= 40` 或其他 `count <= 18` 时 `interval: 0, hideOverlap: false`）、自动倾斜（单标签估算像素超过 `slotPx * 0.94` 时 `rotate` 30° / 38°）、自动换行（`expanded: 14` / `card: 10` 单位，最多 3 行） | 全量显示已归 M01（只按类目数判定）；倾斜与换行在本里程碑实现（需 `slotPx` 与档位） |
| 自适应 Grid 边距：`containLabel: true`、`left`（expanded 36 / card 22）、`right`（有 X 轴 `name` 时 `clamp(ceil(maxXNameUnits * fontSize + 34), expanded ? 40 : 24, expanded ? 140 : 96)`）、`top`（按 `hasTitle` / 显式顶部图例 / `hasYAxisName` 分档 card `24/44/54/66/76`、expanded `36/56/68/80/92`，与用户输入取 `Math.max`）、`bottom`（有底部图例 expanded 64 / card 54，无图例 expanded 36 / card 26） | `containLabel` 已归 M01；四边分档在本里程碑实现 |
| 动效：`animation: layoutMode !== 'expanded'`、`animationDuration`（editorial 500 / 玻璃 850）、`animationDurationUpdate: 450`、`animationEasing: 'cubicOut'` | **改为按输出模式判定**：`layoutMode` 是尺寸档位，本包的 `outputMode` 是输出形态；冻结输出（`inline-svg` / `svg-image`）必须关闭动画，interactive 可按主题 `motion` 启用 |
| 画布：`backgroundColor: 'transparent'`，导出时填 `exportBgColor` | **按输出模式分流**：interactive 保持透明（宿主容器承载）；冻结输出填 `exportBg`，否则深色预设在打印与 PDF 中不可读 |
| 宽幅导出：`computeExpandedChartDimensions`（纵向类目图宽度 `clamp(count * max(92, round(min(maxUnits, 14) * 14 + 28)) + 140, 1360, 2200)`、其他固定 1360；高度 `clamp(round(baseHeightPx * 1.7 + extraHeight), 680, 980)`）、放大预览优先 SVG SSR 离屏渲染、高清 PNG 离屏 canvas 4x 超采样（总像素上限 32,000,000，0.5 步长向下封顶，最低 2x） | 本轮确认浏览器范围。放大预览走浏览器 SVG，PNG 复用宽幅尺寸并在浏览器离屏采样。 |
| 卡片容器视觉样式（Tailwind class） | **不做**：宿主 UI 职责，见 §二 |

### 3.4 能否开工（逐条勾选，不全通过则不得开工）

```
[x] 内部四问已按 M02 验收基线复核
[x] 外部调研已落盘，Canvas 与 PNG 编码预算已实测
[x] M01 与本轮的 M02 基线均已验收，剩余验证方式见调研 05
[x] 用户确认 M03 交付浏览器静态图表与交互，Node SVG SSR 延后
[x] 用户确认 D-7、D-8 的接口与实现方向
[x] 数据模型变更已有草案（见 §五）
```

**当前判定：前置调研与设计确认通过，进入实现。**

### 3.5 依赖

| 依赖的里程碑 / 前置条件 | 说明 |
|---|---|
| [[M01-builtin-themes]] | 变换管线在渲染期作用，主题契约必须先稳定 |
| [[M02-custom-themes]] | 本轮从已验收的 `v0.3.0` 基线推进。PNG、SVG 和交互模式均需回归项目主题注册表。 |

### 3.6 实现顺序

| 批次 | 交付 | 验证方式 |
| --- | --- | --- |
| 1 · 渲染模式 | 共用渲染准备，按模式应用动效、底色与终态 | 交互与静态输出对照，超时、中止及释放故障注入，原有调用回归 |
| 2 · Canvas | 交互 Canvas 与 `png-image` 共用按需加载的 Canvas 适配器，支持 PNG 宽幅离屏采样 | 两种交互渲染器均可调整尺寸和释放。MorphDoc 可切换 SVG 与 PNG，验证超采样、解码、字节上限和项目主题 |
| 3 · 宿主布局 | 网页交互可按逻辑宽度和尺寸档位启用类目轴处理与网格留白 | 用 Chromium 截图验证长中文、双轴、显式格式化和用户边距 |
| 4 · 验收与统一发布 | 使用指南、CI、真实宿主与安装验证 | 逐文件覆盖率、GitHub 两类 CI 触发与 MorphDoc 连续预览回归，验收后归档 `0.4.0` 发布正文 |

## 四、交付物

### 4.1 动效与画布（按输出模式）

- [x] 交互模式按主题 `motion` Token 启用动效，静态 SVG 和 PNG 在全局和系列级关闭动效
- [x] 交互画布沿用主题底色，冻结输出默认使用主题 `exportBg`，保留用户的显式底色
- [x] SVG 快照与 Canvas 编码确认本次绘制完成，并验证超时、中止和资源清理

### 4.2 布局渲染选项（宿主传入）

- [x] `RenderEChartsBlockOptions` 新增 `layoutMode`（card / expanded）与 `targetWidth`，不进 YAML 契约
- [x] 类目轴自动倾斜：字符宽单位估算 + 槽位宽度比较，超挤（`> 1.75x` 或 `count >= 14`）用 38°，否则 30°，配 `align: 'right'` / `verticalAlign: 'top'` / `margin: 10`
- [x] 类目轴自动换行：超过每行上限（expanded 14 / card 10 单位）折行，最多 3 行，仅在未自定义 `formatter` 时生效
- [x] 自适应 Grid 四边分档：`left` / `right` / `top` / `bottom` 按规格分档计算，与用户输入数值取 `Math.max`
- [x] 复用 M01 交付的 `stats` 派生接口，不重复实现

### 4.3 输出路径

- [x] Canvas 输出路径：按需启用 `CanvasRenderer`，交付经 MIME、签名和体积校验的位图
- [x] 既有 `inline-svg` 与 `svg-image` 保持矢量输出。宿主可通过同一渲染管线选择 `png-image`
- [x] `interactive` 默认 SVG，宿主可显式选择 Canvas。两种渲染器支持动效、布局与实例清理
- [x] 宽幅离屏导出：`computeExpandedChartDimensions` 逻辑画布尺寸；PNG 离屏 canvas 自适应超采样（目标 4x，总像素上限 32,000,000，0.5 步长向下封顶，最低 2x）

### 4.4 文档

- [x] `README.md` 与 `docs/USAGE.md` 的渲染章节更新

## 五、数据模型变更

无数据库。契约层变更：

- `EChartsOutputMode` 扩展浏览器 `png-image` 候选。输出格式由宿主的 `RenderEChartsBlockOptions` 传入。
- `RenderEChartsBlockOptions` 扩展 `layoutMode`（`card` / `expanded`）与 `targetWidth`。交互模式可借助候选 `interactiveRenderer` 显式选择 SVG 或 Canvas，静态模式由 `outputMode` 决定渲染器。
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
| 宿主输出选择 | 同一个围栏由 MorphDoc 渲染管线选 SVG 或 PNG，两种输出均静态 |

### 6.3 E2E

| 场景 | 说明 |
|---|---|
| 静态与交互路径 | SVG 图片可缩放、PNG 可解码、交互 SVG 中的动效和布局可核验 |
| 布局选项 | 宿主传入 `layoutMode` 后标签不截断 |

### 6.4 故障注入

| 故障 | 期望行为 |
|---|---|
| 动画未完成时冻结 | 等待 `finished`，不截中间帧 |
| 渲染超时 | 错误占位，不中断其他图表 |
| 中止信号 | 立即停止并释放实例 |
| canvas 导出体积超限 | 拒绝并报明确错误 |
| Canvas 编码失败或生成无效 PNG | 失败时释放实例，并返回可辨识错误 |

## 七、验收门禁

```
—— 文档阶段（尚无代码）——
[x] 九段结构完整
[x] 内部调研四问带具体证据
[x] 外部调研已落盘
[x] 交付物每条可验证
[x] 数据模型变更已有草案
[x] 覆盖率门禁 N/A

—— 编码阶段（已有代码交付）——
[x] 前置调研完成且落盘
[x] 可执行源码逐文件通过四项覆盖率门禁（以 AGENTS.md §五 为准）
[x] 测试四层齐备：单元 / 集成 / E2E / 故障注入
[x] Playwright 真实浏览器与截图验收通过
[x] 无新增未记录的技术债
[x] ROADMAP 与 CHANGELOG 已同步
[x] 版本已归档为 v0.4.0
[x] 用户已确认验收
```

## 八、风险与未决

| # | 问题 | 处理方式 |
|---|---|---|
| 1 | 动效开关语义（D-7） | 按输出模式分流已定案。现有 SVG 路径已验证，见 [[D9-render-mode-policy]]。 |
| 2 | 输出格式暴露方式（D-8） | 由宿主选择静态 SVG 或 PNG，网页可选择两种交互渲染器。接口见 [[D10-static-render-outputs]]。 |
| 3 | 布局阶段与能力边界的分层（D-9） | ✅ **已定案**：契约承载纯样式、容器语义由宿主传入，见 [[D5-layout-layering]] |
| 4 | 画布底色按输出模式分流 | 冻结输出必须填 `exportBg`，否则深色预设（`midnight-glass`）在打印与 PDF 中浅色文字不可读；已列入 §4.1 交付物 |
| 5 | Canvas 尺寸与编码文件体积分别受限 | [[05-render-output-preflight]] 已测，候选上限见 [[D10-static-render-outputs]]。 |
| 6 | MorphDoc 对 PNG 与 SVG 的接入路径 | 用真实宿主的浏览器渲染管线和相同围栏测试两种模式。 |
| 7 | ECharts 6 网格外边界与旧 `containLabel` 分支 | 已在小尺寸图表复现，宿主布局的边界策略见 [[D9-render-mode-policy]]。 |

## 九、验收记录

### 第一批 · SVG 动效与底色

2026-12-04 完成现有 SVG 路径的模式分流。交互预设应用主题动效，静态 SVG 在全局与系列级关闭动效并等待绘制完成。导出使用主题底色，围栏显式底色优先。超时、中止、监听释放和主题注册表回归通过。

macOS 的 Node 22.23.5、26.13.1 和 CI 同款 Linux x64 容器的 Node 26.13.1 均通过 `pnpm run verify`，共 15 个文件、349 项测试，命中语句 1250/1250、分支 889/889、函数 225/225、行 1220/1220。Linux 容器的 8 项 Chromium 测试全部通过，含参考截图、真实 SVG 入场动画与静态深色导出底色。

### 第二、三批 · Canvas、静态 PNG 与宿主布局

2026-12-04 完成浏览器两种交互渲染器、静态 PNG 和宿主布局。macOS Node 26.13.1 与 CI 同款 Linux x64 镜像均通过构建与覆盖率门禁。17 个文件、375 项测试全部通过，命中语句 1408/1408、分支 1039/1039、函数 254/254、行 1362/1362。

- Linux Chromium 的 11 项 Playwright 测试覆盖既有参考截图、SVG 动效、交互 Canvas、中文长标签布局和宽幅 PNG 解码。逻辑尺寸 2200 × 980 的 PNG 降到 3.5×，实际解码尺寸为 7700 × 3430。
- MorphDoc 隔离副本以 Vite 7.3.7 生产打包，实际 Node 服务与浏览器连续预览复用 M02 注册表。同一份 Markdown 的 4 幅图表可分别输出静态 SVG 和 3716 × 880 PNG，三种项目主题引用的产物一致。SVG 路径未请求 Canvas 模块，PNG 路径请求一次。宿主接入试验保留在隔离副本。
- npm 压缩包经独立消费项目安装，并验证 Markdown、浏览器、样式与主题编译 CLI。

### 验收与版本归档

2026-12-04 用户确认 M03 验收。提交 `8ae3343` 的分支推送和 PR 各通过 7 个 GitHub CI 任务，覆盖 Linux、macOS、Windows、类型检查、构建、逐文件覆盖率与 Chromium 截图。[分支推送 CI](https://github.com/TidaltoLabs/markdown-echarts/actions/runs/47310719524) · [PR CI](https://github.com/TidaltoLabs/markdown-echarts/actions/runs/47310766117)

`0.4.0` 统一交付 M01、M02 和 M03 的能力。变更正文见 [[CHANGELOG]] 的 `0.4.0` 版本段。
