import { expect, test, type Page } from "@playwright/test";

const gallery = "/tests/visual/fixture/";

/** 等待库完成渲染，并检查测试页上没有未捕获异常。 */
async function openGallery(page: Page, query = "") {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(`${gallery}${query}`);
  const charts = page.locator("#charts");
  await expect(charts).toHaveAttribute("data-state", "ready");
  expect(errors).toEqual([]);
  return charts;
}

test("真实 ECharts 渲染官方主题、三套预设和核心深色主题", async ({ page }) => {
  const charts = await openGallery(page);
  const frozen = charts.locator('figure[data-echarts-rendered="inline-svg"]');
  await expect(frozen).toHaveCount(6);
  await expect(frozen.locator("svg")).toHaveCount(6);

  for (const theme of ["aurora-glass", "midnight-glass"]) {
    const chart = frozen.filter({ has: page.locator("figcaption", { hasText: theme }) });
    await expect(chart.locator("linearGradient stop").first()).toBeAttached();
    await expect(chart.locator('path[fill^="url(#"]').first()).toBeAttached();
  }

  const editorial = page.getByRole("figure").filter({ hasText: "editorial" });
  await expect(editorial.locator('path[fill="#1e40af"]').first()).toBeAttached();
});

test("主题样式与冻结布局符合截图基准", async ({ page }) => {
  test.skip(process.platform !== "linux" || process.arch !== "x64", "截图基准使用 Linux x64 测试镜像");
  const charts = await openGallery(page);
  await expect(charts).toHaveScreenshot("theme-gallery.png", { animations: "disabled" });
});

test("显式系列样式优先，未知主题仅影响自己的围栏", async ({ page }) => {
  const charts = await openGallery(page, "?scenario=compatibility");
  await expect(charts.getByRole("alert")).toContainText("未知主题 unknown");
  await expect(charts.locator('figure[data-echarts-rendered="inline-svg"] svg')).toHaveCount(2);
  await expect(charts.locator('path[fill="#db2777"]').first()).toBeAttached();
  await expect(charts.locator('path[fill="#15803d"]').first()).toBeAttached();
});

test("生成可解码的 SVG 图片", async ({ page }) => {
  const charts = await openGallery(page, "?mode=svg-image");
  const image = charts.locator('figure[data-echarts-rendered="svg-image"] img');
  await expect(image).toHaveAttribute("src", /^data:image\/svg\+xml/u);
  await expect(image).toHaveAttribute("alt", "aurora-glass");
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
});

test("交互模式保留实例，销毁会移除图表", async ({ page }) => {
  const charts = await openGallery(page, "?mode=interactive");
  const svg = charts.locator('figure[data-echarts-rendered="interactive"] svg');
  await expect(svg).toHaveCount(1);
  await page.getByRole("button", { name: "Dispose charts" }).click();
  await expect(svg).toHaveCount(0);
});
