import * as fs from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", { spy: true });

const require = createRequire(import.meta.url);
const officialDirectory = path.join(path.dirname(require.resolve("echarts/package.json")), "theme");
const outputFile = fileURLToPath(new URL("../src/theme/official/themes.ts", import.meta.url));
const readFile = fs.readFileSync;

afterEach(() => {
  vi.mocked(fs.readFileSync).mockReset();
  vi.mocked(fs.readdirSync).mockReset();
  vi.mocked(fs.writeFileSync).mockReset();
  vi.restoreAllMocks();
  vi.resetModules();
});

/** 用少量本地夹具覆盖官方数据当前未出现的生成器分支。 */
function useThemeFiles(fixtures: Record<string, string>) {
  const echartsManifest = readFile(require.resolve("echarts/package.json"), "utf8");
  vi.mocked(fs.readdirSync).mockReturnValueOnce(Object.keys(fixtures) as never);
  vi.mocked(fs.readFileSync).mockImplementationOnce(() => echartsManifest);
  for (const name of Object.keys(fixtures).filter((name) => name.endsWith(".js")).sort()) {
    vi.mocked(fs.readFileSync).mockImplementationOnce(() => fixtures[name]!);
  }
}

describe("官方主题数据生成", () => {
  it("从锁定的 ECharts 重新生成完全一致的拆分主题数据与聚合入口", async () => {
    const expected = readFile(outputFile, "utf8").replace(/\r\n/gu, "\n");
    const write = vi.mocked(fs.writeFileSync).mockImplementation(() => {});
    const list = vi.mocked(fs.readdirSync);
    vi.spyOn(console, "log").mockImplementation(() => {});

    await import("../src/theme/official/extract.mjs");

    expect(list).toHaveBeenCalledWith(officialDirectory);
    const [output, content, encoding] = write.mock.lastCall ?? [];
    expect(output).toBe(outputFile);
    expect(encoding).toBe("utf8");
    expect(createHash("sha256").update(String(content)).digest("hex"))
      .toBe(createHash("sha256").update(expected).digest("hex"));
  });

  it("跳过非主题文件和非法色槽，保留有效回退槽", async () => {
    useThemeFiles({
      "README.txt": "目录说明",
      "empty.js": `
        console.log("主题夹具");
        console.warn("主题夹具");
        console.error("主题夹具");
        echarts.registerTheme("empty", { color: [null, ""] });
      `,
      "sample.js": `
        echarts.registerTheme("sample", {
          color: [false, "", "#123"],
          textStyle: { color: "" },
          title: { textStyle: { color: "#456" } },
          legend: { textStyle: { color: "#789" } },
          tooltip: { backgroundColor: "#eee", textStyle: { color: "#222" } }
        });
      `,
      "uncolored.js": `echarts.registerTheme("uncolored", { color: null });`,
      "dark-empty.js": `echarts.registerTheme("dark-empty", { color: null, darkMode: true });`
    });
    const write = vi.mocked(fs.writeFileSync).mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    await import("../src/theme/official/extract.mjs");

    const themeCalls = write.mock.calls.filter(
      ([file]) =>
        String(file).endsWith(".ts") &&
        !["themes.ts", "metadata.ts", "loader.ts"].includes(path.basename(String(file)))
    );
    const records = themeCalls.map(([, content]) => {
      const text = String(content);
      return JSON.parse(text.slice(text.indexOf("= {") + 2).trim().slice(0, -1).split(";\n\nexport default")[0]!);
    });
    expect(records.map((record: { name: string }) => record.name)).toEqual(["dark-empty", "empty", "sample", "uncolored"]);
    expect(records[0].tokens).toEqual({ colors: { darkMode: true } });
    expect(records[1].tokens).toEqual({});
    expect(records[2].tokens).toEqual({
      colors: { palette: [{ solid: "#123" }], title: "#456", legend: "#789" },
      tooltip: { backgroundColor: "#eee", textColor: "#222" }
    });
    expect(records[3].tokens).toEqual({});
    expect(log).toHaveBeenCalledWith("含调色板：1，语义槽为空：2");
  });

  it("拒绝未调用 registerTheme 的主题文件", async () => {
    useThemeFiles({ "missing.js": `console.warn("未注册");` });
    const write = vi.mocked(fs.writeFileSync).mockImplementationOnce(() => {});

    await expect(import("../src/theme/official/extract.mjs")).rejects.toThrow(/missing\.js 未调用 registerTheme/u);
    expect(write).not.toHaveBeenCalled();
  });
});
