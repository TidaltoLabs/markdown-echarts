---
title: 02 · 官方主题字段全集与接入方式取证
type: research-report
status: completed
updated: 2026-12-04
related:
  - "[[01-theme-and-renderer]]"
  - "[[docs/research/README]]"
  - "[[M01-builtin-themes]]"
---

# 02 · 官方主题字段全集与接入方式取证

> 方法：GitHub API 拉取 `apache/echarts` tag `6.1.0` 的 `theme/` 目录全部源码快照（36 个 `.js`，存入 `_refs/echarts-themes-6.1.0/`，该目录已 gitignore）；Node `vm` 执行 UMD 包装、捕获 `registerTheme` 收到的对象后递归扫描字段路径；对照 npm 包 `echarts@6.1.0` 与 `zrender@6.1.0` 的 `lib/` 产物核对主题合并实现。数据快照：2026-12-04。
>
> 本报告回答 [[01-theme-and-renderer]] 遗留的待确认 9、10、11，并为 [[M01-builtin-themes]] 的契约设计提供字段级依据。

## 零、结论（先给答案）

1. 官方 36 个主题**全部**是纯数据对象：全量递归扫描 589 条字段路径，**0 个函数、0 个外部或危险 URL、0 个 `formatter` / `extraCssText` / `rich`、0 个渐变对象**。注册名与文件名一一对应，36 个无重复。许可证 Apache-2.0。[官方]
2. **体积实测推翻了「显著增大包体」的担忧**：36 个主题原始 UMD 源码合计 181,148 字节；提取为纯数据 JSON 后 **55,891 字节**；逐个 gzip 后合计 **18,895 字节**。单个主题最大 `v5.js`（JSON 7,793 字节 / gzip 2,089 字节），最小 `vintage.js`（JSON 259 字节 / gzip 139 字节）。[官方]
3. 官方主题覆盖 **42 个顶层键、589 条字段路径**（其中 328 条叶子）。263 条路径出现在 ≥2 个主题，**326 条只出现在 1 个主题**。叶子中 183 条是颜色（164 字符串 + 19 数组），69 条数值，19 条布尔，47 条非颜色字符串。[官方]
4. **官方主题无法转为 option 注入**：42 个顶层键中 **27 个不在本包 option 白名单内**（白名单实际 29 键，见 `src/security-policy.ts:44`）。若按「Token → Option 变换」路线处理官方主题，必须把白名单从 29 键扩到 42 键以上，并为 35/36 个主题都含有的**系列级键**（`graph` 35、`gauge` 34、`candlestick` 28、`line` 11、`chord` 11）实现 `option.series[]` 逐项样式注入。[官方 + 推断]
5. **ECharts 6 的原生主题合并天然满足本包公理**。三处合并（`Global.js:691` `mergeTheme`、`Component.js:66`、`Series.js:126`）全部调用 `zrUtil.merge(option, theme)`，而 zrender 6.1.0 的 `merge` 在 `overwrite` 未传时**只写入 target 中不存在的键**（`util.js:113`），并对嵌套对象递归深合并、写入时 `clone`。即：**option 显式指定的样式永不被主题覆盖，主题只填默认值**。`_updateTheme` 还会先 `clone(theme)`，不修改传入对象。[官方]
6. **组件级主题键不经过 option 白名单**。主题的 `gauge` / `line` / `categoryAxis` 等键由 ECharts 按 `mainType` / `subType` 合并（`Component.js:66`、`Series.js:126`），它们不是 option 顶层键。因此官方主题走 `init(dom, themeObject)` 与本包安全策略**无冲突**，无需扩大白名单。[官方 + 推断]
7. **ECharts 6 自己就是 Token 驱动**。`lib/visual/tokens.js` 定义 `color`（亮色）、`darkColor`（由 `modifyHSL` 从亮色推导）、`size` 三组 token；核心内置 `dark` 主题（`lib/theme/dark.js`）完全由 `tokens.darkColor` 构造。Token → 主题对象是官方自身采用的形态。[官方]
8. **存在两个不同的 `dark`**：ECharts 核心内置 `dark`（tokens 版，覆盖 `matrix` / `sunburst` / `geo` 等 ECharts 6 组件）与 `theme/dark.js` 官方主题文件（UMD，JSON 2,623 字节，20 个顶层键，含 `darkMode: true`）是两个不同主题。本包当前把 `theme: dark` 映射为字符串 `"dark"`，用的是**核心内置版**。[官方]
9. **旧主题键在 ECharts 6 中仍然有效，不是死键**：`dataRange` → `visualMap`（`backwardCompat.js:241`，且 `_updateTheme` 对主题调用 `backwardCompat(theme, true)`）；`colorLayer` 仍被 `PaletteMixin` 读取（`palette.js:51`）；`gradientColor` 仍是 `globalDefault` 默认值（`globalDefault.js:59`）；主题模式下 `globalCompatStyle` 额外处理 `valueAxis` / `categoryAxis` / `logAxis` / `timeAxis`。内置时不应剔除这些键。[官方]
10. **原生主题做不到的仍然做不到**：全量数据中 0 条渐变路径、0 个 `formatter`；圆角柱只有 `bar.itemStyle.barBorderRadius` 1 条（1 个主题），发光只有 `line.lineStyle.shadowBlur` 等 4 条（1 个主题），自适应 grid 只有 `grid.left/top/bottom` 3 条。[[D1-token-option-pipeline]] 判断的「原生主题只能给颜色与基础样式」在全量数据上成立：328 条叶子中 183 条是颜色，69 条数值多为线宽、边距与透明度。[官方]

## 一、主题文件清单与体积实测

`theme/` 目录在 tag `6.1.0` 共 38 项：36 个 `.js` 主题、1 个 `package.json`（26 字节）、1 个 `tool/` 目录。[官方] <https://api.github.com/repos/apache/echarts/contents/theme?ref=6.1.0>

主题文件是 UMD 包装，文件头带 ASF 的 Apache-2.0 许可声明，结尾调用 `echarts.registerTheme(name, theme)`；仓库 LICENSE 为 Apache License 2.0。[官方] <https://github.com/apache/echarts/blob/6.1.0/theme/dark.js>、<https://github.com/apache/echarts/blob/6.1.0/LICENSE>

### 1.1 体积三态对比

| 形态 | 合计字节 | 说明 |
| --- | ---: | --- |
| 原始 UMD 源码（36 个 `.js`） | 181,148 | 含 UMD 包装、`log` 辅助函数与注释 |
| 提取后的纯数据 JSON | 55,891 | `JSON.stringify(theme)`，即内置时实际需要的体积 |
| 逐个 gzip 后求和 | 18,895 | 36 个主题各自 gzip；合并为单一模块后因共享字典会更小 |

### 1.2 单主题体积分布

| 主题 | JSON 字节 | gzip 字节 | 顶层键数 |
| --- | ---: | ---: | ---: |
| `v5.js` | 7,793 | 2,089 | 34 |
| `dark.js` | 2,623 | 662 | 20 |
| `helianthus.js` | 2,118 | 814 | 17 |
| `macarons.js` | 1,919 | 702 | 16 |
| `infographic.js` | 1,875 | 696 | 14 |
| `roma.js` | 640 | 321 | 5 |
| `rainbow.js` | 474 | 176 | 2 |
| `vintage.js` | 259 | 139 | 3 |

顶层键数范围 2–34。全部 36 个主题的注册名与文件名一致，无重复、无缺失。

## 二、字段结构全集

### 2.1 叶子分类

递归扫描把数组下标统一记为 `[]`，共得到 589 条不同字段路径，其中 328 条是叶子（无子路径）。

| 类别 | 数量 | 说明 |
| --- | ---: | --- |
| 颜色字符串 | 164 | `#hex` / `rgb()` / `rgba()` |
| 颜色数组 | 19 | 如 `color[]`、`visualMap.color[]`、`toolbox.color[]` |
| 数值 | 69 | 线宽、边距、透明度、圆角、阴影模糊等 |
| 布尔 | 19 | `show` 开关、`smooth`、`darkMode` 等 |
| 非颜色字符串 | 47 | `"dashed"`、`"normal"`、`"circle"`、`"20%"`、`path://` 图标等 |
| 混合类型 | 5 | 同一路径在不同主题中类型不同 |
| 复杂数组 | 5 | 数组元素本身是数组或混合类型 |

### 2.2 覆盖广度

- 263 条路径出现在 ≥2 个主题；**326 条只出现在 1 个主题**。
- 这意味着任何「语义 Token 化」的转换都会遇到大量长尾字段：Token 契约无法语义化 326 条单主题路径，必须有承载残差的机制。

### 2.3 顶层键覆盖（42 个）

| 键 | 覆盖主题数 | 在本包 option 白名单内 |
| --- | ---: | --- |
| `color` | 36 | ✅ |
| `graph` | 35 | ❌ |
| `gauge` | 34 | ❌ |
| `title` | 33 | ✅ |
| `dataZoom` | 31 | ✅ |
| `toolbox` | 31 | ✅ |
| `timeline` | 30 | ❌ |
| `tooltip` | 30 | ✅ |
| `candlestick` | 28 | ❌ |
| `map` | 27 | ❌ |
| `visualMap` | 25 | ✅ |
| `categoryAxis` | 13 | ❌ |
| `valueAxis` | 13 | ❌ |
| `chord` | 11 | ❌ |
| `line` | 11 | ❌ |
| `backgroundColor` | 7 | ✅ |
| `legend` | 7 | ✅ |
| `logAxis` | 7 | ❌ |
| `timeAxis` | 7 | ❌ |
| `dataRange` | 6 | ❌ |
| `grid` | 6 | ✅ |
| `axisPointer` | 2 | ✅ |
| `bar` / `calendar` / `pie` / `scatter` | 2 | `calendar` ✅，其余 ❌ |
| `boxplot` / `brush` / `colorLayer` / `darkMode` / `funnel` / `geo` / `gradientColor` / `heatmap` / `loading` / `pictorialBar` / `polar` / `radar` / `sankey` / `textStyle` / `tree` / `treemap` | 1 | `darkMode` / `polar` / `radar` / `textStyle` ✅，其余 ❌ |

**35/36 个主题含系列级键**（仅 `rainbow.js` 只有 `color` 与 `colorLayer`）。系列级键覆盖：`graph` 35、`gauge` 34、`candlestick` 28、`line` 11、`chord` 11、`bar` 2、`pie` 2、`scatter` 2、`heatmap` / `boxplot` / `funnel` / `pictorialBar` / `sankey` / `tree` / `treemap` 各 1、`sunburst` 0。

### 2.4 特殊值

- **混合类型叶子（5 条）**：`categoryAxis` / `valueAxis` / `logAxis` / `timeAxis` 的 `axisLabel.color` 在 6 个主题中为 `string`，其中 1 个主题显式设为 `null`（表示不覆盖）；`gauge.splitLine.length` 在 3 个主题中 `string` 与 `number` 混合。
- **复杂数组（5 条）**：`gauge.axisLine.lineStyle.color[][]` 为 `[number, string]` 分段色（33 个主题）、`pie.radius[]`、`pie.center[]`、`dataRange.text[]`、`gauge.title.offsetCenter[]`。
- **`path://` 图标（4 条）**：仅 `v5.js` 的 `timeline.controlStyle.nextIcon` / `playIcon` / `prevIcon` / `stopIcon`，值为内嵌 SVG path 数据，不含外部引用。
- **安全敏感字段**：**0 条** `formatter`、`extraCssText`、`rich`、HTML 字符串。

## 三、与本包 option 白名单的冲突

本包 `src/security-policy.ts:44` 的 `allowedTopLevelOptionKeys` 实际为 **29 个键**（`aria`、`animation`、`animationDelay`、`animationDelayUpdate`、`animationDuration`、`animationDurationUpdate`、`animationEasing`、`animationEasingUpdate`、`angleAxis`、`axisPointer`、`backgroundColor`、`calendar`、`color`、`darkMode`、`dataZoom`、`dataset`、`grid`、`legend`、`polar`、`radar`、`radiusAxis`、`series`、`textStyle`、`title`、`toolbox`、`tooltip`、`visualMap`、`xAxis`、`yAxis`）。

[[M01-builtin-themes]] §3.1 写的「31 键」与源码不符，属事实性错误（见 §六 修订 4）。

官方主题的 42 个顶层键中 **27 个在白名单外**。若把官方主题转为 option 注入：

| 代价 | 说明 |
| --- | --- |
| 白名单 29 → 42+ 键 | 不受信任 Markdown 将被允许声明 `graph` / `gauge` / `timeline` / `map` / `geo` / `brush` / `loading` 等本包目前刻意不支持的组件 |
| 系列级样式注入 | 35/36 个主题含系列级键，需要改写 `option.series[]` 每一项，与「不可变合并」和「尊重显式样式」的实现复杂度叠加 |
| 长尾字段丢失或需残差机制 | 326 条单主题路径无法语义化，仍需一套残差承载机制 |
| 组件语义校验缺口 | 本包 `semantic-validator.ts` 对这些组件没有语义校验规则 |

## 四、ECharts 6 的主题合并语义（源码取证）

以下引用 npm 包 `echarts@6.1.0` 的 `lib/` 产物（<https://www.npmjs.com/package/echarts/v/6.1.0>）与 `zrender@6.1.0` 的 `lib/core/util.js`（<https://www.npmjs.com/package/zrender/v/6.1.0>），可用 `npm pack` 复核。

### 4.1 主题对象的接收与克隆

`lib/core/echarts.js:554-562`：

```js
ECharts.prototype._updateTheme = function (theme) {
  if (isString(theme)) { theme = themeStorage[theme]; }
  if (theme) { theme = clone(theme); theme && backwardCompat(theme, true); this._theme = theme; }
};
```

主题既可以是已注册的名字，也可以直接是对象；对象会被 **clone**，并做向后兼容处理。核心在 `lib/core/echarts.js:2486-2487` 注册了 `registerTheme('default', {})` 与 `registerTheme('dark', darkTheme)`。[官方]

### 4.2 三处合并都让 option 优先

`lib/model/Global.js:691-711`（非组件主类型的顶层键，如 `color`、`backgroundColor`、`textStyle`）：

```js
function mergeTheme(option, theme) {
  var notMergeColorLayer = option.color && !option.colorLayer;
  each(theme, function (themeItem, name) {
    if (name === 'colorLayer' && notMergeColorLayer || name === 'color' && option.color) { return; }
    if (!ComponentModel.hasClass(name)) {
      if (typeof themeItem === 'object') {
        option[name] = !option[name] ? clone(themeItem) : merge(option[name], themeItem, false);
      } else { if (option[name] == null) { option[name] = themeItem; } }
    }
  });
}
```

`lib/model/Component.js:62-67`（组件按 `mainType` 合并，如 `title`、`tooltip`、`gauge`）：

```js
ComponentModel.prototype.mergeDefaultAndTheme = function (option, ecModel) {
  ...
  var themeModel = ecModel.getTheme();
  zrUtil.merge(option, themeModel.get(this.mainType));
  zrUtil.merge(option, this.getDefaultOption());
```

`lib/model/Series.js:126`（系列按 `subType` 合并，如 `line`、`bar`）：

```js
zrUtil.merge(option, ecModel.getTheme().get(this.subType));
```

### 4.3 zrender `merge` 的默认行为

`zrender@6.1.0` `lib/core/util.js:93-119`：

```js
export function merge(target, source, overwrite) {
  ...
  if (isObject(sourceProp) && isObject(targetProp) && !isArray(sourceProp) && !isArray(targetProp) && ...) {
    merge(targetProp, sourceProp, overwrite);
  }
  else if (overwrite || !(key in target)) {
    target[key] = clone(source[key]);
  }
```

`overwrite` 未传时为 falsy，因此**只有 target 中不存在的键才被写入**；嵌套对象递归深合并，写入时 `clone`。三处合并的 `target` 都是 `option`，所以：

- option 显式指定的键（即使显式设为 `null`，因 `key in target` 为真）**永不被主题覆盖**；
- option 只写了 `title.textStyle.fontSize` 时，主题的 `title.textStyle.color` 仍会补上（深合并）；
- `option.color` 存在时，主题的 `color` 与 `colorLayer` 都被跳过。

### 4.4 旧键仍被识别

| 键 | 处理位置 | 行为 |
| --- | --- | --- |
| `dataRange` | `lib/preprocessor/backwardCompat.js:241` | `if (option.dataRange) { option.visualMap = option.dataRange; }`；`_updateTheme` 对主题调用 `backwardCompat(theme, true)` |
| `colorLayer` | `lib/model/mixin/palette.js:51` | `this.get('colorLayer', true)` 仍被读取 |
| `gradientColor` | `lib/model/globalDefault.js:59` | 仍是全局默认值，`VisualMapModel` 使用 |
| `valueAxis` / `categoryAxis` / `logAxis` / `timeAxis` | `lib/preprocessor/helper/compatStyle.js` `globalCompatStyle(option, isTheme)` | `isTheme && axes.push('valueAxis', 'categoryAxis', 'logAxis', 'timeAxis')` |

## 五、ECharts 6 内置 Token 体系

`lib/visual/tokens.js` 定义三组 token：[官方]

- `tokens.color`（亮色）：`theme` 调色板 9 色、`neutral00`–`neutral99`、`accent05`–`accent95`，以及语义别名 `primary` / `secondary` / `tertiary` / `quaternary` / `disabled` / `border` / `borderTint` / `borderShade` / `background` / `backgroundTint` / `backgroundTransparent` / `backgroundShade` / `shadow` / `shadowTint` / `axisLine` / `axisLineTint` / `axisTick` / `axisTickMinor` / `axisLabel` / `axisSplitLine` / `axisMinorSplitLine`。
- `tokens.darkColor`：由 `modifyHSL` 从亮色推导（accent 系列降饱和并提亮，其余降饱和并按 `1 - l^1.5` 压暗），`theme` 调色板与 `highlight` 单独处理。
- `tokens.size`：`xxs` 2、`xs` 5、`s` 10、`m` 15、`l` 20、`xl` 30、`xxl` 40、`xxxl` 50。

核心内置 `dark` 主题（`lib/theme/dark.js`）完全由 `tokens.darkColor` 构造，覆盖 `darkMode`、`color`、`backgroundColor`、`axisPointer`、`legend`、`textStyle`、`title`、`toolbox`、`tooltip`、`dataZoom`、`visualMap`、`timeline`、`calendar`、`matrix`、四个轴类键、`line`、`graph`、`gauge`、`candlestick`、`funnel`、`radar`、`treemap`、`sunburst`、`map`、`geo`。

**Token → 主题对象是 ECharts 6 官方自身采用的形态**，这为「Token 契约 + 原生主题对象」的双通道设计提供了官方先例。

## 六、对前序的修订

| # | 前序结论 | 修订后 | 处理 |
| --- | --- | --- | --- |
| 1 | [[01-theme-and-renderer]] 结论 1：抽样 9 个主题无函数、无外部或危险 URL | **全量 36 个主题**验证：0 函数、0 危险 URL、0 `formatter` / `extraCssText` / `rich`、0 渐变对象 | 结论性升级，01 正文不改（历史记录），以本报告为准 |
| 2 | [[01-theme-and-renderer]] 待确认 11：36 + 3 套预设「会显著增大包体」 | 实测 36 个主题纯数据 **55,891 字节 / 逐个 gzip 合计 18,895 字节**；单主题 gzip ≤ 2,089 字节。「显著增大」的判断不成立，属可接受量级 | 结论性推翻，01 正文不改 |
| 3 | [[01-theme-and-renderer]] 待确认 10：官方主题是直通还是转 Token | 数据支撑：**直通 `init(themeObject)` 零白名单成本**；转 option 注入需白名单 29 → 42+ 键并实现系列级注入 | 结论性回答，见 §三、§四 |
| 4 | [[M01-builtin-themes]] §3.1：「白名单 `allowedTopLevelOptionKeys`（31 键）」 | 实际 **29 键**（`src/security-policy.ts:44`） | **事实性错误，就地改**（M01 文档已同步修正） |
| 5 | [[01-theme-and-renderer]] 结论 5：原生主题做不到渐变、发光、圆角与智能标签 | 全量数据支持：0 渐变路径；圆角柱 1 条（1 个主题）；阴影 4 条（1 个主题）；自适应 grid 3 条 | 结论性确认，01 正文不改 |

## 七、待确认

1. **官方 `dark` 与核心内置 `dark` 同名冲突**。本包当前 `theme: dark` → 字符串 `"dark"` → 核心内置 tokens 版。M01 内置官方 `theme/dark.js` 后若同名注册，会**改变 0.1.0 已发布行为**。三种处理：保持 `dark` 为核心内置版、官方 `theme/dark.js` 以别名（如 `dark-classic`）提供；或官方版覆盖 `dark`（破坏性变更）。[待确认：需用户决策]
2. **自研三套预设的 Token 具体数值不在仓库内**。用户已确认许可证可随包以 Apache-2.0 再分发，但 `aurora-glass` / `midnight-glass` / `editorial` 的 Token 与卡片样式只存在于 [[01-theme-and-renderer]] 提到的《Agent ECharts 主题体系与渲染管线规格》附件中，本仓库无副本。[待确认：阶段 C 实现预设前需用户提供规格，或由本包重新定义三套预设的 Token]
3. **主题名的命名空间**。36 个官方主题名与 ECharts 核心 `themeStorage` 中的 `default` / `dark` 的关系：若本包直接向 `init` 传主题对象而不调用 `registerTheme`，则不污染全局 `themeStorage`，也不存在覆盖核心主题的副作用。[推断：需在设计阶段确认实现走「传对象」而非「注册名」]
4. **长尾字段的语义化边界**。326 条单主题路径中，哪些进入语义 Token、哪些留在原生主题对象里，取决于 Token 契约的语义槽设计。[待确认：设计阶段用 `dark` 与 `v5` 两个极端样本验证]
5. **运行时是否需要对内置主题做二次安全校验**。内置主题数据在构建期已校验；渲染期把主题对象传给 `init` 前是否再校验一次（防御深度）。[待确认：设计阶段定]
