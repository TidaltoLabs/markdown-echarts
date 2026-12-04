import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,mjs}"],
      // 官方主题数据是构建期生成的纯数据字面量，不含可执行分支
      exclude: ["src/theme/official/themes.ts"],
      reporter: ["text", "json-summary"],
      thresholds: {
        100: true,
        perFile: true
      }
    }
  }
});
