import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveTheme } from "../src/theme/registry.js";
import { presetThemeDefinitionSchema } from "../src/theme/schema.js";

vi.mock("../src/theme/presets/index.js", async (importOriginal) => {
  const { presetThemeSources } = await importOriginal<typeof import("../src/theme/presets/index.js")>();
  const base = presetThemeSources[0]!;
  return {
    presetThemeSources: [
      ...presetThemeSources,
      { ...base, name: "without-override", extends: base.name, tokens: undefined },
      {
        ...base,
        name: "undefined-override",
        extends: base.name,
        tokens: { typography: { titleSize: undefined } }
      },
      { ...base, name: "missing-base", extends: "no-base" },
      { ...base, name: "cycle-a", extends: "cycle-b" },
      { ...base, name: "cycle-b", extends: "cycle-a" },
      { ...base, name: "invalid-tokens", tokens: { layout: {} } }
    ]
  };
});

afterEach(() => vi.restoreAllMocks());

describe("主题注册表故障注入", () => {
  it.each(["without-override", "undefined-override"])("空覆写保留基线 Token：%s", (name) => {
    const base = resolveTheme("aurora-glass");
    const inherited = resolveTheme(name);
    expect(base.kind).toBe("definition");
    expect(inherited).toMatchObject({ kind: "definition" });
    if (base.kind === "definition" && inherited.kind === "definition") {
      expect(inherited.definition.tokens).toEqual(base.definition.tokens);
    }
  });

  it.each([
    ["missing-base", "UNKNOWN_THEME", "继承的基线 no-base 未注册"],
    ["cycle-a", "INVALID_PROTOCOL", "主题 cycle-a 的继承链成环"],
    ["invalid-tokens", "INVALID_PROTOCOL", "tokens.typography："]
  ])("报告注册表错误：%s", (name, code, message) => {
    expect(() => resolveTheme(name)).toThrow(expect.objectContaining({
      code,
      message: expect.stringContaining(message)
    }));
  });

  it("保留 schema 验证返回的根级错误信息", () => {
    const validation = presetThemeDefinitionSchema.safeParse(null);
    if (validation.success) {
      throw new Error("根级无效定义应校验失败");
    }
    const issue = validation.error.issues[0]!;
    expect(issue.path).toEqual([]);
    vi.spyOn(presetThemeDefinitionSchema, "safeParse").mockReturnValueOnce(validation);
    expect(() => resolveTheme("aurora-glass")).toThrow(`定义不完整：${issue.message}`);
  });
});
