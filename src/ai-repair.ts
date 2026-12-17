const FENCE_WRAPPER_RE =
  /^\s*`{3,}(?:echarts|yaml|yml|json)?[ \t]*\n(.*?)\n`{3,}\s*$/is;
const ZERO_WIDTH_RE = /[\u200b\ufeff]/g;
const FULLWIDTH_COLON_KEY_RE = /^([ \t]*)([A-Za-z_][A-Za-z0-9_-]*)[ \t]*：(.*)$/;

/**
 * 对大模型生成的 ECharts YAML 围栏源码执行无歧义安全预清洗：
 * 1. 剥离外层误套的 ```echarts / ```yaml 围栏；
 * 2. 清除零宽字符并将制表符替换为 2 个空格；
 * 3. 将字段名后误用的中文全角冒号 `：` 纠正为标准 YAML `:`。
 *
 * @param source - 原始 ECharts YAML 源码
 * @returns 预清洗后的源码
 */
export function repairAiEChartsYaml(source: string): string {
  let text = source
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replace(ZERO_WIDTH_RE, "");

  const fenceMatch = FENCE_WRAPPER_RE.exec(text.trim());
  if (fenceMatch?.[1] !== undefined) {
    text = fenceMatch[1];
  }

  const lines = text.split("\n").map((line) => {
    const expanded = line.replaceAll("\t", "  ");
    const m = FULLWIDTH_COLON_KEY_RE.exec(expanded);
    if (m) {
      const rest = m[3]!.trimStart();
      return rest ? `${m[1]}${m[2]}: ${rest}` : `${m[1]}${m[2]}:`;
    }
    return expanded;
  });

  return lines.join("\n").trim();
}
