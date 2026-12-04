import { describe, expect, it } from "vitest";
import { initialState, mergeSaved, upgradeAfricanGold } from "../productState";
import { tasteLines, tokenData } from "../tokens";
import { levelImage } from "../levels";

function updatedProduct() {
  const product = upgradeAfricanGold(initialState()).products["espresso-african-gold"];
  if (!product) throw new Error("Missing Espresso African Gold");
  return product;
}

describe("Espresso African Gold revision", () => {
  it("sets all four taste notes in the requested order, replacing saved overrides", () => {
    const state = initialState();
    const product = state.products["espresso-african-gold"];
    if (!product) throw new Error("Missing product");
    product.info.taste1 = "Old note";
    const updated = upgradeAfricanGold(state).products["espresso-african-gold"];
    if (!updated) throw new Error("Missing updated product");
    expect(tasteLines(updated.info)).toEqual(["Çikolata", "Karamel", "Fındıksı", "Canlı ve parlak asidite"]);
  });
  it("sets the requested origins and uses Çoklu for altitude and processing", () => {
    expect(updatedProduct().info).toMatchObject({ origin: "Afrika", region: "Kenya / Ethiopia / Tanzania", altitude: "Çoklu", variety: "Kenya AA / Ethiopia Sidamo / Tanzania Peaberry", process: "Çoklu" });
  });
  it("leaves grind selections empty even on a previously selected product", () => {
    const state = initialState();
    const product = state.products["espresso-african-gold"];
    if (!product) throw new Error("Missing product");
    product.grinds = ["espresso", "moka"];
    expect(upgradeAfricanGold(state).products["espresso-african-gold"]?.grinds).toEqual([]);
    expect(initialState().products["espresso-african-gold"]?.grinds).toEqual([]);
  });
  it("saves body 5/5, acidity 4/5 and dark roast with matching rendered marks", () => {
    const product = updatedProduct();
    expect(product.info).toMatchObject({ body: "5/5", acidity: "4/5", roastLevel: "Koyu Kavrum (Dark Roast)" });
    expect(product.levels).toEqual({ body: 5, acidity: 4, roast: 4 });
    for (const [key, count] of [["body", 5], ["acidity", 4], ["roast", 4]] as const) {
      expect(decodeURIComponent(levelImage(key, product)).match(/<circle/g)).toHaveLength(count);
    }
  });
  it("sets roast date 03.12.2026 and best before 03.12.2027 on new and saved labels", () => {
    for (const product of [updatedProduct(), initialState().products["espresso-african-gold"]]) {
      if (!product) throw new Error("Missing product");
      expect([product.roast, product.tett]).toEqual(["2026-12-03", "2027-12-03"]);
      expect(tokenData(product).values).toMatchObject({ roast: "03.12.2026", tett: "03.12.2027" });
    }
  });
  it("uses the supplied example tracking references without inventing others", () => {
    expect(updatedProduct()).toMatchObject({ lot: "AFG-12603", cert: "FC-AF-55721" });
  });
  it("preserves the storage artwork, custom design, other products and print settings", () => {
    const state = initialState();
    const product = state.products["espresso-african-gold"];
    if (!product) throw new Error("Missing product");
    product.frontOverride = "media:custom";
    const next = upgradeAfricanGold(state);
    expect(next.products["espresso-african-gold"]?.design).toBe(product.design);
    expect(next.products["espresso-african-gold"]?.frontOverride).toBe("media:custom");
    expect(next.products["kenya-aa"]).toBe(state.products["kenya-aa"]);
    expect(next.templates).toBe(state.templates);
    expect(next.print).toBe(state.print);
  });
  it("keeps subsequent edits when reopening saved labels", () => {
    const state = upgradeAfricanGold(initialState());
    const product = state.products["espresso-african-gold"];
    if (!product) throw new Error("Missing product");
    product.lot = "REAL-LOT";
    product.info.taste1 = "My taste note";
    product.grinds = ["french"];
    const restored = mergeSaved(JSON.parse(JSON.stringify(state)));
    expect(restored.products["espresso-african-gold"]).toMatchObject({ lot: "REAL-LOT", grinds: ["french"], info: { taste1: "My taste note" } });
  });
});