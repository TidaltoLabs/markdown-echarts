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

  const darkPreset = frozen.filter({ has: page.locator("figcaption", { hasText: "midnight-glass" }) });
  await expect(darkPreset.locator('svg [fill="#0f172a"]').first()).toBeAttached();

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

test("交互 SVG 按预设播放入场动画", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const charts = await openGallery(page, "?mode=interactive&scenario=motion");
  await expect(charts.locator('figure[data-echarts-rendered="interactive"] svg')).toHaveCount(1);
  await expect(charts).toHaveAttribute("data-bar-heights", "3");
});

test("网页可选择交互 Canvas，释放时移除绘图节点", async ({ page }) => {
  const charts = await openGallery(page, "?mode=interactive&renderer=canvas");
  const canvas = charts.locator('figure[data-echarts-rendered="interactive"] canvas').first();
  await expect(canvas).toBeVisible();
  await expect(charts.locator("svg")).toHaveCount(0);
  const initialWidth = await canvas.evaluate((node: HTMLCanvasElement) => node.width);
  await charts.evaluate((node) => { node.style.width = "430px"; });
  await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => node.width)).toBeLessThan(initialWidth);
  await page.getByRole("button", { name: "Dispose charts" }).click();
  await expect(canvas).toHaveCount(0);
});

test("宽幅 PNG 在像素预算内降档并可由 Chromium 解码", async ({ page }) => {
  const charts = await openGallery(page, "?mode=png-image&scenario=wide&targetWidth=2200");
  const image = charts.locator('figure[data-echarts-rendered="png-image"] img');
  await expect(image).toHaveAttribute("src", /^data:image\/png;base64,/u);
  const size = await image.evaluate(async (node: HTMLImageElement) => {
    await node.decode();
    return [node.naturalWidth, node.naturalHeight];
  });
  expect(size).toEqual([7700, 3430]);
  await expect(charts.locator("canvas, svg")).toHaveCount(0);
});

test("横向多类目围栏自动增高，交付可解码的展开态 PNG", async ({ page }) => {
  const charts = await openGallery(page, "?mode=png-image&scenario=wide-horizontal");
  const image = charts.locator('figure[data-echarts-rendered="png-image"] img');
  const size = await image.evaluate(async (node: HTMLImageElement) => {
    await node.decode();
    return [node.naturalWidth, node.naturalHeight];
  });
  expect(size).toEqual([5440, 3024]);
});

test("交互宿主直接消费公开布局，标签和扩展后的标题图例均可读", async ({ page }, testInfo) => {
  await page.goto(`${gallery}public-layout.html`);
  const charts = page.locator("#charts");
  await expect(charts).toHaveAttribute("data-state", "ready");
  const column = charts.locator("#columns svg");
  const combo = charts.locator("#combo svg");
  for (const svg of [column, combo]) {
    await expect(svg.getByText("B 51", { exact: true })).toBeVisible();
    const title = svg.getByText("Quarterly revenue", { exact: true });
    await expect(title).toHaveCSS("font-size", "18px");
    const subtitle = await svg.getByText("Report", { exact: true }).boundingBox();
    const legend = await svg.getByText("Revenue", { exact: true }).boundingBox();
    expect(legend!.y).toBeGreaterThan(subtitle!.y + subtitle!.height);
  }
  const line = await combo.getByText("L 51", { exact: true }).first().boundingBox();
  const bar = await combo.getByText("B 51", { exact: true }).boundingBox();
  expect(bar!.y).toBeGreaterThan(line!.y + line!.height);
  await charts.screenshot({ path: testInfo.outputPath("expanded-layout.png") });
});

test("宿主启用紧凑布局后，长中文类目标签折行且仍位于 SVG 内", async ({ page }) => {
  const charts = await openGallery(page, "?mode=interactive&scenario=layout&targetWidth=320");
  const svg = charts.locator("svg");
  const boxes = await svg.evaluate((node) => {
    const labels = [...node.querySelectorAll("text")].filter((label) =>
      /(年度非常长|需要在|换行|^行$)/u.test(label.textContent ?? ""));
    const viewport = node.getBoundingClientRect();
    return labels.map((label) => {
      const bounds = label.getBoundingClientRect();
      return [bounds.left - viewport.left, bounds.top - viewport.top,
        viewport.right - bounds.right, viewport.bottom - bounds.bottom];
    });
  });
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  expect(Math.min(...boxes.flat()), JSON.stringify(boxes)).toBeGreaterThanOrEqual(-1);
});

test("紧凑图表的百分比底边距为类目标签和底部图例留出空间", async ({ page }) => {
  const charts = await openGallery(page, "?mode=interactive&scenario=bottom-margin&targetWidth=540");
  const diagrams = charts.locator("svg");
  await expect(diagrams).toHaveCount(2);
  for (const svg of await diagrams.all()) {
    const category = await svg.getByText("Central", { exact: true }).boundingBox();
    const legend = await svg.getByText("Revenue", { exact: true }).boundingBox();
    expect(category).not.toBeNull();
    expect(legend!.y).toBeGreaterThan(category!.y + category!.height);
  }
});

for (const [output, layoutMode, width] of [
  ["interactive", "card", 320], ["inline-svg", "expanded", 480]
] as const) {
  test(`非笛卡尔系列在 ${output} ${layoutMode} 留出标题和标签空间`, async ({ page }) => {
    const charts = await openGallery(page, `?mode=${output}&scenario=series-bounds&targetWidth=${width}&layoutMode=${layoutMode}`);
    const svgs = charts.locator("svg");
    await expect(svgs).toHaveCount(3);
    const samples = [
      ["Recovery pipeline", "#21689f", "数据源不可用(需运维介入)"],
      ["Collected", "#316ad1", "自动检查命中设备总量"],
      ["Relative size", "#2d9166", "Primary"]
    ];
    for (const [index, [chrome, fill, label]] of samples.entries()) {
      const svg = svgs.nth(index);
      const chromePositions = await svg.getByText(chrome, { exact: true }).evaluateAll(nodes =>
        nodes.map(node => node.getBoundingClientRect().bottom));
      const shape = await svg.locator(`[fill="${fill}"]`).first().boundingBox();
      const text = await svg.getByText(label, { exact: true }).first().boundingBox();
      const viewport = await svg.boundingBox();
      expect(chromePositions.length).toBeGreaterThan(0);
      expect(shape!.y, chrome).toBeGreaterThan(Math.min(...chromePositions));
      expect(text!.x + text!.width, label).toBeLessThan(viewport!.x + viewport!.width);
    }
    const treemap = svgs.nth(2);
    const block = await treemap.locator('[fill="#2d9166"]').first().boundingBox();
    const breadcrumb = await treemap.getByText("All devices", { exact: true }).boundingBox();
    expect(block!.y + block!.height).toBeLessThan(breadcrumb!.y);
  });
}

test("非笛卡尔系列导出 PNG 并保持长标签和绘图区的截图基准", async ({ page }) => {
  const charts = await openGallery(page, "?mode=png-image&scenario=series-bounds&targetWidth=320");
  const images = charts.locator('figure[data-echarts-rendered="png-image"] img');
  await expect(images).toHaveCount(3);
  for (const image of await images.all()) {
    await expect(image).toHaveAttribute("src", /^data:image\/png;base64,/u);
    expect(await image.evaluate(async (node: HTMLImageElement) => {
      await node.decode();
      return node.naturalWidth;
    })).toBeGreaterThan(320);
  }
  if (process.platform === "linux" && process.arch === "x64") {
    await expect(charts).toHaveScreenshot("series-bounds.png", { animations: "disabled" });
  }
});

for (const mode of ["card", "expanded"]) {
  test(`双轴柱线图在 ${mode} 布局中分开标题、图例与标签`, async ({ page }) => {
    const charts = await openGallery(page, `?scenario=dual-axis&layoutMode=${mode}&targetWidth=485`);
    const svgs = charts.locator("svg");
    await expect(svgs).toHaveCount(2);
    for (const svg of await svgs.all()) {
      const { labels, viewport } = await svg.evaluate((node) => ({
        viewport: node.getBoundingClientRect().toJSON(),
        labels: Array.from(node.querySelectorAll("text"), (element) => ({
          text: element.textContent,
          bounds: element.getBoundingClientRect().toJSON()
        }))
      }));
      const subtitle = labels.find(({ text }) => text === "Quarterly results");
      const legend = labels.filter(({ text }) => text === "Revenue" || text === "Margin");
      const topTicks = labels.filter(({ text }) => text === "100");
      const rightName = labels.find(({ text }) => text === "Margin (%)");
      expect(subtitle).toBeDefined();
      expect(legend).toHaveLength(2);
      expect(topTicks).toHaveLength(2);
      expect(rightName).toBeDefined();
      expect(Math.min(...legend.map(({ bounds }) => bounds.top))).toBeGreaterThan(subtitle!.bounds.bottom);
      expect(Math.min(...topTicks.map(({ bounds }) => bounds.top)))
        .toBeGreaterThan(Math.max(...legend.map(({ bounds }) => bounds.bottom)));
      expect(rightName!.bounds.left).toBeGreaterThanOrEqual(viewport.left);
      expect(rightName!.bounds.right).toBeLessThanOrEqual(viewport.right);

      for (const value of [32, 64, 48, 80]) {
        const bar = labels.find(({ text }) => text === `B ${value}`);
        const line = labels.find(({ text }) => text === `L ${value}`);
        expect(bar, `${mode} 柱形标签 ${value}`).toBeDefined();
        expect(line, `${mode} 折线标签 ${value}`).toBeDefined();
        expect(bar!.bounds.top).toBeGreaterThan(line!.bounds.bottom);
      }
    }
  });
}

test("双轴组合图符合截图基准", async ({ page }) => {
  test.skip(process.platform !== "linux" || process.arch !== "x64", "截图基准使用 Linux x64 测试镜像");
  const charts = await openGallery(page, "?scenario=dual-axis&targetWidth=485");
  await expect(charts).toHaveScreenshot("dual-axis-combo.png", { animations: "disabled" });
});

test("漏斗与桑基图符合截图基准", async ({ page }) => {
  test.skip(process.platform !== "linux" || process.arch !== "x64", "截图基准使用 Linux x64 测试镜像");
  const charts = await openGallery(page, "?scenario=flow");
  const funnel = charts.getByRole("figure").filter({ hasText: "Funnel" });
  const sankey = charts.getByRole("figure").filter({ hasText: "Sankey" });
  await expect(funnel.locator('svg path[stroke="#ffffff"][stroke-width="1.5"]')).toHaveCount(4);
  await expect(sankey.locator('svg path[fill^="url(#"][fill-opacity="0.35"]')).toHaveCount(3);
  await expect(charts).toHaveScreenshot("funnel-sankey.png", { animations: "disabled" });
});

test("悬浮漏斗数据项与桑基连线会显示各自的提示", async ({ page }) => {
  const charts = await openGallery(page, "?scenario=flow&mode=interactive");
  const funnel = charts.getByRole("figure").filter({ hasText: "Funnel" });
  const sankey = charts.getByRole("figure").filter({ hasText: "Sankey" });
  await funnel.locator('svg path[stroke="#ffffff"][stroke-width="1.5"]').first()
    .hover({ position: { x: 75, y: 20 }, timeout: 6_000 });
  await expect(funnel.getByText(/120 leads$/u)).toBeVisible();
  await sankey.locator('svg path[fill^="url(#"]').first().hover({ timeout: 6_000 });
  await expect(sankey.getByText(/\d+ units$/u)).toBeVisible();
});

test("层级图显示主题分隔线，散点按深浅主题渲染填充和描边", async ({ page }) => {
  const charts = await openGallery(page, "?scenario=hierarchy-and-scatter");
  const treemap = charts.getByRole("figure").filter({ hasText: "Treemap" });
  const sunburst = charts.getByRole("figure").filter({ hasText: "Sunburst" });
  const light = charts.getByRole("figure").filter({ hasText: "Light scatter" });
  const dark = charts.getByRole("figure").filter({ hasText: "Dark scatter" });
  await expect(treemap.locator('svg path[fill="#0f172a"]').nth(1)).toBeVisible();
  await expect(sunburst.locator('svg path[stroke="#0f172a"]')).toHaveCount(6);
  await expect(light.locator('svg path[fill="#2563eb"][stroke="#ffffff"][fill-opacity="0.75"]')).toHaveCount(3);
  await expect(dark.locator('svg path[fill="#22d3ee"][stroke="#0f172a"][fill-opacity="0.75"]')).toHaveCount(3);
});
