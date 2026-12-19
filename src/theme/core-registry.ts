import { EChartsFenceError } from "../protocol.js";
import {
  isThemeFileReference,
  readRegistryEntry,
  type CompiledThemeRegistry
} from "./compiled-registry.js";
import {
  coreSemanticThemeNames,
  describeCoreEChartsThemes,
  listCoreThemes,
  type CoreSemanticThemeName
} from "./core-metadata.js";
import { loadOfficialTheme } from "./official/loader.js";
import { officialThemeNameSet } from "./official/metadata.js";
import { resolvePresetSource } from "./preset-source.js";
import { presetThemeSources } from "./presets/index.js";
import { themeNameSchema } from "./schema.js";
import type { ResolvedTheme } from "./registry.js";

export {
  coreSemanticThemeNames,
  describeCoreEChartsThemes,
  listCoreThemes,
  type CoreSemanticThemeName
};

const presetSources = new Map(
  presetThemeSources.map((source) => [source.name, source])
);

function isSemantic(name: string): name is CoreSemanticThemeName {
  return (coreSemanticThemeNames as readonly string[]).includes(name);
}

function assertRegistryVersion(registry: CompiledThemeRegistry | undefined): void {
  if (registry !== undefined && registry.version !== 1) {
    throw new EChartsFenceError("INVALID_PROTOCOL", "不支持的编译期主题注册表版本");
  }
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
