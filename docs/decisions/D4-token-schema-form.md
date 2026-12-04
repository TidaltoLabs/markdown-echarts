---
title: D4 · Theme Token 校验形态
type: decision
status: accepted
decision_id: D4
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[D3-theme-dual-channel]]"
  - "[[A1-theme-token-contract]]"
  - "[[01-theme-and-renderer]]"
---

# D4 · Theme Token 校验形态

## 一、背景

[[01-theme-and-renderer]] 待确认 5：Theme Token 的校验形态是 TypeScript 类型、JSON Schema，还是两者并存；若并存如何保证不漂移。

约束：

- 本包已有运行时依赖 `zod`，`src/protocol.ts` 用它定义围栏协议（`echartsFenceSpecSchema`），`src/security-policy.ts` 做 option 安全校验。AGENTS §二 要求新增第三方依赖必须先写决策记录。
- [[D2-theme-two-tier]] 的自定义层由使用者按同一契约写主题文件（[[M02-custom-themes]]），文件内容在编译时融合 —— 校验必须能在**运行时**执行，不能只靠编译期类型。
- 内置主题数据是构建期产物（官方 36 个主题的纯数据对象），TypeScript 类型无法防止数据本身写错。
- [[02-official-theme-fields]] 实测官方主题存在混合类型叶子（`axisLabel.color` 在 6 个主题中为 string，其中 1 个显式为 `null`；`gauge.splitLine.length` 为 string 与 number 混合），契约必须能表达「可空」与「有限联合」，而不是单一类型。

## 二、选项

| 选项 | 优点 | 缺点 |
| --- | --- | --- |
| A. 仅 TypeScript 类型 | 零运行时开销；类型即文档 | 无法校验使用者的主题文件与内置主题数据；类型与数据可能不一致 |
| B. 仅 JSON Schema | 语言无关；非 TS 工具链可用；编辑器提示好 | 与现有 zod 体系割裂；TS 类型需手写同步，必然漂移；需要新增校验库依赖（违反 AGENTS §二 需先写决策记录） |
| C. zod schema 为单一来源，TS 类型由 `z.infer` 推导 | 运行时校验与编译期类型同源不漂移；复用现有依赖；能表达可空与联合类型 | 非 TS 使用者拿不到类型；不提供独立 JSON Schema 供编辑器提示；zod 有运行时开销 |

## 三、决定

采用 **C：zod schema 为单一来源**，TypeScript 类型一律由 `z.infer` 推导，不手写第二套类型，不引入 JSON Schema。

## 四、理由

1. **不漂移**：类型与校验同源，是三者中唯一结构上不可能漂移的方案。
2. **零新增依赖**：复用已有 `zod`，不需要为校验再引一个库。
3. **覆盖两类输入**：内置主题数据在构建期校验、自定义主题文件在编译时融合时校验，都需要运行时能力。
4. **能表达实测到的形态**：可空、有限联合、数组元素类型都能直接声明。
5. **与现有代码一致**：`echartsFenceSpecSchema` 已是这个形态，新增契约不需要引入第二种风格。

## 五、放弃的代价

| 放弃的 | 代价 |
| --- | --- |
| 独立 JSON Schema | 非 TS 工具链与纯 JSON 编辑器拿不到字段提示；M02 的主题文件作者只能靠文档 |
| 零运行时开销 | 每个主题在渲染前需过一次 schema；内置主题可通过「构建期校验 + 运行时信任」规避，但自定义主题必须运行时校验 |
| 类型直接书写的可读性 | zod 推导出的类型在 IDE 里不如手写接口直观；需要靠 schema 内的中文注释补足 |

## 六、何时可能推翻

| 条件 | 推翻什么 |
| --- | --- |
| 使用者大量使用非 TS 工具链并要求编辑器提示 | 从 zod schema 生成 JSON Schema（需新增依赖，写决策记录） |
| schema 校验在渲染路径上测出可感知开销 | 内置主题改为构建期校验 + 运行时跳过；自定义主题仍运行时校验 |
| zod 出现不兼容升级且迁移成本高于收益 | 评估手写轻量校验 + TS 类型双份（需接受漂移风险并加一致性测试） |

## 七、对文档的影响

| 文档 | 变更 |
| --- | --- |
| [[A1-theme-token-contract]] | 契约以 zod schema 表达，类型标注为 `z.infer` 推导 |
| [[M01-builtin-themes]] | §六 测试套件的「Theme Token schema 校验」按 zod 行为编写 |
| [[ROADMAP]] | 决策索引：D-2 标为已定案并双链到本文件 |
