---
title: M03 · 公共布局 API 与展开态（0.4.2）
type: milestone
status: completed
milestone: M03
version_range: 0.4.z
target_version: 0.4.2
updated: 2026-12-05
related:
  - "[[ROADMAP]]"
  - "[[M03-chart-layout-041]]"
  - "[[A1-theme-token-contract]]"
---

# M03 · 公共布局 API 与展开态（0.4.2）

## 一、目标

宿主可从 npm 公共入口直接复用布局和 PNG 规划，Node 中可运行纯计算。展开态可演示标签、标题与图例联动、多类目拉宽和横向条形图增高。

## 二、范围边界

布局档位、字体偏好和画布宽度来自宿主。卡片界面、切换按钮和下载界面由各宿主管理。旧 `ThemeStats` 对象兼容性延续到本轮，收紧归 [[M04-strict-theme-stats]]。

## 三、前置调研

| 问题 | 依据 |
| --- | --- |
| 复用模块 | `src/browser/layout.ts` 的网格和轴计算、`src/browser/freeze-png.ts` 的尺寸与采样、`src/theme/title-legend-layout.ts` 的安全距离、`src/theme/stats.ts` 的派生统计和 `src/theme/preset.ts` 的阶段顺序。 |
| 接口变化 | 扩展 `PlotLayout`，新增 `PrepareInteractiveChartOptions`，公开纯计算函数和尺寸类型。`prepareChartRenderOptions` 从浏览器入口公开。 |
| 设计校准 | C16、C24 保留显式样式。C37 柱折防遮挡仍由预设负责，新增自动标签在预设前补齐，横向组合图的自动位置由预设决定。C25、C27 要求 layout 配置和运行期 formatter 留在 YAML 契约之外。 |
| 约束决策 | [[D3-theme-dual-channel]]、[[D5-layout-layering]]、[[D9-render-mode-policy]] 和 [[D10-static-render-outputs]]。 |

沿用 [[05-render-output-preflight]] 与锁定的 ECharts 和 Chromium。新增纯计算不依赖第三方新接口。真实渲染重点验证展开态柱折错层、标题图例间隙与 PNG 尺寸。用户已确认设计和实施范围。

## 四、交付物

- 从主入口及浏览器入口消费 `applyChartLayout`、`prepareInteractiveChartOption`、`computeExpandedChartDimensions` 和 `planPngSampling`。主入口公开标题图例几何辅助函数，浏览器入口公开 `prepareChartRenderOptions`。
- 展开态低密柱图默认补标签，保留显式样式和关闭选项。选择 `all-bars` 时复用预设的柱折错层。
- 展开态按缺省项放大标题与图例，复检安全位置后计算网格。两档接受宿主字体，优先保留显式组件字体。
- 多类目笛卡尔图按需增宽，横向条形图增高。沿用 3200 万像素采样上限和 PNG 输出限制。

## 五、数据模型

新增宿主侧 TypeScript 选项和尺寸类型。围栏、注册表与 `ThemeStats` 的既有兼容形状继续生效。

## 六、测试套件

- 单元覆盖 Node 导入、标题与图例、自动标签、字体覆盖、尺寸边界和采样降级。
- 集成覆盖主题解析、输入隔离、显式覆盖、旧统计兼容、非笛卡尔图和静态动效。
- Chromium 实测展开态柱折标签、标题、图例、横向尺寸及已有 SVG／PNG 回归。
- 故障注入覆盖非法画布、超像素预算与既有取消和编码失败。

## 七、验收门禁

- [x] 完成内部调研、外部调研判定、用户确认与两轮版本映射。
- [x] `pnpm run verify` 通过类型检查、逐文件覆盖率门禁及构建。
- [x] `pnpm run test:visual` 通过锁定版本的 Linux Chromium 及截图回归。
- [x] npm 压缩包在独立 Node 消费项目通过公开入口和类型验证，`git diff --check` 通过。
- [x] 用户确认验收，更新包版本、路线图和正式变更记录。
- [ ] 标签工作流通过后发布 npm，并核对正式包完整性和独立安装。

## 八、风险与未决

运行期 formatter 只交给引擎。以派生前的原始配置区分显式样式和主题默认值。横向组合图必须验证自动标签能移入柱内，同时保留用户指定的位置。

## 九、验收记录

2026-12-05，macOS 本地与 Playwright `v1.65.0-noble` Linux x64 镜像均使用 Node.js `26.13.1` 和 pnpm `11.5.0`，通过类型检查、467 项测试、逐文件覆盖率门禁及构建。Linux Chromium 的 19 项测试全部通过，三张既有基准一致。新增用例验证了交互宿主的柱形标签、柱折错层、标题与图例间距，以及横向多类目围栏实际导出的 `5440 × 3024` PNG。

从隔离暂存目录生成 `0.4.2` 候选压缩包。独立 npm 项目通过 NodeNext 类型编译、无 DOM 执行、旧统计兼容、CSS 与 CLI 入口检查，并从已安装的包在 Chromium 渲染展开态柱图和组合图。候选包 SHA-256 为 `2649e185b52171b7db6536f3602297cc6324a9a506b23dce63ba83e2b7d89d35`。

2026-12-05 用户确认验收，`0.4.2` 版本归档。发版前由 PR 完成全平台 CI，合并后的发布提交用于创建注释标签。正式 npm 发布及安装验证以标签工作流产出的压缩包为准。
