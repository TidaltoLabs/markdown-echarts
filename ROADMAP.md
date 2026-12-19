---
title: markdown-echarts 路线图
type: roadmap
status: active
updated: 2026-12-06
related:
  - "[[AGENTS]]"
  - "[[CHANGELOG]]"
---

# ROADMAP

> 本文件是**里程碑与版本号的唯一权威**。版本号规范见 [[AGENTS]] §三。
> 规则：`y` 对应里程碑编号，`z` 是里程碑内小迭代。里程碑验收通过 → 打 `x.y.0`。

---

## 一、版本 × 里程碑映射

| 里程碑 | 版本区间 | 名称 | 状态 | 前置调研 |
|---|---|---|---|---|
| — | `0.1.0` | 初始版本（里程碑体系建立前） | ✅ 已发布 | — |
| **M01** | `0.2.z` | 内置主题 | ✅ 已验收（`0.2.0`） | 前置调研与本地验收完成，见 [[M01-builtin-themes]] |
| **M02** | `0.3.z` | 自定义主题 | ✅ 已验收（`0.3.0`） | 分支推送和 PR 的 GitHub CI 均通过。独立安装和 MorphDoc 宿主演练见 [[M02-custom-themes]] §九 |
| **M03** | `0.4.z` | 渲染控制 | ✅ 已验收（`0.4.0`） | 分支推送和 PR 的 GitHub CI 均通过。Chromium、独立安装与 MorphDoc 记录见 [[M03-render-control]] §九 |
| **M04** | `0.5.z` | 严格派生统计契约 | ✅ `0.5.0` 已验收，`0.5.1` 已发布，`0.5.2` 系列边界维护 | 见 [[M04-strict-theme-stats]] |
| — | `1.0.0` | 首个可用版 | ⏳ | — |

状态图例：⏳ 待开工 / 🔄 进行中 / ✅ 已验收 / ⛔ 阻塞

---

## 二、里程碑一览

| # | 文档 | 一句话目标 | 验收核心 |
|---|---|---|---|
| M01 | [[M01-builtin-themes]] | 围栏里写 `theme: aurora-glass` / `midnight-glass` / `editorial` 或官方主题名就能得到带主题的图表，无需宿主配置 | 内置主题经 Token 契约生效；native 与 preset 两类通道行为可区分；可插拔阶段管线与 `stats` 预分析可用；未知主题名报错 |
| M02 | [[M02-custom-themes]] | 宿主完成一次构建接入后，围栏可以名称、别名和项目相对路径引用自定义主题 | 两端共享同一生成注册表，非法主题和名称冲突在构建期报告，definition 保留规范名 |
| M03 | [[M03-render-control]] | 宿主选择静态 SVG、宽幅 PNG 或网页交互，按需启用尺寸自适应 | MorphDoc 通过渲染管线选矢量图或位图，网页可按主题开启动效并自适应布局 |
| M04 | [[M04-strict-theme-stats]] | 宿主以完整派生统计消费图表布局与主题管线 | 缺字段有明确错误，MorphDoc `0.7.0` 及其他下游升级到正式包 |

可并行批次：M02 与 M03 都依赖 M01，彼此无依赖，可并行。

### M03 维护迭代

| 版本 | 文档 | 状态 | 依赖与验收 |
|---|---|---|---|
| `0.4.1` | [[M03-chart-layout-041]] | ✅ 已验收 | P0、P1 和 P2 已交付。版本记录和本地 npm 压缩包已归档，独立安装及公开入口验证通过。 |
| `0.4.2` | [[M03-public-layout-042]] | ✅ 已验收 | 公共布局 API 与展开态增强通过包级测试、Chromium 及独立安装验证，供 MorphDoc `0.6.11`、分页适配器及大数据前端消费。 |

---

## 三、已完成阶段（调研，非里程碑）

调研阶段的产出不占版本号，记录在 `docs/research/`。

| 阶段 | 产出 | 结论摘要 |
|---|---|---|
| R1 | [[01-theme-and-renderer]] | 官方主题是纯数据对象可安全内置；`registerTheme` 自 v6.0.0 起正式；输出格式官方仅 canvas/svg，SVG 支持 SSR；Token 管线更强但布局阶段依赖容器语义 |
| R2 | [[02-official-theme-fields]] | 官方 36 个主题全量零函数零危险 URL；42 个顶层键中 27 个不在 option 白名单，故只能直通 `init`；原生合并让 option 显式值优先；纯数据 55.9 KB / gzip 18.9 KB |
| R3 | [[03-theme-build-integration]] | CLI、构建脚本和 bundler 插件有独立接入能力；MorphDoc 两端需要共享生成产物；Zod 的缺省行为要求先合并继承 |

---

## 四、决策索引

已落定决策的完整记录见 `docs/decisions/`。这里只留索引。

| # | 决策 | 状态 |
|---|---|---|
| D1 | 主题管线采用 Token + Option 变换 | ✅ 见 [[D1-token-option-pipeline]]（部分修订见 D3） |
| D2 | 主题分两层分发（内置 + 自定义编译时融合） | ✅ 见 [[D2-theme-two-tier]] |
| D3 | 主题契约采用双通道（native 直通 + preset 变换） | ✅ 见 [[D3-theme-dual-channel]] |
| D4 | Theme Token 校验形态（zod 单一来源） | ✅ 见 [[D4-token-schema-form]] |
| D5 | 布局分层：契约承载纯样式，容器语义由宿主传入 | ✅ 见 [[D5-layout-layering]] |
| D6 | 覆盖率工具采用 `@vitest/coverage-v8` | ✅ 见 [[D6-coverage-tool]] |
| D7 | 真实 Chromium 截图验收采用 Playwright Test 与 Vite | ✅ 见 [[D7-browser-acceptance]] |
| D8 | 自定义主题由 Node CLI 在宿主构建前生成注册表 | ✅ 见 [[D8-theme-build-cli]] |
| D9 | 按输出模式处理动效与底色，宿主控制自适应布局 | ✅ 见 [[D9-render-mode-policy]] |
| D10 | 宿主选择浏览器 SVG、静态 PNG 与交互 | ✅ 见 [[D10-static-render-outputs]] |
| D-1 | 统一契约如何表达两类主题的行为差异 | ✅ 已定案 → [[D3-theme-dual-channel]]（`kind` 显式声明，不做自动推导） |
| D-2 | Theme Token 校验形态（TS 类型 / JSON Schema / 两者） | ✅ 已定案 → [[D4-token-schema-form]]（zod schema 单一来源，`z.infer` 推导类型） |
| D-3 | 自研三套预设的许可证 | ✅ 已确认（2026-12-04 用户确认可随包以 Apache-2.0 再分发） |
| D-4 | 内置主题的体积与按需加载 | ✅ 已定案：静态内置不做按需加载（实测纯数据 55.9 KB / gzip 18.9 KB）；阈值见 [[A1-theme-token-contract]] C19 |
| D-5 | 主题引用语法 | ✅ 名称与别名采用 `[a-z][a-z0-9-]*`，M02 支持以 `./` 开头的项目相对路径，见 [[A1-theme-token-contract]] §十 |
| D-6 | 编译时融合的实现形态（CLI / bundler 插件 / 构建脚本） | ✅ 已定案见 [[D8-theme-build-cli]] |
| D-7 | 动效开关语义 | ✅ 已定案 → [[D9-render-mode-policy]] |
| D-8 | 宿主渲染选项选择浏览器输出格式 | ✅ 已定案 → [[D10-static-render-outputs]] |
| D-9 | 布局阶段与能力边界的分层 | ✅ 已定案 → [[D5-layout-layering]]（契约承载纯样式；`layoutMode` / `targetWidth` 由宿主传入） |
| D-10 | `theme` 语义名到主题的映射 | ✅ 已定案（2026-12-04 用户决策）：保持现有语义，忽略规格映射；`document` / `light` 仍为 ECharts 默认亮色，`dark` 仍为核心内置 tokens 版；`default` 不作为围栏语义名 |

> **记录策略**：有取舍代价的重大决策独立成文；其余以本表索引为准。
> **编号约定**：表格条目用 `D-<N>`（短决策），独立文件用 `D<N>`。

---

## 五、修订记录

| 日期 | 变更 | 版本 |
|---|---|---|
| 2026-12-04 | 建立初始路线图；`0.1.0` 记为里程碑体系建立前的初始版本 | — |
| 2026-12-04 | M01 开工门禁解除并完成设计定案：新增 [[02-official-theme-fields]]、[[D3-theme-dual-channel]]、[[D4-token-schema-form]]、[[A1-theme-token-contract]]；D-1 / D-2 / D-3 / D-4 / D-5 定案 | — |
| 2026-12-04 | 吸收用户提供的两份规格（《Agent ECharts 主题体系与渲染管线规格》与《ECharts 插件通用主题定义模板》）：新增 [[D5-layout-layering]]，D-9 定案；M01 范围扩大（可插拔阶段框架、`stats` 预分析、layout 纯样式、`extends` 继承、三套预设完整 Token）；M03 范围明确（布局渲染选项、动效与底色按输出模式、宽幅导出）；M02 新增 `aliases` 与编译期注册表；新增 D-10 待定项 | — |
| 2026-12-04 | M01 编码完成待验收：契约层、36 个官方主题数据、三套预设、主题注册表、preset 变换管线（Stage 100/200/300/400a/900）、`parse-yaml` / `render-chart` 接入与 `renderEChartsBlock` 拆分；新增 [[D6-coverage-tool]] 与覆盖率配置；D-10 定案（保持现有语义）；CHANGELOG 已写入 `[Unreleased]`，版本号待验收后改为 `0.2.0` | — |
| 2026-12-04 | M01 补齐覆盖率并通过真实浏览器验收；分支与 PR 接入 CI，标签接入 Release 的版本正文和打包校验。实测记录见 [[M01-builtin-themes]] §九 | — |
| 2026-12-04 | 用户确认 M01 验收，包版本升级并归档本次发布正文。见 [[M01-builtin-themes]]、[[CHANGELOG]] | `0.2.0` |
| 2026-12-04 | 确认 M02 的 CLI 构建接入基线，两端共享生成注册表。落盘 [[03-theme-build-integration]]、[[D8-theme-build-cli]]，新增 [[A1-theme-token-contract]] v1.3 草案和 [[M02-custom-themes]] 验证计划 | — |
| 2026-12-04 | M02 完成最小验证，Node、TypeScript NodeNext 和 Vite 7/8 共享注册表，三种引用的实际 SVG 一致。见 [[M02-custom-themes]] §3.6 | — |
| 2026-12-04 | M02 实现完成，独立 npm 安装与实际 MorphDoc 服务、连续预览通过验证。覆盖率与 Chromium 验收记录见 [[M02-custom-themes]] §九 | — |
| 2026-12-04 | M02 的分支和 PR 均通过 GitHub CI，用户确认验收。包版本和变更正文已归档，Release 在 M03 完成后统一执行。见 [[M02-custom-themes]]、[[CHANGELOG]] | `0.3.0` |
| 2026-12-04 | M03 完成 Canvas 与 SSR 的前置实测，补充 [[05-render-output-preflight]] 和 D-7、D-8 草案，等待用户确认接口 | — |
| 2026-12-04 | M03 范围确定为浏览器的静态 SVG、宽幅 PNG 和交互渲染。Node SVG SSR 延后，调研记录保留 | — |
| 2026-12-04 | 用户确认以静态 SVG 为默认输出，宿主可选择静态 PNG 或交互 SVG、Canvas。M03 进入实现 | — |
| 2026-12-04 | M03 的分支和 PR 均通过 GitHub CI，用户确认验收。包版本和变更正文已归档，M01 至 M03 纳入同一次发布。见 [[M03-render-control]]、[[CHANGELOG]] | `0.4.0` |
| 2026-12-05 | 建立 M03 图表主题与布局维护迭代，纳入 P0 至 P2，记录开工条件、阶段顺序与回归门禁。见 [[M03-chart-layout-041]] | `0.4.1`（计划） |
| 2026-12-05 | 用户确认 M03 维护迭代验收，同步正式版本段并归档 npm 压缩包。pnpm 与 npm 独立安装、TypeScript 和 Chromium 冒烟验证均通过。见 [[M03-chart-layout-041]]、[[CHANGELOG]] | `0.4.1` |
| 2026-12-05 | 用户确认公共布局 API 与展开态增强验收，同步正式版本段。包级门禁、Linux Chromium 截图回归和独立 npm 安装验证通过。见 [[M03-public-layout-042]]、[[CHANGELOG]] | `0.4.2` |
| 2026-12-05 | 用户确认严格派生统计包级验收，归档四项必填只读字段、运行期拒绝与迁移方式。分页适配器、大数据前端及 MorphDoc `0.7.0` 另按宿主门禁接入。见 [[M04-strict-theme-stats]]、[[CHANGELOG]] | `0.5.0` |
| 2026-12-06 | M04 维护迭代为可见标题与图例保护网格边距，支持逻辑高度和有单位的边距。MorphDoc 对应补丁版本为 `0.7.1`。见 [[M04-strict-theme-stats]] §十、[[CHANGELOG]] | `0.5.1` |
| 2026-12-06 | M04 修复桑基图、矩形树图和漏斗图的组件边界，验证卡片、展开态及静态导出。图表库独立发布。见 [[M04-strict-theme-stats]] §十一、[[CHANGELOG]] | `0.5.2` |
| 2026-12-17 ~ 12-19 | 纳入 `markdown-kit` 全 14 仓严格锁步发布（`v0.6.0`–`v0.8.1`）：新增 `./studio` 与 `./register-all` 子路径、`./themes/*` 按需官方主题、`./browser` 零顶层副作用自动 `ensureSeriesRegistered`，当前基线 `0.8.1` 已正式封板。见 [[CHANGELOG]] | `0.6.0`–`0.8.1` |
