import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useDropzone } from "react-dropzone";
import { Upload, FileDown, ShieldCheck, ScanBarcode, Loader2, Trash2, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { defaultPlacement, placementCells, type PlacementSettings } from "./placement";
import type { PrintFile, Check } from "./zipPdf";

const layouts: { label: string; cols: number; rows: number }[] = [
  { label: "1 (tam sayfa)", cols: 1, rows: 1 }, { label: "2 (alt alta)", cols: 1, rows: 2 }, { label: "2 (yan yana)", cols: 2, rows: 1 },
  { label: "4 (2×2)", cols: 2, rows: 2 }, { label: "6 (2×3)", cols: 2, rows: 3 }, { label: "8 (2×4)", cols: 2, rows: 4 },
];
const selectCls = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

export default function OrderWorkspace() {
  const [files, setFiles] = useState<PrintFile[]>([]);
  const [c, setC] = useState<PlacementSettings>(defaultPlacement);
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState<{ bytes: Uint8Array; report: Check[]; images: string[] }>();
  const [pageIndex, setPageIndex] = useState(0);
  const set = (p: Partial<PlacementSettings>) => { setC(v => ({ ...v, ...p })); setResult(undefined); };
  const setF = (fn: (f: PrintFile[]) => PrintFile[]) => { setFiles(fn); setResult(undefined); };
  let gridError = ""; let grid: ReturnType<typeof placementCells> | undefined;
  try { grid = placementCells(c); } catch (e) { gridError = (e as Error).message; }

  const ingest = async (list: File[]) => {
    setBusy("PDF dosyaları açılıyor…");
    try {
      const { readPrintFile } = await import("./zipPdf");
      const read: PrintFile[] = [];
      for (const f of list) { try { read.push(await readPrintFile(f)); } catch { toast.error(`${f.name} açılamadı.`); } }
      setF(prev => [...prev, ...read]);
    } finally { setBusy(""); }
  };
  const drop = useDropzone({ accept: { "application/pdf": [".pdf"] }, multiple: true, disabled: !!busy, onDropAccepted: ingest, onDropRejected: () => toast.error("Yalnızca PDF dosyaları yüklenebilir.") });
  const move = (i: number, d: number) => setF(a => { const j = i + d; if (j < 0 || j >= a.length) return a; const b = [...a]; [b[i], b[j]] = [b[j]!, b[i]!]; return b; });
  const prepare = async () => {
    setBusy("Baskı dosyası hazırlanıyor…"); setResult(undefined);
    try {
      const { buildPrintPdf } = await import("./zipPdf");
      const r = await buildPrintPdf(files, c, setBusy); setResult(r); setPageIndex(0);
      if (r.report.every(x => x.valid)) toast.success("Kaynak ve çıktı barkodları birebir eşleşti.");
      else toast.error("Bazı barkodlar doğrulanamadı; indirme engellendi.");
    } catch (e) { toast.error(e instanceof Error ? e.message : String(e)); } finally { setBusy(""); }
  };
  const valid = !!result && result.report.length > 0 && result.report.every(r => r.valid);
  const download = async () => { if (valid && result) { const { saveFile } = await import("./pdf"); saveFile(result.bytes, `A4-baski-${c.cols * c.rows}li.pdf`, "application/pdf"); } };
  const num = (k: keyof PlacementSettings, min: number, max: number) => (
    <Input id={k} type="number" min={min} max={max} value={c[k] as number} onChange={e => set({ [k]: Math.min(max, Math.max(min, Number(e.target.value) || 0)) } as Partial<PlacementSettings>)} />
  );

  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-4 px-5 py-4">
        <div className="grid h-10 w-10 place-items-center rounded-md bg-primary text-primary-foreground"><ScanBarcode /></div>
        <div><div className="font-display text-xl font-bold">SMART ORDER LABEL</div><div className="text-xs text-sidebar-primary">FOR COFFEE · A4 BASKI</div></div>
        <nav className="ml-auto"><Button asChild variant="ghost"><Link to="/">Etiket stüdyosu</Link></Button></nav>
      </div>
    </header>
    <main className="mx-auto grid max-w-[1200px] gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <section className="space-y-4 min-w-0">
        <div>
          <h1 className="font-display text-3xl font-semibold">Sipariş baskısı</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sipariş PDF’lerini A4’e yerleştirin. Orijinal barkodlar korunur, dosyalar cihazınızdan çıkmaz.</p>
        </div>
        <div {...drop.getRootProps()} className={`flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-5 text-center ${drop.isDragActive ? "border-primary bg-accent" : "border-input bg-card"}`}>
          <input {...drop.getInputProps()} aria-label="PDF yükle" />
          {busy ? <Loader2 className="animate-spin" /> : <Upload />}
          <b>{busy || "PDF’leri seçin veya sürükleyin"}</b><span className="text-xs text-muted-foreground">Birden fazla dosya seçebilirsiniz</span>
        </div>
        {files.length > 0 && <ul className="divide-y divide-border rounded-md border border-border bg-card">
          {files.map((f, i) => <li key={f.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium">{f.name} <span className="text-muted-foreground">· {f.pages} sayfa</span></span>
            <Label className="text-xs">Kopya</Label>
            <Input className="h-8 w-16" type="number" min={1} max={50} value={f.copies} onChange={e => setF(a => a.map(x => x.id === f.id ? { ...x, copies: Math.min(50, Math.max(1, Number(e.target.value) || 1)) } : x))} />
            <Input className="h-8 w-40" placeholder="Barkod altındaki no" value={f.printed} onChange={e => setF(a => a.map(x => x.id === f.id ? { ...x, printed: e.target.value } : x))} />
            <Button size="icon" variant="ghost" aria-label="Yukarı" onClick={() => move(i, -1)}><ArrowUp /></Button>
            <Button size="icon" variant="ghost" aria-label="Aşağı" onClick={() => move(i, 1)}><ArrowDown /></Button>
            <Button size="icon" variant="ghost" aria-label="Kaldır" onClick={() => setF(a => a.filter(x => x.id !== f.id))}><Trash2 /></Button>
          </li>)}
        </ul>}
        <details className="rounded-md border border-border bg-card p-4">
          <summary className="cursor-pointer font-semibold">Gelişmiş: kaynak sayfayı parçalara böl</summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div><Label htmlFor="sourceCols">Sütun</Label>{num("sourceCols", 1, 10)}</div>
            <div><Label htmlFor="sourceRows">Satır</Label>{num("sourceRows", 1, 10)}</div>
            <div><Label htmlFor="sourceMargin">Kaynak kenar boşluğu (mm)</Label>{num("sourceMargin", 0, 60)}</div>
            <div><Label htmlFor="rotation">İçeriği döndür</Label>
              <select id="rotation" className={selectCls} value={c.rotation} onChange={e => set({ rotation: Number(e.target.value) })}>
                <option value={0}>Yok</option><option value={90}>90° sağa</option><option value={180}>180°</option><option value={270}>90° sola</option>
              </select></div>
          </div>
        </details>
        <div className="space-y-3 rounded-md border border-border bg-card p-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="layout">Sayfa başına</Label>
              <select id="layout" className={selectCls} value={`${c.cols},${c.rows}`} onChange={e => { const [cols, rows] = e.target.value.split(",").map(Number); set({ cols: cols ?? 1, rows: rows ?? 1 }); }}>
                {layouts.map(l => <option key={l.label} value={`${l.cols},${l.rows}`}>{l.label}</option>)}
              </select></div>
            <div><Label htmlFor="ori">A4 yönü</Label>
              <select id="ori" className={selectCls} value={c.landscape ? "l" : "p"} onChange={e => set({ landscape: e.target.value === "l" })}><option value="p">Dikey</option><option value="l">Yatay</option></select></div>
            <div><Label htmlFor="margin">Kenar boşluğu (mm)</Label>{num("margin", 0, 40)}</div>
            <div><Label htmlFor="gap">Aralık (mm)</Label>{num("gap", 0, 40)}</div>
          </div>
          {([["autoRotate", "Sığması için otomatik döndür"], ["frame", "Her PDF’e çerçeve çiz"], ["marks", "Köşe kesim işaretleri"], ["cut", "Sayfa ortasına kesim çizgileri"]] as const).map(([k, l]) =>
            <label key={k} className="flex items-center gap-2 text-sm"><Checkbox checked={c[k]} onCheckedChange={v => set({ [k]: v === true })} />{l}</label>)}
          <div><Label>Çizgi koyuluğu: %{c.darkness}</Label><Slider className="mt-2" min={0} max={100} step={5} value={[c.darkness]} onValueChange={([v]) => set({ darkness: v ?? 25 })} /></div>
          {gridError && <p className="text-sm text-destructive">{gridError}</p>}
        </div>
      </section>
      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <div className="flex gap-2">
          <Button className="flex-1" variant="outline" disabled={!!busy || !files.length || !!gridError} onClick={prepare}><ShieldCheck />Kontrol et ve hazırla</Button>
          <Button className="flex-1" disabled={!valid || !!busy} onClick={download}><FileDown />PDF indir</Button>
        </div>
        <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-md border border-border bg-card shadow-sm" style={{ aspectRatio: grid ? `${grid.width}/${grid.height}` : "210/297" }}>
          {result?.images[pageIndex] ? <img src={result.images[pageIndex]} alt={`A4 sayfa ${pageIndex + 1}`} className="h-full w-full" /> :
            grid && <svg viewBox={`0 0 ${grid.width} ${grid.height}`} className="h-full w-full">{grid.cells.map((q, i) => <rect key={i} x={q.x} y={q.y} width={q.w} height={q.h} rx={1.5} className="fill-muted stroke-border" strokeWidth={0.6} />)}</svg>}
        </div>
        {result && result.images.length > 1 && <div className="flex items-center justify-center gap-3 text-sm">
          <Button size="icon" variant="ghost" aria-label="Önceki sayfa" disabled={pageIndex === 0} onClick={() => setPageIndex(p => p - 1)}><ChevronLeft /></Button>
          {pageIndex + 1} / {result.images.length}
          <Button size="icon" variant="ghost" aria-label="Sonraki sayfa" disabled={pageIndex >= result.images.length - 1} onClick={() => setPageIndex(p => p + 1)}><ChevronRight /></Button>
        </div>}
        {result && <div className="rounded-md border border-border bg-card p-3 text-sm">
          <div className="mb-2 font-semibold">Barkod raporu · {result.report.filter(r => r.valid).length}/{result.report.length} doğrulandı</div>
          <ul className="max-h-64 space-y-1 overflow-auto">{result.report.map((r, i) => <li key={i} className={r.valid ? "text-foreground" : "text-destructive"}>
            {r.valid ? "✓" : "✗"} {r.name} · s.{r.page}/{r.piece} — kaynak: {r.source || "okunamadı"} · basılı: {r.printed || "bulunamadı"} · çıktı: {r.output || "okunamadı"}
          </li>)}</ul>
        </div>}
      </aside>
    </main>
  </div>;
}
