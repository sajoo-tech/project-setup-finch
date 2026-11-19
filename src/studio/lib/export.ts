import type { ProductState, StudioState } from "../types";
import { computeLayout, effectiveDpi, fitAspect, mmToPx, type PageLayout } from "./layout";
import { renderSheet, drawDesign, ensureFonts, labelRects, type SheetSlot } from "./render";
import { getImage, preloadDesign, resolveSrc, type MediaUrls } from "./images";
import { sheetPages } from "./printPages";
export { sheetPages } from "./printPages";

const MAX_PIXELS = 268_000_000;

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function deliverPdf(blob: Blob) {
  const name = `forcoffee-toplu-baski-${stamp()}.pdf`;
  const file = new File([blob], name, { type: "application/pdf" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; }
    catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
  }
  download(blob, name);
}
const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Görsel üretilemedi; çözünürlük bu cihaz için fazla yüksek olabilir."))), "image/png"));
const stamp = () => new Date().toISOString().slice(0, 10);

export function sheetSlots(state: StudioState): { layout: PageLayout; slots: (SheetSlot | null)[] } {
  const { layout, pages } = sheetPages(state);
  return { layout, slots: pages[0] ?? layout.cells.map(() => null) };
}

async function prepare(slots: (SheetSlot | null)[], media: MediaUrls) {
  await ensureFonts();
  await Promise.all(slots.map((s) => (s ? preloadDesign(s.design, s.product, media) : null)));
}

function sheetCanvas(state: StudioState, media: MediaUrls, dpi: number) {
  const { layout, slots } = sheetSlots(state);
  if (!layout.cells.length) throw new Error("Bu ölçüler ve boşluklarla A4 sayfasına etiket sığmıyor.");
  const w = mmToPx(layout.pageW, dpi);
  const h = mmToPx(layout.pageH, dpi);
  if (w * h > MAX_PIXELS) throw new Error(`${dpi} DPI A4 (${w}×${h}px) bu cihazda üretilemiyor. Daha düşük DPI seçin.`);
  return { layout, slots, canvas: () => renderSheet(document.createElement("canvas"), layout, slots, media, dpi / 25.4, { cropMarks: state.print.cropMarks, placeholders: false }) };
}

export async function exportSheetPng(state: StudioState, media: MediaUrls) {
  const dpi = state.print.dpi;
  const s = sheetCanvas(state, media, dpi);
  await prepare(s.slots, media);
  download(await toBlob(s.canvas()), `forcoffee-A4-${s.layout.cells.length}li-${dpi}dpi-${stamp()}.png`);
}

/** PDF = the exact same raster the preview/PNG uses, placed at true A4 size (1:1 match). */
export async function createPdf(state: StudioState, media: MediaUrls): Promise<Blob> {
  const dpi = state.print.dpi;
  const { layout, pages } = sheetPages(state);
  if (!pages.length) throw new Error(layout.cells.length ? "Baskı için en az bir ürün seçin." : "Bu ölçüler ve boşluklarla A4 sayfasına etiket sığmıyor.");
  if (mmToPx(layout.pageW, dpi) * mmToPx(layout.pageH, dpi) > MAX_PIXELS) throw new Error("Bu çözünürlük cihazda üretilemiyor.");
  await prepare(pages.flat(), media);
  const missing = pages.flat().some((slot) => slot?.design.layers.some((l) => l.type === "image" && l.visible && !(l.src === "flag:auto" && !slot.product?.info.flag) && !getImage(resolveSrc(l, slot.product, media))));
  if (missing) throw new Error("Bazı etiket görselleri yüklenemedi. Görselleri kontrol edip tekrar deneyin.");
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: layout.orientation, unit: "mm", format: "a4", compress: true });
  const canvas = document.createElement("canvas");
  for (let i = 0; i < pages.length; i++) {
    const slots = pages[i];
    if (!slots) continue;
    if (i > 0) doc.addPage("a4", layout.orientation);
    renderSheet(canvas, layout, slots, media, dpi / 25.4, { cropMarks: state.print.cropMarks, placeholders: false });
    doc.addImage(canvas, "PNG", 0, 0, layout.pageW, layout.pageH, undefined, "FAST");
  }
  canvas.width = canvas.height = 0;
  doc.setProperties({ title: "For Coffee etiket baskısı", creator: "For Coffee Etiket Stüdyosu" });
  return doc.output("blob");
}

export async function exportPdf(state: StudioState, media: MediaUrls) {
  download(await createPdf(state, media), `forcoffee-A4-${state.print.dpi}dpi-${stamp()}.pdf`);
}

export async function exportSinglePng(state: StudioState, product: ProductState, media: MediaUrls) {
  const dpi = state.print.dpi;
  const layout = computeLayout(state.print);
  const cell = layout.cells[0];
  if (!cell) throw new Error("Bu ölçüde sayfaya etiket sığmıyor.");
  const r = fitAspect(cell, product.design.aspect);
  await prepare([{ design: product.design, product }], media);
  const canvas = document.createElement("canvas");
  canvas.width = mmToPx(r.w, dpi);
  canvas.height = mmToPx(r.h, dpi);
  if (canvas.width * canvas.height > MAX_PIXELS) throw new Error("Bu çözünürlük cihazda üretilemiyor.");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tarayıcı çizim desteği yok.");
  drawDesign(ctx, product.design, product, media, { x: 0, y: 0, w: canvas.width, h: canvas.height }, { placeholders: false });
  download(await toBlob(canvas), `forcoffee-${product.info.slug}-${dpi}dpi-${stamp()}.png`);
}

export async function printSheet(state: StudioState, media: MediaUrls) {
  const { layout, pages } = sheetPages(state);
  if (!pages.length) throw new Error("Baskı için ürün seçin ve sayfa ölçülerini kontrol edin.");
  await prepare(pages.flat(), media);
  const style = document.createElement("style");
  style.textContent = `@page{size:A4 ${layout.orientation};margin:0} #print-root .print-page{width:${layout.pageW}mm;height:${layout.pageH}mm;break-inside:avoid;break-after:page;overflow:hidden} #print-root .print-page:last-child{break-after:auto} #print-root img{width:100%;height:100%;display:block}`;
  const root = document.getElementById("print-root");
  if (!root) throw new Error("Yazdırma alanı bulunamadı.");
  const urls: string[] = [];
  const frame = document.createElement("iframe");
  frame.title = "For Coffee baskı sayfaları";
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  const cleanup = () => {
    style.remove();
    root.replaceChildren();
    frame.remove();
    urls.forEach((url) => URL.revokeObjectURL(url));
    window.removeEventListener("afterprint", cleanup);
  };
  try {
    const canvas = document.createElement("canvas");
    const elements: HTMLElement[] = [];
    for (const slots of pages) {
      const missing = slots.some((slot) => slot?.design.layers.some((l) => l.type === "image" && l.visible && !(l.src === "flag:auto" && !slot.product?.info.flag) && !getImage(resolveSrc(l, slot.product, media))));
      if (missing) throw new Error("Bazı etiket görselleri yüklenemedi. Görselleri kontrol edin.");
      renderSheet(canvas, layout, slots, media, 300 / 25.4, { cropMarks: state.print.cropMarks, placeholders: false });
      const url = URL.createObjectURL(await toBlob(canvas));
      urls.push(url);
      const img = new Image();
      img.src = url;
      await img.decode();
      const page = document.createElement("div");
      page.className = "print-page";
      page.appendChild(img);
      elements.push(page);
    }
    canvas.width = canvas.height = 0;
    document.body.appendChild(frame);
    const printDoc = frame.contentDocument;
    if (!printDoc) throw new Error("Yazdırma sayfası açılamadı.");
    printDoc.head.appendChild(style);
    const reset = printDoc.createElement("style");
    reset.textContent = "body{margin:0} #print-root{display:block}";
    printDoc.head.appendChild(reset);
    const container = printDoc.createElement("div");
    container.id = "print-root";
    container.replaceChildren(...elements);
    printDoc.body.appendChild(container);
    await Promise.all(Array.from(container.querySelectorAll("img"), (img) => img.decode()));
  } catch (e) { cleanup(); throw e; }
  const printWindow = frame.contentWindow;
  if (!printWindow) { cleanup(); throw new Error("Yazdırma penceresi açılamadı."); }
  printWindow.addEventListener("afterprint", cleanup, { once: true });
  printWindow.focus();
  printWindow.print();
}

/** Warns when a raster image is printed below the chosen DPI (no detail is invented). */
export function lowResWarnings(state: StudioState, media: MediaUrls): string[] {
  const { layout, pages } = sheetPages(state);
  const out = new Set<string>();
  for (const slots of pages) {
  const rects = labelRects(layout, slots);
  slots.forEach((s, i) => {
    const r = rects[i];
    if (!s || !r) return;
    for (const l of s.design.layers) {
      if (l.type !== "image" || !l.visible || l.src.startsWith("icon:") || l.src.startsWith("flag:")) continue;
      const img = getImage(resolveSrc(l, s.product, media));
      if (!img || img.src.startsWith("data:image/svg")) continue;
      const usedPx = (img.naturalWidth || 0) * (1 - l.crop.l - l.crop.r) / Math.max(1, l.zoom);
      const eff = Math.round(effectiveDpi(usedPx, l.w * r.w));
      if (eff < state.print.dpi * 0.98) out.add(`${s.product?.info.name ?? "Etiket"} · ${l.name}: yaklaşık ${eff} DPI`);
    }
  });
  }
  return [...out];
}
