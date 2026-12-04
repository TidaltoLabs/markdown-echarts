---
title: D6 · 覆盖率工具采用 @vitest/coverage-v8
type: decision
status: accepted
decision_id: D6
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[M01-builtin-themes]]"
---

# D6 · 覆盖率工具采用 @vitest/coverage-v8

## 一、背景

M01 开工时，[[AGENTS]] §五已设定覆盖率验收门禁，但 `package.json` 未声明覆盖率工具，仓库也没有 `vitest.config.ts`。M01 进入编码阶段后，门禁无法验证。现行阈值以 [[AGENTS]] 为准。

`@vitest/coverage-v8@4.1.12` 已随 `vitest@4.1.12` 安装在 `.pnpm` 目录（vitest 把它作为可选同伴依赖），但未在本包声明，直接使用会在 CI 的 `--frozen-lockfile` 下不可复现。

约束：AGENTS §二 要求新增第三方依赖前先写决策记录，且禁止引入运行时读文件系统或发网络请求的依赖。

## 二、选项

| 选项 | 优点 | 缺点 |
| --- | --- | --- |
| A. `@vitest/coverage-v8`（vitest 官方插件） | 与 vitest 同版本同步；v8 原生覆盖率无需插桩；仅 devDependency，不进运行时 | 绑定 vitest 版本；分支覆盖精度低于 istanbul |
| B. `c8` | 独立工具，v8 原生覆盖率 | 需要额外的脚本编排，与 vitest 的测试生命周期脱节 |
| C. `@vitest/coverage-istanbul` | 分支覆盖精度高 | 需要插桩，测试变慢；vitest 4 下维护度不如 v8 provider |

## 三、决定

采用 **A：`@vitest/coverage-v8`**，声明为 devDependency，并新增 `vitest.config.ts` 承载覆盖率配置与阈值。

## 四、理由

1. 它是 vitest 官方插件，与已声明的 `vitest ^4.1.10` 同源，不引入第二个测试工具链。
2. v8 provider 无需插桩，对 7,000+ 行生成数据与大量纯函数测试的运行时间影响最小。
3. 仅 devDependency，不进入发布产物，不触碰 AGENTS §二 的运行时依赖禁令。
4. 阈值直接写在 `vitest.config.ts`，门禁可由 `pnpm run test:coverage` 机械验证。

## 五、放弃的代价

| 放弃的 | 代价 |
| --- | --- |
| istanbul 的分支覆盖精度 | v8 的分支统计基于字节码，个别分支（如可选链短路）可能与源码直觉不一致；需要以实际报告为准 |
| 零新增依赖 | 声明了一个新的 devDependency；后续升级 vitest 时需同步升级它 |
| 覆盖率配置的单一来源 | 阈值在 `vitest.config.ts`，而门禁数字的权威在 AGENTS §五；配置只做机械校验，不复述数字 |

## 六、何时可能推翻

| 条件 | 推翻什么 |
| --- | --- |
| v8 provider 的分支统计被证明与门禁语义不符 | 换 `@vitest/coverage-istanbul` |
| vitest 更换或移除 v8 provider | 重新评估覆盖率工具 |
| 门禁改为只校验核心纯函数而非全局阈值 | 调整 `vitest.config.ts` 的 thresholds 与 include 范围 |

## 七、对文档的影响

| 文档 | 变更 |
| --- | --- |
| `package.json` | devDependencies 增加 `@vitest/coverage-v8`；scripts 增加 `test:coverage` 与 `extract:themes` |
| `vitest.config.ts` | 新增：coverage provider、include/exclude 与阈值 |
| [[M01-builtin-themes]] | §六 测试套件可机械验证；§九 验收记录填写实测覆盖率 |
