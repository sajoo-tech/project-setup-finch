import type { ProductInfo, ProductState } from "../types";
import { formatDate } from "./dates";

export const TOKENS: { key: string; label: string }[] = [
  { key: "name", label: "Ürün adı" },
  { key: "subtitle", label: "Alt başlık" },
  { key: "kind", label: "Ürün türü" },
  { key: "code", label: "Ürün kodu" },
  { key: "category", label: "Kategori" },
  { key: "origin", label: "Menşei / Ülke" },
  { key: "region", label: "Bölge" },
  { key: "altitude", label: "Rakım" },
  { key: "variety", label: "Çeşit" },
  { key: "process", label: "İşleme" },
  { key: "roastLevel", label: "Kavrum" },
  { key: "body", label: "Gövde" },
  { key: "acidity", label: "Asidite" },
  { key: "aroma", label: "Aroma" },
  { key: "balance", label: "İçim dengesi" },
  { key: "finish", label: "Bitiş" },
  { key: "notes", label: "Tat notaları" },
  { key: "taste1", label: "Tat profili 1" },
  { key: "taste2", label: "Tat profili 2" },
  { key: "taste3", label: "Tat profili 3" },
  { key: "taste4", label: "Tat profili 4" },
  { key: "weight", label: "Gramaj" },
  { key: "roast", label: "Kavurma tarihi" },
  { key: "tett", label: "T.E.T.T." },
  { key: "lot", label: "Lot / Parti" },
  { key: "cert", label: "Sertifika" },
];

/** Automatic subtitle used when the product has no own "Alt başlık". */
export function autoSubtitle(i: Pick<ProductInfo, "category" | "origin">): string {
  return [i.category, i.origin].map((x) => (x ?? "").trim()).filter((x) => x && x !== "—").join(" · ");
}

/** Line under the product name: single origins vs. blends. */
export function kindOf(category: string): string {
  if (category === "Harman") return "Special Blend";
  if (category === "Single Origin") return "Single Origin";
  return (category ?? "").trim();
}

export function subtitleOf(i: Pick<ProductInfo, "subtitle" | "category" | "origin">): string {
  return (i.subtitle ?? "").trim() || autoSubtitle(i);
}

export const TASTE_KEYS = ["taste1", "taste2", "taste3", "taste4"] as const;
/** Four taste-profile lines: own entries first, otherwise the comma-separated notes in order. */
export function tasteLines(i: Pick<ProductInfo, "notes" | "taste1" | "taste2" | "taste3" | "taste4">): string[] {
  const parts = (i.notes ?? "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  const cap = (x: string) => x.charAt(0).toLocaleUpperCase("tr") + x.slice(1);
  return TASTE_KEYS.map((k, n) => (i[k] ?? cap(parts[n] ?? "")).trim());
}

export type TokenData = { values: Record<string, string>; grinds: string[] };

export function tokenData(p: ProductState | undefined): TokenData {
  if (!p) return { values: {}, grinds: [] };
  const i = p.info;
  return {
    grinds: p.grinds,
    values: {
      name: i.name,
      subtitle: subtitleOf(i),
      kind: kindOf(i.category),
      code: i.code,
      category: i.category,
      origin: i.origin,
      region: i.region,
      altitude: i.altitude,
      variety: i.variety,
      process: i.process,
      roastLevel: i.roastLevel,
      body: i.body,
      acidity: i.acidity,
      aroma: i.aroma,
      balance: i.balance,
      finish: i.finish,
      notes: i.notes,
      ...Object.fromEntries(tasteLines(i).map((v, n) => [`taste${n + 1}`, v])),
      weight: i.weight,
      roast: formatDate(p.roast),
      tett: formatDate(p.tett),
      lot: p.lot,
      cert: p.cert,
    },
  };
}

/** Replaces {token} and {check:key} placeholders. Unknown tokens are kept as-is. */
export function resolveText(text: string, data: TokenData): string {
  return text.replace(/\{([a-zA-Z][a-zA-Z0-9]*)(?::([a-z]+))?\}/g, (whole, key: string, arg: string | undefined) => {
    if (key === "check") return arg && data.grinds.includes(arg) ? "✓" : "";
    const v = data.values[key];
    return v === undefined ? whole : v;
  });
}
