import type { ProductState } from "../types";

export type LabelLevels = { body: number; acidity: number; roast: 3 | 4 };
export function randomLevels(random = Math.random): LabelLevels {
  const pick = (count: number) => Math.min(count - 1, Math.max(0, Math.floor(random() * count)));
  return { body: 1 + pick(5), acidity: 1 + pick(5), roast: pick(2) === 0 ? 3 : 4 };
}

/** Only filled dots are drawn: the single template supplies the empty circles. */
export function levelImage(key: string, product: ProductState | undefined): string {
  const levels = product?.levels;
  const count = key === "body" ? levels?.body : key === "acidity" ? levels?.acidity : key === "roast" ? levels?.roast : 0;
  // Measured on the 1333 × 2000 single back template, relative to each level layer's left edge.
  const centers = key === "acidity" ? [19, 58, 98, 137, 177] : key === "roast" ? [19, 61, 103, 145, 188] : [19, 60, 100, 141, 182];
  const width = key === "acidity" ? 196 : key === "roast" ? 207 : 201;
  const dots = centers.slice(0, count ?? 0).map((x) => `<circle cx="${x}" cy="18" r="12.5" fill="black"/>`).join("");
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="36" viewBox="0 0 ${width} 36">${dots}</svg>`)}`;
}
