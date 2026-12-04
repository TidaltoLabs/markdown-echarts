import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { CompiledThemeRegistry } from "../theme/compiled-registry.js";
import { compileThemeRegistry } from "./compile-registry.js";
import { fromBuildPath, readProjectDocument, readThemeFiles } from "./files.js";
import { checkThemeReferences } from "./markdown.js";

export { compileThemeRegistry } from "./compile-registry.js";
export { ThemeBuildError } from "./diagnostics.js";
export type { ThemeSourceFile } from "./theme-sources.js";

/** 主题源目录及产物路径以项目根目录为基准。 */
export interface CompileThemesOptions {
  readonly projectRoot?: string | undefined;
  readonly themeDir: string;
  readonly outputFile: string;
  readonly markdown?: readonly string[];
}

const declaration = [
  'import type { CompiledThemeRegistry } from "@tidaltolabs/markdown-echarts";',
  "declare const registry: CompiledThemeRegistry;",
  "export default registry;",
  ""
].join("\n");

/** 同目录改名发布完整文件，并在内容相同时避免触发宿主监听。 */
function writeAtomic(path: string, content: string): void {
  if (existsSync(path) && readFileSync(path, "utf8") === content) {
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  const temporary = mkdtempSync(join(dirname(path), ".markdown-echarts-"));
  try {
    const staged = join(temporary, "output");
    writeFileSync(staged, content, "utf8");
    renameSync(staged, path);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

/**
 * 在构建期检查主题和显式列出的 Markdown，生成 ESM 注册表与声明配对。
 *
 * @param options 源目录、项目根目录、输出文件及可选的 Markdown 文件
 * @returns 两端可共用的纯数据注册表
 * @throws ThemeBuildError 路径、源定义、围栏或写入失败时抛出
 */
export function compileThemes(options: CompileThemesOptions): CompiledThemeRegistry {
  const rootOption = options.projectRoot ?? process.cwd();
  const projectRoot = fromBuildPath(rootOption, () => realpathSync(rootOption));
  const output = resolve(projectRoot, options.outputFile);
  fromBuildPath(output, () => {
    if (!output.endsWith(".mjs")) {
      throw new Error("注册表输出文件必须使用 .mjs 后缀");
    }
  });
  const registry = compileThemeRegistry(readThemeFiles(projectRoot, options.themeDir));
  for (const path of options.markdown ?? []) {
    checkThemeReferences(readProjectDocument(projectRoot, path), path, registry);
  }
  const typesPath = output.slice(0, -4) + ".d.mts";
  // 声明与注册表内容无关，固定版本的声明与上一份完整数据兼容。
  fromBuildPath(typesPath, () => writeAtomic(typesPath, declaration));
  fromBuildPath(output, () => writeAtomic(output, `export default ${JSON.stringify(registry, null, 2)};\n`));
  return registry;
}
