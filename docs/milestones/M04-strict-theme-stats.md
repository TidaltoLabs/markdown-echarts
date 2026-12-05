---
title: M04 · 严格派生统计契约
type: milestone
status: planned
milestone: M04
version_range: 0.5.z
target_version: 0.5.0
updated: 2026-12-05
related:
  - "[[ROADMAP]]"
  - "[[M03-public-layout-042]]"
  - "[[A1-theme-token-contract]]"
---

# M04 · 严格派生统计契约

## 一、目标

`0.5.0` 统一消费完整 `ThemeStats`，手工构造旧形状的调用方可按迁移说明改用 `deriveThemeStats(option)`。

## 二、范围边界

收紧主题与布局的统计输入。原围栏格式、主题注册与输出模式继续沿用已发布契约。

## 三、前置调研与依赖

以正式 `0.4.2` 为实现基线。`src/theme/stats.ts` 已返回完整统计，`src/theme/pipeline.ts` 为旧对象提供补齐。复用 C25 和 C27 的职责分层，开工时以正式基线补齐受影响公开入口与下游调用清单。该范围是本地 TypeScript 契约收紧和运行期校验。

## 四、交付物

- 四个布尔统计字段必填，移除按 option 弥补缺字段的通道。
- 公开入口拒绝不完整统计，迁移说明覆盖 TypeScript 和 JavaScript 调用方。
- 分页适配器、大数据前端和 MorphDoc 切到正式包。MorphDoc 对应版本为 `0.7.0`。

## 五、数据模型

`hasCartesianAxes`、`hasDualYAxis`、`hasRightYAxis`、`preferItemTooltip` 成为必填只读布尔字段。

## 六、测试套件

类型测试覆盖旧形状失败及派生结果通过。入口回归覆盖 JavaScript 缺字段拒绝、正常渲染和局部失败处理。Chromium 与下游验收覆盖布局、预览、分页、导出及存量样例。

## 七、验收门禁

- [x] 用户确认 `0.5.0` 收紧范围和宿主版本映射。
- [ ] 在 `0.4.2` 正式基线上完成开工调研。
- [ ] 逐文件覆盖率、类型、构建、视觉及独立安装验证通过。
- [ ] 下游移除旧形状依赖，正式包和锁文件一致，MorphDoc `0.7.0` 通过兼容基线对照。

## 八、风险与未决

编译期形状约束不覆盖 JavaScript 调用方。入口给出可定位的验证错误，并提供统一的派生 API 迁移路径。

## 九、验收记录

文档阶段覆盖率为 N/A。测试结果和发布记录随本轮验收补记。
