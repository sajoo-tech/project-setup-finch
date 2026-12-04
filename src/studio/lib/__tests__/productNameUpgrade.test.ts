import { describe, expect, it } from "vitest";
import { initialState, upgradeProductNames } from "../productState";

describe("product name upgrade preserves existing labels", () => {
  it("keeps all eighteen products, their editable values, and every non-name layer", () => {
    const state = initialState();
    const product = state.products["special-filter-blend"];
    if (!product) throw new Error("Expected Special Filter Blend");
    product.info.name = "Özel Ürünüm";
    product.info.subtitle = "Özel Alt Başlığım";
    product.info.aroma = "Bana özel aroma";
    product.lot = "Kendi partim";
    const before = structuredClone(state);
    const next = upgradeProductNames(state);
    expect(Object.keys(next.products)).toHaveLength(19);
    for (const slug of state.order) {
      const oldProduct = before.products[slug];
      const newProduct = next.products[slug];
      if (!oldProduct || !newProduct) throw new Error(`Missing ${slug}`);
      expect({ ...newProduct, design: undefined }).toEqual({ ...oldProduct, design: undefined });
      expect(newProduct.design.aspect).toBe(oldProduct.design.aspect);
      oldProduct.design.layers.forEach((layer, i) => {
        const updated = newProduct.design.layers[i];
        if (layer.type !== "text" || layer.text !== "{name}") expect(updated).toEqual(layer);
        else {
          expect(updated?.id).toBe(layer.id);
          expect([updated?.x, updated?.y, updated?.w, updated?.h]).toEqual([layer.x, layer.y, layer.w, layer.h]);
        }
      });
    }
    expect(next.products["special-filter-blend"]?.info.name).toBe("Özel Ürünüm");
    expect(state).toEqual(before);
  });

  it("preserves all other saved template layers and does not add name layers to image-only artwork", () => {
    const state = initialState();
    const before = structuredClone(state.templates);
    const next = upgradeProductNames(state);
    before.forEach((template, i) => {
      const updated = next.templates[i];
      expect(updated?.id).toBe(template.id);
      expect(updated?.design.layers).toHaveLength(template.design.layers.length);
      template.design.layers.forEach((layer, j) => {
        if (layer.type !== "text" || layer.text !== "{name}") expect(updated?.design.layers[j]).toEqual(layer);
      });
    });
  });
});