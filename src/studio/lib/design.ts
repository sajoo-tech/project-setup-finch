import type { Design, ImageLayer, Layer, LayerRole, TextLayer } from "../types";
import { BACK_TEMPLATE_URL } from "../data/products";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const LABEL_FONTS = ["Calistoga", "Montserrat", "Playfair Display", "Oswald", "Roboto Slab", "Cormorant Garamond", "Arial"];

export const PRODUCT_NAME_STYLE = {
  fontFamily: "Calistoga",
  weight: "700",
  fontSize: 0.072,
  color: "#101B35",
  align: "center",
  italic: false,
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
  textLayer({ name, role, x, y, w: 0.22, h: 0.032, text, fontSize: 0.021, weight: "700", color: "#1a1208" });

export const ASPECT_2_3 = 1333 / 2000;

export function levelLayers(): ImageLayer[] {
  return ([ ["body", "Gövde", 117, 112], ["acidity", "Asidite", 344, 106], ["roast", "Kavrum derecesi", 568, 123] ] as const).map(([key, name, x, width]) =>
    imageLayer({ name: `Seviye · ${name}`, src: `level:${key}`, x: x / 759, y: 586 / 1086, w: width / 759, h: 14 / 1086, fit: "fill", locked: true }),
  );
}

/** The For Coffee back label: printed template + product data fields. */
export function backLabelDesign(): Design {
  const tasteRows: [string, string, number][] = [
    ["Gövde", "{body}", 0.294],
    ["Asidite", "{acidity}", 0.335],
    ["Aroma", "{aroma}", 0.374],
    ["İçim dengesi", "{balance}", 0.413],
    ["Bitiş", "{finish}", 0.454],
  ];
  const grindRows: [string, number][] = [
    ["cekirdek", 0.292],
    ["espresso", 0.329],
    ["moka", 0.366],
    ["filtre", 0.403],
    ["french", 0.44],
  ];
  const origin: [string, string, number][] = [
    ["Ülke", "{origin}", 0.289],
    ["Bölge", "{region}", 0.326],
    ["Rakım", "{altitude}", 0.359],
    ["Çeşit", "{variety}", 0.394],
    ["İşleme", "{process}", 0.433],
  ];
  const layers: Layer[] = [
    imageLayer({ name: "Arka etiket şablonu", src: BACK_TEMPLATE_URL, x: 0, y: 0, w: 1, h: 1, fit: "fill", locked: true }),
    textLayer({ name: "Ürün adı", text: "{name}", x: 0.18, y: 0.123, w: 0.73, h: 0.055, ...PRODUCT_NAME_STYLE }),
    textLayer({ name: "Alt başlık", text: "{subtitle}", x: 0.27, y: 0.183, w: 0.46, h: 0.023, fontSize: 0.021, align: "center", color: GOLD, weight: "700" }),
    imageLayer({ name: "Bayrak", src: "flag:auto", x: 0.465, y: 0.212, w: 0.07, h: 0.014, radius: 0.002, shadow: 0.004 }),
    ...tasteRows.map(([n, t, c]) => textLayer({ name: `Tat · ${n}`, text: t, x: 0.065, y: c - tasteValueHeight(t) / 2, w: 0.25, h: tasteValueHeight(t), align: "center", ...TASTE_VALUE_STYLE })),
    ...grindRows.map(([k, c]) => textLayer({ name: `Öğütme ✓ ${k}`, text: `{check:${k}}`, x: 0.688, y: c - 0.011, w: 0.027, h: 0.022, fontSize: 0.03, weight: "700", align: "center", fontFamily: "Arial" })),
    ...origin.map(([n, t, c]) => textLayer({ name: `Menşei · ${n}`, text: t, x: 0.551, y: c - 0.014, w: 0.092, h: 0.028, fontSize: 0.0145, align: "center", color: "#3b2a1a", weight: "700" })),
    field("roast", "Kavurma tarihi", 0.27, 0.65, "{roast}"),
    field("tett", "T.E.T.T.", 0.27, 0.738, "{tett}"),
    field("lot", "Lot / Parti", 0.712, 0.65, "{lot}"),
    field("cert", "Sertifika", 0.712, 0.738, "{cert}"),
    ...levelLayers(),
  ];
  return { aspect: ASPECT_2_3, layers };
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
  { id: "tpl-back", name: "Arka Etiket — Standart", make: backLabelDesign },
  { id: "tpl-front", name: "Ön Etiket — Ürün Görseli", make: frontLabelDesign },
];

/** Deep clone with fresh layer ids. */
export function cloneDesign(d: Design): Design {
  return { aspect: d.aspect, layers: d.layers.map((l) => ({ ...structuredClone(l), id: uid() })) };
}
