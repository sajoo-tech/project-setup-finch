import { describe, expect, it } from "vitest";
import { tasteLines } from "../tokens";
import { tasteProfileLayers, backLabelDesign } from "../design";

describe("tat profili", () => {
  it("splits notes into ordered lines and lets each line be overridden", () => {
    expect(tasteLines({ notes: "Karamel, sütlü çikolata, fındık" })).toEqual(["Karamel", "Sütlü çikolata", "Fındık", ""]);
    expect(tasteLines({ notes: "Karamel, fındık", taste2: "Hafif fındık" })[1]).toBe("Hafif fındık");
  });
  it("renders four left-aligned lines at size 18", () => {
    const ls = tasteProfileLayers();
    expect(ls).toHaveLength(4);
    for (const l of ls) { expect(l.align).toBe("left"); expect(Math.round(l.fontSize * 1000)).toBe(18); }
  });
});

import { initialState, repairTasteBox } from "../productState";
import { textLayer } from "../design";
describe("tat profili onarımı", () => {
  it("removes stray text in the taste box and keeps exactly four lines", () => {
    const s = initialState();
    const slug = "peru-organic-decaf";
    const product = s.products[slug];
    if (!product) throw new Error("Missing shared-template product");
    product.design = backLabelDesign();
    product.design.layers.push(textLayer({ name: "Eski", text: "{aroma}{balance}{finish}", x: 0.05, y: 0.36, w: 0.25, h: 0.03, fontSize: 0.01 }));
    product.info.taste1 = "Karamel\nSütlü";
    const next = repairTasteBox(s);
    const p = next.products[slug];
    if (!p) throw new Error("Missing upgraded product");
    expect(p.design.layers.filter((l) => l.type === "text" && l.x < 0.33 && l.y > 0.34 && l.y < 0.52).map((l) => l.type === "text" && l.text)).toEqual(["{taste1}", "{taste2}", "{taste3}", "{taste4}"]);
    expect(p.info.taste1).toBe("Karamel\nSütlü");
  });
});
