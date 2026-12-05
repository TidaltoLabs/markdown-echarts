---
title: 调研索引
type: index
status: active
updated: 2026-12-06
---

# 调研索引

本文件是调研报告的**唯一权威索引**。每轮调研独立成文，不修改历史报告的论证部分；推翻结论写进新报告的「对前序的修订」。

| 编号 | 文档 | 阶段 | 状态 | 一句话结论 |
| --- | --- | --- | --- | --- |
| 01 | [[01-theme-and-renderer]] | 主题管线立项 | completed | 官方主题是纯数据对象可安全内置；registerTheme 自 v6.0.0 起正式；输出格式官方仅 canvas/svg，SVG 支持 SSR；Token 管线更强但布局阶段依赖容器语义 |
| 02 | [[02-official-theme-fields]] | M01 设计定案 | completed | 官方 36 个主题全量 589 条路径零函数零危险 URL；42 个顶层键中 27 个不在 option 白名单，故只能直通 `init`；原生合并让 option 显式值优先；纯数据 55.9 KB / gzip 18.9 KB |
| 03 | [[03-theme-build-integration]] | M02 设计评审 | completed | 核对 CLI、Vite、webpack、`tsc` 和 MorphDoc 的构建次序，以及 Zod 默认值与继承的关系 |
| 04 | [[04-test-release-baselines]] | M01 验收 | completed | Vitest 逐文件门禁，固定 Linux Chromium 截图验收，标签触发的版本正文与打包产物校验 |
| 05 | [[05-render-output-preflight]] | M03 前置调研 | completed | 双平台 Chromium 实测宽幅 PNG，Node 22/26 验证无 DOM SSR 和静态 SVG 清洗 |
| 06 | [[06-non-cartesian-bounds]] | M04 维护迭代 | completed | 核对三类系列的原生边界，通过现有逻辑尺寸和字符宽度估算为外侧标签留白 |
