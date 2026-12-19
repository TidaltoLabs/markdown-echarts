// 官方主题聚合入口（供同步 resolveTheme / 全量导出向后兼容）。
import type { NativeThemeDefinition } from "../schema.js";
import { theme_azul } from "./azul.js";
import { theme_bee_inspired } from "./bee-inspired.js";
import { theme_blue } from "./blue.js";
import { theme_caravan } from "./caravan.js";
import { theme_carp } from "./carp.js";
import { theme_cool } from "./cool.js";
import { theme_dark_blue } from "./dark-blue.js";
import { theme_dark_bold } from "./dark-bold.js";
import { theme_dark_digerati } from "./dark-digerati.js";
import { theme_dark_fresh_cut } from "./dark-fresh-cut.js";
import { theme_dark_mushroom } from "./dark-mushroom.js";
import { theme_dark_classic } from "./dark-classic.js";
import { theme_eduardo } from "./eduardo.js";
import { theme_forest } from "./forest.js";
import { theme_fresh_cut } from "./fresh-cut.js";
import { theme_fruit } from "./fruit.js";
import { theme_gray } from "./gray.js";
import { theme_green } from "./green.js";
import { theme_helianthus } from "./helianthus.js";
import { theme_infographic } from "./infographic.js";
import { theme_inspired } from "./inspired.js";
import { theme_jazz } from "./jazz.js";
import { theme_london } from "./london.js";
import { theme_macarons } from "./macarons.js";
import { theme_macarons2 } from "./macarons2.js";
import { theme_mint } from "./mint.js";
import { theme_rainbow } from "./rainbow.js";
import { theme_red_velvet } from "./red-velvet.js";
import { theme_red } from "./red.js";
import { theme_roma } from "./roma.js";
import { theme_royal } from "./royal.js";
import { theme_sakura } from "./sakura.js";
import { theme_shine } from "./shine.js";
import { theme_tech_blue } from "./tech-blue.js";
import { theme_v5 } from "./v5.js";
import { theme_vintage } from "./vintage.js";

/** 官方主题纯数据；native 段直通引擎初始化，tokens 为构建期提取的语义槽 */
export const officialThemes: readonly NativeThemeDefinition[] = [
  theme_azul,
  theme_bee_inspired,
  theme_blue,
  theme_caravan,
  theme_carp,
  theme_cool,
  theme_dark_blue,
  theme_dark_bold,
  theme_dark_digerati,
  theme_dark_fresh_cut,
  theme_dark_mushroom,
  theme_dark_classic,
  theme_eduardo,
  theme_forest,
  theme_fresh_cut,
  theme_fruit,
  theme_gray,
  theme_green,
  theme_helianthus,
  theme_infographic,
  theme_inspired,
  theme_jazz,
  theme_london,
  theme_macarons,
  theme_macarons2,
  theme_mint,
  theme_rainbow,
  theme_red_velvet,
  theme_red,
  theme_roma,
  theme_royal,
  theme_sakura,
  theme_shine,
  theme_tech_blue,
  theme_v5,
  theme_vintage
];
