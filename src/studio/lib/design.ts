import type { Design, ImageLayer, Layer, LayerRole, TextLayer } from "../types";
import { BACK_TEMPLATE_URL } from "../data/products";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const LABEL_FONTS = ["Calistoga", "Montserrat", "Playfair Display", "Oswald", "Roboto Slab", "Cormorant Garamond", "Arial"];

export const PRODUCT_NAME_STYLE = {
  fontFamily: "Calistoga",
  weight: "700",
  fontSize: 0.045,
  color: "#FFFFFF",
  align: "center",
  italic: false,
  lineHeight: 1,
} as const;

/** Tat profili değerleri (Gövde, Asidite, Aroma, İçim dengesi, Bitiş) — shared standard. */
export const TASTE_VALUE_TOKENS = ["{body}", "{acidity}", "{aroma}", "{balance}", "{finish}"];
export const TASTE_VALUE_STYLE = {
  fontFamily: "Montserrat",
  weight: "700",
  fontSize: 0.019,
  color: "#17233B",
  lineHeight: 1.1,
} as const;
/** Box height for taste values so two lines fit at full size (aroma gets a bit more). */
export const tasteValueHeight = (text: string) => (text === "{aroma}" ? 0.05 : 0.044);

export const NAVY = "#0f1f3d";
export const GOLD = "#9a7322";

export function textLayer(p: Partial<TextLayer> & Pick<TextLayer, "x" | "y" | "w" | "h" | "text">): TextLayer {
  return {
    id: uid(),
    type: "text",
    name: p.name ?? "Metin",
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fontFamily: "Montserrat",
    fontSize: 0.02,
    color: NAVY,
    align: "left",
    weight: "400",
    italic: false,
    lineHeight: 1.15,
    ...p,
  };
}

export function imageLayer(p: Partial<ImageLayer> & Pick<ImageLayer, "x" | "y" | "w" | "h" | "src">): ImageLayer {
  return {
    id: uid(),
    type: "image",
    name: p.name ?? "Görsel",
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fit: "contain",
    crop: { l: 0, t: 0, r: 0, b: 0 },
    zoom: 1,
    panX: 0,
    panY: 0,
    flipX: false,
    flipY: false,
    brightness: 100,
    contrast: 100,
    radius: 0,
    borderWidth: 0,
    borderColor: GOLD,
    shadow: 0,
    shadowColor: "#00000066",
    ...p,
  };
}

const field = (role: LayerRole, name: string, x: number, y: number, text: string): TextLayer =>
  textLayer({ name, role, x, y, w: 0.23, h: 0.03, text, fontSize: DATE_FIELD_FONT_SIZE, weight: "700", color: "#1a1208" });

/** Roast date, T.E.T.T., lot and certificate print at size 24 (editor "Boyut" = fontSize × 1000). */
export const DATE_FIELD_FONT_SIZE = 0.024;

/** Tat profili: the single template's four quadrants, one taste note per quadrant. */
export const TASTE_LINE_Y = [0.248, 0.248, 0.342, 0.342];
export function tasteProfileLayers(): TextLayer[] {
  return TASTE_LINE_Y.map((y, n) => textLayer({ name: `Tat profili ${n + 1}`, text: `{taste${n + 1}}`, x: n % 2 ? 0.227 : 0.036, y, w: 0.175, h: 0.08, fontSize: 0.02, lineHeight: 1.1, align: "center", color: "#17233B", weight: "700" }));
}

export const ASPECT_2_3 = 1333 / 2000;

export const BACK_TEMPLATE_ASPECT = 1333 / 2000;

const ORIGIN_ROW_CENTERS = [512, 575, 640, 705, 772];
/** Values sit after the printed "Ülke :" … "Yöntem :" captions of the single template. */
export function originInfoLayers(): TextLayer[] {
  return ([
    ["Ülke", "{origin}"], ["Bölge", "{region}"], ["Rakım", "{altitude}"],
    ["Çeşit", "{variety}"], ["İşleme", "{process}"],
  ] as const).map(([name, text], index) => textLayer({
    name: `Menşei · ${name}`, text, x: 0.638, y: (ORIGIN_ROW_CENTERS[index]! - 24) / 2000,
    w: 0.311, h: 0.024, fontFamily: "Oswald", fontSize: 0.022,
    lineHeight: 1.03, align: "left", color: TASTE_VALUE_STYLE.color, weight: "400",
  }));
}

/** Captions are printed on the single template. */
export function originCaptionLayers(): TextLayer[] {
  return [];
}

export function levelLayers(): ImageLayer[] {
  return ([ ["body", "Gövde", 216, 201], ["acidity", "Asidite", 642, 196], ["roast", "Kavrum derecesi", 1072, 207] ] as const).map(([key, name, x, width]) =>
    imageLayer({ name: `Seviye · ${name}`, src: `level:${key}`, x: x / 1333, y: 956 / 2000, w: width / 1333, h: 36 / 2000, fit: "fill", locked: true }),
  );
}

/** The single 1333 × 2000 For Coffee back template; every product field fills automatically from product info. */
export function backLabelDesign(templateUrl = BACK_TEMPLATE_URL): Design {
  const grindCenters: [string, number][] = [["cekirdek", 58], ["espresso", 342], ["moka", 580], ["filtre", 828], ["french", 1080]];
  const value = (role: LayerRole, name: string, x: number, y: number, w: number) =>
    ({ ...field(role, name, x, y, `{${role}}`), w, h: 0.026, align: "left" as const });
  const layers: Layer[] = [
    imageLayer({ name: "Arka etiket şablonu", src: templateUrl, x: 0, y: 0, w: 1, h: 1, fit: "fill", locked: true }),
    textLayer({ name: "Ürün adı", text: "{name}", x: 0.045, y: 0.128, w: 0.91, h: 0.045, ...PRODUCT_NAME_STYLE, color: "#17233B" }),
    textLayer({ name: "Ürün türü", text: "{kind}", x: 0.25, y: 0.176, w: 0.5, h: 0.018, fontFamily: "Montserrat", fontSize: 0.017, weight: "700", align: "center", color: "#9a7322", lineHeight: 1 }),
    ...tasteProfileLayers(),
    ...grindCenters.map(([k, cx]) => textLayer({ name: `Öğütme ✓ ${k}`, text: `{check:${k}}`, x: (cx - 20) / 1333, y: (1279 - 22) / 2000, w: 40 / 1333, h: 0.022, fontSize: 0.023, weight: "700", align: "center", fontFamily: "Arial" })),
    ...originInfoLayers(),
    value("roast", "Kavurma tarihi", 0.15, 0.7, 0.32),
    value("tett", "T.E.T.T.", 0.15, 0.748, 0.32),
    value("lot", "Lot / Parti", 0.651, 0.7, 0.3),
    value("cert", "Sertifika", 0.651, 0.748, 0.3),
    ...levelLayers(),
  ];
  return { aspect: BACK_TEMPLATE_ASPECT, layers };
}

export const PRODUCT_BACK_ASPECT = 1280 / 1920;

/** Product-specific finished back label: artwork is fixed; only roast date and best-before stay editable. */
export function productBackDesign(url: string): Design {
  const date = (role: "roast" | "tett", name: string, y: number) =>
    textLayer({ name, role, text: `{${role}}`, x: 0.195, y, w: 0.275, h: 0.0155, fontFamily: "Montserrat", fontSize: 0.0155, weight: "700", lineHeight: 1, color: "#1a1208" });
  return {
    aspect: PRODUCT_BACK_ASPECT,
    layers: [
      imageLayer({ name: "Ürüne özel arka etiket", src: url, x: 0, y: 0, w: 1, h: 1, fit: "fill", locked: true }),
      date("roast", "Roast date", 0.6825),
      date("tett", "Best before", 0.7275),
    ],
  };
}

/** Front label: the product's own artwork, with optional date strip (hidden by default). */
export function frontLabelDesign(): Design {
  const hidden = (l: TextLayer): TextLayer => ({ ...l, visible: false });
  return {
    aspect: ASPECT_2_3,
    layers: [
      imageLayer({ name: "Ürün ön etiketi", src: "product:front", x: 0, y: 0, w: 1, h: 1, fit: "cover", locked: true }),
      hidden(textLayer({ name: "Kavurma tarihi", role: "roast", text: "Kavurma: {roast}", x: 0.08, y: 0.945, w: 0.4, h: 0.03, fontSize: 0.018, weight: "700", color: "#ffffff" })),
      hidden(textLayer({ name: "T.E.T.T.", role: "tett", text: "T.E.T.T.: {tett}", x: 0.52, y: 0.945, w: 0.4, h: 0.03, fontSize: 0.018, weight: "700", color: "#ffffff", align: "right" })),
    ],
  };
}

export const BUILTIN_TEMPLATES = [
  { id: "tpl-back", name: "Arka Etiket — Tek Şablon", make: () => backLabelDesign() },
];

/** Deep clone with fresh layer ids. */
export function cloneDesign(d: Design): Design {
  return { aspect: d.aspect, layers: d.layers.map((l) => ({ ...structuredClone(l), id: uid() })) };
}
