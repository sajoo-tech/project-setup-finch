import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Undo2, Redo2, Plus, Type, ImagePlus, Trash2, Eye, EyeOff, Lock, Unlock, ChevronUp, ChevronDown, FileDown, Printer, ImageDown, Copy, Flag, Star, Search, Save } from "lucide-react";
import { useProducts, useStudio } from "@/studio/store";
import { LabelCanvas, SheetPreview } from "@/studio/components/LabelCanvas";
import { BatchSelection } from "@/studio/components/BatchSelection";
import { Button } from "@/components/ui/button";
import type { Layer, ProductState } from "@/studio/types";
import { imageLayer, textLayer, uid, LABEL_FONTS } from "@/studio/lib/design";
import { FLAGS, ICONS } from "@/studio/lib/graphics";
import { TOKENS, TASTE_KEYS, autoSubtitle, subtitleOf, tasteLines } from "@/studio/lib/tokens";
import { GRINDS } from "@/studio/data/products";
import { ACCEPT_ATTR, } from "@/studio/lib/media";
import { missingImages } from "@/studio/lib/images";
import { DPIS } from "@/studio/lib/layout";
import { renderSheet } from "@/studio/lib/render";
import { createPdf, deliverPdf, exportPdf, exportSheetPng, exportSinglePng, lowResWarnings, printSheet, sheetSlots, sheetPages } from "@/studio/lib/export";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "For Coffee Etiket Stüdyosu" },
      { name: "description", content: "For Coffee etiketlerini tasarlayın, ürünlere atayın ve A4 olarak PDF/PNG çıktısı alın." },
      { property: "og:title", content: "For Coffee Etiket Stüdyosu" },
      { property: "og:description", content: "Etiket tasarım, görsel kütüphanesi ve baskı ayarları tek panelde." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Studio,
});

const inp = "w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm";
const btn = "inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-sm hover:bg-accent disabled:opacity-40";
const gold = "inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40";
const card = "rounded-xl border border-border bg-card p-4 shadow-sm";
const lbl = "flex flex-col gap-1 text-xs font-medium text-muted-foreground";

/** Number box that keeps what you type (empty, "-", "0,5"…) and only sends valid numbers. */
function Num({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  const shown = String(Number(value.toFixed(3)));
  const [draft, setDraft] = useState(shown);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(shown);
  }, [shown, focused]);
  return (
    <label className={lbl}>
      {label}
      <input
        type="text"
        inputMode="decimal"
        data-step={step}
        className={inp}
        value={focused ? draft : shown}
        onFocus={() => { setDraft(shown); setFocused(true); }}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          const n = Number(raw.replace(",", "."));
          if (raw.trim() !== "" && Number.isFinite(n)) onChange(n);
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          const n = Number(value.toFixed(3)) + (e.key === "ArrowUp" ? step : -step);
          onChange(n);
          setDraft(String(Number(n.toFixed(3))));
        }}
      />
    </label>
  );
}

function Studio() {
  const s = useStudio();
  const products = useProducts();
  const [tab, setTab] = useState<"design" | "product" | "media" | "print">("design");
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [preparedPdf, setPreparedPdf] = useState<Blob | null>(null);
  useEffect(() => { setPreparedPdf(null); }, [s.state, s.mediaUrls]);
  const [w, setW] = useState(380);
  useEffect(() => {
    const f = () => setW(Math.min(420, window.innerWidth - 48));
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);

  const t = s.state.target;
  const design = s.getDesign(t);
  const product: ProductState | undefined = t.kind === "product" ? s.state.products[t.id] : s.state.products[s.state.print.main];

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); s.saveNow(); return; }
      if ((e.target as HTMLElement).closest("input,textarea,select")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) s.redo(); else s.undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); s.redo(); }
      if ((e.key === "Delete" || e.key === "Backspace") && sel && design) { s.setDesign(t, { ...design, layers: design.layers.filter((l) => l.id !== sel) }); setSel(null); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  if (!s.ready || !design) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Stüdyo yükleniyor…</div>;

  const layer = design.layers.find((l) => l.id === sel);
  const setLayers = (layers: Layer[], history = true) => s.setDesign(t, { ...design, layers }, { history });
  const patch = (p: Partial<Layer>) => layer && setLayers(design.layers.map((l) => (l.id === layer.id ? ({ ...l, ...p } as Layer) : l)));
  const add = (l: Layer) => { setLayers([...design.layers, l]); setSel(l.id); };
  const move = (i: number, d: number) => { const a = [...design.layers]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j]!, a[i]!]; setLayers(a); };
  const missing = missingImages(design, product, s.mediaUrls);
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  const filtered = products.filter((p) => p.info.name.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")));
  const P = s.state.print;
  const sheet = sheetSlots(s.state);
  const printPages = sheetPages(s.state).pages;
  const currentPage = Math.min(pageIndex, Math.max(0, printPages.length - 1));
  const printable = printPages.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 bg-sidebar px-4 py-3 text-sidebar-foreground">
        <span className="grid h-9 w-9 place-items-center rounded-md bg-primary font-display font-bold text-primary-foreground">FC</span>
        <div className="leading-tight"><div className="font-display text-lg font-bold tracking-wide">FOR COFFEE</div><div className="text-[10px] tracking-[0.25em] text-sidebar-primary">ETİKET STÜDYOSU</div></div>
        <nav className="ml-auto flex flex-wrap gap-1">
          <Button asChild variant="ghost" className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"><Link to="/orders">Sipariş PDF</Link></Button>
          {([["design", "Tasarım"], ["product", "Ürün & Şablon"], ["media", "Görseller"], ["print", "Baskı"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-md px-3 py-1.5 text-sm ${tab === k ? "bg-primary text-primary-foreground" : "hover:bg-sidebar-accent"}`}>{l}</button>
          ))}
        </nav>
        <button onClick={s.saveNow} title="Kaydet (Ctrl+S)" className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"><Save className="h-4 w-4" />Kaydet{s.dirty ? " •" : ""}</button>
        <span className="text-xs text-sidebar-foreground/70">{s.savedAt ? `Kaydedildi ${new Date(s.savedAt).toLocaleTimeString("tr")}` : "Otomatik kayıt açık"}</span>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 p-4 lg:grid-cols-[260px_1fr_320px]">
        {/* Products */}
        <aside className={card}>
          <div className="mb-2 flex items-center gap-2"><Search className="h-4 w-4 text-muted-foreground" /><input className={inp} placeholder="Ürün ara…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <ul className="max-h-[60vh] space-y-1 overflow-auto">
            {filtered.map((p) => {
              const miss = missingImages(p.design, p, s.mediaUrls).length > 0;
              return (
                <li key={p.info.slug}>
                  <button onClick={() => { s.setTarget({ kind: "product", id: p.info.slug }); s.updatePrint({ main: p.info.slug }); setSel(null); }} className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm ${t.kind === "product" && t.id === p.info.slug ? "bg-sidebar text-sidebar-foreground" : "hover:bg-accent"}`}>
                    <span className="truncate">{p.info.name}</span>
                    {miss && <span className="ml-1 rounded bg-destructive px-1 text-[10px] text-destructive-foreground">eksik</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Stage */}
        <section className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button className={btn} disabled={!s.canUndo} onClick={s.undo}><Undo2 className="h-4 w-4" />Geri</button>
            <button className={btn} disabled={!s.canRedo} onClick={s.redo}><Redo2 className="h-4 w-4" />İleri</button>
            <span className="text-sm font-semibold">{t.kind === "product" ? product?.info.name : `Şablon: ${s.state.templates.find((x) => x.id === t.id)?.name}`}</span>
          </div>
          {tab === "print" ? (
            <div className="w-full max-w-2xl">
              {printable ? <div className="relative">
                <SheetPreview w={sheet.layout.pageW} h={sheet.layout.pageH} draw={(c) => renderSheet(c, sheet.layout, printPages[currentPage] ?? [], s.mediaUrls, 4, { guides: P.guides, cropMarks: P.cropMarks, placeholders: P.mode !== "batch" })} />
                {P.mode !== "batch" && sheet.layout.cells.map((cell, i) => {
                  const filled = P.mode === "same" || P.slots[i] !== "";
                  const setSlot = (slug: string) => { const sl = sheet.layout.cells.map((_, j) => (P.mode === "same" ? P.main : (P.slots[j] ?? P.main))); sl[i] = slug; s.updatePrint({ mode: "each", slots: sl }); };
                  const style = { left: `${(cell.x / sheet.layout.pageW) * 100}%`, top: `${(cell.y / sheet.layout.pageH) * 100}%`, width: `${(cell.w / sheet.layout.pageW) * 100}%`, height: `${(cell.h / sheet.layout.pageH) * 100}%` };
                  return (
                    <div key={i} className="absolute" style={style}>
                      <button type="button" aria-label={`Konum ${i + 1}: ${product?.info.name ?? ""} ekle`} title={`${product?.info.name ?? ""} buraya ekle`}
                        disabled={!product} onClick={() => product && setSlot(product.info.slug)}
                        className="absolute inset-0 border-2 border-transparent transition-colors hover:border-primary hover:bg-primary/10" />
                      {filled && <button type="button" aria-label={`Konum ${i + 1} etiketini sil`} title="Etiketi sil" onClick={() => setSlot("")}
                        className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-destructive text-lg font-bold text-destructive-foreground shadow">×</button>}
                    </div>
                  );
                })}
              </div> : <div className="flex min-h-64 items-center justify-center border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{sheet.layout.cells.length ? "Baskı için ürün seçilmedi." : "Bu ölçülerle A4 sayfasına etiket sığmıyor."}</div>}
              {P.mode === "batch" && printable && <div className="mt-3 flex items-center justify-center gap-3">
                <Button size="icon" variant="outline" aria-label="Önceki sayfa" title="Önceki sayfa" disabled={currentPage === 0} onClick={() => setPageIndex(currentPage - 1)}><ChevronUp /></Button>
                <span className="text-sm" aria-live="polite">Sayfa {currentPage + 1} / {printPages.length}</span>
                <Button size="icon" variant="outline" aria-label="Sonraki sayfa" title="Sonraki sayfa" disabled={currentPage === printPages.length - 1} onClick={() => setPageIndex(currentPage + 1)}><ChevronDown /></Button>
              </div>}
              {P.mode !== "batch" && <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
                <span>Seçili ürün: <b>{product?.info.name ?? "—"}</b></span>
                <Button size="sm" variant="outline" onClick={() => s.updatePrint({ mode: "each", slots: sheet.layout.cells.map(() => "") })}>Tümünü temizle</Button>
              </div>}
              {P.mode !== "batch" && <p className="mt-2 text-center text-xs text-muted-foreground">Listeden bir ürüne basın, sonra etiketin gideceği bölüme dokunun. × ile bölümü boşaltın.</p>}
              <p className="mt-2 text-center text-xs text-muted-foreground">{sheet.layout.label} — önizleme PDF/PNG ile birebir aynı çizimdir.</p>
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={async (e) => { e.preventDefault(); const items = await s.addFiles(e.dataTransfer.files); items.forEach((m) => add(imageLayer({ name: m.name, src: `media:${m.id}`, x: 0.3, y: 0.3, w: 0.4, h: 0.4 * (m.height / m.width) * design.aspect }))); }}
            >
              <LabelCanvas design={design} product={product} width={w} selectedId={sel} onSelect={setSel}
                onMove={(id, dx, dy, start) => { if (start) s.beginChange(t); s.setDesign(t, { ...design, layers: design.layers.map((l) => (l.id === id ? { ...l, x: l.x + dx, y: l.y + dy } : l)) }, { history: false }); }} />
            </div>
          )}
          {missing.length > 0 && (
            <div className="w-full max-w-md rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm">
              Eksik görsel: {missing.map((m) => m.name).join(", ")}.{" "}
              <button className="font-semibold underline" onClick={() => { setSel(missing[0]?.id ?? null); setTab("media"); }}>Düzelt</button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">Nesneleri sürükleyin · görselleri etiketin üzerine bırakın · Ctrl+Z / Ctrl+Y · Delete</p>
        </section>

        {/* Right panel */}
        <aside className="space-y-4">
          {tab === "design" && (
            <>
              <div className={card}>
                <h3 className="mb-2 font-display font-semibold">Ekle</h3>
                <div className="flex flex-wrap gap-2">
                  <button className={btn} onClick={() => add(textLayer({ text: "Yeni metin", x: 0.25, y: 0.45, w: 0.5, h: 0.05, fontSize: 0.03 }))}><Type className="h-4 w-4" />Metin</button>
                  <select className={btn} value="" onChange={(e) => e.target.value && add(imageLayer({ name: `İkon ${ICONS[e.target.value]?.label}`, src: `icon:${e.target.value}`, tint: "#9a7322", x: 0.42, y: 0.45, w: 0.16, h: 0.16 * design.aspect }))}>
                    <option value="">+ İkon</option>{Object.entries(ICONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                  <select className={btn} value="" onChange={(e) => e.target.value && add(imageLayer({ name: `Bayrak ${FLAGS[e.target.value]?.label}`, src: `flag:${e.target.value}`, x: 0.4, y: 0.45, w: 0.2, h: 0.2 * design.aspect * (2 / 3) }))}>
                    <option value="">+ Bayrak</option>{Object.entries(FLAGS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                  <button className={btn} onClick={() => setTab("media")}><ImagePlus className="h-4 w-4" />Görsel/Logo</button>
                </div>
              </div>
              <div className={card}>
                <h3 className="mb-2 font-display font-semibold">Katmanlar</h3>
                <ul className="max-h-64 space-y-1 overflow-auto">
                  {[...design.layers].map((l, i) => ({ l, i })).reverse().map(({ l, i }) => (
                    <li key={l.id} className={`flex items-center gap-1 rounded px-1 text-sm ${sel === l.id ? "bg-accent" : ""}`}>
                      <button className="flex-1 truncate py-1 text-left" onClick={() => setSel(l.id)}>{l.type === "text" ? "T" : "▣"} {l.name}</button>
                      <button aria-label="Yukarı" onClick={() => move(i, 1)}><ChevronUp className="h-4 w-4" /></button>
                      <button aria-label="Aşağı" onClick={() => move(i, -1)}><ChevronDown className="h-4 w-4" /></button>
                      <button aria-label="Görünürlük" onClick={() => setLayers(design.layers.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x)))}>{l.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                      <button aria-label="Kilit" onClick={() => setLayers(design.layers.map((x) => (x.id === l.id ? { ...x, locked: !x.locked } : x)))}>{l.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}</button>
                    </li>
                  ))}
                </ul>
              </div>
              {layer && (
                <div className={`${card} space-y-3`}>
                  <div className="flex items-center gap-2">
                    <input className={inp} value={layer.name} onChange={(e) => patch({ name: e.target.value })} />
                    <button className={btn} aria-label="Çoğalt" onClick={() => add({ ...structuredClone(layer), id: uid(), x: layer.x + 0.02, y: layer.y + 0.02, locked: false })}><Copy className="h-4 w-4" /></button>
                    <button className={btn} aria-label="Sil" onClick={() => { setLayers(design.layers.filter((l) => l.id !== layer.id)); setSel(null); }}><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Num label="Sol %" step={0.5} value={layer.x * 100} onChange={(v) => patch({ x: v / 100 })} />
                    <Num label="Üst %" step={0.5} value={layer.y * 100} onChange={(v) => patch({ y: v / 100 })} />
                    <Num label="Genişlik %" step={0.5} value={layer.w * 100} onChange={(v) => patch({ w: Math.max(0.5, v) / 100 })} />
                    <Num label="Yükseklik %" step={0.5} value={layer.h * 100} onChange={(v) => patch({ h: Math.max(0.5, v) / 100 })} />
                    <Num label="Döndür °" value={layer.rotation} onChange={(v) => patch({ rotation: v })} />
                    <Num label="Opaklık %" value={layer.opacity * 100} onChange={(v) => patch({ opacity: Math.min(100, Math.max(0, v)) / 100 })} />
                  </div>
                  <div className="flex flex-wrap gap-1 text-xs">
                    {([["Sola", { x: 0 }], ["Ortala", { x: (1 - layer.w) / 2 }], ["Sağa", { x: 1 - layer.w }], ["Üste", { y: 0 }], ["Dikey orta", { y: (1 - layer.h) / 2 }], ["Alta", { y: 1 - layer.h }]] as const).map(([n, p]) => <button key={n} className={btn} onClick={() => patch(p)}>{n}</button>)}
                  </div>
                  {layer.type === "text" ? (
                    <>
                      {product && Array.from(new Set(Array.from(layer.text.matchAll(/\{([a-zA-Z]+)\}/g), (m) => m[1] as string))).filter((k) => k in product.info || k === "subtitle" || ["lot", "cert", "roast", "tett"].includes(k)).map((k) => {
                        const isInfo = k in product.info || k === "subtitle";
                        const isDate = k === "roast" || k === "tett";
                        const val = isInfo ? String(product.info[k as keyof typeof product.info] ?? "") : String(product[k as "lot" | "cert" | "roast" | "tett"] ?? "");
                        return (
                          <label key={k} className={lbl}>{TOKENS.find((x) => x.key === k)?.label ?? k} (bu ürün)
                            <input type={isDate ? "date" : "text"} className={inp} value={val} placeholder={k === "subtitle" ? `Otomatik: ${autoSubtitle(product.info)}` : undefined} onChange={(e) => s.updateProduct(product.info.slug, isInfo ? { info: { [k]: e.target.value } } : { [k]: e.target.value })} />
                          </label>
                        );
                      })}
                      <label className={lbl}>Metin şablonu ({"{alan}"} ürün bilgisinden gelir)
                      <textarea className={inp} rows={2} value={layer.text} onChange={(e) => patch({ text: e.target.value })} /></label>
                      <select className={inp} value="" onChange={(e) => e.target.value && patch({ text: `${layer.text}{${e.target.value}}` })}>
                        <option value="">+ Ürün alanı ekle</option>{TOKENS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                      </select>
                      <div className="grid grid-cols-2 gap-2">
                        <label className={lbl}>Yazı tipi<select className={inp} value={layer.fontFamily} onChange={(e) => patch({ fontFamily: e.target.value })}>{LABEL_FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
                        <Num label="Boyut" step={0.1} value={layer.fontSize * 1000} onChange={(v) => patch({ fontSize: Math.max(1, v) / 1000 })} />
                        <label className={lbl}>Renk<input type="color" className="h-9 w-full" value={layer.color} onChange={(e) => patch({ color: e.target.value })} /></label>
                        <label className={lbl}>Hiza<select className={inp} value={layer.align} onChange={(e) => patch({ align: e.target.value as "left" })}><option value="left">Sol</option><option value="center">Orta</option><option value="right">Sağ</option></select></label>
                      </div>
                      <div className="flex gap-2">
                        <button className={btn} onClick={() => patch({ weight: layer.weight === "700" ? "400" : "700" })}><b>B</b> {layer.weight === "700" ? "açık" : "kapalı"}</button>
                        <button className={btn} onClick={() => patch({ italic: !layer.italic })}><i>I</i> {layer.italic ? "açık" : "kapalı"}</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <label className={lbl}>Görseli değiştir
                        <select className={inp} value="" onChange={(e) => e.target.value && patch({ src: e.target.value })}>
                          <option value="">Kütüphaneden seç…</option>
                          <option value="product:front">Ürünün ön etiketi</option>
                          {s.media.map((m) => <option key={m.id} value={`media:${m.id}`}>{m.name}</option>)}
                        </select></label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className={lbl}>Sığdır<select className={inp} value={layer.fit} onChange={(e) => patch({ fit: e.target.value as "cover" })}><option value="contain">İçine sığdır</option><option value="cover">Doldur (kırp)</option><option value="fill">Esnet</option></select></label>
                        <Num label="Yakınlaştır x" step={0.1} value={layer.zoom} onChange={(v) => patch({ zoom: Math.max(1, v) })} />
                        <Num label="Kaydır X (-1…1)" step={0.1} value={layer.panX} onChange={(v) => patch({ panX: Math.max(-1, Math.min(1, v)) })} />
                        <Num label="Kaydır Y (-1…1)" step={0.1} value={layer.panY} onChange={(v) => patch({ panY: Math.max(-1, Math.min(1, v)) })} />
                        {(["l", "t", "r", "b"] as const).map((k) => <Num key={k} label={`Kırp ${{ l: "sol", t: "üst", r: "sağ", b: "alt" }[k]} %`} value={layer.crop[k] * 100} onChange={(v) => patch({ crop: { ...layer.crop, [k]: Math.max(0, Math.min(45, v)) / 100 } })} />)}
                        <Num label="Parlaklık %" value={layer.brightness} onChange={(v) => patch({ brightness: v })} />
                        <Num label="Kontrast %" value={layer.contrast} onChange={(v) => patch({ contrast: v })} />
                        <Num label="Köşe" step={0.5} value={layer.radius * 1000} onChange={(v) => patch({ radius: Math.max(0, v) / 1000 })} />
                        <Num label="Gölge" step={0.5} value={layer.shadow * 1000} onChange={(v) => patch({ shadow: Math.max(0, v) / 1000 })} />
                        <Num label="Çerçeve" step={0.5} value={layer.borderWidth * 1000} onChange={(v) => patch({ borderWidth: Math.max(0, v) / 1000 })} />
                        <label className={lbl}>Çerçeve rengi<input type="color" className="h-9 w-full" value={layer.borderColor} onChange={(e) => patch({ borderColor: e.target.value })} /></label>
                        {layer.src.startsWith("icon:") && <label className={lbl}>İkon rengi<input type="color" className="h-9 w-full" value={layer.tint ?? "#9a7322"} onChange={(e) => patch({ tint: e.target.value })} /></label>}
                      </div>
                      <div className="flex gap-2">
                        <button className={btn} onClick={() => patch({ flipX: !layer.flipX })}>Yatay çevir</button>
                        <button className={btn} onClick={() => patch({ flipY: !layer.flipY })}>Dikey çevir</button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {tab === "product" && product && (
            <>
              <div className={`${card} space-y-2`}>
                <h3 className="font-display font-semibold">{product.info.name}</h3>
                {(["name", "subtitle", "category", "code", "origin", "region", "altitude", "variety", "process", "roastLevel", "body", "acidity", "aroma", "balance", "finish", "notes", "weight"] as const).map((k) => {
                  const multiline = k === "aroma" || k === "notes";
                  return (
                    <label key={k} className={lbl}>{TOKENS.find((x) => x.key === k)?.label ?? k}
                      {multiline ? (
                        <textarea className={inp} rows={k === "notes" ? 4 : 2} value={product.info[k] ?? ""} onChange={(e) => s.updateProduct(product.info.slug, { info: { [k]: e.target.value } })} />
                      ) : (
                        <input className={inp} value={product.info[k] ?? ""} placeholder={k === "subtitle" ? `Otomatik: ${autoSubtitle(product.info)}` : undefined} onChange={(e) => s.updateProduct(product.info.slug, { info: { [k]: e.target.value } })} />
                      )}
                    </label>
                  );
                })}
                <fieldset className="space-y-2 rounded-md border border-border p-2">
                  <legend className="px-1 text-sm font-semibold">Tat profili · satır satır</legend>
                  {TASTE_KEYS.map((k, n) => (
                    <label key={k} className={lbl}>{n + 1}. satır
                      <input className={inp} value={tasteLines(product.info)[n] ?? ""} onChange={(e) => s.updateProduct(product.info.slug, { info: { [k]: e.target.value } })} />
                    </label>
                  ))}
                </fieldset>
                <label className={lbl}>Bayrak
                  <select className={inp} value={product.info.flag} onChange={(e) => s.updateProduct(product.info.slug, { info: { flag: e.target.value } })}>
                    <option value="">Bayrak yok</option>{Object.entries(FLAGS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </label>
                <p className="text-xs text-muted-foreground">Ön etiket görselinin üzerindeki yazılar resmin parçasıdır; değiştirmek için Görseller'den yeni görsel yükleyip "Ürün görseli yap" deyin.</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className={lbl}>Kavurma tarihi<input type="date" className={inp} value={product.roast} onChange={(e) => s.updateProduct(product.info.slug, { roast: e.target.value })} /></label>
                  <label className={lbl}>T.E.T.T.<input type="date" className={inp} value={product.tett} onChange={(e) => s.updateProduct(product.info.slug, { tett: e.target.value })} /></label>
                  <Num label="Raf ömrü (ay)" value={product.shelfLifeMonths ?? 0} onChange={(v) => s.updateProduct(product.info.slug, { shelfLifeMonths: v })} />
                  <label className={lbl}>Lot / Parti<input className={inp} value={product.lot} onChange={(e) => s.updateProduct(product.info.slug, { lot: e.target.value })} /></label>
                </div>
                <label className={lbl}>Sertifika<input className={inp} value={product.cert} onChange={(e) => s.updateProduct(product.info.slug, { cert: e.target.value })} /></label>
                <p className="text-xs text-muted-foreground">{product.info.slug === "espresso-african-gold" ? "Bu ürünün lot ve sertifika numaraları örnek kayıt numaralarıdır; gerçek üretim ve sertifika bilgileri baskıdan önce doğrulanmalıdır." : "Excel'deki FC-LT ve FC-CR kodları iç takip / referans kodlarıdır; resmi parti veya sertifika numarası değildir. * işaretli bilgiler ve organik, kafeinsiz, menşei iddiaları baskıdan önce tedarikçi belgeleriyle doğrulanmalıdır."}</p>
                <div className="flex flex-wrap gap-2 text-sm">{GRINDS.map((g) => (
                  <label key={g.key} className="flex items-center gap-1"><input type="checkbox" checked={product.grinds.includes(g.key)} onChange={(e) => s.updateProduct(product.info.slug, { grinds: e.target.checked ? [...product.grinds, g.key] : product.grinds.filter((x) => x !== g.key) })} />{g.label}</label>
                ))}</div>
              </div>
              <div className={`${card} space-y-2`}>
                <h3 className="font-display font-semibold">Şablonlar</h3>
                {s.state.templates.map((tp) => (
                  <div key={tp.id} className="flex flex-wrap items-center gap-1 text-sm">
                    <span className="flex-1 truncate">{tp.name}</span>
                    <button className={btn} onClick={() => { s.applyTemplate(tp.id, [product.info.slug]); toast.success("Şablon ürüne atandı."); }}>Ata</button>
                    <button className={btn} onClick={() => { if (confirm(`"${tp.name}" tüm ürünlere atansın mı?`)) s.applyTemplate(tp.id, s.state.order); }}>Tümüne</button>
                    <button className={btn} onClick={() => { s.setTarget({ kind: "template", id: tp.id }); setTab("design"); }}>Düzenle</button>
                    <button className={btn} aria-label="Çoğalt" onClick={() => s.duplicateTemplate(tp.id)}><Copy className="h-4 w-4" /></button>
                    {!tp.builtIn && <button className={btn} aria-label="Sil" onClick={() => s.deleteTemplate(tp.id)}><Trash2 className="h-4 w-4" /></button>}
                  </div>
                ))}
                <button className={gold} onClick={() => { const n = prompt("Şablon adı", `${product.info.name} tasarımı`); if (n) { s.saveAsTemplate(n, design); toast.success("Şablon kaydedildi."); } }}><Star className="h-4 w-4" />Bu tasarımı şablon olarak kaydet</button>
              </div>
            </>
          )}

          {tab === "media" && (
            <div className={`${card} space-y-3`}>
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-primary/60 p-5 text-center text-sm" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void s.addFiles(e.dataTransfer.files); }}>
                <Plus className="h-6 w-6 text-primary" /><strong>Görselleri buraya bırakın veya seçin</strong><span className="text-xs text-muted-foreground">PNG, JPG, WEBP, SVG · çoklu · telefon kamerası</span>
                <input type="file" multiple accept={ACCEPT_ATTR} className="hidden" onChange={(e) => { if (e.target.files) void s.addFiles(e.target.files); e.target.value = ""; }} />
              </label>
              {!s.media.length && <p className="text-sm text-muted-foreground">Kütüphane boş.</p>}
              <div className="grid grid-cols-2 gap-2">
                {s.media.map((m) => (
                  <div key={m.id} className="rounded-md border border-border p-1 text-xs">
                    <img src={s.mediaUrls[m.id]} alt={m.name} className="h-20 w-full rounded object-contain" />
                    <div className="truncate">{m.name}</div>
                    <div className="text-muted-foreground">{m.width}×{m.height}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <button className="underline" onClick={() => { add(imageLayer({ name: m.name, src: `media:${m.id}`, x: 0.3, y: 0.3, w: 0.4, h: Math.min(0.6, 0.4 * (m.height / m.width) * design.aspect) })); setTab("design"); }}>Etikete ekle</button>
                      {layer?.type === "image" && <button className="underline" onClick={() => patch({ src: `media:${m.id}` })}>Seçiliyle değiştir</button>}
                      {product && <button className="underline" onClick={() => { s.updateProduct(product.info.slug, { frontOverride: `media:${m.id}` }); toast.success("Ürün ön görseli atandı."); }}>Ürün görseli yap</button>}
                      <button className="text-destructive underline" onClick={() => void s.removeMedia(m.id)}>Sil</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "print" && (
            <div className={`${card} space-y-3`}>
              <div className="flex flex-wrap gap-1">{(["4", "8", "custom"] as const).map((k) => <button key={k} className={P.layout === k ? gold : btn} onClick={() => s.updatePrint({ layout: k })}>{k === "4" ? "4'lü A4 dikey" : k === "8" ? "8'li A4 yatay" : "Özel ölçü"}</button>)}</div>
              {P.layout === "custom" && (
                <div className="grid grid-cols-3 gap-2">
                  <Num label="En mm" value={P.customW} onChange={(v) => s.updatePrint({ customW: v })} />
                  <Num label="Boy mm" value={P.customH} onChange={(v) => s.updatePrint({ customH: v })} />
                  <label className={lbl}>Sayfa<select className={inp} value={P.customOrientation} onChange={(e) => s.updatePrint({ customOrientation: e.target.value as "portrait" })}><option value="portrait">Dikey</option><option value="landscape">Yatay</option></select></label>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Num label="Kenar boşluğu mm" step={0.5} value={P.margin} onChange={(v) => s.updatePrint({ margin: Math.max(0, v) })} />
                <Num label="Kesim aralığı mm" step={0.5} value={P.gap} onChange={(v) => s.updatePrint({ gap: Math.max(0, v) })} />
                <label className={lbl}>Çözünürlük<select className={inp} value={P.dpi} onChange={(e) => s.updatePrint({ dpi: Number(e.target.value) })}>{DPIS.map((d) => <option key={d} value={d}>{d} DPI</option>)}</select></label>
                <label className={lbl}>Yerleşim<select className={inp} value={P.mode} onChange={(e) => { s.updatePrint({ mode: e.target.value as typeof P.mode }); setPageIndex(0); }}><option value="same">Aynı ürünle doldur</option><option value="each">Her konum ayrı</option><option value="batch">Seçili ürünler · sıralı baskı</option></select></label>
              </div>
              {P.mode === "batch" && <BatchSelection />}
              {P.mode === "each" && sheet.layout.cells.map((_, i) => (
                <label key={i} className={lbl}>Konum {i + 1}<select className={inp} value={P.slots[i] ?? P.main} onChange={(e) => { const sl = [...P.slots]; sl[i] = e.target.value; s.updatePrint({ slots: sl }); }}><option value="">— Boş —</option>{products.map((p) => <option key={p.info.slug} value={p.info.slug}>{p.info.name}</option>)}</select></label>
              ))}
              <div className="flex gap-3 text-sm">
                <label className="flex items-center gap-1"><input type="checkbox" checked={P.guides} onChange={(e) => s.updatePrint({ guides: e.target.checked })} />Tarih alanlarını göster</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={P.cropMarks} onChange={(e) => s.updatePrint({ cropMarks: e.target.checked })} />Kesim işaretleri</label>
              </div>
              {product && t.kind === "product" && (
                <details><summary className="cursor-pointer text-sm font-semibold">Tarih alanı koordinatları</summary>
                  {design.layers.filter((l) => l.role).map((l) => (
                    <div key={l.id} className="mt-2 grid grid-cols-2 gap-2"><span className="col-span-2 text-xs font-semibold">{l.name}</span>
                      <Num label="Sol %" step={0.25} value={l.x * 100} onChange={(v) => setLayers(design.layers.map((x) => (x.id === l.id ? { ...x, x: v / 100 } : x)))} />
                      <Num label="Üst %" step={0.25} value={l.y * 100} onChange={(v) => setLayers(design.layers.map((x) => (x.id === l.id ? { ...x, y: v / 100 } : x)))} />
                    </div>
                  ))}
                </details>
              )}
              {lowResWarnings(s.state, s.mediaUrls).map((x) => <p key={x} className="text-xs text-destructive">Düşük çözünürlük: {x}</p>)}
              <div className="grid grid-cols-2 gap-2">
                <Button className="h-auto whitespace-normal" disabled={busy || !printable} onClick={() => run(async () => { if (P.mode === "batch") setPreparedPdf(await createPdf(s.state, s.mediaUrls)); else await exportPdf(s.state, s.mediaUrls); })}><FileDown />{busy ? "Hazırlanıyor…" : P.mode === "batch" ? "PDF hazırla" : "PDF"}</Button>
                <Button variant="outline" disabled={busy || !printable} onClick={() => run(() => printSheet(s.state, s.mediaUrls))}><Printer />Yazdır</Button>
                {P.mode !== "batch" && <Button variant="outline" disabled={busy || !printable} onClick={() => run(() => exportSheetPng(s.state, s.mediaUrls))}><ImageDown />A4 PNG</Button>}
                <Button className="h-auto whitespace-normal" variant="outline" disabled={busy || !product || !sheet.layout.cells.length} onClick={() => product && run(() => exportSinglePng(s.state, product, s.mediaUrls))}><Flag />Tek etiket PNG</Button>
                {P.mode === "batch" && preparedPdf && <Button className="col-span-2" onClick={() => void deliverPdf(preparedPdf).catch((e: unknown) => toast.error(e instanceof Error ? e.message : String(e)))}><FileDown />PDF indir · {printPages.length} sayfa</Button>}
              </div>
              <p className="text-xs text-muted-foreground">Yazdırırken ölçeği %100 (gerçek boyut) seçin.</p>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
