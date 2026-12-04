---
title: D7 · 真实浏览器与截图验收
type: decision
status: accepted
decision_id: D7
updated: 2026-12-04
related:
  - "[[M01-builtin-themes]]"
  - "[[ROADMAP]]"
  - "[[04-test-release-baselines]]"
---

# D7 · 真实浏览器与截图验收

## 一、背景

M01 现有 Vitest 测试能验证引擎参数和故障降级。官方主题合并、预设渐变及冻结后 SVG 的外观需要在实际浏览器中验收。项目要求新增依赖仅服务开发和测试。

## 二、选项

| 选项 | 能验证的行为 | 代价 |
|---|---|---|
| 继续扩充 Vitest 与现有 DOM 模拟测试 | 参数传递、渲染状态、错误路径 | 无法校验浏览器的 SVG 布局、字体与实际截图 |
| 通过浏览器命令行手写截图与比较脚本 | 实际渲染输出 | 需维护进程管理、等待策略、断言、差异输出和截图更新工具 |
| Playwright Test 加 Vite | 用真实浏览器断言公开入口和像素结果 | 增加浏览器下载、测试服务和基准图维护成本 |

## 三、决定

将 `@playwright/test` 与 `vite` 声明为开发依赖。用 Vite 从回环地址提供测试页面，由 Playwright 调用真实 Chromium，并通过发布构建的公开入口测试 ECharts SVG。统一在 Linux 基准环境生成与比较参考图。

## 四、理由

- Playwright 同时提供 DOM 断言、截图比较、截图差异及失败追踪，可将验收结果带进 CI。见 [截图比较](https://playwright.dev/docs/test-snapshots)。
- Vite 负责解析构建产物和同伴依赖的 ESM 包入口，并提供本地样式。Node 标准 HTTP 服务只负责传输文件，使用它需要自行维护浏览器模块依赖映射。见 [Vite 命令行](https://vite.dev/guide/cli)与 [Playwright 测试服务](https://playwright.dev/docs/test-webserver)。
- 统一 Chromium、操作系统和字体能降低与主题行为无关的视觉差异。见 [Playwright 容器环境](https://playwright.dev/docs/docker)。

## 五、放弃的代价

浏览器测试增加 CI 的时间与镜像开销。调整截图场景或升级 Chromium 时，维护者需要审阅截图差异。首批像素基准覆盖 Chromium，其他浏览器的像素差异没有对应参考图。

## 六、何时可能推翻

如果同一镜像、字体和视口连续三次出现可复现的无关截图差异，复查基准环境和截图粒度。如果宿主报告其他浏览器存在可复现差异，评估新增该浏览器的结构验收或单独的像素基准。

## 七、对文档的影响

[[ROADMAP]] 登记本决策。[[M01-builtin-themes]] 记录浏览器验证范围和验收结果，README 记录本地运行与基准图更新方式。
