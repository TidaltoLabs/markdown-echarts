// 按需动态加载 36 套 ECharts 官方原生主题（避免首屏打包 7,200+ 行全量对象）。
import type { NativeThemeDefinition } from "../schema.js";

const themeLoaders: Record<string, () => Promise<NativeThemeDefinition>> = {
  "azul": () => import("./azul.js").then((m) => m.theme_azul),
  "bee-inspired": () => import("./bee-inspired.js").then((m) => m.theme_bee_inspired),
  "blue": () => import("./blue.js").then((m) => m.theme_blue),
  "caravan": () => import("./caravan.js").then((m) => m.theme_caravan),
  "carp": () => import("./carp.js").then((m) => m.theme_carp),
  "cool": () => import("./cool.js").then((m) => m.theme_cool),
  "dark-blue": () => import("./dark-blue.js").then((m) => m.theme_dark_blue),
  "dark-bold": () => import("./dark-bold.js").then((m) => m.theme_dark_bold),
  "dark-digerati": () => import("./dark-digerati.js").then((m) => m.theme_dark_digerati),
  "dark-fresh-cut": () => import("./dark-fresh-cut.js").then((m) => m.theme_dark_fresh_cut),
  "dark-mushroom": () => import("./dark-mushroom.js").then((m) => m.theme_dark_mushroom),
  "dark-classic": () => import("./dark-classic.js").then((m) => m.theme_dark_classic),
  "eduardo": () => import("./eduardo.js").then((m) => m.theme_eduardo),
  "forest": () => import("./forest.js").then((m) => m.theme_forest),
  "fresh-cut": () => import("./fresh-cut.js").then((m) => m.theme_fresh_cut),
  "fruit": () => import("./fruit.js").then((m) => m.theme_fruit),
  "gray": () => import("./gray.js").then((m) => m.theme_gray),
  "green": () => import("./green.js").then((m) => m.theme_green),
  "helianthus": () => import("./helianthus.js").then((m) => m.theme_helianthus),
  "infographic": () => import("./infographic.js").then((m) => m.theme_infographic),
  "inspired": () => import("./inspired.js").then((m) => m.theme_inspired),
  "jazz": () => import("./jazz.js").then((m) => m.theme_jazz),
  "london": () => import("./london.js").then((m) => m.theme_london),
  "macarons": () => import("./macarons.js").then((m) => m.theme_macarons),
  "macarons2": () => import("./macarons2.js").then((m) => m.theme_macarons2),
  "mint": () => import("./mint.js").then((m) => m.theme_mint),
  "rainbow": () => import("./rainbow.js").then((m) => m.theme_rainbow),
  "red-velvet": () => import("./red-velvet.js").then((m) => m.theme_red_velvet),
  "red": () => import("./red.js").then((m) => m.theme_red),
  "roma": () => import("./roma.js").then((m) => m.theme_roma),
  "royal": () => import("./royal.js").then((m) => m.theme_royal),
  "sakura": () => import("./sakura.js").then((m) => m.theme_sakura),
  "shine": () => import("./shine.js").then((m) => m.theme_shine),
  "tech-blue": () => import("./tech-blue.js").then((m) => m.theme_tech_blue),
  "v5": () => import("./v5.js").then((m) => m.theme_v5),
  "vintage": () => import("./vintage.js").then((m) => m.theme_vintage)
};

const loadedCache = new Map<string, NativeThemeDefinition>();
const pendingLoads = new Map<string, Promise<NativeThemeDefinition>>();

export async function loadOfficialTheme(name: string): Promise<NativeThemeDefinition | undefined> {
  const cached = loadedCache.get(name);
  if (cached) return cached;
  const loader = Object.prototype.hasOwnProperty.call(themeLoaders, name) ? themeLoaders[name] : undefined;
  if (!loader) return undefined;
  let pending = pendingLoads.get(name);
  if (!pending) {
    pending = loader()
      .then((theme) => {
        loadedCache.set(name, theme);
        return theme;
      })
      .finally(() => {
        pendingLoads.delete(name);
      });
    pendingLoads.set(name, pending);
  }
  return pending;
}
