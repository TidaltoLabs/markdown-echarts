import { describe, expect, it } from "vitest";
import { EChartsFenceError } from "../src/protocol.js";
import { officialThemes } from "../src/theme/official/themes.js";
import {
  listThemes,
  resolveTheme
} from "../src/theme/registry.js";
import {
  assertSafeExtraCssText,
  assertSafeNativeTheme
} from "../src/theme/sanitize.js";

/** 断言解析结果为 preset 定义并收窄类型 */
function expectPreset(name: string) {
  const resolved = resolveTheme(name);
  if (resolved.kind !== "definition") {
    throw new Error(`${name} 应解析为主题定义`);
  }
  if (resolved.definition.kind !== "preset") {
    throw new Error(`${name} 应为 preset 主题`);
  }
  return resolved.definition;
}

describe("主题注册表", () => {
  it("内置 36 个官方主题，dark 改名为 dark-classic", () => {
    expect(officialThemes).toHaveLength(36);
    const names = officialThemes.map((theme) => theme.name);
    expect(names).toContain("dark-classic");
    expect(names).not.toContain("dark");
  });

  it("36 个官方主题都提取到了调色板", () => {
    for (const theme of officialThemes) {
      expect(theme.tokens.colors?.palette?.length).toBeGreaterThan(0);
    }
  });

  it("语义名解析为语义结果，不指向具体定义", () => {
    for (const name of ["document", "light", "dark"]) {
      const resolved = resolveTheme(name);
      expect(resolved.kind).toBe("semantic");
      if (resolved.kind === "semantic") {
        expect(resolved.name).toBe(name);
      }
    }
  });

  it("官方主题解析为 native 定义", () => {
    const resolved = resolveTheme("vintage");
    expect(resolved.kind).toBe("definition");
    if (resolved.kind === "definition") {
      expect(resolved.definition.kind).toBe("native");
    }
  });

  it("三套预设都可解析", () => {
    for (const name of ["aurora-glass", "midnight-glass", "editorial"]) {
      expect(() => expectPreset(name)).not.toThrow();
    }
  });

  it("预设调色板色数与规格一致", () => {
    expect(expectPreset("aurora-glass").tokens.colors.palette).toHaveLength(6);
    expect(expectPreset("midnight-glass").tokens.colors.palette).toHaveLength(5);
    expect(expectPreset("editorial").tokens.colors.palette).toHaveLength(5);
  });

  it("editorial 继承 aurora-glass 的排版与布局", () => {
    const aurora = expectPreset("aurora-glass");
    const editorial = expectPreset("editorial");
    expect(editorial.tokens.typography).toEqual(aurora.tokens.typography);
    expect(editorial.tokens.layout).toEqual(aurora.tokens.layout);
    expect(editorial.tokens.colors.title).toBe(aurora.tokens.colors.title);
    expect(editorial.tokens.colors.axisLabel).toBe(
      aurora.tokens.colors.axisLabel
    );
  });

  it("editorial 的色板整段替换而非按索引合并", () => {
    const aurora = expectPreset("aurora-glass");
    const editorial = expectPreset("editorial");
    expect(editorial.tokens.colors.palette).toHaveLength(5);
    expect(aurora.tokens.colors.palette).toHaveLength(6);
    expect(editorial.tokens.colors.palette[0]?.solid).toBe("#1e40af");
    expect(aurora.tokens.colors.palette[0]?.solid).toBe("#2563eb");
  });

  it("editorial 覆写系列外观与动效，保留未声明字段", () => {
    const editorial = expectPreset("editorial");
    expect(editorial.tokens.series.bar.fillMode).toBe("solid");
    expect(editorial.tokens.series.bar.shadow).toBe(false);
    expect(editorial.tokens.series.bar.maxWidth).toBe(36);
    expect(editorial.tokens.series.line.glow).toBe(false);
    expect(editorial.tokens.series.line.areaFillMode).toBe("explicit-only");
    expect(editorial.tokens.series.line.smooth).toBe(true);
    expect(editorial.tokens.motion.duration).toBe(500);
    expect(editorial.tokens.motion.easing).toBe("cubicOut");
  });

  it("未知主题名报 UNKNOWN_THEME 并列出可用主题", () => {
    let caught: unknown;
    try {
      resolveTheme("no-such-theme");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(EChartsFenceError);
    const fenceError = caught as EChartsFenceError;
    expect(fenceError.code).toBe("UNKNOWN_THEME");
    expect(fenceError.message).toContain("aurora-glass");
    expect(fenceError.message).toContain("极光玻璃");
    expect(fenceError.message).toContain("dark-classic");
  });

  it("主题名语法无效时被拒绝", () => {
    for (const name of ["Dark", "1abc", "a_b", "aurora glass", ""]) {
      expect(() => resolveTheme(name)).toThrowError(EChartsFenceError);
    }
  });

  it("listThemes 覆盖语义名、官方主题与预设", () => {
    const entries = listThemes();
    expect(entries.filter((entry) => entry.kind === "semantic")).toHaveLength(3);
    expect(entries.filter((entry) => entry.kind === "native")).toHaveLength(36);
    expect(entries.filter((entry) => entry.kind === "preset")).toHaveLength(3);
  });
});

describe("主题安全校验", () => {
  it("36 个官方主题全部通过校验", () => {
    for (const theme of officialThemes) {
      expect(() => assertSafeNativeTheme(theme.native)).not.toThrow();
    }
  });

  it("拒绝含函数的主题", () => {
    expect(() =>
      assertSafeNativeTheme({ color: [() => "#fff"] })
    ).toThrowError(EChartsFenceError);
  });

  it("拒绝危险 URL 与外部资源", () => {
    for (const value of [
      "javascript:alert(1)",
      "url(https://example.com/a.png)",
      "image://https://example.com/a.png",
      "data:text/html,<script>",
      "//example.com/a.css"
    ]) {
      expect(() =>
        assertSafeNativeTheme({ backgroundColor: value })
      ).toThrowError(EChartsFenceError);
    }
  });

  it("拒绝非有限数值", () => {
    expect(() =>
      assertSafeNativeTheme({ gauge: { axisLine: { width: Number.NaN } } })
    ).toThrowError(EChartsFenceError);
  });

  it("拒绝原型污染属性", () => {
    expect(() =>
      assertSafeNativeTheme(JSON.parse('{"__proto__": {"polluted": true}}'))
    ).toThrowError(EChartsFenceError);
    expect(() =>
      assertSafeNativeTheme(JSON.parse('{"constructor": {"polluted": true}}'))
    ).toThrowError(EChartsFenceError);
  });

  it("不做顶层键白名单校验：主题键由引擎按组件类型合并", () => {
    expect(() =>
      assertSafeNativeTheme({
        gauge: { axisLine: { show: true } },
        timeline: { controlStyle: { color: "#fff" } },
        categoryAxis: { axisLabel: { color: "#eee" } }
      })
    ).not.toThrow();
  });

  it("拒绝非普通对象", () => {
    expect(() => assertSafeNativeTheme(new Date())).toThrowError(
      EChartsFenceError
    );
    expect(() => assertSafeNativeTheme([])).toThrowError(EChartsFenceError);
  });

  it("受控 extraCssText 通过校验", () => {
    const css =
      "backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-radius: 12px; box-shadow: 0 10px 28px -6px rgba(15, 23, 42, 0.16);";
    expect(assertSafeExtraCssText(css)).toBe(css);
  });

  it("拒绝危险 extraCssText 构造", () => {
    for (const css of [
      "background: url(https://example.com/a.png)",
      "behavior: expression(alert(1))",
      "@import url(evil.css)",
      "content: '</style><script>alert(1)</script>'",
      "background: javascript:alert(1)"
    ]) {
      expect(() => assertSafeExtraCssText(css)).toThrowError(
        EChartsFenceError
      );
    }
  });

  it("三套预设的 extraCssText 全部通过校验", () => {
    for (const name of ["aurora-glass", "midnight-glass", "editorial"]) {
      const css = expectPreset(name).tokens.tooltip.extraCssText;
      expect(css).toBeDefined();
      if (css !== undefined) {
        expect(() => assertSafeExtraCssText(css)).not.toThrow();
      }
    }
  });
});
