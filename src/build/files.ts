import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { defaultMaxYamlSourceBytes } from "../restricted-yaml.js";
import { isThemeSourceFile } from "../theme/compiled-registry.js";
import { ThemeBuildError } from "./diagnostics.js";
import type { ThemeSourceFile } from "./theme-sources.js";

/** 将错误关联到用户指定的位置，保留更内层的源文件诊断。 */
export function fromBuildPath<T>(source: string, action: () => T): T {
  try {
    return action();
  } catch (error) {
    throw error instanceof ThemeBuildError ? error : new ThemeBuildError(source, error);
  }
}

/** 核对路径在目录边界内，避免同名前缀目录被误认为子目录。 */
function assertInside(root: string, path: string): void {
  const prefix = root.endsWith(sep) ? root : root + sep;
  if (path !== root && !path.startsWith(prefix)) {
    throw new Error("路径越出允许的目录");
  }
}

/** 同时核对词法路径和符号链接实际指向的位置。 */
function scopedPath(root: string, input: string): string {
  const path = resolve(root, input);
  assertInside(root, path);
  const real = realpathSync(path);
  assertInside(root, real);
  return real;
}

/**
 * 遍历受限主题目录，用逻辑路径生成引用键，用真实路径执行读取。
 *
 * @param directory 当前真实目录
 * @param reference 当前目录的项目相对引用
 * @param root 允许访问的真实主题目录
 * @param ancestors 当前目录链，用于拒绝符号链接环
 * @param files 收集结果
 */
function collectThemeFiles(
  directory: string,
  reference: string,
  root: string,
  ancestors: Set<string>,
  files: ThemeSourceFile[]
): void {
  if (ancestors.has(directory)) {
    throw new ThemeBuildError(reference, new Error("主题目录存在符号链接环"));
  }
  ancestors.add(directory);
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const key = `${reference}/${entry.name}`;
    fromBuildPath(key, () => {
      const path = scopedPath(root, resolve(directory, entry.name));
      const info = statSync(path);
      if (info.isDirectory()) {
        collectThemeFiles(path, key, root, ancestors, files);
      } else if (info.isFile() && isThemeSourceFile(key)) {
        if (info.size > defaultMaxYamlSourceBytes) {
          throw new Error(`主题文件不能超过 ${defaultMaxYamlSourceBytes} 字节`);
        }
        files.push({ path: key, content: readFileSync(path, "utf8") });
      }
    });
  }
  ancestors.delete(directory);
}

/**
 * 从目录收集构建期主题文件。
 *
 * @param projectRoot 宿主项目的真实根目录
 * @param themeDir 宿主指定的主题源目录
 * @returns 文件文本及其项目相对路径
 * @throws ThemeBuildError 文件系统异常或路径越界时抛出
 */
export function readThemeFiles(projectRoot: string, themeDir: string): ThemeSourceFile[] {
  return fromBuildPath(themeDir, () => {
    const directory = scopedPath(projectRoot, themeDir);
    const logical = relative(projectRoot, resolve(projectRoot, themeDir)).split(sep).join("/");
    const files: ThemeSourceFile[] = [];
    collectThemeFiles(directory, logical ? `./${logical}` : ".", directory, new Set(), files);
    return files;
  });
}

/** 读取宿主显式列出的项目内 Markdown 文件。 */
export function readProjectDocument(projectRoot: string, input: string): string {
  return fromBuildPath(input, () => readFileSync(scopedPath(projectRoot, input), "utf8"));
}
