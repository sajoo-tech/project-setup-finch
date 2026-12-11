import { describe, expect, it } from "vitest";
import { initialState, upgradeFixedTemplate } from "../productState";
import { textLayer, imageLayer, frontLabelDesign, backLabelDesign, BACK_TEMPLATE_ASPECT } from "../design";
import { BACK_TEMPLATE_URL } from "../../data/products";

describe("fixed template replacement", () => {
  it("updates all saved back labels without losing product information or custom artwork", () => {
    const state = initialState();
    const custom = textLayer({ name: "Custom", text: "Personal note", x: 0.1, y: 0.8, w: 0.3, h: 0.02 });
    for (const p of Object.values(state.products)) {
      p.design = backLabelDesign();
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
  it("moves the four source notes into the new taste box and retires old fixed fields", () => {
    const state = initialState();
    const product = state.products["peru-organic-decaf"];
    if (!product) throw new Error("Missing shared-template product");
    product.design = backLabelDesign();
    const oldTaste = ["Gövde", "Asidite", "Aroma", "İçim dengesi", "Bitiş"].map((name, i) =>
      textLayer({ name: `Tat · ${name}`, text: ["{body}", "{acidity}", "{aroma}", "{balance}", "{finish}"][i] ?? "", x: 0.06, y: 0.28 + i * 0.04, w: 0.25, h: 0.04 }),
    );
    product.design.layers = product.design.layers.filter((l) => l.name !== "Tat profili");
    product.design.layers.push(
      ...oldTaste,
      textLayer({ name: "Alt başlık", text: "{subtitle}", x: 0.2, y: 0.18, w: 0.5, h: 0.03 }),
      imageLayer({ name: "Bayrak", src: "flag:auto", x: 0.4, y: 0.21, w: 0.1, h: 0.02 }),
    );
    const next = upgradeFixedTemplate(state);
    const updated = next.products["peru-organic-decaf"];
    if (!updated) throw new Error("Missing updated product");
    const design = updated.design;
    expect(design.aspect).toBe(BACK_TEMPLATE_ASPECT);
    expect(design.layers.filter((l) => l.name.startsWith("Tat profili "))).toHaveLength(4);
    expect(design.layers.some((l) => l.name.startsWith("Tat · "))).toBe(false);
    expect(design.layers.find((l) => l.name === "Tat profili 1")).toMatchObject({ text: "{taste1}", align: "left" });
    expect(design.layers.find((l) => l.name === "Alt başlık")?.visible).toBe(false);
    expect(design.layers.find((l) => l.name === "Bayrak")?.visible).toBe(false);
    expect(next.products["peru-organic-decaf"]?.info.notes.split("\n")).toHaveLength(4);
    expect(upgradeFixedTemplate(next)).toEqual(next);
  });
});