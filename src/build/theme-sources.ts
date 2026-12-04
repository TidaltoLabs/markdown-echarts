import { z } from "zod";
import { defaultMaxYamlSourceBytes, parseRestrictedYaml } from "../restricted-yaml.js";
import type { NativeThemeDefinition, PresetThemeSource } from "../theme/schema.js";
import {
  nativeThemeDefinitionSchema,
  presetThemeDefinitionSchema,
  themeMetaSchema,
  themeNameSchema
} from "../theme/schema.js";
import { assertSafeAuthoredTheme } from "../theme/sanitize.js";
import { formatZodIssues } from "../zod-issues.js";

/** 项目根目录相对路径与已经读取的文件内容。 */
export interface ThemeSourceFile {
  readonly path: string;
  readonly content: string;
}

/** 已检查为纯数据的主题源，别名由构建器保留在独立的索引里。 */
export interface AuthoredTheme {
  readonly definition: NativeThemeDefinition | PresetThemeSource;
  readonly aliases: readonly string[];
}

const aliasesSchema = z.array(themeNameSchema).default([]);
const authoredThemeSchema = z.discriminatedUnion("kind", [
  nativeThemeDefinitionSchema.omit({ extends: true }).extend({
    meta: z.strictObject({ aliases: aliasesSchema }).optional()
  }),
  presetThemeDefinitionSchema.extend({
    meta: themeMetaSchema.extend({ aliases: aliasesSchema }),
    // 此处只收集差异对象，完整 Token schema 的默认值要等继承完成后应用。
    tokens: z.record(z.string(), z.unknown()).optional()
  })
]);

/** 在读取文本后再次核对大小，防止文件在初次检查后发生变化。 */
function parseJsonTheme(content: string): unknown {
  if (new TextEncoder().encode(content).byteLength > defaultMaxYamlSourceBytes) {
    throw new Error(`主题 JSON 不能超过 ${defaultMaxYamlSourceBytes} 字节`);
  }
  return JSON.parse(content);
}

/**
 * 读取主题源的契约形状，文件位置由外层构建器附到诊断。
 *
 * @param source 项目相对引用与文件内容
 * @returns 主题定义及待索引的别名
 * @throws Error 文件格式、安全字段或源契约非法时抛出
 */
export function parseThemeSource(source: ThemeSourceFile): AuthoredTheme {
  const value: unknown = source.path.toLowerCase().endsWith(".json")
    ? parseJsonTheme(source.content)
    : parseRestrictedYaml(source.content, defaultMaxYamlSourceBytes);
  const parsed = authoredThemeSchema.safeParse(assertSafeAuthoredTheme(value));
  if (!parsed.success) {
    throw new Error(formatZodIssues(parsed.error));
  }
  const data = parsed.data;
  if (data.kind === "native") {
    const { meta, ...definition } = data;
    return { definition, aliases: meta?.aliases ?? [] };
  }
  const { aliases, ...meta } = data.meta;
  // 源 tokens 保留缺省，完整类型由共享的 preset 解析器在继承后验证。
  return { definition: { ...data, meta } as PresetThemeSource, aliases };
}
