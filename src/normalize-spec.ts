import {
  DEFAULT_ECHARTS_FENCE_HEIGHT,
  type EChartsFenceSpec,
  type NormalizedEChartsFenceSpec
} from "./protocol.js";
import {
  defaultEChartsSecurityLimits,
  normalizeAndValidateEChartsOption,
  type EChartsSecurityLimits
} from "./security-policy.js";
import {
  validateAndApplyEChartsOptionDefaults
} from "./semantic-validator.js";

/**
 * 把已通过协议校验的围栏数据归一化为渲染用规格。
 * 解析期（YAML）与渲染期（DOM definition 节点）共用，避免两处逻辑漂移。
 *
 * 协议 schema 校验由调用方负责 —— 两处的错误消息不同。
 *
 * @param data 已通过 echartsFenceSpecSchema 校验的数据
 * @param limits option 安全上限，默认使用全局上限
 * @returns 归一化后的围栏规格
 * @throws EChartsFenceError option 未通过安全或语义校验时抛出
 */
export function normalizeFenceSpecData(
  data: EChartsFenceSpec,
  limits: EChartsSecurityLimits = defaultEChartsSecurityLimits
): NormalizedEChartsFenceSpec {
  const normalized: NormalizedEChartsFenceSpec = {
    version: data.version,
    theme: data.theme,
    option: validateAndApplyEChartsOptionDefaults(
      normalizeAndValidateEChartsOption(data.option, limits)
    )
  };
  if (data.height !== undefined) {
    normalized.height = data.height;
  } else if (data.aspectRatio === undefined) {
    normalized.height = DEFAULT_ECHARTS_FENCE_HEIGHT;
  }
  if (data.aspectRatio !== undefined) {
    normalized.aspectRatio = data.aspectRatio;
  }
  if (data.caption !== undefined) {
    normalized.caption = data.caption;
  }
  return normalized;
}
