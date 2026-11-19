import { useEffect, useRef } from "react";
import type { Design, ProductState } from "../types";
import { drawDesign } from "../lib/render";
import { useImageTick, useStudio } from "../store";

interface Props {
  design: Design;
  product: ProductState | undefined;
  width: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, dx: number, dy: number, start: boolean) => void;
}

/** WYSIWYG label editor: canvas render + drag-to-move selection. */
export function LabelCanvas({ design, product, width, selectedId, onSelect, onMove }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tick = useImageTick();
  const { mediaUrls } = useStudio();
  const height = width / design.aspect;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    drawDesign(ctx, design, product, mediaUrls, { x: 0, y: 0, w: c.width, h: c.height }, { guides: true });
  }, [design, product, mediaUrls, width, height, tick]);

  const drag = useRef<{ id: string; x: number; y: number; started: boolean } | null>(null);
  const hit = (fx: number, fy: number) => {
    for (let i = design.layers.length - 1; i >= 0; i--) {
      const l = design.layers[i];
      if (l && l.visible && !l.locked && fx >= l.x && fx <= l.x + l.w && fy >= l.y && fy <= l.y + l.h) return l.id;
    }
    return null;
  };
  const sel = design.layers.find((l) => l.id === selectedId);
  return (
    <div className="relative touch-none select-none shadow-xl" style={{ width, height }}>
      <canvas
        ref={ref}
        style={{ width, height }}
        className="block bg-card"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const id = hit((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
          onSelect(id);
          if (id) {
            drag.current = { id, x: e.clientX, y: e.clientY, started: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = (e.clientX - d.x) / width;
          const dy = (e.clientY - d.y) / height;
          if (!dx && !dy) return;
          onMove(d.id, dx, dy, !d.started);
          d.started = true;
          d.x = e.clientX;
          d.y = e.clientY;
        }}
        onPointerUp={() => (drag.current = null)}
      />
      {sel && (
        <div
          className="pointer-events-none absolute border-2 border-primary"
          style={{ left: sel.x * width, top: sel.y * height, width: sel.w * width, height: sel.h * height, transform: `rotate(${sel.rotation}deg)` }}
        />
      )}
    </div>
  );
}

export function SheetPreview({ draw, w, h }: { draw: (c: HTMLCanvasElement) => void; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tick = useImageTick();
  useEffect(() => {
    if (ref.current) draw(ref.current);
  });
  void tick;
  return <canvas ref={ref} className="block w-full bg-card shadow-xl" style={{ aspectRatio: `${w}/${h}` }} />;
}
