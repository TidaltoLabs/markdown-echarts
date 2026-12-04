---
title: M02 · 自定义主题
type: milestone
status: completed
milestone: M02
version_range: 0.3.z
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[M01-builtin-themes]]"
  - "[[D2-theme-two-tier]]"
  - "[[D8-theme-build-cli]]"
  - "[[03-theme-build-integration]]"
  - "[[A1-theme-token-contract]]"
---

# M02 · 自定义主题

## 一、目标

使用者按同一套 Theme Token 契约维护 JSON/YAML 主题文件。宿主启用一次构建步骤后，围栏可按名称、别名或项目相对路径引用主题，Node 解析端和浏览器渲染端共同消费生成的注册表。

可演示场景：将 `./themes/brand.yaml` 写进围栏，执行原有项目构建命令，浏览器呈现该主题。同一个主题通过名称和别名得到一致的渲染结果。

## 二、非目标（明确不做）

- ❌ 运行时加载主题文件 —— 突破「不碰文件系统与网络」边界；文件读取只允许发生在构建期
- ❌ 主题市场或在线主题库 —— 需要网络与许可证审核，超出定位
- ❌ 动效开关与 canvas / SSR 输出 —— 属于 [[M03-render-control]]，与主题正交
- ❌ 主题的图形化编辑器 —— 属于独立工具，不进本包
- ❌ 内置 Vite/webpack 专用插件与主题热更新 —— 首版交付独立构建入口，多个工具的监听和失效策略需要分别验证

## 三、前置调研

> 硬门禁：本节未填完，不得开始写代码，也不得标为「可开工」。

### 3.1 内部调研（每行必须有具体证据）

| 问题 | 结论（模块名 / 接口名 / 决策编号） |
|---|---|
| 复用哪些已有模块 | `src/parse-yaml.ts` 的受限 YAML 节点检查与 `parseEChartsFence`；`src/theme/schema.ts` 的 Zod Token 契约和 `PresetThemeSource`；`src/theme/registry.ts` 的 `resolvePresetSource` 和深合并；`src/theme/sanitize.ts` 的 `assertSafeNativeTheme`；`src/theme/preset.ts` 的 `applyThemePreset`。 |
| 哪些接口需改动 | 增加 Node 构建入口与 CLI。给 `ParseEChartsFenceOptions` 和 `RenderEChartsBlockOptions` 增加接收注册表的可选项，解析端通过现有 `MarkdownItEChartsOptions.parse` 传入。围栏源引用验证和 DOM 规范名验证分开，`NormalizedEChartsFenceSpec.theme` 继续为字符串。 |
| 与既有设计的冲突点 | C18 当前按规范名校验，路径和别名需要在围栏解析时归一；C22 的继承缺省会受 Zod 默认值影响；C23 与 D-10 保留语义名，项目注册表须拒绝覆盖；C11/C14 的原生直通要求自定义文件补齐安全校验；C21 的内置 CSS 权限需明确边界。A1 §十约束构建与运行时。 |
| 受哪些已落定决策约束 | [[D2-theme-two-tier]]、[[D3-theme-dual-channel]]、[[D4-token-schema-form]]、[[D8-theme-build-cli]]（D-6）。D-5、D-10 约束引用与兼容。AGENTS §一与 §十规定主题安全和运行时边界。 |

### 3.2 外部调研

[[03-theme-build-integration]] 已核对 CLI 发布、Node ESM、TypeScript、Vite、webpack 与 Zod 行为，并记录 MorphDoc 的消费端。D-6 已定案，见 [[D8-theme-build-cli]]。候选 `.mjs` 与 `.d.mts` 由最小验证核实。TypeScript 类型继续遵守 [[D4-token-schema-form]] 的单一 schema 来源。

### 3.3 能否开工（逐条勾选，不全通过则不得开工）

```
[x] 内部四问带具体证据
[x] 外部调研已落盘，D-6 已定案
[x] M01 已验收，产物兼容与接入顺序有验证方案
[x] 本阶段边界已确认，首版 preset 支持继承，附加 CSS 由内置预设使用
[x] 数据模型草案和待验证项已明确
```

用户已确认构建接入基线及本阶段边界。实现、本地验证和 GitHub CI 均已通过，用户已确认验收。

### 3.4 依赖

| 依赖的里程碑 / 前置条件 | 说明 |
|---|---|
| [[M01-builtin-themes]] | 已验收（0.2.0）。自定义层与内置层共用 Theme Token 契约。 |

### 3.5 执行顺序

| 步骤 | 交付 | 通过条件 |
| --- | --- | --- |
| A · 调研和设计落盘 | 03 调研、D-6 记录、A1 校准、本里程碑计划 | 可定位输入、输出、接口、风险和验证方式，由用户核对详细边界 |
| B · 最小验证 | 从 `aurora-glass` 继承的 `brand.yaml` 与一个生成注册表。 | Node、TypeScript NodeNext 和 Vite 均可消费同一文件。名称、别名、路径得到同一规范名和真实 SVG。 |
| C · 构建能力 | Node CLI、文件发现和校验、继承、别名、路径索引、诊断和产物。 | 独立安装可调 CLI。非法主题在构建期退出，同输入产物一致，失败保留上一份完整产物。 |
| D · 运行时接入与验收 | 两端消费注册表、开发指南、回归与宿主演练。 | 内置主题兼容、两端对同一主题一致、使用 CI 镜像重现真实 Chromium 与覆盖率门禁。 |

### 3.6 最小验证记录

2026-12-04 在隔离目录，以 M01 `0.2.0` 工作树副本验证一个继承 `aurora-glass` 的 `brand.yaml`。样例只验证一种 preset 局部覆写及两端接入，正式文件发现、错误诊断、路径安全、CLI 打包和宿主集成都由后续阶段交付。

| 检查 | 结果 |
| --- | --- |
| 生成与继承 | 两次生成的 `chart-themes.mjs` 哈希一致，大小 3,015 字节。子主题色板整段替换，未声明的 `bar.shadow` 继承为 `true`。 |
| Node ESM | Node.js 22.23.5、26.13.1 均通过。`brand`、`brand-alt`、`./themes/brand.yaml` 序列化为内容相同的 definition。内置 `dark` 可在省略注册表时解析。 |
| TypeScript NodeNext | TS 5.9 编译通过，详细解析记录表明 `.mjs` 导入匹配 `.d.mts`。故意将版本类型当作字符串的断言按预期被类型检查拒绝。 |
| Vite 与 Chromium | Vite 7.3.7（MorphDoc 当前版本）和 8.4.1 均通过生产打包。两种产物在真实 Chromium 中均通过验证，三种引用的 SVG 内容一致，且使用所声明的渐变色。 |
| M01 回归 | 隔离样例中的 12 个文件、288 项 Vitest 测试通过。M02 覆盖率验收随正式实现执行。 |

两次 Vite 构建均报告演示入口单块体积提醒，Vite 7 另报告 Zod 注解位置提醒。两种构建产物均通过浏览器验证。本轮未测量正式宿主的包体与渲染耗时。

## 四、交付物

- [x] JSON/YAML 主题文件按同一 Token 契约验证，preset 支持 `extends` 继承
- [x] Node CLI 生成只读类型的注册表模块，Markdown 解析端与浏览器端可导入同一产物
- [x] 规范名、显式别名与项目相对路径在围栏解析时归一，definition 的 `theme` 仍为规范名
- [x] 构建报告非法文件、无效继承、真实路径越界和名称冲突，附文件名及可定位的字段或继承链
- [x] 构建步骤示例、主题文件示例、受限文件路径及常见错误写入 [[USAGE]]

## 五、数据模型变更

无数据库。契约层变更：

- **主题源定义**承载现有 `kind` 与 Tokens，并增加用于构建的 `meta.aliases`，preset 继承规则见 A1 §十。
- **生成注册表**包含产物版本、规范名到完整定义的索引、别名与项目相对路径到规范名的索引。
- **围栏 / DOM**分别使用引用和规范名。示例见 A1 §十；任何项目主题的定义存放在注册表。

## 六、测试套件

### 6.1 单元测试（目标 = AGENTS.md 覆盖率设定）

| 测试点 | 说明 |
|---|---|
| 主题文件 schema 校验 | 合法与非法主题、缺失字段、类型错误 |
| 继承合并 | 无覆写不抹掉基线默认值，调色板整段替换，多层继承可复现 |
| 引用解析 | 内置名、项目相对路径、别名、碰撞和未知引用 |
| 文件与生成 | 相同输入输出一致，安全检查先于继承和序列化 |

### 6.2 集成测试

| 链路 | 说明 |
|---|---|
| 主题文件 → 校验 → 融合 → 渲染 | 自定义主题端到端生效 |
| 内置与自定义混用 | 同一文档中两种主题都可渲染，规范名、别名和路径的归一结果一致 |
| 注册表隔离 | 两个宿主的项目注册表互不污染，省略注册表仍可用内置主题 |

### 6.3 E2E

| 场景 | 说明 |
|---|---|
| 真实 Chromium | 从项目主题文件生成注册表，经公开入口完成 Markdown 到真实 ECharts SVG，检查主题外观和显式样式优先 |
| 干净安装与宿主构建 | 用实际压缩包调用 CLI，生成产物可被 Node、TypeScript NodeNext 和 Vite 消费，验证 MorphDoc 两端的最早构建步骤 |

### 6.4 故障注入

| 故障 | 期望行为 |
|---|---|
| 非法主题文件 | 构建期报错并指出字段路径 |
| 循环引用 | 构建期报错 |
| 路径穿越（`../`） | 构建期拒绝 |
| 符号链接越出主题目录，或主题包含禁止数据 | 构建期拒绝 |
| 写入失败 | 错误退出，保护已有完整注册表 |
| 动态文档引用未注册主题 | 解析期报告 `UNKNOWN_THEME`，同文档其他图表继续渲染 |

## 七、验收门禁

```
—— 文档阶段（尚无代码）——
[x] 九段结构完整
[x] 内部调研四问带具体证据
[x] 外部调研已落盘
[x] 交付物每条可验证
[x] 数据模型草案已明确，产物形式由最小验证确认
[x] 覆盖率门禁 N/A

—— 编码阶段（已有代码交付）——
[x] 前置调研完成且落盘
[x] 可执行源码逐文件通过四项覆盖率门禁（以 AGENTS.md §五 为准）
[x] 测试四层齐备：单元 / 集成 / E2E / 故障注入
[x] Playwright 真实浏览器与截图验收通过
[x] 无新增未记录的技术债
[x] ROADMAP 与 CHANGELOG 已同步
[x] 版本已更新为 0.3.0
[x] 用户已确认验收
```

## 八、风险与未决

| # | 问题 | 处理方式 |
|---|---|---|
| 1 | 编译时融合的实现形态（D-6） | ✅ 已定，见 [[D8-theme-build-cli]] |
| 2 | 主题引用语法（D-5）需与 M01 兼容 | 围栏接受新增引用，浏览器 definition 仍要求规范名，见 C29–C31 |
| 3 | Node 构建入口的类型与打包 | 按 AGENTS §二 在 [[D8-theme-build-cli]] 记录 `@types/node` 开发依赖。独立安装验证了 CLI、构建 API 和声明产物。 |
| 4 | MorphDoc 的生成时序与两端共享 | 在隔离副本中验证 CLI 先于三个宿主模块的 TypeScript 构建。实际 Node 应用服务与浏览器连续预览共享生成模块。 |
| 5 | JSON Schema 与 TypeScript 类型漂移 | ✅ **已解**：[[D4-token-schema-form]] 定案为 zod schema 单一来源 + `z.infer` 推导类型，不维护第二套类型 |
| 6 | `aliases` 与 M01 语义名冲突 | 规格中 `aurora-glass` 声明了 `default` / `light` / `document` 别名；M01 已决定忽略别名、语义名保持现有语义（C23）。本里程碑引入别名机制时，构建期必须拒绝覆盖三个语义名，否则会改变 0.1.0 行为 |
| 7 | 运行时注册会打开注入面 | 规格的 `ChartThemeRegistry.register()` / `useStage()` 是运行时接口；本里程碑只提供编译期等价物（生成注册表模块），运行时仍不开放 |
| 8 | 原生主题直通与附加 CSS 准入 | 项目文件禁用 `formatter`、`extraCssText` 与 HTML tooltip，继承会剥离内置预设的附加 CSS。安全回归与原生主题真实渲染已通过。 |

## 九、验收记录

2026-12-04 用户确认验收，结果如下。

| 检查 | 验证结果 |
| --- | --- |
| 前置调研 | 内部四问与 [[03-theme-build-integration]] 已落盘，[[D8-theme-build-cli]] 定案。 |
| 类型、测试与覆盖率 | macOS 的 Node.js 22.23.5、26.13.1，以及 CI 同款 Linux x64 Playwright 镜像上的 Node.js 26.13.1 均通过 `pnpm run verify`。15 个文件、343 项测试通过。语句 1225/1225、分支 863/863、函数 224/224、行 1193/1193，逐文件门禁通过。 |
| 冻结安装与正式打包 | 独立目录通过 `pnpm install --frozen-lockfile`。实际 npm 压缩包安装到临时项目，验证 Markdown 入口、浏览器入口、样式、Node 构建 API、安装后的 CLI 及 `.mjs`、`.d.mts` 产物。 |
| Linux 真实 Chromium | `pnpm run test:visual` 通过 7 项，含既有参考截图。M02 验证名称、别名和路径生成同一份带品牌渐变的 SVG，以及原生主题实际应用配色。macOS 通过 6 项，Linux 专用截图按配置跳过。 |
| GitHub CI | 验收提交 `ebb34a1` 的分支推送和 PR 各通过 7 个任务，覆盖 Linux、macOS、Windows、类型检查、构建、覆盖率和 Chromium 截图。[分支推送 CI](https://github.com/TidaltoLabs/markdown-echarts/actions/runs/47298826989) · [PR CI](https://github.com/TidaltoLabs/markdown-echarts/actions/runs/47298870717) |
| MorphDoc 宿主演练 | 隔离复制 renderer、application 和 preview-engine，CLI 先生成注册表，三个包再通过 TypeScript NodeNext 构建。实际应用服务保留四个图表占位且无告警，生产预览由 Vite 7.3.7 打包。真实 Chromium 的连续预览渲染四幅 SVG，三种品牌引用的 SVG 去除引擎生成的标识前缀后相同，内置深色图表也可渲染。 |
| 故障注入与回归 | 覆盖非法主题、循环继承、路径越界、符号链接、写入失败保护、注册表隔离以及未知主题的局部错误。 |

Vite 宿主演练报告了第三方代码注解位置和分块体积提醒，本次验收只核对构建与渲染。MorphDoc 接入改动留在隔离副本。

验收版本为 `0.3.0`，变更正文见 [[CHANGELOG]]。版本提交通过 CI 后打本地标签 `v0.3.0`。Release 在 [[M03-render-control]] 完成后统一执行。
