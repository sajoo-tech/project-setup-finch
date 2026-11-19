import { describe, it, expect } from "vitest";
import { placementCells, fitPage, defaultPlacement } from "../placement";
describe("A4 placement", () => {
  it("fits 2×2 inside portrait A4 with 8 mm margin and 6 mm gap", () => {
    const g = placementCells(defaultPlacement);
    expect(g.cells).toHaveLength(4);
    expect(g.cells[0]).toEqual({ x: 8, y: 8, w: 94, h: 137.5 });
    expect(g.cells[3]!.x + g.cells[3]!.w).toBeCloseTo(202);
  });
  it("swaps to 297×210 when landscape", () => { expect(placementCells({ ...defaultPlacement, landscape: true }).width).toBe(297); });
  it("rejects margins that leave no room", () => { expect(() => placementCells({ ...defaultPlacement, margin: 120 })).toThrow(); });
  it("auto-rotates only when it fits larger", () => {
    expect(fitPage(200, 100, 100, 200, true).rotated).toBe(true);
    expect(fitPage(200, 100, 100, 200, false).rotated).toBe(false);
  });
});
