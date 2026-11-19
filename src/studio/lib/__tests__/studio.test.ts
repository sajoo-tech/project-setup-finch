import { describe, it, expect } from "vitest";
import { computeLayout } from "../layout";
import { addMonths, formatDate } from "../dates";
import { applyProductPatch, newProductState } from "../productState";
import { resolveText } from "../tokens";
import { BASE_PRODUCTS } from "../../data/products";
import { textLayer } from "../design";

describe("studio rules", () => {
  it("4'lü A4 dikey 2x2", () => { const l = computeLayout({ layout: "4", customW: 0, customH: 0, customOrientation: "portrait", margin: 0, gap: 0 }); expect([l.pageW, l.pageH, l.cells.length]).toEqual([210, 297, 4]); expect(l.cells[0]!.w).toBeCloseTo(105); });
  it("8'li A4 yatay 4x2", () => { const l = computeLayout({ layout: "8", customW: 0, customH: 0, customOrientation: "portrait", margin: 0, gap: 0 }); expect([l.pageW, l.pageH, l.cells.length]).toEqual([297, 210, 8]); });
  it("özel ölçü sığan kadar etiket", () => { const l = computeLayout({ layout: "custom", customW: 70, customH: 99, customOrientation: "portrait", margin: 0, gap: 0 }); expect(l.cells.length).toBe(9); });
  it("T.E.T.T. = kavurma + 12 ay", () => { const p = applyProductPatch(newProductState(BASE_PRODUCTS[0]!), { roast: "2026-01-31" }); expect(p.tett).toBe("2027-01-31"); expect(addMonths("2026-01-31", 1)).toBe("2026-02-28"); });
  it("elle T.E.T.T. korunur", () => { const p = applyProductPatch(newProductState(BASE_PRODUCTS[0]!), { tett: "2026-05-05" }); expect(p.tett).toBe("2026-05-05"); });
  it("tarih GG.AA.YYYY", () => { expect(formatDate("2026-10-29")).toBe("29.10.2026"); expect(resolveText("{roast}|{check:moka}", { values: { roast: "x" }, grinds: ["moka"] })).toBe("x|✓"); });
});

import { autoSubtitle, tokenData } from "../tokens";
import { upgradeSubtitle, initialState } from "../productState";

describe("ürün adı ve alt başlık", () => {
  it("alt başlık boşsa Kategori · Menşei olur", () => {
    expect(autoSubtitle({ category: "Single Origin", origin: "Kolombiya" })).toBe("Single Origin · Kolombiya");
    expect(autoSubtitle({ category: "Harman", origin: "—" })).toBe("Harman");
  });
  it("elle yazılan alt başlık etikete basılır", () => {
    const p = applyProductPatch(newProductState(BASE_PRODUCTS[0]!), { info: { subtitle: "Kolombiya'nın klasik kahvesi" } });
    expect(resolveText("{subtitle}", tokenData(p))).toBe("Kolombiya'nın klasik kahvesi");
  });
  it("ürün adı değişince etikete yeni ad basılır", () => {
    const p = applyProductPatch(newProductState(BASE_PRODUCTS[0]!), { info: { name: "Yeni Ad" } });
    expect(resolveText("{name}", tokenData(p))).toBe("Yeni Ad");
  });
  it("eski kayıtta alt başlık katmanı {subtitle} olur, boş alanlar dolar", () => {
    const s = initialState();
    const slug = "kenya-aa";
    const p = s.products[slug]!;
    const legacyLayers = [...p.design.layers, textLayer({ name: "Alt başlık", text: "{category} · {origin}", x: 0.2, y: 0.18, w: 0.5, h: 0.03 })];
    const old = { ...s, products: { ...s.products, [slug]: { ...p, info: { ...p.info, altitude: "", name: "Benim Kenya" }, design: { ...p.design, layers: legacyLayers } } } };
    const up = upgradeSubtitle(old, BASE_PRODUCTS);
    expect(up.products[slug]?.info.altitude).toBe("1.700–1.900 m");
    expect(up.products[slug]!.info.name).toBe("Benim Kenya");
    expect(up.products[slug]!.design.layers.some((l) => l.type === "text" && l.text === "{subtitle}")).toBe(true);
  });
});
