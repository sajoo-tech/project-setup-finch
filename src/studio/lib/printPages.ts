import type { StudioState } from "../types";
import { computeLayout, fitAspect } from "./layout";
import type { SheetSlot } from "./render";

/** Row-major slots shared by preview, PDF and native print; never repeat the final page. */
export function sheetPages(state: StudioState) {
  const layout = computeLayout(state.print);
  const capacity = layout.cells.length;
  if (!capacity) return { layout, pages: [] as (SheetSlot | null)[][] };
  const toSlot = (slug: string): SheetSlot | null => {
    const product = state.products[slug];
    return product ? { design: product.design, product } : null;
  };
  if (state.print.mode !== "batch") {
    // "each": an empty string marks a slot the user cleared, so it prints blank.
    const slots = layout.cells.map((_, i) => {
      if (state.print.mode === "same") return toSlot(state.print.main);
      const v = state.print.slots[i];
      return v === "" ? null : toSlot(v ?? state.print.main);
    });
    return { layout, pages: [slots] };
  }
  const selected = [...new Set(state.print.batch)].filter((slug) => !!state.products[slug]);
  const pages: (SheetSlot | null)[][] = [];
  for (let i = 0; i < selected.length; i += capacity) {
    const slots = selected.slice(i, i + capacity).map(toSlot);
    while (slots.length < capacity) slots.push(null);
    pages.push(slots);
  }
  // Reject malformed artwork rather than clipping it or emitting blank labels.
  for (const slots of pages) slots.forEach((slot, i) => {
    const cell = layout.cells[i];
    if (!slot || !cell) return;
    const r = fitAspect(cell, slot.design.aspect);
    if (![r.x, r.y, r.w, r.h].every(Number.isFinite) || r.w <= 0 || r.h <= 0) throw new Error("Etiket ölçüsü geçersiz.");
  });
  return { layout, pages };
}