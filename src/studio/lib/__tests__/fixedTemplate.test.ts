import { describe, expect, it } from "vitest";
import { initialState, upgradeFixedTemplate } from "../productState";
import { textLayer, frontLabelDesign } from "../design";
import { BACK_TEMPLATE_URL } from "../../data/products";

describe("fixed template replacement", () => {
  it("updates all saved back labels without losing product information or custom artwork", () => {
    const state = initialState();
    const custom = textLayer({ name: "Custom", text: "Personal note", x: 0.1, y: 0.8, w: 0.3, h: 0.02 });
    for (const p of Object.values(state.products)) {
      p.lot = "MY-LOT";
      p.design.layers.push(custom);
      p.design.layers = p.design.layers.map((l) => l.type === "image" && l.name === "Arka etiket şablonu" ? { ...l, src: "/old-template.png" } : l);
    }
    const next = upgradeFixedTemplate(state);
    for (const [slug, p] of Object.entries(next.products)) {
      expect(p.info).toEqual(state.products[slug]?.info);
      expect(p.lot).toBe("MY-LOT");
      expect(p.design.layers.find((l) => l.id === custom.id)).toEqual(custom);
      const background = p.design.layers.find((l) => l.name === "Arka etiket şablonu");
      expect(background?.type === "image" && background.src).toBe(BACK_TEMPLATE_URL);
    }
  });
  it("leaves front designs unchanged and is idempotent", () => {
    const state = initialState();
    const slug = state.order[0];
    if (!slug || !state.products[slug]) throw new Error("Missing product");
    state.products[slug].design = frontLabelDesign();
    const next = upgradeFixedTemplate(state);
    expect(next.products[slug]?.design).toEqual(state.products[slug].design);
    expect(upgradeFixedTemplate(next)).toEqual(next);
  });
});