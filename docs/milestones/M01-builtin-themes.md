---
title: M01 · 内置主题
type: milestone
status: completed
milestone: M01
version_range: 0.2.z
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[01-theme-and-renderer]]"
  - "[[02-official-theme-fields]]"
  - "[[04-test-release-baselines]]"
  - "[[D1-token-option-pipeline]]"
  - "[[D2-theme-two-tier]]"
  - "[[D3-theme-dual-channel]]"
  - "[[D4-token-schema-form]]"
  - "[[D5-layout-layering]]"
  - "[[D7-browser-acceptance]]"
  - "[[A1-theme-token-contract]]"
  - "[[M03-render-control]]"
---

# M01 · 内置主题

## 一、目标

围栏里写 `theme: aurora-glass`、`theme: midnight-glass` 或 `theme: editorial` 就能得到带主题的图表，**不需要宿主配置 `resolveTheme`**。官方 36 个主题同样写名称即用。

## 二、非目标（明确不做）

- ❌ 自定义主题文件与编译时融合 —— 属于 [[M02-custom-themes]]；M01 必须先让契约稳定，否则自定义层会跟着返工
- ❌ 依赖容器尺寸的布局自适应（类目轴自动倾斜、自动换行、grid 四边分档）—— 需要 `layoutMode` 与 `targetWidth`，属于 [[M03-render-control]]，作为宿主渲染选项传入（[[D5-layout-layering]]）
- ❌ 动效生效规则与 canvas / SSR 输出 —— 契约携带 `motion` Token，但「哪些输出模式启用动效」属于 [[M03-render-control]]
- ❌ 宽幅大图与离屏导出（`computeExpandedChartDimensions`、离屏 canvas 4x 超采样、32,000,000 像素上限）—— 属于 [[M03-render-control]]
- ❌ 卡片容器外壳样式（Tailwind class、顶部 1px 高光丝线、顶栏分隔线、状态圆点）—— 宿主 UI 职责，违反 AGENTS §一 公理 3「宿主提供渲染根节点与第三方样式」；两份规格均标注为「供插件容器参考」
- ❌ `tooltip.renderMode: 'html'` —— 安全策略强制 `richText`
- ❌ `westeros` 主题 —— [[01-theme-and-renderer]] 已确认 ECharts `master` 与 `release` 分支均 HTTP 404
- ❌ 内置第三方主题包（如 `@carbon/echarts-theme`）—— 带 IBM Telemetry，许可证链不可控
- ❌ 主题市场或在线主题库 —— 需要网络与许可证审核，超出定位

> **修订说明（2026-12-04）**：原非目标第 3 条「布局自适应（智能类目标签、自适应 grid）」收窄为「**依赖容器尺寸的**布局自适应」—— `splitLineType` / `hideAxisTick` / `hideValueAxisLine` / `legend.icon` / `grid.containLabel` 与类目轴全量显示（`interval: 0`，按类目数判定）不依赖像素尺寸，纳入 M01。新增 4 条见上。

## 三、前置调研

> 硬门禁：本节未填完，不得开始写代码，也不得标为「可开工」。

### 3.1 内部调研（每行必须有具体证据）

| 问题 | 结论（模块名 / 接口名 / 决策编号） |
|---|---|
| 复用哪些已有模块 | `src/protocol.ts` 的 `echartsFenceSpecSchema` 与 `echartsFenceThemeSchema`（围栏协议与主题枚举）；`src/parse-yaml.ts` 的 `parseEChartsFence`（解析 + 安全归一化 + 语义校验入口）；`src/security-policy.ts` 的 `normalizeAndValidateEChartsOption`（白名单 `allowedTopLevelOptionKeys` 与 `unsafeStringPattern`）；`src/semantic-validator.ts` 的 `validateAndApplyEChartsOptionDefaults` 与 `echartsSeriesValidators`；`src/browser/render-chart.ts` 的 `renderEChartsBlock`、`resolveDefaultTheme`、`applyChartSize`；`src/browser/engine.ts` 的 `defaultEChartsEngine`（引擎注入点）；`src/dom-contract.ts` 的 `echartsDomContract` |
| 哪些接口需改动 | `echartsFenceThemeSchema`（从枚举改为语义名 + 内置主题名语法校验）；`NormalizedEChartsFenceSpec.theme`（承载解析后的 `ThemeDefinition` 引用）；`echartsFenceErrorCodes`（新增 `UNKNOWN_THEME`）；`RenderEChartsBlockOptions.resolveTheme`（降级为兜底，不再是主要扩展点）；`EChartsEngine.init` 的 `theme` 参数（现有签名已支持传对象，无需改动）；`render-chart.ts` 的动画强制关闭逻辑（`motion` Token 在 M01 入契约，生效规则由 M03 落地） |
| 与既有设计的冲突点 | ① 白名单 `allowedTopLevelOptionKeys`（**实际 29 键**，`src/security-policy.ts:44`）与管线注入键的协调 —— 双通道下只需约束 preset 注入键（C12）；② `src/browser/render-chart.ts:38-70` 的 `normalizeDefinition` 与 `src/parse-yaml.ts:85-160` 的 `parseEChartsFence` 是双份归一化逻辑，新增字段必须同步两处；③ `resolveDefaultTheme` 硬编码 `dark → "dark"`，需改为契约解析；④ `renderEChartsBlock` 超过 80 行（AGENTS §七.4）；⑤ 官方 `theme/dark.js` 与 ECharts 核心内置 `dark` 同名（C9），见 §八 风险 2；⑥ 现有逻辑无条件强制关闭动画并保留用户 `backgroundColor`，与规格的 `motion` Token 和 `backgroundColor: 'transparent'` 约定冲突 —— 契约在 M01 预留，生效规则由 M03 按输出模式落地 |
| 受哪些已落定决策约束 | [[D1-token-option-pipeline]]（Token + Option 变换，部分修订）、[[D2-theme-two-tier]]（两层分发）、[[D3-theme-dual-channel]]（双通道）、[[D4-token-schema-form]]（zod 单一来源）、[[D5-layout-layering]]（布局分层）、[[A1-theme-token-contract]]（C1–C27）；AGENTS §一 设计公理 1、2、3、4；AGENTS §十 四条能力边界 |

### 3.2 外部调研

**需要，已落盘**：

- [[01-theme-and-renderer]]（主题体系与输出格式取证，2026-12-04）。覆盖官方主题目录与格式、`registerTheme` API、主题对象安全性抽样、第三方主题生态。
- [[02-official-theme-fields]]（官方主题字段全集与接入方式取证，2026-12-04）。全量 36 个主题的 589 条字段路径、体积实测、与本包白名单的冲突、ECharts 6 主题合并语义源码取证。
- [[04-test-release-baselines]]（验收基线补充取证，2026-12-04）。涵盖 Vitest 逐文件覆盖率、真实 Chromium 截图、分支与标签触发，以及发布压缩包验证。

不需要额外外部调研的部分：自研三套预设的许可证（D-3）已由用户确认；内置主题体积（D-4）已由 [[02-official-theme-fields]] 实测。

### 3.3 设计输入（用户提供的规格）

本里程碑的契约与管线设计基于两份用户提供的规格（2026-12-04）：

| 规格 | 关键内容 | 本包取舍 |
| --- | --- | --- |
| 《Agent ECharts 主题体系与渲染管线规格》 | 四条核心原则（不可变合并、声明式安全、画布与布局解耦、画布透明 + 容器承载）；三套预设完整 Token（`aurora-glass` 6 色 / `midnight-glass` 5 色 / `editorial` 5 色，含 `solid` / `start` / `end` / `glow`）；五个 Stage 逐阶段规则；卡片外壳与宽幅导出参考 | 原则与 Stage 规则吸收；Token 值进 `src/theme/presets/`；卡片外壳不做；宽幅导出归 M03 |
| 《ECharts 插件通用主题定义模板》 | `ChartThemeDefinition` 契约；合并优先级不变量；`ChartThemePipelineStage` 可插拔阶段；`ChartThemeRegistry`（`register` / `resolve` / `list` / `useStage` / `transform`）；`ChartRenderContext`；`extends` 继承 | 契约结构、可插拔阶段、合并优先级、`extends` 吸收；`register` / `useStage` 运行时注册不开放；`aliases` 留给 M02；`layoutMode` / `targetWidth` 归 M03 |

两份规格的一致性、差异与取舍记录见 [[A1-theme-token-contract]] §八 校准记录。

### 3.4 能否开工（逐条勾选，不全通过则不得开工）

```
[x] 内部四问每行都有具体模块名/接口名/编号
[x] 外部调研已落盘（[[01-theme-and-renderer]]、[[02-official-theme-fields]]）
[x] 设计输入已到位（两份规格，2026-12-04）
[x] 阻塞项已解，或已标注验证方式 —— D-3 已确认；三套预设 Token 已由规格提供；D-10 语义名映射已定（保持现有语义）
[x] 非目标已写，且经用户确认 —— 2026-12-04 用户确认全部 9 条（原 5 条 + 修订新增 4 条）
[x] 数据模型变更已明确（见 §五）
```

**当前判定：可开工。** 阶段 A（门禁）与阶段 B（设计定案）已完成；阶段 C（编码）可开始。§八 风险 1（theme 枚举映射）不阻塞 native 通道、契约与管线实现，只影响语义名到主题的最终映射表。

### 3.5 依赖

| 依赖的里程碑 / 前置条件 | 说明 |
|---|---|
| 无 | 首个里程碑；`0.1.0` 已发布并可作为基线 |

## 四、交付物

### 4.1 契约层

- [x] Theme Token 契约：zod schema + `z.infer` 类型，规格见 [[A1-theme-token-contract]] §四（C13）
- [x] native 通道：`assertSafeNativeTheme` + 直通 `engine.init(host, themeObject)`，不调用 `registerTheme`（C11、C14）
- [x] 主题注册表：`resolveTheme` + `assertKnownThemeName` + `listThemes`（供错误消息列出可读主题名）+ `extends` 继承解析（`palette` 整段替换，C15、C22）
- [x] 未知主题名在解析期报 `UNKNOWN_THEME`，消息列出可用主题及其中文名（C15）
- [x] `assertSafeExtraCssText`：内置 preset 的 `extraCssText` 过安全校验（C21）

### 4.2 内置主题数据

- [x] 官方 36 个主题以 `kind: "native"` 内置：构建期从 `node_modules/echarts/theme` 提取纯数据 + 语义槽；官方 `theme/dark.js` 以 `dark-classic` 提供
- [x] 三套预设以 `kind: "preset"` 内置，Token 值取自用户规格：`aurora-glass`（6 色）、`midnight-glass`（5 色）、`editorial`（5 色）
- [x] 校验：36 个官方主题 + 3 套预设全部通过契约 schema 与安全校验 —— 由测试执行（`extract.mjs` 是 `.mjs`，无法直接 import TS 契约；生成产物的结构由 `typecheck` 保证，运行时校验由测试覆盖）

### 4.3 变换管线（preset 通道）

- [x] 可插拔阶段框架：`{ name, order, apply }` 纯函数 + 按 `order` 串行；入口 clone 一次，框架统一保证不可变与幂等（C16、C17）
- [x] `stats` 预分析：从 option 派生 `categoryCount` / `hasBarSeries` / `hasPieOrRadar` / `hasTitle` / `hasYAxisName` / `isHorizontalBar` / `seriesCount` / `maxCategoryUnits` / `maxXAxisNameUnits`（纯函数，不依赖容器）
- [x] Stage 100 `global-motion`：调色板、背景、文本色、动效 Token 注入
- [x] Stage 200 `series-styler`：`bar`（`barMaxWidth`、圆角、垂直渐变、阴影）、`line`（平滑、线宽、拐点、光晕、面积渐变条件）、`pie`（半径、`padAngle`、描边、圆角、阴影）、`radar`（区域透明度）
- [x] Stage 300 `chrome-components`：`title`（仅原配置存在时注入）、`legend`（可见判定、统一样式、位置归一化）、`tooltip`（`trigger` 判定、样式）
- [x] Stage 400a 轴通用样式：`axisLabel` / `axisLine` / `axisTick` / `splitLine` / `nameTextStyle` + `grid.containLabel` + 类目轴全量显示（`interval: 0`，按类目数判定）
- [x] Stage 900 `security-sanitize`：强制 `renderMode: 'richText'`、注入主题 `extraCssText`（过 C21 校验）、剥离用户 option 的 `extraCssText`、过滤含 `<` / `on*=` / `javascript:` 的 `formatter`
- [x] 管线注入键白名单断言（C12）

### 4.4 接入与重构

- [x] `parse-yaml` / `render-chart` 主题解析接入；双份归一化逻辑抽出共享函数 `normalizeFenceSpecData`
- [x] `renderEChartsBlock` 拆分到 80 行以内（现 75 行）
- [x] `README.md` 与 `docs/USAGE.md` 的主题章节更新
- [x] 本地验证入口 `pnpm run verify`，覆盖率门禁以 [[AGENTS]] 为准
- [x] Playwright 真实 ECharts SVG 结构断言与固定 Linux x64 截图基准（[[D7-browser-acceptance]]）
- [x] 分支推送与 PR 的 CI，标签触发的 Release 版本正文校验、打包及独立安装验证

已在本里程碑设计阶段定案（不占交付物）：两类主题行为差异的表达规则（D-1 → [[D3-theme-dual-channel]]）、Token 校验形态（D-2 → [[D4-token-schema-form]]）、内置主题体积策略（D-4 → [[ROADMAP]] 决策索引）、主题引用语法（D-5 → [[ROADMAP]] 决策索引）、布局分层（D-9 → [[D5-layout-layering]]）。

## 五、数据模型变更

无数据库。契约层变更（完整 schema 见 [[A1-theme-token-contract]] §四）：

- `echartsFenceThemeSchema`：从 `document | light | dark` 枚举改为「语义名 + 内置主题名」校验，语法 `[a-z][a-z0-9-]*`（C18）
- `NormalizedEChartsFenceSpec.theme`：**只存主题名**（`string`）—— definition 节点会被完整 JSON 序列化进 HTML，承载主题定义会让每个图表膨胀约 56 KB；定义在渲染期由 `resolveTheme(name)` 解析
- 新增 `themeDefinitionSchema`：以 `kind` 为判别式的联合类型
  - native：`name` / `version` / `extends?` / `tokens`（全可选语义槽）/ `native`（必填）
  - preset：`name` / `version` / `extends?` / `meta` / `tokens`（`typography` / `colors` / `tooltip` / `series` / `motion` / `layout`）
- 新增 `ThemeColorSwatch`：`solid` / `gradientStart` / `gradientEnd` / `glow`
- 新增 `ThemeStats`：管线预分析派生结构
- `echartsFenceErrorCodes`：新增 `UNKNOWN_THEME`（C15）

## 六、测试套件

### 6.1 单元测试（目标 = AGENTS.md 覆盖率设定）

| 测试点 | 说明 |
|---|---|
| Theme Token schema 校验 | 合法与非法 Token、缺失必填字段、类型错误、`kind` 判别规则 |
| 官方主题 → Token 提取 | 36 个主题全部提取成功（提取不到的槽位省略），结果无函数、无外部或危险 URL |
| 官方主题数据安全校验 | 36 个主题全部通过 `assertSafeNativeTheme`；注入函数、`url(`、`http(s)://`、`javascript:`、`data:` 的主题被拒绝 |
| 三套预设 Token 完整性 | 调色板色数（6 / 5 / 5）、基础色、tooltip、series 策略齐全，且与规格一致 |
| `extends` 继承 | `editorial` 继承 `aurora-glass`；`palette` 整段替换而非按索引合并；继承链成环或基线未知时报错 |
| `stats` 预分析 | 从 option 派生各类目数、系列特征、字符宽单位；纯函数、不依赖容器 |
| 各 Stage 独立行为 | 100 / 200 / 300 / 400a / 900 逐阶段断言；`bar` / `line` / `pie` / `radar` 各分支 |
| 图例可见判定 | 单系列无图例不强行插入；多系列与饼图/雷达图插入 |
| `extraCssText` 校验 | 主题的受控 CSS 通过；含 `url(` / `javascript:` / `expression(` / `@import` / `</` 被拒绝 |
| `formatter` 过滤 | 含 `<` / `on*=` / `javascript:` 的 formatter 被剥离 |
| 未知主题名 | 报 `UNKNOWN_THEME`，消息含可用主题及中文名 |
| 管线白名单断言 | preset 注入的键全部在 `allowedTopLevelOptionKeys` 内 |

### 6.2 集成测试

| 链路 | 说明 |
|---|---|
| markdown-it 插件 → 解析 → 校验 → 主题解析 | 围栏 `theme` 字段端到端生效 |
| native 通道 → `engine.init(themeObject)` | 主题对象被传给引擎；option 显式指定的样式不被主题覆盖（C4） |
| preset 通道 → `setOption` | 管线生成的 option 只含白名单内的键（C12） |
| 阶段串行与顺序 | 按 `order` 执行；后阶段可见前阶段结果 |
| 不可变合并（隔离测试） | 变换不修改原始 option（C16） |
| 幂等 | 同一 option 重复应用变换结果一致（C17） |
| 合并优先级 | 显式 rawOption > 管线增强 > 主题 Token（C24） |

### 6.3 E2E

| 场景 | 说明 |
|---|---|
| 官方主题、三套预设和核心深色主题 | 真实 Chromium 通过公开入口完成围栏到 SVG 渲染，检查渐变、继承色板和截图 |
| 未知主题名回退 | 真实 Chromium 验证错误围栏与正常图表同页渲染 |
| option 显式样式优先 | 真实 Chromium 检查两个主题通道的显式色值（C4、C16） |
| `interactive` 与 `svg-image` | 真实 Chromium 验证实例销毁与 SVG 图片解码 |

§6.2 的 happy-dom 集成用例检查两条通道在各输出模式下的引擎参数及生成的 option。

### 6.4 故障注入

| 故障 | 期望行为 |
|---|---|
| 主题对象含函数 | 构建期或渲染期拒绝，绝不执行 |
| 主题含外部 URL 或 `url()` | 拒绝 |
| 主题含 `__proto__` / `prototype` / `constructor` | 拒绝 |
| Token 缺失必填字段 | 报明确错误，不静默降级 |
| 官方主题 Token 提取失败 | 槽位省略并记录，不影响 `native` 段直通 |
| `extends` 链成环 | 解析期报错 |
| `extends` 指向未知主题 | 解析期报错 |
| 渲染超时 | 该图表变错误占位，不中断其他图表 |
| SVG 含禁止元素 | `cloneSafeEChartsSvg` 拒绝 |

## 七、验收门禁

```
—— 文档阶段（已完成）——
[x] 九段结构完整
[x] 内部调研四问带具体证据
[x] 外部调研已落盘（[[01-theme-and-renderer]]、[[02-official-theme-fields]]、[[04-test-release-baselines]]）
[x] 设计输入已记录（两份规格，见 §3.3）
[x] 交付物每条可验证
[x] 数据模型变更已明确
[x] 覆盖率门禁标为 N/A（不写「待达标」）

—— 编码阶段（已有代码交付）——
[x] 覆盖率达标，逐文件检查通过，门禁以 [[AGENTS]] 为准（见 §九）
[x] 测试四层齐备：单元 / 集成 / E2E / 故障注入
[x] Playwright 真实浏览器及截图验收通过（见 §九）
[x] CI 与 Release 工作流已通过本地配置检查，发布包和版本正文已演练（见 §九）
[x] 无新增未记录的技术债
[x] ROADMAP 与 CHANGELOG 已同步，包版本已升至 0.2.0
[x] 用户已确认验收（2026-12-04）
```

## 八、风险与未决

| # | 问题 | 处理方式 |
| --- | --- | --- |
| 1 | **`theme` 枚举映射与规格建议冲突**（D-10） | ✅ **已定**（2026-12-04 用户决策）：保持现有语义，忽略规格映射 —— `document` / `light` 仍为 ECharts 默认亮色，`dark` 仍为核心内置 tokens 版，不改变 0.1.0 行为；规格的 `default` 不作为围栏语义名 |
| 2 | 官方 `theme/dark.js` 与 ECharts 核心内置 `dark` 同名（C9） | ✅ **已定**（2026-12-04 用户决策）：`theme: dark` 保持核心内置 tokens 版；官方 `theme/dark.js` 以别名 `dark-classic` 提供 |
| 3 | 三套预设的 Token 具体数值 | ✅ **已解**：两份规格提供完整值（`aurora-glass` 6 色 / `midnight-glass` 5 色 / `editorial` 5 色，含基础色、tooltip、series 策略） |
| 4 | 自研三套预设的许可证（D-3） | ✅ **已解**：2026-12-04 用户确认可随包以 Apache-2.0 再分发 |
| 5 | 两类主题行为差异的表达（D-1） | ✅ **已定案**：`kind` 显式声明通道，不做自动推导，见 [[D3-theme-dual-channel]] |
| 6 | 内置 36+3 个主题的体积（D-4） | ✅ **已定案**：实测纯数据 55.9 KB / gzip 18.9 KB，静态内置不做按需加载；阈值见 [[A1-theme-token-contract]] C19 |
| 7 | 布局阶段与能力边界的分层（D-9） | ✅ **已定案**：主题契约（纯数据，可写进 YAML）+ 渲染上下文（`layoutMode` / `targetWidth`，宿主传入），见 [[D5-layout-layering]] |
| 8 | 主题引用语法（D-5）影响 M02 | ✅ **M01 范围已定案**：内置名语法 `[a-z][a-z0-9-]*`；路径引用与 `aliases` 留给 [[M02-custom-themes]] |
| 9 | `motion` Token 与 `backgroundColor: 'transparent'` 的生效规则 | 契约在 M01 携带；「interactive 可启用动效、冻结输出强制关闭并填 `exportBg`」由 [[M03-render-control]] 落地 |
| 10 | `renderEChartsBlock` 超 80 行 | ✅ **已解**：拆分为解析、尺寸、渲染、冻结四段，现 75 行 |
| 11 | 双份归一化逻辑漂移 | ✅ **已解**：抽出 `src/normalize-spec.ts` 的 `normalizeFenceSpecData`，两侧共用 |
| 12 | 官方主题 Token 提取可能失败（混合类型、显式 `null`） | 阶段 C 用全部 36 个主题实测；提取失败的槽位省略，不影响 `native` 段直通 |
| 13 | 非目标从 5 条扩到 9 条 | ✅ **已确认**（2026-12-04 用户确认全部 9 条）：新增 4 条为依赖容器尺寸的布局自适应、宽幅导出、卡片外壳、`renderMode: 'html'` / `westeros` |
| 14 | 解析、安全策略和语义验证的存量覆盖缺口 | ✅ **已解**：补齐边界、故障注入和通过路径的断言，按 [[AGENTS]] 验收 |
| 15 | `registry` 的继承防御分支 | ✅ **已解**：注入测试预设和 schema 错误，覆盖继承成环、基线缺失和根级 issue |
| 16 | `series-styler` 的变体缺省分支 | ✅ **已解**：补测空色板槽、非对象系列项和无阴影饼图 |
| 17 | 覆盖率工具依赖（[[D6-coverage-tool]]） | ✅ **已定案**：`@vitest/coverage-v8` 声明为 devDependency，`vitest.config.ts` 承载阈值 |

## 九、验收记录

2026-12-04 在独立目录以 pnpm 11.5.0 冻结安装。Node.js 26.13.1 通过 `pnpm run verify`，Node.js 22.23.5 复跑覆盖率通过。Vitest 共 12 个文件、288 个测试通过，实测如下。门禁以 [[AGENTS]] 为准。

| 指标 | 实测 |
| --- | ---: |
| 语句 | 1063 / 1063 |
| 分支 | 757 / 757 |
| 函数 | 186 / 186 |
| 行 | 1039 / 1039 |

- Linux x64 Playwright 镜像内完成 5 项 Chromium 验收，截图基准见 `tests/visual/snapshots/theme-gallery.png`。在临时样例中改动坐标范围后，像素检查失败并生成差异图。
- 缩减为一个测试文件后，逐文件覆盖率检查按预期拦截。
- `actionlint` 通过。发布演练验证标签、包版本或 `CHANGELOG` 版本段不一致时退出。对齐后仅提取本版正文，实际打包后在独立目录安装并检查三个公开入口。
- 2026-12-04 用户确认验收，包版本升至 `0.2.0`。发布正文见 [[CHANGELOG]] 的 `[0.2.0]` 版本段。GitHub 托管工作流的首次触发与分支必过规则待推送后核对。
