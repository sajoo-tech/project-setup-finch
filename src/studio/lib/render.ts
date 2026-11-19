import type { Design, ImageLayer, ProductState, TextLayer } from "../types";
import { computeLayout, fitAspect, type PageLayout, type Rect } from "./layout";
import { getImage, imageState, resolveSrc, type MediaUrls } from "./images";
import { resolveText, tokenData, type TokenData } from "./tokens";
import { LABEL_FONTS } from "./design";

const fontStack = (family: string) => (family === "Arial" ? "Arial, Helvetica, sans-serif" : `"${family}", Arial, sans-serif`);

let fontsPromise: Promise<void> | null = null;
/** Canvas only uses webfonts that are already loaded — load every label font once. */
export function ensureFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  if (!fontsPromise) {
    fontsPromise = Promise.all(
      LABEL_FONTS.filter((f) => f !== "Arial").flatMap((f) => [
        document.fonts.load(`400 32px "${f}"`),
        document.fonts.load(`700 32px "${f}"`),
        document.fonts.load(`italic 400 32px "${f}"`),
      ]),
    )
      .then(() => undefined)
      .catch(() => undefined);
  }
  return fontsPromise;
}

const supportsFilter = (() => {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas").getContext("2d");
    return !!c && "filter" in c && typeof c.filter === "string";
  } catch {
    return false;
  }
})();

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function applyPixels(c: HTMLCanvasElement, brightness: number, contrast: number) {
  const ctx = c.getContext("2d");
  if (!ctx || !c.width || !c.height) return;
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const b = brightness / 100;
  const k = contrast / 100;
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    for (let j = 0; j < 3; j++) {
      const v = (d[i + j] ?? 0) * b;
      d[i + j] = Math.max(0, Math.min(255, (v - 128) * k + 128));
    }
  }
  ctx.putImageData(data, 0, 0);
}

/** Source/destination geometry for an image layer (shared by renderer and tests). */
export function imageGeometry(l: ImageLayer, nw: number, nh: number, dw: number, dh: number) {
  const cl = Math.min(0.95, Math.max(0, l.crop.l));
  const ct = Math.min(0.95, Math.max(0, l.crop.t));
  const cropX = cl * nw;
  const cropY = ct * nh;
  const cropW = Math.max(1, nw * (1 - cl - Math.max(0, l.crop.r)));
  const cropH = Math.max(1, nh * (1 - ct - Math.max(0, l.crop.b)));
  let sw = cropW / Math.max(1, l.zoom);
  let sh = cropH / Math.max(1, l.zoom);
  let dx = -dw / 2;
  let dy = -dh / 2;
  let ddw = dw;
  let ddh = dh;
  const srcAspect = sw / sh;
  const dstAspect = dw / dh;
  if (l.fit === "cover") {
    if (srcAspect > dstAspect) sw = sh * dstAspect;
    else sh = sw / dstAspect;
  } else if (l.fit === "contain") {
    if (srcAspect > dstAspect) {
      ddh = dw / srcAspect;
      dy = -ddh / 2;
    } else {
      ddw = dh * srcAspect;
      dx = -ddw / 2;
    }
  }
  const sx = cropX + (cropW - sw) * (0.5 + l.panX / 2);
  const sy = cropY + (cropH - sh) * (0.5 + l.panY / 2);
  return { sx, sy, sw, sh, dx, dy, dw: ddw, dh: ddh };
}

function drawImageLayer(ctx: CanvasRenderingContext2D, l: ImageLayer, lw: number, lh: number, unit: number, url: string, placeholders: boolean) {
  const img = getImage(url);
  if (!img) {
    if (!placeholders) return;
    const state = imageState(url);
    ctx.save();
    ctx.strokeStyle = "#c0392b";
    ctx.setLineDash([unit * 0.006, unit * 0.004]);
    ctx.lineWidth = Math.max(1, unit * 0.0015);
    ctx.strokeRect(-lw / 2, -lh / 2, lw, lh);
    ctx.fillStyle = state === "loading" ? "#94a3b8" : "#c0392b";
    ctx.font = `700 ${Math.max(9, Math.min(lh * 0.18, unit * 0.022))}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state === "loading" ? "Yükleniyor…" : "Görsel eksik", 0, 0);
    ctx.restore();
    return;
  }
  const nw = img.naturalWidth || 512;
  const nh = img.naturalHeight || 512;
  const g = imageGeometry(l, nw, nh, lw, lh);
  const radius = l.radius * unit;
  if (l.shadow > 0) {
    ctx.save();
    ctx.shadowColor = l.shadowColor;
    ctx.shadowBlur = l.shadow * unit;
    ctx.shadowOffsetY = (l.shadow * unit) / 3;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, g.dx, g.dy, g.dw, g.dh, radius);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  roundRect(ctx, g.dx, g.dy, g.dw, g.dh, radius);
  ctx.clip();
  ctx.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1);
  const filtered = l.brightness !== 100 || l.contrast !== 100;
  if (filtered) {
    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(Math.abs(g.dw)));
    off.height = Math.max(1, Math.round(Math.abs(g.dh)));
    const o = off.getContext("2d");
    if (o) {
      if (supportsFilter) o.filter = `brightness(${l.brightness}%) contrast(${l.contrast}%)`;
      o.drawImage(img, g.sx, g.sy, g.sw, g.sh, 0, 0, off.width, off.height);
      if (!supportsFilter) applyPixels(off, l.brightness, l.contrast);
      ctx.drawImage(off, g.dx, g.dy, g.dw, g.dh);
    }
  } else {
    ctx.drawImage(img, g.sx, g.sy, g.sw, g.sh, g.dx, g.dy, g.dw, g.dh);
  }
  ctx.restore();
  if (l.borderWidth > 0) {
    ctx.save();
    ctx.strokeStyle = l.borderColor;
    ctx.lineWidth = l.borderWidth * unit;
    roundRect(ctx, g.dx, g.dy, g.dw, g.dh, radius);
    ctx.stroke();
    ctx.restore();
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let line = words[0] ?? "";
    for (const w of words.slice(1)) {
      const test = `${line} ${w}`;
      if (ctx.measureText(test).width <= maxW) line = test;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

function drawTextLayer(ctx: CanvasRenderingContext2D, l: TextLayer, lw: number, lh: number, unit: number, data: TokenData) {
  const text = resolveText(l.text, data);
  if (!text.trim()) return;
  let size = l.fontSize * unit;
  const font = (s: number) => `${l.italic ? "italic " : ""}${l.weight} ${s}px ${fontStack(l.fontFamily)}`;
  let lines: string[] = [];
  const isProductName = l.text === "{name}";
  // Shrink to fit the box (never overflow onto the printed artwork).
  for (let i = 0; i < (isProductName ? 120 : 30); i++) {
    ctx.font = font(size);
    lines = wrap(ctx, text, lw);
    const widest = Math.max(...lines.map((s) => ctx.measureText(s).width));
    const height = lines.length * size * l.lineHeight;
    if ((widest <= lw * 1.001 && height <= lh * 1.05) || (!isProductName && size < l.fontSize * unit * 0.3)) break;
    size *= 0.93;
  }
  ctx.fillStyle = l.color;
  ctx.textAlign = l.align;
  ctx.textBaseline = "middle";
  const lineH = size * l.lineHeight;
  const ax = l.align === "left" ? -lw / 2 : l.align === "right" ? lw / 2 : 0;
  const top = -((lines.length - 1) * lineH) / 2;
  lines.forEach((s, i) => ctx.fillText(s, ax, top + i * lineH));
}

export interface DrawOptions {
  guides?: boolean;
  placeholders?: boolean;
  hideIds?: Set<string>;
}

/** Draws one label into `rect` (canvas pixels). */
export function drawDesign(ctx: CanvasRenderingContext2D, design: Design, product: ProductState | undefined, media: MediaUrls, rect: Rect, opts: DrawOptions = {}) {
  const data = tokenData(product);
  const unit = rect.h;
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  for (const l of design.layers) {
    if (!l.visible || opts.hideIds?.has(l.id)) continue;
    const lw = l.w * rect.w;
    const lh = l.h * rect.h;
    ctx.save();
    ctx.translate(rect.x + l.x * rect.w + lw / 2, rect.y + l.y * rect.h + lh / 2);
    ctx.rotate((l.rotation * Math.PI) / 180);
    ctx.globalAlpha = Math.max(0, Math.min(1, l.opacity));
    if (l.type === "image") drawImageLayer(ctx, l, lw, lh, unit, resolveSrc(l, product, media), opts.placeholders ?? true);
    else drawTextLayer(ctx, l, lw, lh, unit, data);
    ctx.restore();
    if (opts.guides && l.role) {
      ctx.save();
      ctx.strokeStyle = "rgba(37,99,235,.85)";
      ctx.lineWidth = Math.max(1, unit * 0.0015);
      ctx.strokeRect(rect.x + l.x * rect.w, rect.y + l.y * rect.h, lw, lh);
      ctx.restore();
    }
  }
  ctx.restore();
}

export interface SheetSlot {
  design: Design;
  product: ProductState | undefined;
}

export interface SheetOptions {
  guides?: boolean;
  cropMarks?: boolean;
  placeholders?: boolean;
}

export function labelRects(layout: PageLayout, slots: (SheetSlot | null)[]) {
  return layout.cells.map((cell, i) => {
    const s = slots[i];
    return s ? fitAspect(cell, s.design.aspect) : cell;
  });
}

export function renderSheet(canvas: HTMLCanvasElement, layout: PageLayout, slots: (SheetSlot | null)[], media: MediaUrls, pxPerMm: number, opts: SheetOptions = {}) {
  canvas.width = Math.round(layout.pageW * pxPerMm);
  canvas.height = Math.round(layout.pageH * pxPerMm);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const rects = labelRects(layout, slots);
  layout.cells.forEach((cell, i) => {
    const s = slots[i];
    const r = rects[i] ?? cell;
    if (!s) {
      if (opts.placeholders === false) return;
      ctx.strokeStyle = "#cbd5e1";
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(cell.x * pxPerMm, cell.y * pxPerMm, cell.w * pxPerMm, cell.h * pxPerMm);
      ctx.setLineDash([]);
      return;
    }
    const px = { x: r.x * pxPerMm, y: r.y * pxPerMm, w: r.w * pxPerMm, h: r.h * pxPerMm };
    drawDesign(ctx, s.design, s.product, media, px, { guides: !!opts.guides, placeholders: opts.placeholders ?? true });
    if (opts.cropMarks) {
      const len = 3 * pxPerMm;
      const off = 1 * pxPerMm;
      ctx.save();
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = Math.max(1, 0.15 * pxPerMm);
      const corners: [number, number, number, number][] = [
        [px.x, px.y, -1, -1],
        [px.x + px.w, px.y, 1, -1],
        [px.x, px.y + px.h, -1, 1],
        [px.x + px.w, px.y + px.h, 1, 1],
      ];
      ctx.beginPath();
      for (const [x, y, sx, sy] of corners) {
        ctx.moveTo(x + sx * off, y);
        ctx.lineTo(x + sx * (off + len), y);
        ctx.moveTo(x, y + sy * off);
        ctx.lineTo(x, y + sy * (off + len));
      }
      ctx.stroke();
      ctx.restore();
    }
  });
  return canvas;
}

export { computeLayout };
