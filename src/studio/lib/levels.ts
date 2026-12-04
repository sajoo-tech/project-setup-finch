import type { ProductState } from "../types";

export type LabelLevels = { body: number; acidity: number; roast: 3 | 4 };
export function randomLevels(random = Math.random): LabelLevels {
  const pick = (count: number) => Math.min(count - 1, Math.max(0, Math.floor(random() * count)));
  return { body: 1 + pick(5), acidity: 1 + pick(5), roast: pick(2) === 0 ? 3 : 4 };
}

/** Only filled dots are drawn: the fixed artwork supplies the gold line and empty circles. */
export function levelImage(key: string, product: ProductState | undefined): string {
  const levels = product?.levels;
  const count = key === "body" ? levels?.body : key === "acidity" ? levels?.acidity : key === "roast" ? levels?.roast : 0;
  // Measured on the 1372 × 1920 fixed back template, relative to each level layer's left edge.
  const centers = key === "acidity" ? [17, 58, 98, 138, 177] : key === "roast" ? [17, 64, 110, 156, 202] : [17, 60, 104, 147, 189];
  const width = key === "acidity" ? 196 : key === "roast" ? 222 : 206;
  const dots = centers.slice(0, count ?? 0).map((x) => `<circle cx="${x}" cy="16" r="11.5" fill="black"/>`).join("");
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="32" viewBox="0 0 ${width} 32">${dots}</svg>`)}`;
}