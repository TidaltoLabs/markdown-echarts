import { parseArgs } from "node:util";
import { compileThemes } from "./index.js";

export interface ThemeCliStreams {
  readonly out: (line: string) => void;
  readonly error: (line: string) => void;
}

const usage = "用法：markdown-echarts compile-themes --themes <目录> --out <文件.mjs> [--project-root <目录>] [--markdown <文件>...]";

/**
 * 解析主题编译命令并报告结果，流由 CLI 或宿主提供。
 *
 * @param args Node 可执行路径及脚本之后的参数
 * @param streams 标准输出和错误输出
 * @returns 进程退出码
 */
export function runThemeCli(args: readonly string[], streams: ThemeCliStreams): number {
  try {
    const { positionals, values } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        "help": { type: "boolean", short: "h" },
        "themes": { type: "string" },
        "out": { type: "string" },
        "project-root": { type: "string" },
        "markdown": { type: "string", multiple: true, default: [] }
      }
    });
    if (values.help === true) {
      streams.out(usage);
      return 0;
    }
    if (positionals.length !== 1 || positionals[0] !== "compile-themes") {
      throw new Error(usage);
    }
    if (!values.themes || !values.out) {
      throw new Error("compile-themes 需要 --themes 和 --out");
    }
    const result = compileThemes({
      projectRoot: values["project-root"],
      themeDir: values.themes,
      outputFile: values.out,
      markdown: values.markdown
    });
    streams.out(`已编译 ${Object.keys(result.themes).length} 个项目主题 → ${values.out}`);
    return 0;
  } catch (error) {
    streams.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
