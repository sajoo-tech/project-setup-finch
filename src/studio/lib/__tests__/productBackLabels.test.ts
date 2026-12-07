import { describe, expect, it } from "vitest";
import { initialState, upgradeProductBackLabels } from "../productState";
import { PRODUCT_BACK_URLS } from "../../data/products";

describe("product-specific back labels", () => {
  it("covers all nineteen supplied products", () => {
    expect(Object.keys(PRODUCT_BACK_URLS)).toHaveLength(19);
    expect(PRODUCT_BACK_URLS["colombia-supremo"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["peru-papagayo-grade-1"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["moka-pot-blend"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["costa-rica-tarrazu"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["decaf-kafeinsiz-turk-kahvesi"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["peru-ecoforest"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["peru-organic-decaf"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["honduras"]).toBeTruthy();
    expect(PRODUCT_BACK_URLS["kolombiya-huila"]).toBeTruthy();
  });
  it("only roast date and best before are editable", () => {
    const s = upgradeProductBackLabels(initialState());
    for (const slug of Object.keys(PRODUCT_BACK_URLS)) {
      expect(s.products[slug]?.design.layers.filter((l) => !l.locked).map((l) => l.role)).toEqual(["roast", "tett"]);
    }
    expect(s.products["peru-ecoforest"]?.templateId).toBe("tpl-back");
  });
  it("keeps saved dates", () => {
    const base = initialState();
    const p = base.products["kenya-aa"]!;
    const s = upgradeProductBackLabels({ ...base, products: { ...base.products, "kenya-aa": { ...p, roast: "2026-12-01" } } });
    expect(s.products["kenya-aa"]?.roast).toBe("2026-12-01");
  });
});
