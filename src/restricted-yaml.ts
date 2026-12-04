import { isAlias, isMap, isScalar, isSeq, parseDocument } from "yaml";
import type { Pair, ParsedNode } from "yaml";
import { EChartsFenceError } from "./protocol.js";

export const defaultMaxYamlSourceBytes = 512 * 1024;

/** 禁止 YAML 节点通过标签、锚点或别名改变纯数据解释。 */
function inspectYamlNode(node: ParsedNode | null | undefined): void {
  if (!node) {
    return;
  }
  if (isAlias(node)) {
    throw new EChartsFenceError("YAML_ALIAS_NOT_ALLOWED", "ECharts YAML 不允许使用别名");
  }
  if (node.anchor !== undefined) {
    throw new EChartsFenceError("YAML_ANCHOR_NOT_ALLOWED", "ECharts YAML 不允许使用锚点");
  }
  if (node.tag !== undefined) {
    throw new EChartsFenceError("YAML_TAG_NOT_ALLOWED", "ECharts YAML 不允许使用显式标签");
  }
  if (isMap(node)) {
    for (const pair of node.items as Pair<ParsedNode, ParsedNode>[]) {
      inspectYamlNode(pair.key);
      inspectYamlNode(pair.value);
    }
    return;
  }
  if (isSeq(node)) {
    for (const item of node.items) {
      inspectYamlNode(item);
    }
    return;
  }
  if (!isScalar(node)) {
    throw new EChartsFenceError("INVALID_YAML", "ECharts YAML 包含无法识别的节点");
  }
}

/**
 * 受限解析围栏或主题 YAML。保留解析器错误，交给围栏或构建入口附加上下文。
 *
 * @param source UTF-8 文本
 * @param maxSourceBytes 来源大小限制
 * @returns 未经过业务契约校验的纯数据
 * @throws EChartsFenceError YAML 非法或超出限制时抛出
 */
export function parseRestrictedYaml(source: string, maxSourceBytes: number): unknown {
  if (new TextEncoder().encode(source).byteLength > maxSourceBytes) {
    throw new EChartsFenceError(
      "SOURCE_TOO_LARGE",
      `ECharts YAML 不能超过 ${maxSourceBytes} 字节`
    );
  }
  const document = parseDocument(source, {
    schema: "core",
    strict: true,
    uniqueKeys: true,
    prettyErrors: true
  });
  if (document.errors.length > 0) {
    throw new EChartsFenceError(
      "INVALID_YAML",
      document.errors.map((error) => error.message).join("；")
    );
  }
  inspectYamlNode(document.contents);
  try {
    return document.toJS({ maxAliasCount: 0, mapAsMap: false });
  } catch (error) {
    throw new EChartsFenceError(
      "INVALID_YAML",
      error instanceof Error ? error.message : "ECharts YAML 解析失败",
      { cause: error }
    );
  }
}
