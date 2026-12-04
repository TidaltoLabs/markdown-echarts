import type { JsonValue } from "../protocol.js";

/** JSON 对象类型别名 */
export type JsonObject = Record<string, JsonValue>;

/**
 * 判断值是否为普通 JSON 对象。
 *
 * @param value 待判断的值
 * @returns 是普通对象时返回 true
 */
export function isJsonObject(
  value: JsonValue | undefined
): value is JsonObject {
  return (
    value !== null &&
    value !== undefined &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/**
 * 把可能是对象或数组的组件配置统一成对象数组。
 *
 * @param value 组件配置
 * @returns 对象数组；不是对象或数组时返回空数组
 */
export function toObjectList(value: JsonValue | undefined): JsonObject[] {
  if (Array.isArray(value)) {
    return value.filter(isJsonObject);
  }
  return isJsonObject(value) ? [value] : [];
}

/**
 * 取对象值；不是对象时返回空对象，便于逐键合并。
 *
 * @param value 组件配置
 * @returns 对象本身或空对象
 */
export function ensureObject(value: JsonValue | undefined): JsonObject {
  return isJsonObject(value) ? value : {};
}

/**
 * 只补入目标中不存在的键。
 * 「尊重显式样式」的统一实现：键已存在（包括显式设为 null）即跳过。
 *
 * @param target 目标对象
 * @param defaults 待补入的默认值，值为 undefined 的键会被忽略
 * @returns 补入后的新对象，不修改入参
 */
export function withDefaults(
  target: JsonObject,
  defaults: Record<string, JsonValue | undefined>
): JsonObject {
  const result: JsonObject = { ...target };
  for (const [key, value] of Object.entries(defaults)) {
    if (value === undefined || key in result) {
      continue;
    }
    result[key] = value;
  }
  return result;
}

/**
 * 深拷贝 JSON 值。管线入口用它保证不修改入参。
 *
 * @param value 待拷贝的值
 * @returns 深拷贝结果
 */
export function cloneJsonValue(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(cloneJsonValue);
  }
  if (isJsonObject(value)) {
    const result: JsonObject = {};
    for (const [key, child] of Object.entries(value)) {
      result[key] = cloneJsonValue(child);
    }
    return result;
  }
  return value;
}

/**
 * 计算文本的字符宽单位：非 ASCII 计 1，ASCII 计 0.56。
 *
 * @param text 文本
 * @returns 字符宽单位总数
 */
export function textWidthUnits(text: string): number {
  let units = 0;
  for (const character of text) {
    units += character > "\u007f" ? 1 : 0.56;
  }
  return units;
}

/**
 * 判断轴是否为类目轴：显式声明类型，或未声明类型但带 data 数组。
 *
 * @param axis 轴配置
 * @returns 是类目轴时返回 true
 */
export function isCategoryAxis(axis: JsonObject): boolean {
  if (axis.type === "category") {
    return true;
  }
  return axis.type === undefined && Array.isArray(axis.data);
}
