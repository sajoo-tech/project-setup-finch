import { describe, expect, it } from "vitest";
import { initialState } from "../productState";
import { sheetPages } from "../printPages";

describe("her konum ayrı", () => {
  it("prints the chosen product per slot and leaves deleted slots blank", () => {
    const s = initialState();
    const [a, b] = s.order;
    if (!a || !b) throw new Error("Missing products");
    const state = { ...s, print: { ...s.print, layout: "4" as const, mode: "each" as const, slots: [a, "", b, ""] } };
    const page = sheetPages(state).pages[0];
    if (!page) throw new Error("Missing page");
    expect(page.map((x) => x?.product?.info.slug ?? null)).toEqual([a, null, b, null]);
  });
});
