// 轻量官方主题元数据清单（零大体积主题对象引用）。
export interface OfficialThemeMetadata {
  name: string;
  label: string;
  kind: "native";
  darkMode: boolean;
  defaultBackground: string;
}

export const officialThemeMetadata: readonly OfficialThemeMetadata[] = [
  {
    "name": "azul",
    "label": "azul",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "bee-inspired",
    "label": "bee-inspired",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "blue",
    "label": "blue",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "caravan",
    "label": "caravan",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "carp",
    "label": "carp",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "cool",
    "label": "cool",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "dark-blue",
    "label": "dark-blue",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#333"
  },
  {
    "name": "dark-bold",
    "label": "dark-bold",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#333"
  },
  {
    "name": "dark-digerati",
    "label": "dark-digerati",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#333"
  },
  {
    "name": "dark-fresh-cut",
    "label": "dark-fresh-cut",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#333"
  },
  {
    "name": "dark-mushroom",
    "label": "dark-mushroom",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#333"
  },
  {
    "name": "dark-classic",
    "label": "dark-classic",
    "kind": "native",
    "darkMode": true,
    "defaultBackground": "#100C2A"
  },
  {
    "name": "eduardo",
    "label": "eduardo",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "forest",
    "label": "forest",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "fresh-cut",
    "label": "fresh-cut",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "fruit",
    "label": "fruit",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "gray",
    "label": "gray",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "green",
    "label": "green",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "helianthus",
    "label": "helianthus",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "infographic",
    "label": "infographic",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "inspired",
    "label": "inspired",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "jazz",
    "label": "jazz",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "london",
    "label": "london",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "macarons",
    "label": "macarons",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "macarons2",
    "label": "macarons2",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "mint",
    "label": "mint",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "rainbow",
    "label": "rainbow",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "red-velvet",
    "label": "red-velvet",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "red",
    "label": "red",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "roma",
    "label": "roma",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "royal",
    "label": "royal",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "sakura",
    "label": "sakura",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "shine",
    "label": "shine",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "tech-blue",
    "label": "tech-blue",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "v5",
    "label": "v5",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#ffffff"
  },
  {
    "name": "vintage",
    "label": "vintage",
    "kind": "native",
    "darkMode": false,
    "defaultBackground": "#fef8ef"
  }
];

export const officialThemeNameSet: ReadonlySet<string> = new Set(officialThemeMetadata.map((t) => t.name));
