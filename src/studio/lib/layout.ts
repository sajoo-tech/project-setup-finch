import type { PrintSettings } from "../types";

// Pure geometry (no DOM): preview, PNG, PDF and print all share these functions.
export const MM_PER_INCH = 25.4;
export const DPIS = [150, 300, 600] as const;
export const mmToPx = (mm: number, dpi: number) => Math.round((mm / MM_PER_INCH) * dpi);
export const effectiveDpi = (imgPx: number, labelMm: number) => imgPx / (labelMm / MM_PER_INCH);

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PageLayout {
  pageW: number;
  pageH: number;
  orientation: "portrait" | "landscape";
  cells: Rect[];
  cols: number;
  rows: number;
  label: string;
}

const A4 = { short: 210, long: 297 };

function grid(pageW: number, pageH: number, cols: number, rows: number, margin: number, gap: number): Rect[] {
  const cw = (pageW - 2 * margin - (cols - 1) * gap) / cols;
  const ch = (pageH - 2 * margin - (rows - 1) * gap) / rows;
  if (!Number.isFinite(cw) || !Number.isFinite(ch) || cw <= 0 || ch <= 0) return [];
  const cells: Rect[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) cells.push({ x: margin + c * (cw + gap), y: margin + r * (ch + gap), w: cw, h: ch });
  return cells;
}

export function computeLayout(p: Pick<PrintSettings, "layout" | "customW" | "customH" | "customOrientation" | "margin" | "gap">): PageLayout {
  const margin = Math.max(0, p.margin);
  const gap = Math.max(0, p.gap);
  if (p.layout === "4") {
    return { pageW: A4.short, pageH: A4.long, orientation: "portrait", cols: 2, rows: 2, cells: grid(A4.short, A4.long, 2, 2, margin, gap), label: "4'lü · A4 dikey · 2×2" };
  }
  if (p.layout === "8") {
    return { pageW: A4.long, pageH: A4.short, orientation: "landscape", cols: 4, rows: 2, cells: grid(A4.long, A4.short, 4, 2, margin, gap), label: "8'li · A4 yatay · 4×2" };
  }
  const portrait = p.customOrientation === "portrait";
  const pageW = portrait ? A4.short : A4.long;
  const pageH = portrait ? A4.long : A4.short;
  const w = Math.max(5, p.customW);
  const h = Math.max(5, p.customH);
  const cols = Math.max(0, Math.floor((pageW - 2 * margin + gap) / (w + gap)));
  const rows = Math.max(0, Math.floor((pageH - 2 * margin + gap) / (h + gap)));
  const totalW = cols * w + Math.max(0, cols - 1) * gap;
  const totalH = rows * h + Math.max(0, rows - 1) * gap;
  const ox = (pageW - totalW) / 2;
  const oy = (pageH - totalH) / 2;
  const cells: Rect[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: ox + c * (w + gap), y: oy + r * (h + gap), w, h });
  return { pageW, pageH, orientation: portrait ? "portrait" : "landscape", cols, rows, cells, label: `Özel · ${w}×${h} mm · ${cols}×${rows}` };
}

/** Fit a rectangle of the given aspect (w/h) inside the cell, centered, without distortion. */
export function fitAspect(cell: Rect, aspect: number): Rect {
  let w = cell.w;
  let h = w / aspect;
  if (h > cell.h) {
    h = cell.h;
    w = h * aspect;
  }
  return { x: cell.x + (cell.w - w) / 2, y: cell.y + (cell.h - h) / 2, w, h };
}
