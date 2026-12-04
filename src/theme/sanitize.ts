import {
  defaultEChartsSecurityLimits,
  forbiddenPropertyNames,
  unsafeStringPattern,
  type EChartsSecurityLimits
} from "../security-policy.js";
import { EChartsFenceError, type JsonValue } from "../protocol.js";

/** 主题数据路径，用于错误消息定位 */
function themePath(path: readonly (string | number)[]) {
  return path.length === 0 ? "theme" : `theme.${path.join(".")}`;
}

interface TraversalState {
  nodes: number;
}

/**
 * 递归校验主题值。
 * 与 option 校验的差异：不做顶层键白名单（主题键由引擎按组件类型合并），
 * 也不做 series、toolbox 与 transform 的语义检查。
 */
function assertSafeThemeValue(
  value: unknown,
  path: readonly (string | number)[],
  depth: number,
  state: TraversalState,
  limits: EChartsSecurityLimits,
  authored: boolean
): JsonValue {
  state.nodes += 1;
  if (state.nodes > limits.maxNodes) {
    throw new EChartsFenceError(
      "LIMIT_EXCEEDED",
      `主题节点数量不能超过 ${limits.maxNodes}`
    );
  }
  if (depth > limits.maxDepth) {
    throw new EChartsFenceError(
      "LIMIT_EXCEEDED",
      `主题嵌套深度不能超过 ${limits.maxDepth}`
    );
  }

  if (value === null || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new EChartsFenceError(
        "INVALID_OPTION",
        `${themePath(path)} 必须是有限数值`
      );
    }
    return value;
  }

  if (typeof value === "string") {
    if (value.length > limits.maxStringLength) {
      throw new EChartsFenceError(
        "LIMIT_EXCEEDED",
        `${themePath(path)} 字符串长度不能超过 ${limits.maxStringLength}`
      );
    }
    if (unsafeStringPattern.test(value.trim())) {
      throw new EChartsFenceError(
        "UNSAFE_OPTION",
        `${themePath(path)} 包含被禁止的外部资源或危险 URL`
      );
    }
    return value;
  }

  if (Array.isArray(value)) {
    if (value.length > limits.maxArrayLength) {
      throw new EChartsFenceError(
        "LIMIT_EXCEEDED",
        `${themePath(path)} 数组长度不能超过 ${limits.maxArrayLength}`
      );
    }
    return value.map((item, index) =>
      assertSafeThemeValue(
        item,
        [...path, index],
        depth + 1,
        state,
        limits,
        authored
      )
    );
  }

  if (typeof value === "function") {
    throw new EChartsFenceError(
      "UNSAFE_OPTION",
      `${themePath(path)} 不允许包含函数`
    );
  }

  if (typeof value !== "object") {
    throw new EChartsFenceError(
      "INVALID_OPTION",
      `${themePath(path)} 只能包含 JSON 可序列化值`
    );
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new EChartsFenceError(
      "INVALID_OPTION",
      `${themePath(path)} 必须是普通对象`
    );
  }

  const entries = Object.entries(value);
  if (entries.length > limits.maxObjectKeys) {
    throw new EChartsFenceError(
      "LIMIT_EXCEEDED",
      `${themePath(path)} 属性数量不能超过 ${limits.maxObjectKeys}`
    );
  }

  const normalized: Record<string, JsonValue> = {};
  for (const [key, child] of entries) {
    if (forbiddenPropertyNames.has(key) || (authored && isUnsafeAuthoredField(key, child))) {
      throw new EChartsFenceError(
        "UNSAFE_OPTION",
        `${themePath([...path, key])} 包含禁止属性 ${key}`
      );
    }
    normalized[key] = assertSafeThemeValue(
      child,
      [...path, key],
      depth + 1,
      state,
      limits,
      authored
    );
  }
  return normalized;
}

/**
 * 校验原生主题对象。
 * 拒绝函数、非有限数值、危险 URL 与外部资源、原型污染属性与超限规模；
 * 不校验顶层键白名单 —— 主题键由引擎按组件类型合并，不属于 option。
 *
 * @param value 待校验的主题对象
 * @param limits 规模上限，默认复用 option 的安全上限
 * @returns 归一化后的纯数据对象
 * @throws EChartsFenceError 校验失败时抛出
 */
export function assertSafeNativeTheme(
  value: unknown,
  limits: EChartsSecurityLimits = defaultEChartsSecurityLimits
): Record<string, JsonValue> {
  return normalizeThemeObject(value, limits, false);
}

/** 项目文件的字段会进入 ECharts，表单外观不能借用 HTML 或附加 CSS 通道。 */
function isUnsafeAuthoredField(key: string, value: unknown): boolean {
  return key === "extraCssText" || key === "formatter" ||
    (key === "renderMode" && value === "html");
}

/**
 * 检查项目主题在 schema 解析或继承合并前是否为安全的普通数据对象。
 *
 * @param value 未校验的主题源数据
 * @returns 归一化后的纯数据对象
 * @throws EChartsFenceError 数据不安全或超限时抛出
 */
export function assertSafeAuthoredTheme(value: unknown): Record<string, JsonValue> {
  return normalizeThemeObject(value, defaultEChartsSecurityLimits, true);
}

/** 共用原生引擎和项目主题的纯数据遍历及根对象校验。 */
function normalizeThemeObject(
  value: unknown,
  limits: EChartsSecurityLimits,
  authored: boolean
): Record<string, JsonValue> {
  const normalized = assertSafeThemeValue(
    value,
    [],
    0,
    { nodes: 0 },
    limits,
    authored
  );
  if (
    normalized === null ||
    Array.isArray(normalized) ||
    typeof normalized !== "object"
  ) {
    throw new EChartsFenceError(
      "INVALID_OPTION",
      "主题必须是普通对象"
    );
  }
  return normalized;
}

/** 主题自带 tooltip 附加 CSS 的禁止构造：外部资源、脚本与样式表引入 */
const unsafeExtraCssPattern =
  /url\s*\(|javascript:|expression\s*\(|@import|<\s*\//iu;

/** 主题自带 tooltip 附加 CSS 的长度上限 */
const maxExtraCssTextLength = 512;

/**
 * 校验主题自带的 tooltip 附加 CSS。
 * 内置 preset 的受控样式可注入，用户 option 中的 extraCssText 由管线剥离。
 *
 * @param value 待校验的 CSS 文本
 * @returns 校验通过的 CSS 文本
 * @throws EChartsFenceError 含禁止构造或超长时抛出
 */
export function assertSafeExtraCssText(value: string): string {
  if (value.length > maxExtraCssTextLength) {
    throw new EChartsFenceError(
      "LIMIT_EXCEEDED",
      `tooltip.extraCssText 长度不能超过 ${maxExtraCssTextLength}`
    );
  }
  if (unsafeExtraCssPattern.test(value)) {
    throw new EChartsFenceError(
      "UNSAFE_OPTION",
      "tooltip.extraCssText 包含被禁止的 CSS 构造"
    );
  }
  return value;
}
