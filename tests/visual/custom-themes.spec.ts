import MarkdownIt from "markdown-it";
import { expect, test, type Page } from "@playwright/test";
import { markdownItECharts } from "@tidaltolabs/markdown-echarts";
import registry from "./fixture/generated/chart-themes.mjs";

const fixture = "/tests/visual/fixture/custom-themes.html";
const markdown = new MarkdownIt().use(markdownItECharts, { parse: { themeRegistry: registry } });

/** 让 Node 解析围栏，并把 HTML 交给独立导入注册表的浏览器。 */
async function render(page: Page, reference: string): Promise<string> {
  const html = markdown.render(`
\`\`\`echarts
theme: ${reference}
height: 240px
option:
  xAxis: { type: category, data: [A, B, C] }
  yAxis: { type: value }
  series:
    - type: bar
      data: [24, 51, 36]
\`\`\`
`);
  await page.goto(fixture);
  await page.waitForFunction(() => "renderProjectThemeFixture" in window);
  const result = await page.evaluate((fragment) => {
    const fixtureWindow = window as typeof window & {
      renderProjectThemeFixture: (html: string) => Promise<string>;
    };
    return fixtureWindow.renderProjectThemeFixture(fragment);
  }, html);
  expect(result).toBe("ready");
  return html;
}

test("预设的名称、别名和路径产生同一份真实 Chromium SVG", async ({ page }) => {
  const svgs: string[] = [];
  for (const reference of ["brand-theme", "brand", "./themes/brand.yaml"]) {
    const html = await render(page, reference);
    expect(html).toContain("&quot;theme&quot;:&quot;brand-theme&quot;");
    expect(html).not.toContain("palette");
    const svg = page.locator("#charts svg");
    await expect(svg.locator('linearGradient stop[stop-color="#e66dd1"]').first()).toBeAttached();
    await expect(svg.locator('linearGradient stop[stop-color="#8e3484"]').first()).toBeAttached();
    svgs.push(await svg.evaluate((element) => element.outerHTML));
  }
  expect(new Set(svgs).size).toBe(1);
});

test("原生项目主题直接由真实引擎应用其配色", async ({ page }) => {
  await render(page, "./themes/native.json");
  await expect(page.locator('#charts svg path[fill="#13528d"]').first()).toBeAttached();
});
