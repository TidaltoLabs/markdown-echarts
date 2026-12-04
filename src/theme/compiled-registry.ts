import type { ThemeDefinition } from "./schema.js";

/** 项目独立持有的编译期主题注册表，浏览器和 Markdown 解析端共用。 */
export interface CompiledThemeRegistry {
  readonly version: 1;
  readonly themes: Readonly<Record<string, ThemeDefinition>>;
  readonly aliases: Readonly<Record<string, string>>;
  readonly paths: Readonly<Record<string, string>>;
}

/** 判断路径是否使用构建工具支持的纯数据扩展名。 */
export function isThemeSourceFile(path: string): boolean {
  return /\.(?:json|ya?ml)$/iu.test(path);
}

/** 判断围栏值是否为可查表的项目相对路径，路径段保留原有大小写。 */
export function isThemeFileReference(reference: string): boolean {
  if (!reference.startsWith("./") || !isThemeSourceFile(reference)) {
    return false;
  }
  if (/[\\<>:"|?*\u0000-\u001f\u007f]/u.test(reference)) {
    return false;
  }
  return reference.slice(2).split("/").every((part) =>
    part !== "" && part !== "." && part !== ".."
  );
}

/** 只读索引的自有属性，避免从对象原型解析主题。 */
export function readRegistryEntry<T>(
  index: Readonly<Record<string, T>> | undefined,
  key: string
): T | undefined {
  return index !== undefined && Object.hasOwn(index, key) ? index[key] : undefined;
}
