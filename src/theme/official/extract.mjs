#!/usr/bin/env node
// 构建期脚本：从 npm 包 echarts 的 theme/ 目录提取官方主题的纯数据与语义槽。
// 运行：node src/theme/official/extract.mjs
// 产物：src/theme/official/themes.ts（请勿手改）
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const echartsPkg = require.resolve("echarts/package.json");
const themeDir = path.join(path.dirname(echartsPkg), "theme");
const outFile = fileURLToPath(new URL("./themes.ts", import.meta.url));
const echartsVersion = JSON.parse(readFileSync(echartsPkg, "utf8")).version;

/** 官方 dark 与 ECharts 核心内置 dark 同名，改用别名避免覆盖核心主题 */
const NAME_OVERRIDES = new Map([["dark", "dark-classic"]]);

/** 读取主题文件并在隔离上下文执行，捕获 registerTheme 收到的对象 */
function loadTheme(file) {
  const code = readFileSync(path.join(themeDir, file), "utf8");
  let captured = null;
  const sandbox = {
    echarts: {
      registerTheme: (name, theme) => {
        captured = { name, theme };
      }
    },
    console: { log() {}, warn() {}, error() {} }
  };
  vm.runInNewContext(code, sandbox, { filename: file });
  if (!captured) {
    throw new Error(file + " 未调用 registerTheme");
  }
  return captured;
}

/** 按点分路径读取值；路径不存在返回 undefined */
function pick(source, dottedPath) {
  let current = source;
  for (const key of dottedPath.split(".")) {
    if (current === null || typeof current !== "object") {
      return undefined;
    }
    current = current[key];
  }
  return current;
}

/** 颜色槽只接受非空字符串；null、数组与其他类型一律跳过 */
function pickColor(source, paths) {
  for (const dottedPath of paths) {
    const value = pick(source, dottedPath);
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }
  return undefined;
}

/** 提取语义槽；提取不到的槽位省略，长尾字段保留在 native 段 */
function extractTokens(theme) {
  const colors = {};
  const tooltip = {};

  const palette = pick(theme, "color");
  if (Array.isArray(palette)) {
    const swatches = palette
      .filter((item) => typeof item === "string" && item.length > 0)
      .map((solid) => ({ solid }));
    if (swatches.length > 0) {
      colors.palette = swatches;
    }
  }

  const canvasBg = pickColor(theme, ["backgroundColor"]);
  if (canvasBg !== undefined) colors.canvasBg = canvasBg;

  const title = pickColor(theme, ["textStyle.color", "title.textStyle.color"]);
  if (title !== undefined) colors.title = title;

  const legend = pickColor(theme, ["legend.textStyle.color"]);
  if (legend !== undefined) colors.legend = legend;

  const axisLabel = pickColor(theme, [
    "categoryAxis.axisLabel.color",
    "valueAxis.axisLabel.color"
  ]);
  if (axisLabel !== undefined) colors.axisLabel = axisLabel;

  const axisLine = pickColor(theme, [
    "categoryAxis.axisLine.lineStyle.color",
    "valueAxis.axisLine.lineStyle.color"
  ]);
  if (axisLine !== undefined) colors.axisLine = axisLine;

  const splitLine = pickColor(theme, [
    "categoryAxis.splitLine.lineStyle.color",
    "valueAxis.splitLine.lineStyle.color"
  ]);
  if (splitLine !== undefined) colors.splitLine = splitLine;

  if (typeof theme.darkMode === "boolean") {
    colors.darkMode = theme.darkMode;
  }

  const tooltipBg = pickColor(theme, ["tooltip.backgroundColor"]);
  if (tooltipBg !== undefined) tooltip.backgroundColor = tooltipBg;

  const tooltipText = pickColor(theme, ["tooltip.textStyle.color"]);
  if (tooltipText !== undefined) tooltip.textColor = tooltipText;

  const tokens = {};
  if (Object.keys(colors).length > 0) tokens.colors = colors;
  if (Object.keys(tooltip).length > 0) tokens.tooltip = tooltip;
  return tokens;
}

const files = readdirSync(themeDir).filter((file) => file.endsWith(".js")).sort();

const themes = [];
for (const file of files) {
  const { name, theme } = loadTheme(file);
  const themeName = NAME_OVERRIDES.get(name) ?? name;
  themes.push({
    name: themeName,
    version: 1,
    kind: "native",
    tokens: extractTokens(theme),
    native: theme
  });
}

const officialDir = path.dirname(outFile);
for (const theme of themes) {
  const varName = "theme_" + theme.name.replace(/[^a-zA-Z0-9]/g, "_");
  const singleContent = [
    `// 本文件由 src/theme/official/extract.mjs 生成，数据源自 echarts@${echartsVersion} theme/（Apache License 2.0）。`,
    'import type { NativeThemeDefinition } from "../schema.js";',
    "",
    `export const ${varName}: NativeThemeDefinition = ${JSON.stringify(theme, null, 2)};`,
    "",
    `export default ${varName};`,
    ""
  ].join("\n");
  writeFileSync(path.join(officialDir, `${theme.name}.ts`), singleContent, "utf8");
}

const metaList = themes.map((t) => {
  const darkMode = Boolean(t.native?.darkMode);
  const nativeBg =
    typeof t.native?.backgroundColor === "string" && t.native.backgroundColor !== "transparent"
      ? t.native.backgroundColor
      : undefined;
  const defaultBackground = nativeBg ?? (darkMode ? "#100c2a" : "#ffffff");
  return { name: t.name, label: t.name, kind: "native", darkMode, defaultBackground };
});
writeFileSync(
  path.join(officialDir, "metadata.ts"),
  [
    "// 轻量官方主题元数据清单（零大体积主题对象引用）。",
    "export interface OfficialThemeMetadata {",
    "  name: string;",
    "  label: string;",
    '  kind: "native";',
    "  darkMode: boolean;",
    "  defaultBackground: string;",
    "}",
    "",
    `export const officialThemeMetadata: readonly OfficialThemeMetadata[] = ${JSON.stringify(metaList, null, 2)};`,
    "",
    "export const officialThemeNameSet: ReadonlySet<string> = new Set(officialThemeMetadata.map((t) => t.name));",
    ""
  ].join("\n"),
  "utf8"
);

const loaderEntries = themes
  .map((t) => {
    const varName = "theme_" + t.name.replace(/[^a-zA-Z0-9]/g, "_");
    return `  ${JSON.stringify(t.name)}: () => import("./${t.name}.js").then((m) => m.${varName})`;
  })
  .join(",\n");
writeFileSync(
  path.join(officialDir, "loader.ts"),
  [
    "// 按需动态加载 36 套 ECharts 官方原生主题（避免首屏打包 7,200+ 行全量对象）。",
    'import type { NativeThemeDefinition } from "../schema.js";',
    "",
    "const themeLoaders: Record<string, () => Promise<NativeThemeDefinition>> = {",
    loaderEntries,
    "};",
    "",
    "const loadedCache = new Map<string, NativeThemeDefinition>();",
    "",
    "export async function loadOfficialTheme(name: string): Promise<NativeThemeDefinition | undefined> {",
    "  const cached = loadedCache.get(name);",
    "  if (cached) return cached;",
    "  const loader = Object.prototype.hasOwnProperty.call(themeLoaders, name) ? themeLoaders[name] : undefined;",
    "  if (!loader) return undefined;",
    "  const theme = await loader();",
    "  loadedCache.set(name, theme);",
    "  return theme;",
    "}",
    ""
  ].join("\n"),
  "utf8"
);

const imports = themes
  .map((t) => `import { theme_${t.name.replace(/[^a-zA-Z0-9]/g, "_")} } from "./${t.name}.js";`)
  .join("\n");
const list = themes.map((t) => `  theme_${t.name.replace(/[^a-zA-Z0-9]/g, "_")}`).join(",\n");
writeFileSync(
  outFile,
  [
    "// 官方主题聚合入口（供同步 resolveTheme / 全量导出向后兼容）。",
    'import type { NativeThemeDefinition } from "../schema.js";',
    imports,
    "",
    "/** 官方主题纯数据；native 段直通引擎初始化，tokens 为构建期提取的语义槽 */",
    "export const officialThemes: readonly NativeThemeDefinition[] = [",
    list,
    "];",
    ""
  ].join("\n"),
  "utf8"
);

const withPalette = themes.filter((t) => t.tokens.colors?.palette).length;
const emptyTokens = themes.filter((t) => Object.keys(t.tokens).length === 0).length;
console.log("已生成 " + path.relative(process.cwd(), outFile));
console.log("主题数：" + themes.length + "（echarts@" + echartsVersion + "）");
console.log("含调色板：" + withPalette + "，语义槽为空：" + emptyTokens);
console.log("改名：" + [...NAME_OVERRIDES.entries()].map(([from, to]) => from + " -> " + to).join(", "));
