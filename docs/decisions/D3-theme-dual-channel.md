---
title: D3 · 主题契约采用双通道
type: decision
status: accepted
decision_id: D3
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[D1-token-option-pipeline]]"
  - "[[D2-theme-two-tier]]"
  - "[[01-theme-and-renderer]]"
  - "[[02-official-theme-fields]]"
  - "[[A1-theme-token-contract]]"
---

# D3 · 主题契约采用双通道

## 一、背景

[[D1-token-option-pipeline]] 决定主题管线采用 Token + Option 变换，并要求「官方主题与自研预设统一到同一套 Token 契约」。[[D2-theme-two-tier]] 据此决定两层分发（内置层含官方 36 个主题与自研三套预设，自定义层由使用者按同一契约写文件、编译时融合）。

[[02-official-theme-fields]] 对官方 36 个主题做了全量字段取证，结论与 D1 的「统一」表述冲突：

- 官方主题覆盖 **42 个顶层键，其中 27 个不在本包 option 白名单内**（白名单实际 29 键，`src/security-policy.ts:44`）。若把官方主题转为 option 注入，白名单必须扩到 42 键以上，不受信任 Markdown 将被允许声明 `graph` / `gauge` / `timeline` / `map` / `geo` / `brush` / `loading` 等本包刻意不支持的组件。
- **35/36 个主题含系列级键**（`graph` 35、`gauge` 34、`candlestick` 28、`line` 11、`chord` 11）。转为 option 注入需要改写 `option.series[]` 每一项，与「不可变合并」「尊重显式样式」的实现复杂度叠加。
- 官方主题有 **326 条只出现在单个主题的字段路径**，语义 Token 无法覆盖；转 Token 必然丢失细节或需要另一套残差机制。
- ECharts 6 的原生主题合并已满足本包公理：三处合并（`Global.js:691`、`Component.js:66`、`Series.js:126`）都调用 `zrUtil.merge(option, theme)`，而 zrender `merge` 在 `overwrite` 未传时只写入 target 中不存在的键；`_updateTheme` 先 `clone(theme)`，不修改传入对象。
- 组件级主题键由 ECharts 按 `mainType` / `subType` 合并，**不是 option 顶层键**，因此走 `init(dom, themeObject)` 时本包白名单不会也不应校验它们。
- 官方主题全量 **0 个渐变对象、0 个 `formatter`**，原生主题确实做不到自研预设要的渐变、发光、圆角与安全 tooltip —— D1 对原生主题能力不足的判断成立。

约束：AGENTS §一 公理 1（安全优先）、公理 2（契约是唯一入口）、公理 4（不可变合并）；§十「不暴露 ECharts 渲染器内部细节」。

## 二、选项

| 选项 | 优点 | 缺点 |
| --- | --- | --- |
| A. 单一 Token 管线（官方主题构建期转 Token，注入 option） | 一条运行时路径；契约最纯粹 | 白名单 29 → 42+ 键，扩大不受信任 Markdown 的攻击面；需实现系列级注入；326 条长尾路径丢失或需残差机制；与公理 1 冲突 |
| B. 双通道（`kind: "native"` 直通 `init(themeObject)`；`kind: "preset"` 走 Token → Option 变换） | 官方主题零白名单成本、零字段丢失、零合并逻辑；预设保留渐变/发光/圆角/安全 tooltip；契约结构统一，差异显式声明 | 两条运行时路径，测试与维护面翻倍；native 主题的语义 Token 只是提取出的子集 |
| C. 纯原生（放弃 Token 管线，全部走主题对象） | 实现量最小；与 ECharts 生态完全兼容 | 放弃渐变、发光、圆角与安全 tooltip 规则；D1 被整体推翻；自研预设退化为「又一套官方风格主题」 |

## 三、决定

采用 **B：双通道**。同一套契约结构承载两类主题，行为差异由 `kind` 字段**显式声明**，不做自动推导：

- `kind: "native"` —— 主题对象直通 `engine.init(host, themeObject)`，由 ECharts 内部按 option 优先语义合并；不调用 `registerTheme`，不污染全局 `themeStorage`。官方 36 个主题走此通道。
- `kind: "preset"` —— 语义 Token 经变换管线（Stage 1–3）注入 option，只注入白名单内的键。自研三套预设走此通道。
- 两类主题都必须提供 `tokens`（语义外观槽）；`native` 段仅 `kind: "native"` 可有，`enhancements` 仅 `kind: "preset"` 生效。

规格见 [[A1-theme-token-contract]]。

## 四、理由

1. **安全**：官方主题走 native 通道不需要扩大白名单，不受信任 Markdown 的能力边界不变（公理 1）。
2. **保真**：326 条长尾路径与 42 个顶层键全部保留，不因语义化而丢失。
3. **零合并逻辑**：option 优先、不修改传入对象已由 ECharts + zrender 实现，本包不必重复实现（公理 4）。
4. **能力不打折**：自研预设仍能实现原生主题做不到的渐变、发光、圆角与安全 tooltip 规则。
5. **差异显式声明**：D-1 的两种候选里，「按 Token 完整度自动推导」会产生隐式行为（写了 `palette.start/end` 就意外启用渐变），显式 `kind` 让行为可预测、可校验、可测试。
6. **有官方先例**：ECharts 6 自身就是 Token → 主题对象（`lib/visual/tokens.js` → `lib/theme/dark.js`），双通道不是自创形态。

## 五、放弃的代价

| 放弃的 | 代价 |
| --- | --- |
| 单一运行时路径 | 两条路径都要测试：native 走 `init` 参数、preset 走 `setOption` 前的 option 变换；E2E 需覆盖两类主题 × 三种输出模式 |
| 「统一契约」的纯粹性 | native 主题的 `tokens` 是构建期提取的语义子集，不覆盖全部 589 条路径；使用者要表达长尾字段必须写 `native` 段 |
| 白名单协调的彻底解决 | D1 代价 3 未消除，只是范围缩小：管线注入的键（`color` / `backgroundColor` / `textStyle` / `title` / `legend` / `tooltip` / `series`）恰好都在白名单内，但需在实现中加断言防止未来注入白名单外的键 |
| 单一安全校验 | 需要两套：native 对象校验（禁函数、禁危险 URL 与外部资源，但不做顶层键白名单）+ tokens schema 校验 |
| D1 表述的稳定性 | D1 的「官方主题与自研预设统一到同一套 Token 契约」被本决策修订；D1 保留 `accepted` 并加修订指针（Token + Option 变换管线本身仍有效） |

## 六、何时可能推翻

| 条件 | 推翻什么 |
| --- | --- |
| ECharts 原生主题开始支持渐变、发光与 tooltip 安全规则 | 收缩为纯原生（选项 C），preset 退化为 native |
| preset 变换管线在真实图表上误判率过高 | 收缩 preset 的 Stage 2 增强，保留 Stage 1 与 Stage 3 |
| 白名单扩张被证明可接受，且语义校验能覆盖 42 个顶层键 | 重新评估单一 Token 管线（选项 A） |
| 使用者反馈「只想换配色、不想要视觉增强」成为主流 | 降低 preset 权重，为 native 增加「语义 Token 注入」的可选开关 |

## 七、对文档的影响

| 文档 | 变更 |
| --- | --- |
| [[D1-token-option-pipeline]] | 顶部加修订指针：「官方主题统一到同一套 Token 契约」被本决策修订为双通道；Token + Option 变换管线本身仍有效。status 保持 `accepted` |
| [[M01-builtin-themes]] | §四 交付物改为双通道表述；§五 数据模型改为 `kind` + `tokens` + `native` + `enhancements`；§六 测试套件区分两条通道；§八 风险更新 |
| [[A1-theme-token-contract]] | 契约规格、约束编号与关键流程落在这里 |
| [[ROADMAP]] | 决策索引：D-1 标为已定案并双链到本文件；D1 行加「部分修订见 D3」 |
| [[CHANGELOG]] | M01 发版时记一条「新增」，引用 D3 |
