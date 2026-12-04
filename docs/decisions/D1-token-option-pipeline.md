---
title: D1 · 主题管线采用 Token + Option 变换
type: decision
status: accepted
decision_id: D1
updated: 2026-12-04
related:
  - "[[ROADMAP]]"
  - "[[01-theme-and-renderer]]"
---

# D1 · 主题管线采用 Token + Option 变换

> **部分修订**：本决策中「官方主题与自研预设统一到同一套 Token 契约」的表述已被 [[D3-theme-dual-channel]] 修订为双通道 —— 官方主题直通 `init(themeObject)`，自研预设走 Token → Option 变换。Token + Option 变换管线本身仍然有效，status 保持 `accepted`。

## 一、背景

markdown-echarts 的主题能力目前只有 `theme: document | light | dark` 三值枚举。默认解析仅把 `dark` 映射为 ECharts 内置 `"dark"`，其余返回 `undefined`；唯一扩展点是运行时 `resolveTheme(theme, element)` 回调，宿主必须自己在运行时把三值映射成主题对象或已注册主题名，扩展成本全部压在宿主。

用户提供的《Agent ECharts 主题体系与渲染管线规格》采用「声明式 Token + 无副作用 Option 变换管线」（入口 `applyAiChartThemePreset(rawOption, preset, renderOptions)`，五个 Stage），能实现原生主题做不到的渐变柱、发光阴影、圆角、智能类目标签与自适应 grid，并给出更具体的安全规则（强制 `tooltip.renderMode = 'richText'`、剥离 `tooltip.extraCssText`、过滤含 `<` / `on*=` / `javascript:` 的 `formatter`）。

调研 [[01-theme-and-renderer]] 确认：`echarts.registerTheme(themeName, theme)` 自 v6.0.0 起为正式 API；`init` 的 `theme` 参数接受主题配置对象或已注册主题名；官方 36 个主题均为纯数据对象（抽样 9 个无函数、无外部或危险 URL），许可证 Apache-2.0。

约束：已确认的能力边界包含「不暴露 ECharts 渲染器内部细节」与「不内置许可证不明的主题」。

## 二、选项

| 选项 | 优点 | 缺点 |
|---|---|---|
| A. 沿用 ECharts 原生主题（`registerTheme` + 运行时 `resolveTheme`） | 与 ECharts 生态直接兼容；实现量最小；官方主题可原样内置 | 只能改颜色与基础样式，做不到渐变、发光、圆角与智能标签；安全规则仍需另写；宿主承担全部扩展成本 |
| B. Token + Option 变换管线（按附件规格五个 Stage） | 视觉增强与安全规则一次到位；Token 是二次抽象，不暴露渲染器内部；与 YAML 配置管线形态一致 | 实现量远超当前 2218 行源码；与白名单安全策略需协调；布局阶段依赖容器尺寸 |
| C. 两者并存（原生主题为基线，Token 管线为可选高级预设） | 兼容性与能力兼得 | 两套机制并存，维护分叉；契约需要表达两种形态，复杂度最高 |

## 三、决定

采用 **B：Token + Option 变换管线**，官方主题与自研预设统一到同一套 Token 契约（分发形态见 [[D2-theme-two-tier]]）。

## 四、理由

1. 原生主题做不到渐变、发光、圆角与智能标签，而这些是明确要的能力。
2. 附件的安全规则与本包现有安全策略同向且更具体，可直接吸收，不必另立一套。
3. Token 是对 ECharts 主题的二次抽象，与 YAML 配置管线形态一致，且不暴露渲染器内部细节，符合已确认的能力边界。
4. 统一契约让内置主题与使用者自定义主题走同一条路径，避免两套机制并存导致的维护分叉（排除选项 C）。

## 五、放弃的代价

| 放弃的 | 代价 |
|---|---|
| 与 ECharts 原生主题生态的直接兼容 | 使用者不能把任意 ECharts 主题对象原样传入，必须转换为 Token 契约；官方主题内置时需要转换或直通适配规则 |
| 最小实现量 | 五个 Stage 含系列视觉增强、智能类目标签（字符宽估算、自动倾斜 30°/38°、最多 3 行换行）与自适应 grid，实现量远超当前源码规模 |
| 白名单安全策略的单纯性 | 管线会注入与覆写 `color`、`tooltip`、`legend`、`grid` 等键，而本包是白名单校验（`allowedTopLevelOptionKeys` 31 个键）；必须约定管线只作用于已通过校验的 option、不把生成结果回写为契约内容 |
| 契约的语义纯粹性 | 布局相关阶段依赖 `layoutMode`（card/expanded）与容器像素尺寸，无法全部进入 YAML 契约，需要分层处理（方案待定） |

## 六、何时可能推翻

| 条件 | 推翻什么 |
|---|---|
| ECharts 原生主题开始支持渐变、发光与 tooltip 安全规则（可通过 `registerTheme` 表达） | 重新评估是否退回原生主题 |
| Stage 4/5 的智能标签与自适应 grid 在真实图表上误判率过高 | 收缩到 Stage 1–3（外观、系列视觉、安全 tooltip），布局交给宿主 |
| 使用者反馈「只想换配色、不想要视觉增强」成为主流 | 增加「仅原生主题直通」的降级路径 |

## 七、对文档的影响

| 文档 | 变更 |
|---|---|
| `docs/research/01-theme-and-renderer.md` | 结论 5、8、9、10 与修订表记录本次决策的依据 |
| `AGENTS.md`（待定稿） | 需写入「主题契约是唯一主题入口」的设计公理与「不暴露渲染器内部细节」边界 |
| `docs/architecture/`（如建立） | 主题 Token 契约的规格落在这里，决策文档只记过程 |
| `CHANGELOG.md`（待定稿） | 主题能力变化属用户可感知行为，发版时记一条并引用 D1 |
