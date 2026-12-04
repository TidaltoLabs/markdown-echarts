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
  - "[[M01-builtin-themes]]"
---

# M03 · 渲染控制

## 一、目标

围栏可声明是否开启动效，可选 canvas 或 SSR 输出，宿主可传入布局选项——三者都不暴露 ECharts 渲染器内部细节。

## 二、非目标（明确不做）

- ❌ 布局自适应进入 YAML 契约 —— 智能类目标签与自适应 grid 依赖容器尺寸与 `layoutMode`，违反「不碰容器与布局语义」边界；只能作为宿主传入的渲染选项
- ❌ 自定义渲染器（WebGL、3D）—— 超出定位
- ❌ 分页与 PDF —— 能力边界
- ❌ 自定义主题 —— 属于 [[M02-custom-themes]]

## 三、前置调研

> 硬门禁：本节未填完，不得开始写代码，也不得标为「可开工」。

### 3.1 内部调研（每行必须有具体证据）

| 问题 | 结论（模块名 / 接口名 / 决策编号） |
|---|---|
| 复用哪些已有模块 | `src/browser/render-chart.ts` 的 `renderEChartsBlock`、`waitForRender`、`applyChartSize`、`storeInteractiveChart`；`src/browser/engine.ts` 的渲染器注册与 `defaultEChartsEngine`；`src/browser/freeze-svg.ts` 的 `freezeEChartsSvg`；`src/browser/resource-policy.ts` 的 `cloneSafeEChartsSvg`；`src/browser/types.ts` 的 `EChartsOutputMode`、`RenderEChartsBlockOptions`、`EChartsEngine` |
| 哪些接口需改动 | `EChartsOutputMode`（新增 canvas / ssr 语义）；`RenderEChartsBlockOptions`（动效、渲染器、布局选项）；`EChartsEngine.init` 的 `renderer` 参数；围栏契约新增动效字段 |
| 与既有设计的冲突点 | ① `waitForRender` 的快速路径（两帧后已有 SVG 即返回）在开启动效时会截到动画中间帧，必须改为等 `finished` 事件；② `render-chart.ts` 硬编码 `renderer: "svg"`；③ `useDirtyRect` 仅在 canvas 模式有效；④ 冻结链路依赖 `<svg>` 节点，canvas 需独立分支；⑤ `resource-policy.ts` 的 SVG 清洗对 canvas 不适用，需要位图路径的体积与 MIME 策略 |
| 受哪些已落定决策约束 | [[D1-token-option-pipeline]]（管线在渲染期作用）；[[01-theme-and-renderer]] 的官方结论（canvas 与 SVG 的取舍、SSR、`useDirtyRect` 仅 canvas 有效）；AGENTS §十 |

### 3.2 外部调研

**部分已落盘**：[[01-theme-and-renderer]] 覆盖 canvas 与 SVG 的官方取舍、SSR（`ssr: true` + `renderToSVGString`）、`useDirtyRect` 仅 canvas 有效。

**待补**：canvas 导出的体积上限与 MIME 策略需实测（调研 01 待确认 3）；SSR 在非浏览器环境需要 `setPlatformAPI` 的哪些能力。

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

- [ ] 围栏动效字段与渲染分支：交互模式可开启，打印与 PDF 路径强制关闭
- [ ] 冻结前保证动画完成（修掉 `waitForRender` 的快速路径）
- [ ] canvas 输出路径：引擎注册 `CanvasRenderer`、位图导出、体积与 MIME 策略
- [ ] SSR 路径：`ssr: true` + `renderToSVGString`，无浏览器产出 SVG
- [ ] 布局渲染选项：宿主传入 `layoutMode` 等，不进入 YAML 契约
- [ ] `README.md` 与 `docs/USAGE.md` 的渲染章节更新

## 五、数据模型变更

无数据库。契约层变更：

- 围栏契约新增动效字段（语义化布尔或枚举，不暴露 ECharts 的 `animation*` 键）
- `EChartsOutputMode` 扩展（canvas / ssr 语义）
- `RenderEChartsBlockOptions` 扩展（渲染器、布局选项）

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
| 1 | 动效开关语义未定（D-7） | 设计阶段定案并写入决策记录 |
| 2 | 输出格式暴露方式未定（D-8） | 契约只给语义化输出意图，渲染器由渲染选项决定 |
| 3 | 布局阶段与能力边界的分层（D-9） | 布局只作为宿主传入的渲染选项，不进 YAML 契约 |
| 4 | canvas 体积上限未定 | 实测后定案（调研 01 待确认 3） |
| 5 | SSR 需要平台 API | 核实 `setPlatformAPI` 的最小能力集 |

## 九、验收记录

<验收时填写：实际覆盖率、未达标项与原因、遗留技术债>
