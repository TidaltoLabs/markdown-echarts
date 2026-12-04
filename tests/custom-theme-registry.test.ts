import MarkdownIt from "markdown-it";
import { describe, expect, it } from "vitest";
import { compileThemeRegistry } from "../src/build/compile-registry.js";
import { ThemeBuildError } from "../src/build/diagnostics.js";
import {
  assertKnownThemeName,
  listThemes,
  markdownItECharts,
  parseEChartsFence,
  resolveTheme,
  type CompiledThemeRegistry
} from "../src/index.js";
import type { ThemeSourceFile } from "../src/build/theme-sources.js";

/** 以同一围栏检查规范名、别名和路径的归一化。 */
function chart(ref: string): string {
  return `theme: ${JSON.stringify(ref)}\noption:\n  series: [{type: bar, data: [5]}]\n`;
}

/** 构造继承内置 preset 的主题文本。 */
function preset(name: string, overrides: Record<string, unknown> = {}): ThemeSourceFile {
  return {
    path: `./themes/${name}.json`,
    content: JSON.stringify({
      kind: "preset",
      name,
      extends: "aurora-glass",
      meta: { label: name, mode: "light" },
      ...overrides
    })
  };
}

/** 构造最小原生主题。 */
function native(name: string, overrides: Record<string, unknown> = {}): ThemeSourceFile {
  return {
    path: `./themes/${name}.json`,
    content: JSON.stringify({
      kind: "native", name, tokens: {}, native: { color: ["#814392"] }, ...overrides
    })
  };
}

describe("编译项目主题注册表", () => {
  it("继承多级 preset，保留缺省字段并整段替换调色板", () => {
    const brand = preset("brand", {
      meta: { label: "企业配色", mode: "light", aliases: ["brand-alt", "default"] },
      tokens: { colors: { palette: [{ solid: "#382579" }] } }
    });
    const report = preset("report", { extends: "brand", tokens: { series: { bar: { maxWidth: 24 } } } });
    const registry = compileThemeRegistry([report, brand]);
    expect(registry).toStrictEqual(compileThemeRegistry([brand, report]));
    expect(registry.aliases).toEqual({ "brand-alt": "brand", default: "brand" });
    expect(registry.themes.report).toMatchObject({
      tokens: {
        colors: { palette: [{ solid: "#382579" }] },
        series: { bar: { shadow: true, maxWidth: 24 } }
      }
    });
    expect(registry.themes.brand).not.toHaveProperty("meta.aliases");
    expect(registry.themes.brand).not.toHaveProperty("tokens.tooltip.extraCssText");
    expect(resolveTheme("aurora-glass")).toHaveProperty("definition.tokens.tooltip.extraCssText");
  });

  it("读取 Unicode 和空格目录下的 YAML，并供原生引擎直接消费", () => {
    const registry = compileThemeRegistry([
      { path: "./主题 配置/基础.YML", content: 'kind: native\nname: plain\ntokens: {}\nnative:\n  color: ["#123456"]\n' },
      native("annotated", { meta: { aliases: ["native-alt"] } })
    ]);
    expect(parseEChartsFence(chart("./主题 配置/基础.YML"), { themeRegistry: registry }).theme).toBe("plain");
    expect(parseEChartsFence(chart("native-alt"), { themeRegistry: registry }).theme).toBe("annotated");
    expect(resolveTheme("plain", registry)).toMatchObject({
      kind: "definition", definition: { kind: "native", native: { color: ["#123456"] } }
    });
    expect(listThemes(registry)).toContainEqual({ name: "plain", kind: "native", label: "plain" });
  });

  it.each([
    [preset("dark"), /name 的主题名 dark 已存在/u],
    [preset("vintage"), /name 的主题名 vintage 已存在/u],
    [preset("aurora-glass"), /name 的主题名 aurora-glass 已存在/u],
    [preset("a", { meta: { label: "A", mode: "light", aliases: ["document"] } }), /meta\.aliases\.0/u],
    [preset("a", { meta: { label: "A", mode: "light", aliases: ["vintage"] } }), /meta\.aliases\.0/u],
    [preset("a", { meta: { label: "A", mode: "light", aliases: ["a"] } }), /meta\.aliases\.0/u],
    [preset("a", { meta: { label: "A", mode: "light", aliases: ["alt", "alt"] } }), /meta\.aliases\.1/u]
  ] as const)("拒绝名称或别名覆盖 %#", (source, message) => {
    expect(() => compileThemeRegistry([source])).toThrow(expect.objectContaining({
      name: "ThemeBuildError", source: source.path, message: expect.stringMatching(message)
    }));
  });

  it("拒绝两个文件声明同一个名称，并识别项目名与别名冲突", () => {
    const first = preset("a", { meta: { label: "A", mode: "light", aliases: ["b"] } });
    expect(() => compileThemeRegistry([first, preset("b")])).toThrow(/name 的主题名 b 已存在/u);
    expect(() => compileThemeRegistry([first, { ...first, path: "./themes/second.json" }]))
      .toThrow(/name 的主题名 a 已存在/u);
    expect(() => compileThemeRegistry([first, first])).toThrow(/主题文件路径非法或重复/u);
  });

  it.each([
    "../themes/brand.yaml", "./themes/../brand.yaml", "./themes//brand.yaml",
    "./themes/./brand.yaml", "themes/brand.yaml", "./themes\\brand.yaml",
    "./themes/brand.js", "./themes/brand?.yaml"
  ])("拒绝非法项目相对路径 %s", (path) => {
    expect(() => compileThemeRegistry([{ ...preset("brand"), path }])).toThrow(/主题文件路径非法或重复/u);
  });

  it.each([
    [preset("brand", { extends: "missing" }), /继承的基线 missing 未注册/u],
    [preset("brand", { extends: "brand" }), /继承链成环/u],
    [preset("brand", { extends: "vintage" }), /继承的基线 vintage 未注册/u],
    [preset("brand", { tokens: { colors: { palette: [] } } }), /tokens\.colors\.palette/u],
    [preset("brand", { tokens: { nonexistent: true } }), /tokens/u],
    [native("plain", { extends: "vintage" }), /extends/u],
    [native("plain", { tokens: null }), /tokens/u],
    [native("plain", { meta: { aliases: "bad" } }), /meta\.aliases/u]
  ] as const)("报告源字段或继承错误 %#", (source, message) => {
    expect(() => compileThemeRegistry([source])).toThrow(message);
  });

  it("报告跨文件的继承环", () => {
    const first = preset("first", { extends: "last" });
    const last = preset("last", { extends: "first" });
    expect(() => compileThemeRegistry([last, first])).toThrow(/first 的继承链成环/u);
  });

  it.each([
    [native("native", { native: { tooltip: { extraCssText: "color: red" } } }), /extraCssText/u],
    [native("native", { native: { tooltip: { formatter: "{b}" } } }), /formatter/u],
    [native("native", { native: { tooltip: { renderMode: "html" } } }), /renderMode/u],
    [native("native", { native: { title: { subtext: "https://example.invalid" } } }), /外部资源/u],
    [native("native", { native: { constructor: {} } }), /禁止属性 constructor/u],
    [preset("brand", { tokens: { tooltip: { extraCssText: "color: red" } } }), /extraCssText/u],
    [{ path: "./themes/bad.json", content: "{" }, /bad\.json/u],
    [{ path: "./themes/bad.yaml", content: "kind: native\nkind: preset" }, /unique/u],
    [{ path: "./themes/bad.yaml", content: "tokens: &t {}\nnative: *t" }, /锚点/u],
    [{ path: "./themes/big.json", content: " ".repeat(512 * 1024 + 1) }, /主题 JSON 不能超过/u]
  ] as const)("构建前拒绝不安全或非法的项目数据 %#", (source, message) => {
    expect(() => compileThemeRegistry([source])).toThrow(message);
  });

  it("允许原生富文本提示并提供独立的原始异常诊断", () => {
    expect(compileThemeRegistry([
      native("plain", { native: { tooltip: { renderMode: "richText" } } })
    ]).themes.plain).toMatchObject({ native: { tooltip: { renderMode: "richText" } } });
    expect(new ThemeBuildError("文件", "写入失败").message).toBe("文件：写入失败");
  });
});

describe("两端共享生成注册表", () => {
  const registry = compileThemeRegistry([
    preset("brand", { meta: { label: "企业配色", mode: "light", aliases: ["brand-alt"] } })
  ]);

  it("沿 markdown-it 公开入口序列化同一规范名，不嵌入定义", () => {
    const markdown = new MarkdownIt().use(markdownItECharts, { parse: { themeRegistry: registry } });
    const html = ["brand", "brand-alt", "./themes/brand.json"].map((ref) =>
      markdown.render(`\`\`\`echarts\n${chart(ref)}\`\`\`\n`)
    );
    expect(new Set(html).size).toBe(1);
    expect(html[0]).toContain("&quot;theme&quot;:&quot;brand&quot;");
    expect(html[0]).not.toContain("palette");
    expect(resolveTheme("brand", registry)).toMatchObject({ kind: "definition", definition: { name: "brand" } });
  });

  it("隔离项目主题并保持内置语义名，拒绝已不存在的项目引用", () => {
    const other = compileThemeRegistry([preset("another")]);
    expect(parseEChartsFence(chart("dark"), { themeRegistry: registry }).theme).toBe("dark");
    expect(() => parseEChartsFence(chart("brand"), { themeRegistry: other })).toThrow(/未知主题 brand/u);
    expect(() => parseEChartsFence(chart("./themes/missing.yml"), { themeRegistry: registry }))
      .toThrow(/未知主题引用 .*企业配色/u);
    expect(() => parseEChartsFence(chart("./themes/brand.json"))).toThrow(/未知主题引用/u);
    expect(() => assertKnownThemeName("constructor", registry)).toThrow(/未知主题 constructor/u);
  });

  it("拒绝 JavaScript 宿主传来的未知产物版本", () => {
    const wrong = { ...registry, version: 2 } as unknown as CompiledThemeRegistry;
    expect(() => parseEChartsFence(chart("brand"), { themeRegistry: wrong })).toThrow(/注册表版本/u);
    expect(() => parseEChartsFence(chart("./themes/no.yml"), { themeRegistry: wrong })).toThrow(/注册表版本/u);
    expect(() => resolveTheme("brand", wrong)).toThrow(/注册表版本/u);
  });
});
