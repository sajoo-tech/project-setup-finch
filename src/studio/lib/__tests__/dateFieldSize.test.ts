import { describe, expect, it } from "vitest";
import { initialState, upgradeDateFieldSize } from "../productState";

describe("date/lot/cert size", () => {
  it("sets roast, T.E.T.T., lot and certificate to size 24", () => {
    const s = upgradeDateFieldSize(initialState());
    const layers = Object.values(s.products).flatMap((p) => p.design.layers);
    const fields = layers.filter((l) => l.type === "text" && l.role && ["roast", "tett", "lot", "cert"].includes(l.role));
    expect(fields.length).toBeGreaterThan(0);
    for (const l of fields) expect(l.type === "text" && Math.round(l.fontSize * 1000)).toBe(24);
  });
});
