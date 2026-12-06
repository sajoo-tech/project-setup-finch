import { describe, expect, it } from "vitest";
import { initialState, upgradeProductBackLabels } from "../productState";
import { PRODUCT_BACK_URLS } from "../../data/products";

describe("product-specific back labels", () => {
  it("covers the ten supplied products", () => {
    expect(Object.keys(PRODUCT_BACK_URLS)).toHaveLength(10);
  });
  it("only roast date and best before are editable", () => {
    const s = upgradeProductBackLabels(initialState());
    const kenya = s.products["kenya-aa"];
    expect(kenya?.design.layers.filter((l) => !l.locked).map((l) => l.role)).toEqual(["roast", "tett"]);
    expect(s.products["peru-ecoforest"]?.templateId).toBe("tpl-back");
  });
  it("keeps saved dates", () => {
    const base = initialState();
    const p = base.products["kenya-aa"]!;
    const s = upgradeProductBackLabels({ ...base, products: { ...base.products, "kenya-aa": { ...p, roast: "2026-12-01" } } });
    expect(s.products["kenya-aa"]?.roast).toBe("2026-12-01");
  });
});
