import { EChartsFenceError } from "../protocol.js";
import { formatZodIssues } from "../zod-issues.js";
import {
  presetThemeDefinitionSchema,
  type PresetThemeDefinition,
  type PresetThemeSource,
  type PresetTokens
} from "./schema.js";

function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/**
 * 深合并：对象递归合并，数组整段替换，undefined 不覆盖。
 * palette、borderRadius、radius 等数组整段替换，
 * 避免继承主题出现基线色与覆写色混合的色板。
 */
function deepMerge(
  base: Record<string, unknown>,
  override: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) {
      continue;
    }
    const current = result[key];
    if (isPlainObject(current) && isPlainObject(value)) {
      result[key] = deepMerge(current, value);
      continue;
    }
    result[key] = value;
  }
  return result;
}

/**
 * 解析 preset 源定义的继承链，产出完整的 preset 主题定义。
 * 合并结果用完整契约校验，缺失字段在此暴露而非静默降级。
 *
 * @param source 源定义
 * @param sources 可继承的内置与项目预设
 * @param visited 继承链上已访问的主题名，用于环检测
 * @returns 完整的 preset 主题定义
 * @throws EChartsFenceError 继承链成环、基线未注册或合并结果不完整时抛出
 */
export function resolvePresetSource(
  source: PresetThemeSource,
  sources: ReadonlyMap<string, PresetThemeSource>,
  visited = new Set<string>()
): PresetThemeDefinition {
  if (visited.has(source.name)) {
    throw new EChartsFenceError(
      "INVALID_PROTOCOL",
      `主题 ${source.name} 的继承链成环`
    );
  }
  visited.add(source.name);

  let baseTokens: PresetTokens | undefined;
  if (source.extends !== undefined) {
    const base = sources.get(source.extends);
    if (base === undefined) {
      throw new EChartsFenceError(
        "UNKNOWN_THEME",
        `主题 ${source.name} 继承的基线 ${source.extends} 未注册`
      );
    }
    baseTokens = resolvePresetSource(base, sources, visited).tokens;
  }

  const tokens =
    baseTokens === undefined
      ? source.tokens
      : deepMerge(
          baseTokens as Record<string, unknown>,
          (source.tokens ?? {}) as Record<string, unknown>
        );

  const candidate = {
    name: source.name,
    version: source.version,
    extends: source.extends,
    kind: "preset" as const,
    meta: source.meta,
    tokens
  };

  const parsed = presetThemeDefinitionSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new EChartsFenceError(
      "INVALID_PROTOCOL",
      `主题 ${source.name} 定义不完整：${formatZodIssues(parsed.error)}`
    );
  }
  return parsed.data;
}
