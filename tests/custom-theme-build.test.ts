import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join, parse } from "node:path";
import MarkdownIt from "markdown-it";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compileThemes } from "../src/build/index.js";
import { runThemeCli } from "../src/build/cli.js";

vi.mock("node:fs", { spy: true });

let project: string;
const options = { themeDir: "themes", outputFile: "generated/chart-themes.mjs" };
const yaml = `kind: preset
name: brand
extends: aurora-glass
meta:
  label: 品牌配色
  mode: light
  aliases: [brand-alt]
tokens:
  colors:
    palette:
      - solid: "#814392"
`;

/** 准备源文件，让测试经过真实目录遍历。 */
function writeTheme(path: string, content = yaml): void {
  fs.writeFileSync(join(project, "themes", path), content);
}

/** 提供可断言的 CLI 输出。 */
function createStreams() {
  return { out: vi.fn(), error: vi.fn() };
}

beforeEach(() => {
  project = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), "markdown-echarts-build-")));
  fs.mkdirSync(join(project, "themes", "nested"), { recursive: true });
});

afterEach(() => {
  vi.mocked(fs.renameSync).mockReset();
  vi.mocked(fs.statSync).mockReset();
  vi.restoreAllMocks();
  fs.rmSync(project, { force: true, recursive: true });
});

describe("编译并保存宿主主题模块", () => {
  it("只处理主题源，验收显式 Markdown 清单并保持幂等", async () => {
    writeTheme("nested/品牌 配色.yaml");
    writeTheme("README.md", "这是说明文件");
    fs.writeFileSync(join(project, "sample.md"), [
      "# 普通内容", "```text", "theme: invalid", "```",
      "```ECharts meta", 'theme: "./themes/nested/品牌 配色.yaml"',
      "option:", "  series: [{type: bar, data: [1]}]", "```"
    ].join("\n"));
    const output = join(project, options.outputFile);
    const first = compileThemes({ ...options, projectRoot: project, markdown: ["sample.md"] });
    const source = fs.readFileSync(output, "utf8");
    const { default: imported } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    expect(imported).toEqual(first);
    expect(first.paths).toEqual({ "./themes/nested/品牌 配色.yaml": "brand" });
    expect(first.aliases).toEqual({ "brand-alt": "brand" });
    expect(fs.readFileSync(output.replace(/\.mjs$/u, ".d.mts"), "utf8")).toContain("CompiledThemeRegistry");
    const mtime = fs.statSync(output).mtimeMs;
    expect(compileThemes({ ...options, projectRoot: project })).toEqual(first);
    expect(fs.statSync(output).mtimeMs).toBe(mtime);
  });

  it("允许项目根目录作为显式源目录，并支持向空源目录生成空注册表", () => {
    expect(compileThemes({ ...options, projectRoot: project })).toEqual({
      version: 1, themes: {}, aliases: {}, paths: {}
    });
    fs.writeFileSync(join(project, "brand.JSON"), JSON.stringify({
      kind: "native", name: "native-theme", tokens: {}, native: { color: ["#123456"] }
    }));
    expect(compileThemes({ ...options, projectRoot: project, themeDir: "." }).paths)
      .toEqual({ "./brand.JSON": "native-theme" });
  });

  it("抛出 Markdown 文件和围栏行号，并保留成功产物", () => {
    writeTheme("brand.yaml");
    compileThemes({ ...options, projectRoot: project });
    const output = join(project, options.outputFile);
    const before = fs.readFileSync(output, "utf8");
    fs.writeFileSync(join(project, "sample.md"),
      "# 标题\n\n```echarts\ntheme: unknown\noption:\n  series: [{type: bar, data: [1]}]\n```\n"
    );
    expect(() => compileThemes({ ...options, projectRoot: project, markdown: ["sample.md"] }))
      .toThrow(/sample\.md:3：未知主题 unknown/u);
    expect(fs.readFileSync(output, "utf8")).toBe(before);
  });

  it("没有来源位置的围栏回落到文件首行诊断", () => {
    fs.writeFileSync(join(project, "sample.md"), "宿主 Markdown");
    vi.spyOn(MarkdownIt.prototype, "parse").mockReturnValue([{
      type: "fence", info: "echarts", content: "theme: unknown", map: null
    }] as never);
    expect(() => compileThemes({ ...options, projectRoot: project, markdown: ["sample.md"] }))
      .toThrow(/sample\.md:1：/u);
  });

  it("在源文件读取前拒绝超出上限的文件，并保留字段诊断", () => {
    writeTheme("oversize.yaml", " ".repeat(512 * 1024 + 1));
    expect(() => compileThemes({ ...options, projectRoot: project }))
      .toThrow(/oversize\.yaml：主题文件不能超过/u);
  });

  it("拒绝主题目录越界，也拒绝 Markdown 文件从相同前缀的兄弟目录读取", () => {
    expect(() => compileThemes({ ...options, projectRoot: project, themeDir: "../themes" }))
      .toThrow(/路径越出允许的目录/u);
    expect(() => compileThemes({ ...options, projectRoot: project, markdown: [project + "-other/doc.md"] }))
      .toThrow(/路径越出允许的目录/u);
    expect(() => compileThemes({ ...options, projectRoot: project, outputFile: "chart.js" }))
      .toThrow(/输出文件必须使用 \.mjs/u);
  });

  it("拒绝指向源目录之外的链接，保持对目录环的诊断", () => {
    const themes = join(project, "themes");
    const outside = join(project, "outside");
    fs.mkdirSync(outside);
    fs.symlinkSync(outside, join(themes, "external"), "junction");
    expect(() => compileThemes({ ...options, projectRoot: project }))
      .toThrow(/external：路径越出允许的目录/u);
    fs.rmSync(join(themes, "external"), { recursive: true, force: true });
    fs.symlinkSync(themes, join(themes, "cycle"), "junction");
    expect(() => compileThemes({ ...options, projectRoot: project }))
      .toThrow(/cycle：主题目录存在符号链接环/u);
  });

  it("忽略非普通文件并允许调用者用系统根目录作为项目根", async () => {
    writeTheme("brand.yaml");
    const sourcePath = join(project, "themes", "brand.yaml");
    const { statSync } = await vi.importActual<typeof fs>("node:fs");
    vi.mocked(fs.statSync).mockImplementation((path, opts) =>
      path === sourcePath
        ? { isDirectory: () => false, isFile: () => false } as fs.Stats
        : statSync(path, opts)
    );
    expect(compileThemes({
      projectRoot: parse(project).root,
      themeDir: join(project, "themes"),
      outputFile: join(project, options.outputFile)
    }).themes).toEqual({});
  });

  it("输出替换失败时保留旧数据并删除暂存文件", () => {
    writeTheme("brand.yaml");
    compileThemes({ ...options, projectRoot: project });
    const output = join(project, options.outputFile);
    const before = fs.readFileSync(output, "utf8");
    writeTheme("brand.yaml", yaml.replace("#814392", "#550000"));
    vi.mocked(fs.renameSync).mockImplementationOnce(() => {
      throw new Error("故障注入：无法替换文件");
    });
    expect(() => compileThemes({ ...options, projectRoot: project })).toThrow(/无法替换文件/u);
    expect(fs.readFileSync(output, "utf8")).toBe(before);
    expect(fs.readdirSync(join(project, "generated")).sort()).toEqual(["chart-themes.d.mts", "chart-themes.mjs"]);
  });
});

describe("主题 CLI", () => {
  it("读取命令参数并报告生成结果", () => {
    writeTheme("brand.yaml");
    fs.writeFileSync(join(project, "chart.md"),
      "```echarts\ntheme: brand-alt\noption:\n  series: [{type: bar, data: [1]}]\n```"
    );
    const streams = createStreams();
    const exit = runThemeCli([
      "compile-themes", "--project-root", project, "--themes", "themes",
      "--out", options.outputFile, "--markdown", "chart.md"
    ], streams);
    expect(exit).toBe(0);
    expect(streams.out).toHaveBeenCalledWith(expect.stringContaining("已编译 1 个项目主题"));
    expect(streams.error).not.toHaveBeenCalled();
  });

  it("接受帮助并在参数或文件出错时返回非零状态", () => {
    const streams = createStreams();
    expect(runThemeCli(["--help"], streams)).toBe(0);
    expect(streams.out).toHaveBeenCalledWith(expect.stringContaining("compile-themes"));
    expect(runThemeCli(["unknown"], streams)).toBe(1);
    expect(runThemeCli(["compile-themes"], streams)).toBe(1);
    expect(runThemeCli(["compile-themes", "--themes", "themes"], streams)).toBe(1);
    expect(runThemeCli(["compile-themes", "--bad-flag"], streams)).toBe(1);
    expect(runThemeCli([
      "compile-themes", "--project-root", project, "--themes", "missing", "--out", options.outputFile
    ], streams)).toBe(1);
    expect(streams.error).toHaveBeenCalledTimes(5);
  });

  it("省略项目根目录时读取当前目录，保留非 Error 异常文字", () => {
    const streams = createStreams();
    const cwd = vi.spyOn(process, "cwd").mockReturnValueOnce(project);
    const args = ["compile-themes", "--themes", "themes", "--out", options.outputFile];
    expect(runThemeCli(args, streams)).toBe(0);
    expect(fs.existsSync(join(project, options.outputFile))).toBe(true);
    cwd.mockImplementationOnce(() => { throw "无法读取工作目录"; });
    expect(runThemeCli(args, streams)).toBe(1);
    expect(streams.error).toHaveBeenLastCalledWith("无法读取工作目录");
  });
});
