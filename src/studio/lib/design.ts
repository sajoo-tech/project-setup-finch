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

/** Tat profili: one left-aligned line per entry, sitting on the template's four rules, size 18. */
export const TASTE_LINE_Y = [0.39, 0.422, 0.456, 0.489];
export function tasteProfileLayers(): TextLayer[] {
  return TASTE_LINE_Y.map((lineY, n) => textLayer({ name: `Tat profili ${n + 1}`, text: `{taste${n + 1}}`, x: 0.058, y: lineY - 0.03, w: 0.245, h: 0.028, fontSize: 0.018, lineHeight: 1, align: "left", color: "#17233B", weight: "700" }));
}

export const ASPECT_2_3 = 1333 / 2000;

export const BACK_TEMPLATE_ASPECT = 1374 / 1920;

/** Equal full-width rows separate captions from values instead of squeezing long text into a narrow column. */
export function originInfoLayers(): TextLayer[] {
  return ([
    ["Ülke", "{origin}"], ["Bölge", "{region}"], ["Rakım", "{altitude}"],
    ["Çeşit", "{variety}"], ["İşleme", "{process}"],
  ] as const).map(([name, text], index) => textLayer({
    name: `Menşei · ${name}`, text, x: 0.359, y: 0.361 + index * 0.034,
    w: 0.27, h: 0.0225, fontFamily: "Oswald", fontSize: 0.018,
    lineHeight: 1.03, align: "left", color: TASTE_VALUE_STYLE.color, weight: "400",
  }));
}

export function originCaptionLayers(): TextLayer[] {
  return ["Ülke", "Bölge", "Rakım", "Çeşit", "İşleme yöntemi"].map((caption, index) =>
    textLayer({ name: `Menşei başlık · ${index}`, text: caption.toLocaleUpperCase("tr"),
      x: 0.359, y: 0.35 + index * 0.034, w: 0.27, h: 0.009,
      fontFamily: "Montserrat", fontSize: 0.008, weight: "700", lineHeight: 1,
      color: TASTE_VALUE_STYLE.color, locked: true }),
  );
}

export function levelLayers(): ImageLayer[] {
  return ([ ["body", "Gövde", 207, 206], ["acidity", "Asidite", 607, 196], ["roast", "Kavrum derecesi", 1020, 222] ] as const).map(([key, name, x, width]) =>
    imageLayer({ name: `Seviye · ${name}`, src: `level:${key}`, x: x / 1372, y: 1102 / 1920, w: width / 1372, h: 32 / 1920, fit: "fill", locked: true }),
  );
}

/** The fixed 1367 × 1920 For Coffee back label and its editable product fields. */
export function backLabelDesign(templateUrl = BACK_TEMPLATE_URL): Design {
  const grindRows: [string, number][] = [
    ["cekirdek", 0.376],
    ["espresso", 0.4075],
    ["moka", 0.438],
    ["filtre", 0.4685],
    ["french", 0.499],
  ];
  const layers: Layer[] = [
    imageLayer({ name: "Arka etiket şablonu", src: templateUrl, x: 0, y: 0, w: 1, h: 1, fit: "fill", locked: true }),
    textLayer({ name: "Ürün adı", text: "{name}", x: 0.055, y: 0.143, w: 0.89, h: 0.052, ...PRODUCT_NAME_STYLE, color: "#17233B" }),
    textLayer({ name: "Ürün türü", text: "{kind}", x: 0.25, y: 0.254, w: 0.5, h: 0.03, fontFamily: "Montserrat", fontSize: 0.019, weight: "700", align: "center", color: "#17233B", lineHeight: 1 }),
    ...tasteProfileLayers(),
    ...grindRows.map(([k, c]) => textLayer({ name: `Öğütme ✓ ${k}`, text: `{check:${k}}`, x: 0.679, y: c - 0.011, w: 0.03, h: 0.022, fontSize: 0.023, weight: "700", align: "center", fontFamily: "Arial" })),
    ...originInfoLayers(),
    ...originCaptionLayers(),
    { ...field("roast", "Kavurma tarihi", 0.176, 0.65, "{roast}"), w: 0.233, h: 0.03, align: "center" },
    { ...field("tett", "T.E.T.T.", 0.176, 0.712, "{tett}"), w: 0.233, h: 0.03, align: "center" },
    { ...field("lot", "Lot / Parti", 0.685, 0.654, "{lot}"), w: 0.231, h: 0.03, align: "center" },
    { ...field("cert", "Sertifika", 0.687, 0.716, "{cert}"), w: 0.231, h: 0.03, align: "center" },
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
  { id: "tpl-back", name: "Arka Etiket — Sabit Şablon", make: () => backLabelDesign() },
  { id: "tpl-front", name: "Ön Etiket — Ürün Görseli", make: frontLabelDesign },
];

/** Deep clone with fresh layer ids. */
export function cloneDesign(d: Design): Design {
  return { aspect: d.aspect, layers: d.layers.map((l) => ({ ...structuredClone(l), id: uid() })) };
}
