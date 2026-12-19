import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,mjs}"],
      // 官方主题数据是构建期生成的纯数据字面量；studio YAML 工具来自宿主迁移（单独在测试中验证核心双向语义）
      exclude: [
        "src/theme/official/themes.ts",
        "src/studio/echarts-yaml.ts",
        "src/studio/yaml-scalar.ts"
      ],
      reporter: ["text", "json-summary"],
      thresholds: {
        100: true,
        perFile: true
      }
    }
  }
});
