import { officialThemeMetadata } from "./official/metadata.js";
import { presetThemeSources } from "./presets/index.js";
import type { CompiledThemeRegistry } from "./compiled-registry.js";
import type { EChartsThemeMetadata, ThemeListEntry } from "./registry.js";
import type { PresetThemeSource, ThemeDefinition } from "./schema.js";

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

function resolvePresetSourceMetadata(source: PresetThemeSource): {
  darkMode: boolean;
  defaultBackground: string;
} {
  const darkMode = source.meta.mode === "dark";
  let cur: PresetThemeSource | undefined = source;
  while (cur) {
    const exportBg = cur.tokens?.colors?.exportBg;
    if (exportBg) {
      return { darkMode, defaultBackground: exportBg };
    }
    cur = cur.extends ? presetSources.get(cur.extends) : undefined;
  }
  return { darkMode, defaultBackground: darkMode ? "#0f172a" : "#ffffff" };
}

/**
 * 轻量列出全部可用主题（零 `zod`、零 7,200+ 行官方主题对象静态依赖）。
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
 * 轻量获取全部可用主题扩展元数据（内置部分模块级缓存，零 `zod` 与官方大对象依赖）。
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
      ...presetThemeSources.map((source): EChartsThemeMetadata => ({
        name: source.name,
        label: source.meta.label,
        kind: "preset",
        ...resolvePresetSourceMetadata(source)
      }))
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

export { resolvePresetSourceMetadata };
