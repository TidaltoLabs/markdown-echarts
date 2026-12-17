import { z } from "zod";
import {
  EChartsFenceError,
  echartsFenceSpecSchema,
  type NormalizedEChartsFenceSpec
} from "./protocol.js";
import { repairAiEChartsYaml } from "./ai-repair.js";
import { normalizeFenceSpecData } from "./normalize-spec.js";
import { defaultMaxYamlSourceBytes, parseRestrictedYaml } from "./restricted-yaml.js";
import type { EChartsSecurityLimits } from "./security-policy.js";
import { isThemeFileReference, type CompiledThemeRegistry } from "./theme/compiled-registry.js";
import { resolveThemeReference } from "./theme/registry.js";
import { themeNameSchema } from "./theme/schema.js";
import { formatZodIssues } from "./zod-issues.js";

export interface ParseEChartsFenceOptions {
  maxSourceBytes?: number;
  securityLimits?: EChartsSecurityLimits;
  themeRegistry?: CompiledThemeRegistry;
  repairAiYaml?: boolean;
}

export const defaultMaxEChartsFenceSourceBytes = defaultMaxYamlSourceBytes;

const sourceFenceSchema = echartsFenceSpecSchema.extend({
  theme: themeNameSchema.or(z.string().refine(isThemeFileReference)).default("document")
});

/**
 * 将围栏的主题引用归一为规范名，返回可安全序列化到 DOM 的配置。
 *
 * @param source 围栏 YAML
 * @param options 解析限制与宿主的编译期注册表
 * @returns 已校验、已归一化的围栏数据
 * @throws EChartsFenceError 围栏、主题引用或图表配置非法时抛出
 */
export function parseEChartsFence(
  source: string,
  options: ParseEChartsFenceOptions = {}
): NormalizedEChartsFenceSpec {
  const preparedSource =
    options.repairAiYaml === false ? source : repairAiEChartsYaml(source);
  const parsed = parseRestrictedYaml(
    preparedSource,
    options.maxSourceBytes ?? defaultMaxEChartsFenceSourceBytes
  );
  const result = sourceFenceSchema.safeParse(parsed);
  if (!result.success) {
    throw new EChartsFenceError("INVALID_PROTOCOL", formatZodIssues(result.error));
  }
  const theme = resolveThemeReference(result.data.theme, options.themeRegistry);
  return normalizeFenceSpecData({ ...result.data, theme }, options.securityLimits);
}
