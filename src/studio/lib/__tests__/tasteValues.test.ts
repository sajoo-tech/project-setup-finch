import { describe, expect, it } from "vitest";
import { initialState, upgradeTasteValues } from "../productState";
import { backLabelDesign } from "../design";

const taste = ["{body}", "{acidity}", "{aroma}", "{balance}", "{finish}"];

describe("tat profili değerleri", () => {
  it("new labels use the product's four source notes in one taste field", () => {
    const layers = backLabelDesign().layers;
    expect(layers.filter((l) => l.name.startsWith("Tat profili "))).toHaveLength(4);
    expect(layers.find((l) => l.name === "Tat profili 4")).toMatchObject({ type: "text", text: "{taste4}" });
    expect(layers.some((l) => l.type === "text" && taste.includes(l.text))).toBe(false);
  });
  it("upgrade changes only taste values and the template image", () => {
    const s = initialState();
    const slug = s.order[0];
    const product = slug ? s.products[slug] : undefined;
    if (!slug || !product) throw new Error("Missing product");
    const before = product.design.layers.map((l) =>
      l.type === "text" && taste.includes(l.text) ? { ...l, fontSize: 0.0155, weight: "400" as const, color: "#3b2a1a", h: 0.035 } : l.type === "image" && l.name === "Arka etiket şablonu" ? { ...l, src: "/x/tpl.png" } : l);
    product.design = { ...product.design, layers: before };
    const updated = upgradeTasteValues(s, "/new.png").products[slug];
    if (!updated) throw new Error("Missing updated product");
    const after = updated.design.layers;
    after.forEach((l, i) => {
      const b = before[i];
      if (!b) throw new Error("Missing layer");
      if (l.type === "text" && taste.includes(l.text)) {
        expect(l.color).toBe("#17233B");
        expect(l.y + l.h / 2).toBeCloseTo(b.y + b.h / 2);
        expect(l.x).toBe(b.x);
      } else if (l.type === "image" && l.name === "Arka etiket şablonu") expect(l.src).toBe("/new.png");
      else expect(l).toEqual(b);
    });
  });
});
