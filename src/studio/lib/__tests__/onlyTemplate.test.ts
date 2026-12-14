import { describe, expect, it } from "vitest";
import { initialState, upgradeToOnlyTemplate } from "../productState";
import { BACK_TEMPLATE_URL } from "../../data/products";

describe("single back template", () => {
  it("is the only template and every product uses it with its own data", () => {
    const base = initialState();
    const kenya = base.products["kenya-aa"]!;
    const s = upgradeToOnlyTemplate({ ...base, products: { ...base.products, "kenya-aa": { ...kenya, templateId: "tpl-product-back", roast: "2026-12-01", grinds: ["moka"] } }, templates: [...base.templates, { id: "u1", name: "Eski", builtIn: false, design: kenya.design, updatedAt: 1 }] });
    expect(s.templates.map((t) => t.id)).toEqual(["tpl-back"]);
    for (const p of Object.values(s.products)) {
      expect(p.templateId).toBe("tpl-back");
      const img = p.design.layers.find((l) => l.type === "image" && l.name === "Arka etiket şablonu");
      expect(img?.type === "image" && img.src).toBe(BACK_TEMPLATE_URL);
      expect(p.design.layers.some((l) => l.type === "text" && l.text === "{origin}")).toBe(true);
    }
    expect(s.products["kenya-aa"]?.roast).toBe("2026-12-01");
    expect(s.products["kenya-aa"]?.grinds).toEqual(["moka"]);
  });
});
