import MarkdownIt from "markdown-it";
import { parseEChartsFence } from "../parse-yaml.js";
import type { CompiledThemeRegistry } from "../theme/compiled-registry.js";
import { fromBuildPath } from "./files.js";

/**
 * 检查宿主显式列出的 Markdown 文件中的 ECharts 围栏。
 *
 * @param source Markdown 原文
 * @param path 供构建诊断使用的文件名
 * @param registry 本次构建的主题注册表
 * @throws ThemeBuildError 某个围栏校验失败时抛出
 */
export function checkThemeReferences(source: string, path: string, registry: CompiledThemeRegistry): void {
  for (const token of new MarkdownIt().parse(source, {})) {
    if (token.type === "fence" && /^echarts(?:\s|$)/iu.test(token.info.trim())) {
      const line = (token.map?.[0] ?? 0) + 1;
      fromBuildPath(`${path}:${line}`, () => parseEChartsFence(token.content, { themeRegistry: registry }));
    }
  }
}
