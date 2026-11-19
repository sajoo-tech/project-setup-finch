import type { ProductInfo, ProductState } from "../types";
import { formatDate } from "./dates";

export const TOKENS: { key: string; label: string }[] = [
  { key: "name", label: "Ürün adı" },
  { key: "subtitle", label: "Alt başlık" },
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

export function subtitleOf(i: Pick<ProductInfo, "subtitle" | "category" | "origin">): string {
  return (i.subtitle ?? "").trim() || autoSubtitle(i);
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
  return text.replace(/\{([a-zA-Z]+)(?::([a-z]+))?\}/g, (whole, key: string, arg: string | undefined) => {
    if (key === "check") return arg && data.grinds.includes(arg) ? "✓" : "";
    const v = data.values[key];
    return v === undefined ? whole : v;
  });
}
