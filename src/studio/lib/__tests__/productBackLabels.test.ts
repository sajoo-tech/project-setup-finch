import { describe, expect, it } from "vitest";
import { initialState, upgradeProductBackLabels } from "../productState";
import { PRODUCT_BACK_URLS } from "../../data/products";
import { productBackDesign } from "../design";

const SHARED_BACK_SLUGS = [
  "costa-rica-tarrazu",
  "decaf-kafeinsiz-turk-kahvesi",
  "honduras",
  "kolombiya-huila",
  "peru-ecoforest",
  "peru-organic-decaf",
];

describe("product-specific back labels", () => {
  it("covers exactly the thirteen supplied artworks", () => {
    expect(Object.keys(PRODUCT_BACK_URLS)).toHaveLength(13);
    for (const slug of SHARED_BACK_SLUGS) expect(PRODUCT_BACK_URLS[slug]).toBeUndefined();
  });

  it("uses the supplied artwork and leaves only roast date and best before editable", () => {
    const s = upgradeProductBackLabels(initialState());
    for (const slug of Object.keys(PRODUCT_BACK_URLS)) {
      const p = s.products[slug];
      expect(p?.templateId).toBe("tpl-product-back");
      expect(p?.design.layers.filter((l) => !l.locked).map((l) => l.role)).toEqual(["roast", "tett"]);
      const image = p?.design.layers.find((l) => l.type === "image");
      expect(image?.type === "image" && image.src).toBe(PRODUCT_BACK_URLS[slug]);
      expect(image?.type === "image" && image.src.startsWith("/__l5e/assets-v1/")).toBe(true);
    }
  });

  it("keeps the shared template only for products awaiting supplied artwork", () => {
    const s = upgradeProductBackLabels(initialState());
    for (const slug of SHARED_BACK_SLUGS) expect(s.products[slug]?.templateId).toBe("tpl-back");
  });

  it("retires generated SVG substitutes without losing production dates", () => {
    const base = initialState();
    const products = { ...base.products };
    for (const slug of SHARED_BACK_SLUGS) {
      const p = products[slug]!;
      products[slug] = { ...p, templateId: "tpl-product-back", design: productBackDesign(`/labels/back/${slug}.svg`), roast: "2026-12-01", tett: "2027-12-01" };
    }
    const s = upgradeProductBackLabels({ ...base, products });
    for (const slug of SHARED_BACK_SLUGS) {
      expect(s.products[slug]?.templateId).toBe("tpl-back");
      expect(s.products[slug]?.roast).toBe("2026-12-01");
      expect(s.products[slug]?.tett).toBe("2027-12-01");
    }
  });

  it("preserves saved dates and grind choices", () => {
    const base = initialState();
    const p = base.products["kenya-aa"]!;
    const s = upgradeProductBackLabels({ ...base, products: { ...base.products, "kenya-aa": { ...p, roast: "2026-12-01", tett: "2027-12-01", grinds: ["espresso"] } } });
    expect(s.products["kenya-aa"]?.roast).toBe("2026-12-01");
    expect(s.products["kenya-aa"]?.tett).toBe("2027-12-01");
    expect(s.products["kenya-aa"]?.grinds).toEqual(["espresso"]);
  });
});
