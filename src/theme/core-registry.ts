import { EChartsFenceError } from "../protocol.js";
import {
  isThemeFileReference,
  readRegistryEntry,
  type CompiledThemeRegistry
} from "./compiled-registry.js";
import { loadOfficialTheme } from "./official/loader.js";
import { officialThemeMetadata, officialThemeNameSet } from "./official/metadata.js";
import { resolvePresetSource } from "./preset-source.js";
import { presetThemeSources } from "./presets/index.js";
import { themeNameSchema, type ThemeDefinition } from "./schema.js";
import type { EChartsThemeMetadata, ResolvedTheme, ThemeListEntry } from "./registry.js";

/** 语义主题名：不指向具体主题定义，渲染期按现有语义处理 */
export const coreSemanticThemeNames = ["document", "light", "dark"] as const;
export type CoreSemanticThemeName = (typeof coreSemanticThemeNames)[number];

const semanticThemeLabels: Record<CoreSemanticThemeName, string> = {
  document: "跟随文档",
  light: "亮色",
  dark: "暗色"
};

const presetSources = new Map(
  presetThemeSources.map((source) => [source.name, source])
);

let cachedBuiltinMetadata: EChartsThemeMetadata[] | null = null;

function isSemantic(name: string): name is CoreSemanticThemeName {
  return (coreSemanticThemeNames as readonly string[]).includes(name);
}

function assertRegistryVersion(registry: CompiledThemeRegistry | undefined): void {
  if (registry !== undefined && registry.version !== 1) {
    throw new EChartsFenceError("INVALID_PROTOCOL", "不支持的编译期主题注册表版本");
  }
}

function resolveDefinitionBackground(definition: ThemeDefinition): {
  darkMode: boolean;
  defaultBackground: string;
} {
  if (definition.kind === "preset") {
    const darkMode = definition.meta.mode === "dark";
    const bg =
      definition.tokens.colors.exportBg ??
      (definition.tokens.colors.canvasBg === "transparent"
        ? darkMode
          ? "#0f172a"
          : "#ffffff"
        : definition.tokens.colors.canvasBg);
    return { darkMode, defaultBackground: bg };
  }
  const darkMode = Boolean(definition.tokens.colors?.darkMode ?? definition.native.darkMode);
  const nativeBg =
    typeof definition.native.backgroundColor === "string" &&
    definition.native.backgroundColor !== "transparent"
      ? definition.native.backgroundColor
      : undefined;
  const bg =
    definition.tokens.colors?.exportBg ??
    nativeBg ??
    (darkMode ? "#100c2a" : "#ffffff");
  return { darkMode, defaultBackground: bg };
}

/**
 * 轻量列出全部可用主题（语义 + 36 官方元数据 + 3 预设 + 项目注册表），不静态引入 7,200+ 行官方主题对象。
 */
export function listCoreThemes(registry?: CompiledThemeRegistry): ThemeListEntry[] {
  return [
    ...coreSemanticThemeNames.map((name) => ({
      name,
      label: semanticThemeLabels[name],
      kind: "semantic" as const
    })),
    ...officialThemeMetadata.map(({ name, label, kind }) => ({ name, label, kind })),
    ...presetThemeSources.map((source) => ({
      name: source.name,
      label: source.meta.label,
      kind: "preset" as const
    })),
    ...Object.values(registry?.themes ?? {}).map((theme) => ({
      name: theme.name,
      label: theme.kind === "preset" ? theme.meta.label : theme.name,
      kind: theme.kind
    }))
  ];
}

/**
 * 轻量获取全部可用主题扩展元数据（内置部分模块级缓存，零 36 套主题对象静态依赖）。
 */
export function describeCoreEChartsThemes(
  registry?: CompiledThemeRegistry
): EChartsThemeMetadata[] {
  if (!cachedBuiltinMetadata) {
    cachedBuiltinMetadata = [
      ...coreSemanticThemeNames.map((name): EChartsThemeMetadata => {
        const darkMode = name === "dark";
        return {
          name,
          label: semanticThemeLabels[name],
          kind: "semantic",
          darkMode,
          defaultBackground: darkMode ? "#100c2a" : "#ffffff"
        };
      }),
      ...officialThemeMetadata.map((meta): EChartsThemeMetadata => ({ ...meta })),
      ...presetThemeSources.map((source): EChartsThemeMetadata => {
        const definition = resolvePresetSource(source, presetSources);
        return {
          name: source.name,
          label: source.meta.label,
          kind: "preset",
          ...resolveDefinitionBackground(definition)
        };
      })
    ];
  }
  const extraThemes = Object.values(registry?.themes ?? {});
  if (extraThemes.length === 0) {
    return cachedBuiltinMetadata.map((item) => ({ ...item }));
  }
  return [
    ...cachedBuiltinMetadata.map((item) => ({ ...item })),
    ...extraThemes.map((theme): EChartsThemeMetadata => ({
      name: theme.name,
      label: theme.kind === "preset" ? theme.meta.label : theme.name,
      kind: theme.kind,
      ...resolveDefinitionBackground(theme)
    }))
  ];
}

function formatAvailable(registry: CompiledThemeRegistry | undefined): string {
  return listCoreThemes(registry)
    .map((entry) => (entry.name === entry.label ? entry.name : `${entry.name}（${entry.label}）`))
    .join("、");
}

/**
 * 轻量校验主题引用并返回规范主题名（仅检查轻量元数据集合）。
 */
export function resolveCoreThemeReference(
  reference: string,
  registry?: CompiledThemeRegistry
): string {
  const isPath = isThemeFileReference(reference);
  const name = readRegistryEntry(isPath ? registry?.paths : registry?.aliases, reference);
  if (isPath && name === undefined) {
    assertRegistryVersion(registry);
    throw new EChartsFenceError(
      "UNKNOWN_THEME",
      `未知主题引用 ${reference}，可用主题：${formatAvailable(registry)}`
    );
  }
  const canonical = name ?? reference;
  assertRegistryVersion(registry);
  if (!themeNameSchema.safeParse(canonical).success) {
    throw new EChartsFenceError(
      "INVALID_PROTOCOL",
      `主题名 ${canonical} 语法无效：只能包含小写字母、数字与连字符，且以字母开头`
    );
  }
  if (
    isSemantic(canonical) ||
    officialThemeNameSet.has(canonical) ||
    presetSources.has(canonical) ||
    readRegistryEntry(registry?.themes, canonical)
  ) {
    return canonical;
  }
  throw new EChartsFenceError(
    "UNKNOWN_THEME",
    `未知主题 ${canonical}，可用主题：${formatAvailable(registry)}`
  );
}

/**
 * 异步按需解析 ECharts 主题（语义 / 3 预设同步解析；36 套官方原生主题按单主题 chunk 动态加载）。
 */
export async function resolveThemeAsync(
  name: string,
  registry?: CompiledThemeRegistry
): Promise<ResolvedTheme> {
  assertRegistryVersion(registry);
  const parsedName = themeNameSchema.safeParse(name);
  if (!parsedName.success) {
    throw new EChartsFenceError(
      "INVALID_PROTOCOL",
      `主题名 ${name} 语法无效：只能包含小写字母、数字与连字符，且以字母开头`
    );
  }
  if (isSemantic(name)) {
    return { kind: "semantic", name };
  }
  const source = presetSources.get(name);
  if (source !== undefined) {
    return {
      kind: "definition",
      definition: resolvePresetSource(source, presetSources)
    };
  }
  const compiled = readRegistryEntry(registry?.themes, name);
  if (compiled !== undefined) {
    return { kind: "definition", definition: compiled };
  }
  const official = await loadOfficialTheme(name);
  if (official !== undefined) {
    return { kind: "definition", definition: official };
  }
  throw new EChartsFenceError(
    "UNKNOWN_THEME",
    `未知主题 ${name}，可用主题：${formatAvailable(registry)}`
  );
}
