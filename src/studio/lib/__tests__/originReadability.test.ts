import { describe, expect, it } from "vitest";
import { initialState, upgradeOriginReadability } from "../productState";
import { frontLabelDesign, textLayer } from "../design";

describe("origin readability saved-label upgrade", () => {
  it("preserves edited product information, production records and unrelated artwork", () => {
    const state = initialState();
    const product = state.products["espresso-african-gold"];
    if (!product) throw new Error("Missing product");
    product.info.region = "My edited region";
    product.lot = "MY-LOT";
    product.grinds = ["moka"];
    const custom = textLayer({ text: "Custom artwork", x: 0.1, y: 0.1, w: 0.2, h: 0.1 });
    product.design.layers.push(custom);
    const before = structuredClone(product);
    const result = upgradeOriginReadability(state);
    const updated = result.products["espresso-african-gold"];
    if (!updated) throw new Error("Missing updated product");
    expect(updated.info).toEqual(before.info);
    expect(updated.lot).toBe("MY-LOT");
    expect(updated.grinds).toEqual(["moka"]);
    expect(updated.design.layers.filter((l) => !l.name.startsWith("Menşei · ") && !l.name.startsWith("Menşei başlık · ")))
      .toEqual(before.design.layers.filter((l) => !l.name.startsWith("Menşei · ") && !l.name.startsWith("Menşei başlık · ")));
    expect(result.print).toEqual(state.print);
    expect(result.target).toEqual(state.target);
  });

  it("keeps custom text inside the taste panel during the source upgrade", async () => {
    const { repairTasteBox } = await import("../productState");
    const state = initialState();
    const product = state.products["kenya-aa"];
    if (!product) throw new Error("Missing product");
    const custom = textLayer({ name: "My artwork", text: "My note", x: 0.1, y: 0.4, w: 0.2, h: 0.02 });
    product.design.layers.push(custom);
    expect(repairTasteBox(state).products["kenya-aa"]?.design.layers.find((l) => l.id === custom.id)).toEqual(custom);
  });

  it("leaves front designs untouched even with an origin token", () => {
    const state = initialState();
    const product = state.products["kenya-aa"];
    if (!product) throw new Error("Missing product");
    product.design = frontLabelDesign();
    product.design.layers.push(textLayer({ name: "Menşei · Ülke", text: "{origin}", x: 0, y: 0, w: 0.5, h: 0.1 }));
    const before = structuredClone(product.design);
    expect(upgradeOriginReadability(state).products["kenya-aa"]?.design).toEqual(before);
  });
});