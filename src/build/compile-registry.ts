import { isThemeFileReference, type CompiledThemeRegistry } from "../theme/compiled-registry.js";
import { resolvePresetSource } from "../theme/preset-source.js";
import { presetThemeSources } from "../theme/presets/index.js";
import { listThemes } from "../theme/registry.js";
import type { PresetThemeSource, ThemeDefinition } from "../theme/schema.js";
import { ThemeBuildError } from "./diagnostics.js";
import { parseThemeSource, type ThemeSourceFile } from "./theme-sources.js";

/** 把各主题名与别名放到同一个命名空间，避免覆盖内置或项目定义。 */
function reserveName(names: Set<string>, name: string, field: string): void {
  if (names.has(name)) {
    throw new Error(`${field} 的主题名 ${name} 已存在`);
  }
  names.add(name);
}

/**
 * 将项目主题文本编译为已展开的纯数据注册表。
 *
 * @param sources 围栏可引用的项目相对路径及其内容
 * @returns 项目主题、别名和路径的确定性索引
 * @throws ThemeBuildError 包含失败文件以及字段或继承链诊断
 */
export function compileThemeRegistry(sources: readonly ThemeSourceFile[]): CompiledThemeRegistry {
  const names = new Set(listThemes().map(({ name }) => name));
  const aliases = new Map<string, string>();
  const paths = new Map<string, string>();
  const presets = new Map<string, PresetThemeSource>(presetThemeSources.map((source) => [source.name, source]));
  const ordered = [...sources].sort((a, b) => Number(a.path > b.path) - Number(a.path < b.path));
  const entries = ordered.map((source) => {
    try {
      if (!isThemeFileReference(source.path) || paths.has(source.path)) {
        throw new Error("主题文件路径非法或重复");
      }
      const authored = parseThemeSource(source);
      const name = authored.definition.name;
      reserveName(names, name, "name");
      for (const [index, alias] of authored.aliases.entries()) {
        reserveName(names, alias, `meta.aliases.${index}`);
        aliases.set(alias, name);
      }
      if (authored.definition.kind === "preset") {
        presets.set(name, authored.definition);
      }
      paths.set(source.path, name);
      return { path: source.path, definition: authored.definition };
    } catch (error) {
      throw new ThemeBuildError(source.path, error);
    }
  });
  const themes = new Map<string, ThemeDefinition>();
  for (const { path, definition } of entries) {
    try {
      if (definition.kind === "native") {
        themes.set(definition.name, definition);
      } else {
        const resolved = resolvePresetSource(definition, presets);
        // 自定义主题只继承数据样式，内置预设的附加 CSS 权限不随继承转移。
        delete resolved.tokens.tooltip.extraCssText;
        themes.set(definition.name, resolved);
      }
    } catch (error) {
      throw new ThemeBuildError(path, error);
    }
  }
  return {
    version: 1,
    themes: Object.fromEntries(themes),
    aliases: Object.fromEntries(aliases),
    paths: Object.fromEntries(paths)
  };
}
