// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";
import { parseEChartsFence } from "../src/index.js";
import {
  renderStandaloneECharts,
  type EChartsEngine,
  type EChartsInstanceLike
} from "../src/browser.js";

function createFakeEngine(
  options: {
    configure?: (svg: SVGSVGElement) => void;
    omitSvg?: boolean;
    omitViewBox?: boolean;
    omitXmlns?: boolean;
    throwOnSetOption?: unknown;
    hang?: boolean;
  } = {}
) {
  const dispose = vi.fn();
  const setOption = vi.fn();
  const init = vi.fn((container: HTMLElement): EChartsInstanceLike => {
    const handlers = new Map<string, () => void>();
    return {
      setOption(opt, opts) {
        setOption(opt, opts);
        if (options.throwOnSetOption !== undefined) {
          throw options.throwOnSetOption;
        }
        if (!options.omitSvg) {
          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          if (options.omitXmlns) {
            svg.removeAttribute("xmlns");
          }
          if (!options.omitViewBox) {
            svg.setAttribute("viewBox", "0 0 800 500");
          }
          const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
          rect.setAttribute("width", "100");
          rect.setAttribute("height", "50");
          svg.append(rect);
          options.configure?.(svg);
          container.replaceChildren(svg);
        } else {
          container.replaceChildren();
        }
        if (!options.hang) {
          handlers.get("finished")?.();
        }
      },
      on(name, fn) {
        handlers.set(name, fn);
      },
      off(name) {
        handlers.delete(name);
      },
      resize: vi.fn(),
      dispose
    };
  });
  return { engine: { init } as EChartsEngine, init, setOption, dispose };
}

const sampleYaml = `version: 1
theme: aurora-glass
option:
  title:
    text: 季度营收趋势
  xAxis:
    type: category
    data: [Q1, Q2, Q3, Q4]
  yAxis:
    type: value
  series:
    - type: bar
      data: [120, 180, 210, 260]
`;

describe("renderStandaloneECharts 独立图表渲染", () => {
  it("从 YAML 围栏直出规范化 SVG，支持主题覆写、透明底与几何规划", async () => {
    const host = document.createElement("div");
    const mock = createFakeEngine({ omitViewBox: true, omitXmlns: true });
    const res = await renderStandaloneECharts(host, sampleYaml, {
      engine: mock.engine,
      theme: "midnight-glass",
      backgroundColor: "transparent",
      width: 900,
      height: 520,
      scale: 3,
      padding: 12
    });

    expect(res.theme).toBe("midnight-glass");
    expect(res.backgroundColor).toBe("transparent");
    expect(res.geometry).toEqual({
      logicalWidth: 900,
      logicalHeight: 520,
      padding: 12,
      canvasWidth: 924,
      canvasHeight: 544,
      scale: 3,
      outputWidth: 2772,
      outputHeight: 1632,
      expanded: false
    });
    expect(res.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(res.svg).toContain('width="900"');
    expect(res.svg).toContain('height="520"');
    expect(res.svg).toMatch(/viewBox="0 0 900 520"/i);
    expect(mock.dispose).toHaveBeenCalledTimes(1);
    const passedOpt = mock.setOption.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(passedOpt.backgroundColor).toBe("transparent");
    expect(passedOpt.animation).toBe(false);
  });

  it("支持直接传入 NormalizedEChartsFenceSpec 及语义 dark、官方 native 主题与空白 backgroundColor", async () => {
    const host = document.createElement("div");
    const spec = parseEChartsFence(sampleYaml);

    const darkMock = createFakeEngine();
    const darkRes = await renderStandaloneECharts(host, spec, {
      engine: darkMock.engine,
      theme: "dark",
      backgroundColor: "   "
    });
    expect(darkRes.theme).toBe("dark");
    expect(darkRes.backgroundColor).toBe("#100c2a");
    expect(darkMock.init.mock.calls[0]?.[1]).toBe("dark");

    const nativeMock = createFakeEngine();
    const nativeRes = await renderStandaloneECharts(host, spec, {
      engine: nativeMock.engine,
      theme: "vintage"
    });
    expect(nativeRes.theme).toBe("vintage");
    expect(nativeRes.backgroundColor).toBeTruthy();

    const lightMock = createFakeEngine();
    const lightRes = await renderStandaloneECharts(
      host,
      sampleYaml.replace("theme: aurora-glass", "theme: light"),
      {
        engine: lightMock.engine,
        themeRegistry: { version: 1, themes: {}, aliases: {}, paths: {} }
      }
    );
    expect(lightRes.theme).toBe("light");
    expect(lightRes.backgroundColor).toBe("#ffffff");
  });

  it("覆盖异常分支：禁止 SVG 元素、缺少 SVG 节点、setOption 报错、超时与信号中止", async () => {
    const host = document.createElement("div");

    const unsafeMock = createFakeEngine({
      configure(svg) {
        const bad = document.createElementNS("http://www.w3.org/2000/svg", "script");
        bad.textContent = "alert(1)";
        svg.append(bad);
      }
    });
    await expect(
      renderStandaloneECharts(host, sampleYaml, { engine: unsafeMock.engine })
    ).rejects.toThrow("禁止元素");
    expect(unsafeMock.dispose).toHaveBeenCalledTimes(1);

    const noSvgMock = createFakeEngine({ omitSvg: true });
    await expect(
      renderStandaloneECharts(host, sampleYaml, { engine: noSvgMock.engine })
    ).rejects.toThrow("未生成 SVG");

    const errMock = createFakeEngine({ throwOnSetOption: new Error("配置错误") });
    await expect(
      renderStandaloneECharts(host, sampleYaml, { engine: errMock.engine })
    ).rejects.toThrow("配置错误");

    const nonErrMock = createFakeEngine({ throwOnSetOption: "boom" });
    await expect(
      renderStandaloneECharts(host, sampleYaml, { engine: nonErrMock.engine })
    ).rejects.toThrow("setOption 失败");

    const timeoutMock = createFakeEngine({ hang: true });
    await expect(
      renderStandaloneECharts(host, sampleYaml, { engine: timeoutMock.engine, timeoutMs: 20 })
    ).rejects.toThrow("超过 20ms");

    const acDuring = new AbortController();
    const abortMock = createFakeEngine({ hang: true });
    const p = renderStandaloneECharts(host, sampleYaml, {
      engine: abortMock.engine,
      signal: acDuring.signal,
      timeoutMs: 500
    });
    setTimeout(() => acDuring.abort(), 10);
    await expect(p).rejects.toThrow("取消");

    const acFonts = new AbortController();
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: {
        ready: Promise.resolve().then(() => {
          acFonts.abort();
        })
      }
    });
    try {
      await expect(
        renderStandaloneECharts(host, sampleYaml, {
          engine: createFakeEngine().engine,
          signal: acFonts.signal
        })
      ).rejects.toThrow("取消");
    } finally {
      Reflect.deleteProperty(document, "fonts");
    }

    await expect(
      renderStandaloneECharts(host, sampleYaml, {
        engine: createFakeEngine().engine,
        backgroundColor: "#fff;<script>"
      })
    ).rejects.toThrow("非法字符");

    const acInitial = new AbortController();
    acInitial.abort();
    await expect(
      renderStandaloneECharts(host, sampleYaml, {
        engine: createFakeEngine().engine,
        signal: acInitial.signal
      })
    ).rejects.toThrow("取消");

    // 验证缺省 engine 也会走默认 echarts 引擎初始化分支
    const realRes = await renderStandaloneECharts(host, sampleYaml, {
      width: 600,
      height: 360
    });
    expect(realRes.svg).toContain("<svg");
  });
});
