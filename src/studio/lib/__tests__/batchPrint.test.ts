import { describe, it, expect } from "vitest";
import { initialState, mergeSaved, upgradeBatchPrint } from "../productState";
import { sheetPages } from "../printPages";
import { fitAspect } from "../layout";

function batchState(count = 5) {
  const state = initialState();
  state.print.mode = "batch";
  state.print.batch = state.order.slice(0, count).reverse();
  return state;
}

describe("ordered batch printing", () => {
  it("prints only selected products in selection order into one paginated job", () => {
    const state = batchState();
    const { pages } = sheetPages(state);
    expect(pages).toHaveLength(2);
    expect(pages.flat().flatMap((s) => s?.product ? [s.product.info.slug] : [])).toEqual(state.print.batch);
    expect(pages[1]?.slice(1)).toEqual([null, null, null]);
  });
  it("keeps every complete label within its page with no overlap", () => {
    for (const key of ["4", "8", "custom"] as const) {
      const state = batchState(16);
      state.print.layout = key;
      state.print.margin = 5;
      state.print.gap = 3;
      const { layout, pages } = sheetPages(state);
      const slugs = pages.flat().flatMap((s) => s?.product ? [s.product.info.slug] : []);
      expect(slugs).toEqual(state.print.batch);
      for (const slots of pages) {
        const rects = slots.flatMap((slot, i) => {
          const cell = layout.cells[i];
          return slot && cell ? [fitAspect(cell, slot.design.aspect)] : [];
        });
        for (const [i, r] of rects.entries()) {
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w).toBeLessThanOrEqual(layout.pageW + 0.00001);
          expect(r.y + r.h).toBeLessThanOrEqual(layout.pageH + 0.00001);
          for (const other of rects.slice(i + 1)) expect(r.x + r.w <= other.x + 0.00001 || other.x + other.w <= r.x + 0.00001 || r.y + r.h <= other.y + 0.00001 || other.y + other.h <= r.y + 0.00001).toBe(true);
        }
      }
    }
  });
  it("does not create a trailing blank page for exact multiples", () => {
    expect(sheetPages(batchState(8)).pages).toHaveLength(2);
  });
  it("does not print without a selection or with impossible margins", () => {
    expect(sheetPages(batchState(0)).pages).toEqual([]);
    const state = batchState();
    state.print.margin = 150;
    expect(sheetPages(state).pages).toEqual([]);
  });
  it("upgrades old saved print settings without changing labels", () => {
    const state = initialState();
    const { batch: _batch, ...oldPrint } = state.print;
    const upgraded = upgradeBatchPrint(mergeSaved({ ...state, print: oldPrint }));
    expect(upgraded.print.batch).toEqual([]);
    expect(upgraded.products).toEqual(state.products);
    expect(upgraded.print.mode).toBe("same");
    expect(upgraded.print.slots).toEqual(oldPrint.slots);
  });
  it("preserves saved order and removes deleted or duplicate products", () => {
    const state = batchState();
    const first = state.print.batch[0];
    if (!first) throw new Error("Fixture missing");
    state.print.batch.push(first, "deleted");
    expect(upgradeBatchPrint(state).print.batch).toEqual(state.order.slice(0, 5).reverse());
  });
});