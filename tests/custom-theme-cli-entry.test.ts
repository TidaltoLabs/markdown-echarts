import { expect, it, vi } from "vitest";

it.each([
  ["--help", 0, "stdout"],
  ["invalid", 1, "stderr"]
] as const)("可执行入口将 %s 的输出与退出码传给 Node", async (arg, exit, stream) => {
  const argv = process.argv;
  const oldExit = process.exitCode;
  const write = vi.spyOn(process[stream], "write").mockReturnValue(true);
  try {
    process.argv = [process.execPath, "markdown-echarts", arg];
    vi.resetModules();
    await import("../src/build/bin.js");
    expect(process.exitCode).toBe(exit);
    expect(write).toHaveBeenCalledWith(expect.stringMatching(/用法：.*\n$/u));
  } finally {
    process.argv = argv;
    process.exitCode = oldExit;
    write.mockRestore();
  }
});
