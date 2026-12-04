import { ensureObject, type JsonObject } from "../json.js";
import type { ThemePipelineStage } from "../pipeline.js";
import { assertSafeExtraCssText } from "../sanitize.js";

/** 危险 formatter 构造：HTML 标签、事件属性与脚本协议 */
const unsafeFormatterPattern = /<|on\w+\s*=|javascript:/iu;

/**
 * Stage 900 · 安全净化。
 * 无条件覆写，不受「尊重显式样式」约束：
 * 强制 richText、剥离用户 extraCssText 并注入主题受控值、过滤危险 formatter。
 */
export const securitySanitizeStage: ThemePipelineStage = {
  name: "security-sanitize",
  order: 900,
  apply(option, { definition }) {
    const tooltip: JsonObject = { ...ensureObject(option.tooltip) };
    tooltip.renderMode = "richText";
    delete tooltip.extraCssText;
    const extraCssText = definition.tokens.tooltip.extraCssText;
    if (extraCssText !== undefined) {
      tooltip.extraCssText = assertSafeExtraCssText(extraCssText);
    }
    const formatter = tooltip.formatter;
    if (
      typeof formatter === "string" &&
      unsafeFormatterPattern.test(formatter)
    ) {
      delete tooltip.formatter;
    }
    return { ...option, tooltip };
  }
};
