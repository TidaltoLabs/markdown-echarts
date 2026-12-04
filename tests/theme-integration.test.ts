// @vitest-environment happy-dom

import MarkdownIt from "markdown-it";
import { describe, expect, it, vi } from "vitest";
import {
  disposeEChartsBlocks,
  renderEChartsBlocks,
  type EChartsEngine,
  type EChartsInstanceLike
} from "../src/browser.js";
import { markdownItECharts, type CompiledThemeRegistry } from "../src/index.js";
import { allowedTopLevelOptionKeys } from "../src/security-policy.js";

/** 渲染一段只含单个围栏的 Markdown */
function renderMarkdown(source: string): string {
  return new MarkdownIt().use(markdownItECharts).render(source);
}

/** 构造柱图围栏源码 */
function chartSource(theme: string, extraOption = ""): string {
  return [
    "```echarts",
    "height: 80mm",
    "caption: 测试图表",
    `theme: ${theme}`,
    "option:",
    "  xAxis:",
    "    type: category",
    "    data: [A, B]",
    "  yAxis:",
    "    type: value",
    "  series:",
    "    - type: bar",
    "      data: [1, 2]",
    extraOption,
    "```",
    ""
  ].join("\n");
}

/** 从渲染后的 HTML 中取出 definition JSON */
function extractDefinition(html: string): Record<string, unknown> {
  const match = html.match(
    /md-echarts-definition"[^>]*>([\s\S]*?)<\/pre>/u
  );
  const raw = match?.[1] ?? "";
  const unescaped = raw
    .replace(/&quot;/gu, '"')
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&amp;/gu, "&");
  return JSON.parse(unescaped) as Record<string, unknown>;
}

/** 把围栏渲染进 document.body */
function createDocumentWithChart(theme: string, extraOption = ""): void {
  document.body.innerHTML = renderMarkdown(chartSource(theme, extraOption));
}

/** 手工构造 definition 节点，用于渲染期故障注入 */
function createDocumentWithDefinition(definition: unknown): void {
  const figure = document.createElement("figure");
  figure.className = "md-echarts";
  figure.setAttribute("data-echarts-pending", "true");
  figure.setAttribute("data-echarts-protocol", "1");
  const host = document.createElement("div");
  host.className = "md-echarts-host";
  const pre = document.createElement("pre");
  pre.className = "md-echarts-definition";
  pre.textContent = JSON.stringify(definition);
  figure.append(host, pre);
  document.body.append(figure);
}

/** 模拟 ECharts 引擎：伪造 SVG 并立即触发 finished */
function fakeEngine(
  options: { finishRender?: boolean; produceSvg?: boolean } = {}
) {
  const finishRender = options.finishRender ?? true;
  const produceSvg = options.produceSvg ?? true;
  const dispose = vi.fn();
  const resize = vi.fn();
  const setOption = vi.fn();
  const init = vi.fn(
    (container: HTMLElement): EChartsInstanceLike => {
      dispose.mockImplementation(() => container.replaceChildren());
      const handlers = new Map<string, () => void>();
      return {
        setOption(option, setOptionOptions) {
          setOption(option, setOptionOptions);
          if (produceSvg) {
            const svg = document.createElementNS(
              "http://www.w3.org/2000/svg",
              "svg"
            );
            svg.setAttribute("viewBox", "0 0 400 300");
            container.replaceChildren(svg);
          }
          if (finishRender) {
            handlers.get("finished")?.();
          }
        },
        on(eventName, handler) {
          handlers.set(eventName, handler);
        },
        off(eventName) {
          handlers.delete(eventName);
        },
        resize,
        dispose
      };
    }
  );
  return {
    engine: { init } satisfies EChartsEngine,
    init,
    dispose,
    resize,
    setOption
  };
}

/** 取出传给 setOption 的 option */
function firstOption(setOption: ReturnType<typeof vi.fn>) {
  const call = setOption.mock.calls[0];
  return call?.[0] as Record<string, unknown>;
}

describe("解析期主题校验", () => {
  it("definition 只存主题名，不存主题定义", () => {
    const definition = extractDefinition(
      renderMarkdown(chartSource("aurora-glass"))
    );
    expect(definition.theme).toBe("aurora-glass");
    expect(Object.keys(definition)).toEqual([
      "version",
      "theme",
      "option",
      "height",
      "caption"
    ]);
  });

  it("官方主题名与三套预设都可解析", () => {
    for (const theme of [
      "vintage",
      "dark-classic",
      "aurora-glass",
      "midnight-glass",
      "editorial",
      "document",
      "light",
      "dark"
    ]) {
      const html = renderMarkdown(chartSource(theme));
      expect(html).not.toContain("md-echarts-error");
    }
  });

  it("未知主题名产出错误占位", () => {
    const html = renderMarkdown(chartSource("no-such-theme"));
    expect(html).toContain("md-echarts-error");
    expect(html).toContain("未知主题");
    expect(html).toContain("aurora-glass");
  });

  it("未知主题名不影响同文档其他图表", () => {
    const html = renderMarkdown(
      `${chartSource("no-such-theme")}\n${chartSource("aurora-glass")}`
    );
    expect(html).toContain("md-echarts-error");
    expect(html).toContain("md-echarts-definition");
  });

  it("主题名语法无效产出错误占位", () => {
    const html = renderMarkdown(chartSource("Aurora_Glass"));
    expect(html).toContain("md-echarts-error");
  });

  it("onError 收到 UNKNOWN_THEME", () => {
    const onError = vi.fn();
    new MarkdownIt()
      .use(markdownItECharts, { onError })
      .render(chartSource("no-such-theme"));
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0]?.[0]?.code).toBe("UNKNOWN_THEME");
  });
});

describe("native 通道", () => {
  it("init 收到主题对象而非名称", async () => {
    createDocumentWithChart("vintage");
    const { engine, init } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(init).toHaveBeenCalledOnce();
    const theme = init.mock.calls[0]?.[1];
    expect(typeof theme).toBe("object");
    expect(theme).not.toBeNull();
    expect(Array.isArray((theme as { color?: unknown }).color)).toBe(true);
  });

  it("主题不参与 option，setOption 收到原始 option", async () => {
    createDocumentWithChart("vintage");
    const { engine, setOption } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    const option = firstOption(setOption);
    expect(option.color).toBeUndefined();
    expect(option.backgroundColor).toBeUndefined();
  });

  it("语义名 document 仍传 undefined", async () => {
    createDocumentWithChart("document");
    const { engine, init } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(init.mock.calls[0]?.[1]).toBeUndefined();
  });

  it("语义名 dark 仍传核心内置主题名", async () => {
    createDocumentWithChart("dark");
    const { engine, init } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(init.mock.calls[0]?.[1]).toBe("dark");
  });
});

describe("preset 通道", () => {
  it("setOption 收到主题调色板与底色", async () => {
    createDocumentWithChart("aurora-glass");
    const { engine, setOption } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    const option = firstOption(setOption);
    expect(option.color).toEqual([
      "#2563eb",
      "#0284c7",
      "#059669",
      "#7c3aed",
      "#d97706",
      "#db2777"
    ]);
    expect(option.backgroundColor).toBe("#ffffff");
  });

  it("输出顶层键全部在 option 白名单内", async () => {
    for (const theme of ["aurora-glass", "midnight-glass", "editorial"]) {
      document.body.innerHTML = "";
      createDocumentWithChart(theme);
      const { engine, setOption } = fakeEngine();
      await renderEChartsBlocks(document, {
        engine,
        outputMode: "inline-svg"
      });
      const option = firstOption(setOption);
      for (const key of Object.keys(option)) {
        expect(allowedTopLevelOptionKeys.has(key)).toBe(true);
      }
    }
  });

  it("显式 color 不被主题覆盖", async () => {
    createDocumentWithChart("aurora-glass", '  color: ["#ff0000"]');
    const { engine, setOption } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(firstOption(setOption).color).toEqual(["#ff0000"]);
  });

  it.each(["inline-svg", "svg-image", "interactive"] as const)(
    "%s 尊重显式禁用动效和底色",
    async (outputMode) => {
      createDocumentWithChart("aurora-glass", [
        "      animation: true",
        "      animationDuration: 780",
        "  animation: false",
        "  backgroundColor: '#102030'"
      ].join("\n"));
      const { engine, setOption } = fakeEngine();
      await renderEChartsBlocks(document, { engine, outputMode });
      const option = firstOption(setOption);
      expect(option.backgroundColor).toBe("#102030");
      expect(option.animation).toBe(false);
      expect(option.animationDuration).toBe(0);
      expect(option.series).toEqual([expect.objectContaining({
        animation: false,
        animationDuration: 0
      })]);
      disposeEChartsBlocks(document);
    }
  );

  it("冻结模式强制关闭主题与系列动效并使用深色导出底色", async () => {
    createDocumentWithChart("midnight-glass", "      animation: true");
    const { engine, setOption } = fakeEngine();
    await renderEChartsBlocks(document, { engine });
    const option = firstOption(setOption);
    expect(option.backgroundColor).toBe("#0f172a");
    expect(option.animation).toBe(false);
    expect(option.series).toEqual([expect.objectContaining({ animation: false })]);
  });

  it("交互模式应用主题动效并限制显式时长和延迟", async () => {
    createDocumentWithChart("aurora-glass", [
      "      animationDelay: 6000",
      "      animationDelayUpdate: '-100'",
      "      animationDuration: 120",
      "  animationDelay: -10"
    ].join("\n"));
    const config = extractDefinition(document.body.innerHTML);
    const { engine, setOption } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "interactive"
    });

    const option = firstOption(setOption);
    expect(option).toMatchObject({
      backgroundColor: "transparent",
      animation: true,
      animationDuration: 850,
      animationDurationUpdate: 450,
      animationDelay: 0,
      series: [{
        animationDelay: 5000,
        animationDelayUpdate: 0,
        animationDuration: 120
      }]
    });
    expect(extractDefinition(document.body.innerHTML)).toEqual(config);
    disposeEChartsBlocks(document);
  });

  it("原生项目主题使用显式导出 Token，交互保留引擎底色", async () => {
    const themeRegistry = {
      version: 1,
      themes: {
        "brand-native": {
          version: 1,
          name: "brand-native",
          kind: "native",
          tokens: { colors: { exportBg: "#123456" } },
          native: { backgroundColor: "#223344" }
        }
      },
      aliases: {},
      paths: {}
    } satisfies CompiledThemeRegistry;
    const option = {
      xAxis: { type: "category", data: ["A"] },
      yAxis: { type: "value" },
      series: [{ type: "bar", data: [1], animation: true }]
    };
    for (const outputMode of ["inline-svg", "interactive"] as const) {
      document.body.innerHTML = "";
      createDocumentWithDefinition({ version: 1, theme: "brand-native", option });
      const { engine, init, setOption } = fakeEngine();
      const [result] = await renderEChartsBlocks(document, { engine, themeRegistry, outputMode });
      expect(result?.success, result?.error?.message).toBe(true);
      expect(init.mock.calls[0]?.[1]).toEqual({ backgroundColor: "#223344" });
      expect(firstOption(setOption).backgroundColor)
        .toBe(outputMode === "interactive" ? undefined : "#123456");
      expect(firstOption(setOption).series).toEqual([
        expect.objectContaining({ animation: false })
      ]);
      disposeEChartsBlocks(document);
    }
  });

  it("tooltip 强制 richText", async () => {
    createDocumentWithChart("aurora-glass");
    const { engine, setOption } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    const tooltip = firstOption(setOption).tooltip as Record<string, unknown>;
    expect(tooltip.renderMode).toBe("richText");
  });

  it("宿主 resolveTheme 回调覆盖引擎主题参数", async () => {
    createDocumentWithChart("aurora-glass");
    const { engine, init } = fakeEngine();

    await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg",
      resolveTheme: () => "custom-theme"
    });

    expect(init.mock.calls[0]?.[1]).toBe("custom-theme");
  });
});

describe("输出模式", () => {
  for (const theme of ["vintage", "aurora-glass"]) {
    for (const outputMode of ["interactive", "inline-svg", "svg-image"] as const) {
      it(`${theme} × ${outputMode} 渲染成功`, async () => {
        createDocumentWithChart(theme);
        const { engine } = fakeEngine();

        const outcomes = await renderEChartsBlocks(document, {
          engine,
          outputMode
        });

        expect(outcomes).toHaveLength(1);
        expect(outcomes[0]?.success).toBe(true);
        expect(outcomes[0]?.outputMode).toBe(outputMode);
        expect(
          document
            .querySelector(".md-echarts")
            ?.getAttribute("data-echarts-pending")
        ).toBeNull();
      });
    }
  }
});

describe("故障注入", () => {
  it("渲染期未知主题名变错误占位", async () => {
    createDocumentWithDefinition({
      version: 1,
      theme: "no-such-theme",
      option: {
        xAxis: { type: "category", data: ["A"] },
        yAxis: { type: "value" },
        series: [{ type: "bar", data: [1] }]
      }
    });
    const { engine } = fakeEngine();
    const onError = vi.fn();

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg",
      onError
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(document.querySelector(".md-echarts-error")).not.toBeNull();
    expect(document.body.textContent).toContain("未知主题");
  });

  it("渲染超时变错误占位且不泄漏实例", async () => {
    createDocumentWithChart("aurora-glass");
    const { engine, dispose } = fakeEngine({
      finishRender: false,
      produceSvg: false
    });

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg",
      timeoutMs: 10
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(document.body.textContent).toContain("渲染超过");
    expect(dispose).toHaveBeenCalled();
  });

  it("中止信号立即停止", async () => {
    createDocumentWithChart("aurora-glass");
    const { engine } = fakeEngine({ finishRender: false });
    const controller = new AbortController();
    controller.abort();

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg",
      signal: controller.signal
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(document.querySelector(".md-echarts-error")).not.toBeNull();
  });

  it("缺少 definition 节点时报错", async () => {
    document.body.innerHTML =
      '<figure class="md-echarts" data-echarts-pending="true"><div class="md-echarts-host"></div></figure>';
    const { engine } = fakeEngine();

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(document.body.textContent).toContain("缺少 ECharts 配置节点");
  });

  it("definition 协议无效时报错", async () => {
    createDocumentWithDefinition({ version: 2, theme: "aurora-glass" });
    const { engine } = fakeEngine();

    const outcomes = await renderEChartsBlocks(document, {
      engine,
      outputMode: "inline-svg"
    });

    expect(outcomes[0]?.success).toBe(false);
    expect(document.body.textContent).toContain("协议无效");
  });
});
