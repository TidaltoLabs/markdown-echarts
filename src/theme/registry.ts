import { EChartsFenceError } from "../protocol.js";
import {
  isThemeFileReference,
  readRegistryEntry,
  type CompiledThemeRegistry
} from "./compiled-registry.js";
import { resolvePresetSource } from "./preset-source.js";
import { themeNameSchema, type ThemeDefinition } from "./schema.js";
import { officialThemes } from "./official/themes.js";
import { presetThemeSources } from "./presets/index.js";

/** 语义主题名：不指向具体主题定义，渲染期按现有语义处理 */
export const semanticThemeNames = ["document", "light", "dark"] as const;

export type SemanticThemeName = (typeof semanticThemeNames)[number];

/** 语义主题名的可读标签 */
const semanticThemeLabels: Record<SemanticThemeName, string> = {
  document: "跟随文档",
  light: "亮色",
  dark: "暗色"
};

/**
 * 判断是否为语义主题名。
 *
 * @param name 待判断的主题名
 * @returns 是语义主题名时返回 true
 */
export function isSemanticThemeName(
  name: string
): name is SemanticThemeName {
  return (semanticThemeNames as readonly string[]).includes(name);
}

/** 主题解析结果：语义名或已解析的主题定义 */
export type ResolvedTheme =
  | { kind: "semantic"; name: SemanticThemeName }
  | { kind: "definition"; definition: ThemeDefinition };

/** 可用主题条目，用于错误消息与文档 */
export interface ThemeListEntry {
  name: string;
  label: string;
  kind: "semantic" | "native" | "preset";
}

/** 主题扩展元数据，供无头渲染服务暴露能力清单与自动选择兜底底色 */
export interface EChartsThemeMetadata extends ThemeListEntry {
  darkMode: boolean;
  defaultBackground: string;
}

const nativeThemes = new Map(
  officialThemes.map((theme) => [theme.name, theme])
);

const presetSources = new Map(
  presetThemeSources.map((source) => [source.name, source])
);

/** 可用主题的可读列表，用于错误消息 */
function formatAvailableThemes(registry: CompiledThemeRegistry | undefined): string {
  return listThemes(registry)
    .map((entry) =>
      entry.name === entry.label
        ? entry.name
        : `${entry.name}（${entry.label}）`
    )
    .join("、");
}

/**
 * 列出全部可用主题。
 *
 * @param registry 当前项目生成的注册表
 * @returns 语义名、内置与项目主题的可读条目
 */
export function listThemes(registry?: CompiledThemeRegistry): ThemeListEntry[] {
  return [
    ...semanticThemeNames.map((name) => ({
      name,
      label: semanticThemeLabels[name],
      kind: "semantic" as const
    })),
    ...officialThemes.map((theme) => ({
      name: theme.name,
      label: theme.name,
      kind: "native" as const
    })),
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
 * 列出全部可用主题及其明暗基调、默认导出的背景底色元数据。
 *
 * @param registry 当前项目生成的注册表
 * @returns 带明暗标记与默认底色的主题元数据列表
 */
export function describeEChartsThemes(
  registry?: CompiledThemeRegistry
): EChartsThemeMetadata[] {
  const entries = listThemes(registry);
  return entries.map((entry): EChartsThemeMetadata => {
    if (entry.kind === "semantic") {
      const darkMode = entry.name === "dark";
      return {
        ...entry,
        darkMode,
        defaultBackground: darkMode ? "#100c2a" : "#ffffff"
      };
    }
    const resolved = resolveTheme(entry.name, registry) as {
      kind: "definition";
      definition: ThemeDefinition;
    };
    return {
      ...entry,
      ...resolveDefinitionBackground(resolved.definition)
    };
  });
}

/**
 * 校验主题名已注册，不解析继承链也不做 schema 校验。
 * 解析期用它做轻量存在性检查，渲染期才调用 resolveTheme 取定义。
 *
 * @param name 围栏声明的主题名
 * @param registry 当前项目生成的注册表
 * @throws EChartsFenceError 名称语法无效或主题未注册时抛出
 */
export function assertKnownThemeName(name: string, registry?: CompiledThemeRegistry): void {
  assertRegistryVersion(registry);
  const parsedName = themeNameSchema.safeParse(name);
  if (!parsedName.success) {
    throw new EChartsFenceError(
      "INVALID_PROTOCOL",
      `主题名 ${name} 语法无效：只能包含小写字母、数字与连字符，且以字母开头`
    );
  }
  if (isSemanticThemeName(name)) {
    return;
  }
  if (nativeThemes.has(name) || presetSources.has(name) || readRegistryEntry(registry?.themes, name)) {
    return;
  }
  throw new EChartsFenceError(
    "UNKNOWN_THEME",
    `未知主题 ${name}，可用主题：${formatAvailableThemes(registry)}`
  );
}

/**
 * 解析围栏主题名。
 * 语义名保持现有语义；内置主题名返回已解析的定义；未知名称抛错并列出可用主题。
 *
 * @param name 围栏声明的主题名
 * @returns 主题解析结果
 * @throws EChartsFenceError 名称语法无效或主题未注册时抛出
 */
export function resolveTheme(name: string, registry?: CompiledThemeRegistry): ResolvedTheme {
  assertRegistryVersion(registry);
  const parsedName = themeNameSchema.safeParse(name);
  if (!parsedName.success) {
    throw new EChartsFenceError(
      "INVALID_PROTOCOL",
      `主题名 ${name} 语法无效：只能包含小写字母、数字与连字符，且以字母开头`
    );
  }

  if (isSemanticThemeName(name)) {
    return { kind: "semantic", name };
  }

  const native = nativeThemes.get(name);
  if (native !== undefined) {
    return { kind: "definition", definition: native };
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

  throw new EChartsFenceError(
    "UNKNOWN_THEME",
    `未知主题 ${name}，可用主题：${formatAvailableThemes(registry)}`
  );
}

/** 检查 JavaScript 宿主传入的产物版本，避免误读其他版本的索引。 */
function assertRegistryVersion(registry: CompiledThemeRegistry | undefined): void {
  if (registry !== undefined && registry.version !== 1) {
    throw new EChartsFenceError("INVALID_PROTOCOL", "不支持的编译期主题注册表版本");
  }
}

/**
 * 查找围栏名称、别名或路径，保留原有语义名并返回规范主题名。
 *
 * @param reference 围栏里的主题引用
 * @param registry 当前项目生成的注册表
 * @returns 可写入 DOM definition 的规范名
 * @throws EChartsFenceError 找不到主题引用或注册表版本未知时抛出
 */
export function resolveThemeReference(
  reference: string,
  registry?: CompiledThemeRegistry
): string {
  const isPath = isThemeFileReference(reference);
  const name = readRegistryEntry(isPath ? registry?.paths : registry?.aliases, reference);
  if (isPath && name === undefined) {
    assertRegistryVersion(registry);
    throw new EChartsFenceError(
      "UNKNOWN_THEME",
      `未知主题引用 ${reference}，可用主题：${formatAvailableThemes(registry)}`
    );
  }
  const canonical = name ?? reference;
  assertKnownThemeName(canonical, registry);
  return canonical;
}
