---
title: M01 · 测试与发布基线
type: research-report
status: completed
updated: 2026-12-04
related:
  - "[[M01-builtin-themes]]"
  - "[[D7-browser-acceptance]]"
---

# 04 · 测试与发布基线

> 2026-12-04 核对工具官方文档，用冻结安装、真实 Chromium 和本地打包演练验证方案。

## 零、结论

| 结论 | 证据 |
| --- | --- |
| [官方] Vitest 能对各文件分别执行四项门禁。 | [Vitest 覆盖率配置](https://vitest.dev/config/coverage#coveragethresholdsperfile)写明 “every file against these per-file minimums”。 |
| [官方] GitHub Actions 可分别监听分支推送、标签推送与 PR，并支持在容器中执行浏览器测试。 | [工作流语法](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onpushbranchestagsbranches-ignoretags-ignore)列出 `on.push.<branches\|tags\|branches-ignore\|tags-ignore>`。[容器说明](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/run-jobs-in-a-container)写明 “Use a container to run the steps in a job.” |
| [官方] Playwright 支持截图比较，生成与比较截图应使用相同环境。 | [截图比较](https://playwright.dev/docs/test-snapshots)写明 “run tests in the same environment where the baseline screenshots were generated”。 |
| [官方] pnpm 能生成用于独立安装验证的 npm 压缩包。 | [pnpm pack](https://pnpm.io/cli/pack)写明 “Create a tarball from a package.” |

## 一、覆盖率与可视验证

- [推断] 将逐文件门禁设在同一份 Vitest 配置，可让本地、CI 和 Release 的覆盖率判据一致。生成主题数据由锁定版本重复生成并比对，再逐个校验契约与安全性。
- [推断] 用固定 Linux x64 镜像、Chromium、字体和视口验收像素变化，另用 SVG 结构断言验证样式属性、显式值优先和输出模式。重复运行及故意改变坐标范围的验证对应 [[M01-builtin-themes]] §九。

## 二、发布产物

- [推断] 标签、包版本与首个正式 `CHANGELOG` 版本段表达同一个版本。工作流从该段提取发布正文，并通过临时消费项目安装 `pnpm pack` 产物，验证主入口、浏览器入口与样式文件。

## 三、对前序的修订

[[M01-builtin-themes]] 原覆盖率缺口与假引擎验证范围已重新检验。验收门禁以 [[AGENTS]] 为准，假引擎继续用于故障注入，真实渲染由 Chromium 验收。主题契约和分发决策沿用 [[D3-theme-dual-channel]]。

## 四、待确认

- [待确认] 远端工作流首次触发与 `main` 必过检查的展示。推送后从 GitHub Actions 核对分支、PR 和正式标签的运行记录，并在仓库规则中登记 `Coverage` 与 `Visual regression / Chromium`。
