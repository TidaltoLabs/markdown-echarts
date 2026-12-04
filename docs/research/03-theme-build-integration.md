---
title: M02 · 自定义主题构建接入调研
type: research-report
status: completed
updated: 2026-12-04
related:
  - "[[M02-custom-themes]]"
  - "[[D8-theme-build-cli]]"
  - "[[A1-theme-token-contract]]"
---

# 03 · 自定义主题构建接入调研

> 2026-12-04 核对 Node.js 22、Vite 7、webpack、TypeScript 及 Zod 官方文档，走查 MorphDoc 的服务端、桌面和浏览器入口。只读实测使用仓库现有 Zod 与 Node.js 22.23.5。

## 零、结论

| 结论 | 证据 |
| --- | --- |
| [官方] Node.js 提供 CLI 参数解析功能，npm 包可用 `bin` 暴露本地可执行入口。 | Node 文档 “Provides a higher level API for command-line argument parsing”；npm 文档 “a map of command name to local file name”。[Node.js 参数解析](https://nodejs.org/download/release/v22.18.0/docs/api/util.html#utilparseargsconfig) · [npm bin](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#bin) |
| [官方] Node.js 可把明确的文件路径交给 ESM 加载器，`.mjs` 始终按 ES 模块处理。 | “Files ending with `.mjs` are always loaded as ES modules”。[Node.js 模块与扩展名](https://nodejs.org/download/release/v22.18.0/docs/api/packages.html#packagejson-and-file-extensions) |
| [官方] Vite 插件可在构建及开发启动时执行逻辑，也可提供虚拟模块。 | “The following hooks are called once on server start” 的列表含 `buildStart`。[Vite 7 插件钩子](https://v7.vite.dev/guide/api-plugin#universal-hooks) · [虚拟模块](https://v7.vite.dev/guide/api-plugin#virtual-modules-convention) |
| [官方] webpack 提供异步构建钩子。插件读取的主题文件需要显式登记后才能触发监听重建。 | 官方将 `beforeCompile` 定义为 “AsyncSeriesHook”，并指出 “you must tell webpack to watch them”。[webpack 编译钩子](https://webpack.js.org/api/compiler-hooks/#beforecompile) · [文件依赖](https://webpack.js.org/contribute/writing-a-plugin/#adding-custom-file-dependencies) |
| [官方] `tsconfig.json` 的插件用于编辑器语言服务，命令行 `tsc` 不加载这些插件。 | “plugins aren't loaded during normal commandline typechecking or emitting”。[TypeScript 语言服务插件](https://github.com/microsoft/TypeScript/wiki/Writing-a-Language-Service-Plugin#whats-a-language-service-plugin) |
| [官方] Zod 4 会为带默认值的可选属性填默认值。 | “Defaults inside your properties are applied, even within optional fields.” [Zod 4 迁移指南](https://zod.dev/v4/changelog#defaults-applied-within-optional-fields) |

## 一、构建方式与宿主链路

| 接入方式 | 能力与门槛 | 成本与边界 |
| --- | --- | --- |
| 独立 CLI | [推断] 根据 Node 与 npm 的入口能力，可将文件处理包装为宿主调用的构建步骤，生成 Node 和 bundler 均可导入的 ESM。 | 需要维护命令参数及诊断。由显式构建命令传入源路径，构建产物可独立验证。 |
| Bundler 插件 | [推断] 根据 Vite 与 webpack 钩子，可在各自构建入口调用同一生成逻辑。 | 两套插件生命周期和监听规则需分别验证。若生成模块先被独立的 `tsc` 消费，后运行的 bundler 钩子无法提供该输入。 |
| 宿主构建脚本 | [推断] npm 包的命令入口可以从宿主脚本调用，程序化接口也可接入同一构建顺序。 | 宿主负责任务顺序、输出位置及重新生成时机。每个宿主分别维护脚本。 |

- [推断] MorphDoc 的 Markdown 输入可以走 Web 后端 API 或 Electron IPC，之后经 `packages/application/src/application-service.ts` 调用 `packages/renderer/src/render-markdown.ts`。浏览器预览由 `packages/preview-engine/src/paged-document-runtime.ts` 调用 `renderEChartsBlocks`。Web 的构建命令在 Vite 前运行 `tsc -b`。因此两端需要相同注册表，生成时点取决于最早的消费构建步骤。证据见父仓库 `apps/web/src/application-backend.ts:55`、`packages/application/src/application-service.ts:93`、`packages/preview-engine/src/paged-document-runtime.ts:548`、`apps/web/package.json:8`。
- [推断] M01 的 definition 将归一化配置整体 JSON 序列化。只写规范主题名，可以让解析和渲染两端分别从同一注册表消费数据，每个图表只携带引用。证据见 `src/markdown-it-plugin.ts:43`、`src/parse-yaml.ts:134`、`src/browser/render-chart.ts:110`。

## 二、源文件与继承

- [官方] Node 提供 `fsPromises.realpath`，用于取得文件的实际位置。官方表述 “Determines the actual location of path”。[Node.js 文件系统](https://nodejs.org/download/release/v22.18.0/docs/api/fs.html#fspromisesrealpathpath-options)
- [推断] 围栏路径按产物中的键查询，文件路径的真实位置由构建工具核实。构建阶段同时检查显式相对路径和解析后的真实位置，可把文件访问限制在声明的源目录。
- [推断] 只读实测用 `z.object({ shadow: z.boolean().default(false) }).partial().parse({})` 返回 `{ shadow: false }`。若该结果直接作为覆盖块，会覆盖基线中的 `shadow: true`。源文件校验须保留字段缺省，继承完成后再应用默认值，沿用 `src/theme/schema.ts` 与 `src/theme/registry.ts` 的 M01 语义。

## 三、对前序的修订

[[D2-theme-two-tier]] 留下的具体接入方式已有工具与宿主证据。M01 所用的内置主题双通道与语义名仍作为回归基线。M02 将验证一次构建产生的实文件模块能否由两个运行端共同使用。

## 四、验证与待确认

- [推断] 同一份 `.mjs` 与声明文件可作为首版产物。隔离样例在 Node ESM、TypeScript NodeNext、Vite 7/8 导入成功，真实 Chromium 中三种引用的 SVG 一致。产物和继承结果见 [[M02-custom-themes]] §3.6。
- [待确认] npm 压缩包中的 CLI 在 Linux、macOS 和 Windows 上经本地安装后的调用行为。编码阶段将 CLI 入口加入包产物独立安装验收。
- [待确认] MorphDoc 的现有后端和浏览器能否在应用入口各导入同一份产物。先验证现有构建顺序与最小样例，再核对项目级接入点。
