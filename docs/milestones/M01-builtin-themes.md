---
title: M01 · 内置主题
type: milestone
status: draft
milestone: M01
version_range: 0.2.z
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[01-theme-and-renderer]]"
  - "[[D1-token-option-pipeline]]"
  - "[[D2-theme-two-tier]]"
---

# M01 · 内置主题

## 一、目标

围栏里写 `theme: dark` 或 `theme: aurora-glass` 就能得到带主题的图表，**不需要宿主配置 `resolveTheme`**。

## 二、非目标（明确不做）

- ❌ 自定义主题文件与编译时融合 —— 属于 [[M02-custom-themes]]；M01 必须先让契约稳定，否则自定义层会跟着返工
- ❌ 动效开关与 canvas / SSR 输出 —— 属于 [[M03-render-control]]；与主题正交
- ❌ 布局自适应（智能类目标签、自适应 grid）—— 依赖容器尺寸与 `layoutMode`，违反「不碰容器与布局语义」边界
- ❌ 内置第三方主题包（如 `@carbon/echarts-theme`）—— 带 IBM Telemetry，许可证链不可控
- ❌ 主题市场或在线主题库 —— 需要网络与许可证审核，超出定位

## 三、前置调研

> 硬门禁：本节未填完，不得开始写代码，也不得标为「可开工」。

### 3.1 内部调研（每行必须有具体证据）

| 问题 | 结论（模块名 / 接口名 / 决策编号） |
|---|---|
| 复用哪些已有模块 | `src/protocol.ts` 的 `echartsFenceSpecSchema` 与 `echartsFenceThemeSchema`（围栏协议与主题枚举）；`src/parse-yaml.ts` 的 `parseEChartsFence`（解析 + 安全归一化 + 语义校验入口）；`src/security-policy.ts` 的 `normalizeAndValidateEChartsOption`（白名单 `allowedTopLevelOptionKeys` 与 `unsafeStringPattern`）；`src/semantic-validator.ts` 的 `validateAndApplyEChartsOptionDefaults` 与 `echartsSeriesValidators`；`src/browser/render-chart.ts` 的 `renderEChartsBlock`、`resolveDefaultTheme`、`applyChartSize`；`src/browser/engine.ts` 的 `defaultEChartsEngine`（引擎注入点）；`src/dom-contract.ts` 的 `echartsDomContract` |
| 哪些接口需改动 | `echartsFenceThemeSchema`（枚举扩展为内置主题名集合）；`NormalizedEChartsFenceSpec`（承载解析后的 Theme Token）；`MarkdownItEChartsOptions`（可能新增主题解析选项）；`RenderEChartsBlockOptions.resolveTheme`（降级为兜底，不再是主要扩展点）；`EChartsEngine.init` 的 `theme` 参数语义（主题对象或已注册主题名） |
| 与既有设计的冲突点 | ① 白名单 `allowedTopLevelOptionKeys`（31 键）与管线注入键的协调（D1 代价 3）；② `src/browser/render-chart.ts:38-70` 的 `normalizeDefinition` 与 `src/parse-yaml.ts:85-160` 的 `parseEChartsFence` 是双份归一化逻辑，新增字段必须同步两处；③ `resolveDefaultTheme` 硬编码 `dark → "dark"`，需改为契约解析；④ `renderEChartsBlock` 超过 80 行（AGENTS §七.4） |
| 受哪些已落定决策约束 | [[D1-token-option-pipeline]]（Token + Option 变换）、[[D2-theme-two-tier]]（两层分发）；AGENTS §一 设计公理 2（契约是唯一入口）与 4（不可变合并）；AGENTS §十 四条能力边界 |

### 3.2 外部调研

**需要，已落盘**：[[01-theme-and-renderer]]（主题体系与输出格式取证，2026-12-04）。覆盖官方主题目录与格式、`registerTheme` API、主题对象安全性实测、第三方主题生态。

不需要额外外部调研的部分：自研三套预设的许可证（D-3）与内置主题体积（D-4）不是「边看边写」型调研，前者需用户确认，后者需本地实测，已在 §八 标注处理方式。

### 3.3 能否开工（逐条勾选，不全通过则不得开工）

```
[x] 内部四问每行都有具体模块名/接口名/编号
[x] 外部调研已落盘（[[01-theme-and-renderer]]）
[x] 阻塞项已解，或已标注验证方式 —— D-3 已标注处理方式（确认前只内置官方主题，预设顺延到 `0.2.z` 补丁），见 §八 风险 1
[ ] 非目标已写，且经用户确认 —— 待确认
[x] 数据模型变更已明确（见 §五）
```

**当前判定：不可开工。** 阻塞项为非目标确认（D-3 已标注处理方式，不阻塞开工）。

### 3.4 依赖

| 依赖的里程碑 / 前置条件 | 说明 |
|---|---|
| 无 | 首个里程碑；`0.1.0` 已发布并可作为基线 |

## 四、交付物

- [ ] Theme Token 契约：schema + TypeScript 类型，能同时表达官方主题与自研预设
- [ ] 官方 36 个主题与自研三套预设经同一契约内置，围栏 `theme` 写名称即生效
- [ ] 未知主题名报明确错误（新增错误码或复用 `INVALID_PROTOCOL`），错误消息列出可用主题
- [ ] 变换管线 Stage 1–3：全局外观与动效、系列视觉增强、标题/图例/安全 tooltip
- [ ] 两类主题行为差异的表达规则（自动推导或显式声明），定案后写入决策 D-1
- [ ] 内置主题的按需加载或构建期裁剪方案，定案后写入决策 D-4
- [ ] 主题对象的安全校验：拒绝函数、外部资源与危险 URL
- [ ] `renderEChartsBlock` 拆分到 80 行以内；双份归一化逻辑抽出共享函数
- [ ] `README.md` 与 `docs/USAGE.md` 的主题章节更新

## 五、数据模型变更

无数据库。契约层变更：

- `echartsFenceThemeSchema`：枚举从 `document | light | dark` 扩展为内置主题名集合
- `NormalizedEChartsFenceSpec`：新增解析后的 Theme Token 字段
- 新增 Theme Token schema（官方主题与自研预设的统一表达）
- 新增「未知主题名」错误码，或复用 `INVALID_PROTOCOL` 并在消息中区分

## 六、测试套件

### 6.1 单元测试（目标 = AGENTS.md 覆盖率设定）

| 测试点 | 说明 |
|---|---|
| Theme Token schema 校验 | 合法与非法 Token、缺失必填字段、类型错误 |
| 官方主题 → Token 转换 | 36 个主题全部转换成功，且结果无函数、无外部或危险 URL |
| 预设 Token 完整性 | 三套预设的调色板、tooltip 与基础色齐全 |
| 行为差异推导规则 | 官方主题不启用渐变与发光；预设在 Token 完整时启用 |
| 未知主题名 | 报明确错误码，消息含可用主题列表 |
| 主题安全校验 | 含函数、`url(`、`http(s)://`、`javascript:`、`data:` 的主题被拒绝 |

### 6.2 集成测试

| 链路 | 说明 |
|---|---|
| markdown-it 插件 → 解析 → 校验 → 主题解析 | 围栏 `theme` 字段端到端生效 |
| 管线注入后仍通过白名单 | 管线生成的 option 不含白名单外的键，或白名单已协调 |
| 不可变合并（隔离测试） | 变换不修改原始 option |
| 幂等 | 同一 option 重复应用变换结果一致 |

### 6.3 E2E

| 场景 | 说明 |
|---|---|
| 三种输出模式 × 主题 | happy-dom 中真实渲染，断言颜色、渐变、圆角生效 |
| 未知主题名回退 | 围栏渲染为错误占位，不影响其他图表 |

### 6.4 故障注入

| 故障 | 期望行为 |
|---|---|
| 主题对象含函数 | 构建期或渲染期拒绝，绝不执行 |
| 主题含外部 URL 或 `url()` | 拒绝 |
| Token 缺失必填字段 | 报明确错误，不静默降级 |
| 渲染超时 | 该图表变错误占位，不中断其他图表 |
| SVG 含禁止元素 | `cloneSafeEChartsSvg` 拒绝 |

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
[ ] ROADMAP + CHANGELOG 已同步，版本 v0.2.0
[ ] 用户已确认验收
```

## 八、风险与未决

| # | 问题 | 处理方式 |
|---|---|---|
| 1 | 自研三套预设的许可证未确认（D-3） | **阻塞内置**。确认前 M01 只内置官方主题；预设顺延到许可证确认后的补丁版本（`0.2.z`），不阻塞里程碑开工 |
| 2 | 两类主题行为差异的表达未定（D-1） | M01 设计阶段用 `dark` 与 `aurora-glass` 对比验证后定案，写入决策记录 |
| 3 | 内置 36+3 个主题的体积（D-4） | 先实测打包体积；超过可接受阈值则按需加载或构建期裁剪 |
| 4 | `renderEChartsBlock` 超 80 行 | M01 内拆分为解析、尺寸、渲染、冻结四段 |
| 5 | 双份归一化逻辑漂移 | 抽出共享函数，浏览器侧与解析侧共用 |
| 6 | 主题引用语法（D-5）影响 M02 | M01 先定内置名的语法；路径引用留给 M02 |

## 九、验收记录

<验收时填写：实际覆盖率、未达标项与原因、遗留技术债>
