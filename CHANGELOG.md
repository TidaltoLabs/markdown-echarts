---
title: 变更记录
type: changelog
status: active
updated: 2026-12-04
---

# CHANGELOG

本文件记录**用户可感知的变化**。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号规则见 [[AGENTS]] §三。

> 版本号与里程碑的对应关系以 [[ROADMAP]] 为唯一权威。

---

## [Unreleased]

### 新增

- 主题体系（Theme Token 契约、内置主题、自定义主题）与渲染控制能力，见 [[ROADMAP]] 的 M01–M03。

---

## [0.1.0] - 2026-12-04

### 新增

- 首个公开版本：markdown-it 围栏插件、受限 YAML 解析、安全策略与系列语义校验。
- 浏览器渲染：按需加载 ECharts、SVG 冻结，支持 `interactive`、`inline-svg`、`svg-image` 三种输出模式。
- 独立仓库 <https://github.com/TidaltoLabs/markdown-echarts> 与 npm 包 `@tidaltolabs/markdown-echarts`。

---

## 记录规范（提醒）

- **只记用户可感知的变化**：新增功能、行为变更、修复、移除、安全
- 重构、格式化、注释、测试补充**不记**
- 破坏性变更单列 `### 破坏性变更`，说明迁移方式
- 每个版本必须能在 [[ROADMAP]] 中找到对应里程碑
