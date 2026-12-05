import { z } from "zod";
import type { ThemeStats } from "./schema.js";

const statsSchema = z.object({
  categoryCount: z.number(),
  hasBarSeries: z.boolean(),
  hasCartesianAxes: z.boolean(),
  hasDualYAxis: z.boolean(),
  hasPieOrRadar: z.boolean(),
  hasRightYAxis: z.boolean(),
  hasTitle: z.boolean(),
  hasYAxisName: z.boolean(),
  isHorizontalBar: z.boolean(),
  maxCategoryUnits: z.number(),
  maxXAxisNameUnits: z.number(),
  preferItemTooltip: z.boolean(),
  seriesCount: z.number()
} satisfies { [Key in keyof ThemeStats]-?: z.ZodType<ThemeStats[Key]> });

/**
 * 校验 JavaScript 调用方传入的统计形状，保留通过校验的原对象。
 * @param stats 调用方提供的统计
 * @throws TypeError 缺少统计字段或字段类型不符合契约
 */
export function assertThemeStats(stats: unknown): asserts stats is ThemeStats {
  const result = statsSchema.safeParse(stats);
  if (!result.success) {
    const paths = result.error.issues.map(({ path }) => ["stats", ...path].join("."));
    throw new TypeError(`ThemeStats 需要完整的派生统计，无效字段 ${paths.join("、")}。请使用 deriveThemeStats(option)。`);
  }
}
