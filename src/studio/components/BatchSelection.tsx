import { ChevronUp, ChevronDown, ListChecks, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProducts, useStudio } from "../store";

export function BatchSelection() {
  const s = useStudio();
  const products = useProducts();
  const selected = s.state.print.batch;
  const set = (batch: string[]) => s.updatePrint({ batch });
  const move = (index: number, delta: number) => {
    const next = [...selected];
    const a = next[index];
    const b = next[index + delta];
    if (!a || !b) return;
    next[index] = b;
    next[index + delta] = a;
    set(next);
  };
  return (
    <section className="space-y-3 border-y border-border py-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><ListChecks className="h-4 w-4" />Baskı ürünleri</h3>
        <Button variant="ghost" size="sm" onClick={() => set([...selected, ...products.map((p) => p.info.slug).filter((slug) => !selected.includes(slug))])}>Tümünü seç</Button>
      </div>
      <div className="max-h-52 space-y-2 overflow-y-auto">
        {products.map((p) => <label key={p.info.slug} className="flex items-start gap-2 text-sm">
          <input className="mt-1 shrink-0 accent-primary" type="checkbox" checked={selected.includes(p.info.slug)} onChange={(e) => set(e.target.checked ? [...selected, p.info.slug] : selected.filter((slug) => slug !== p.info.slug))} />
          <span className="min-w-0 break-words">{p.info.name}</span>
        </label>)}
      </div>
      <div className="flex items-center justify-between text-sm"><strong>Baskı sırası · {selected.length} etiket</strong><Button variant="ghost" size="icon" title="Seçimi temizle" aria-label="Seçimi temizle" disabled={!selected.length} onClick={() => set([])}><X /></Button></div>
      <ol className="space-y-1">
        {selected.map((slug, i) => <li key={slug} className="flex items-center gap-1 border-b border-border py-1 text-sm">
          <span className="w-5 shrink-0 text-muted-foreground">{i + 1}.</span>
          <span className="min-w-0 flex-1 break-words">{s.state.products[slug]?.info.name}</span>
          <Button variant="ghost" size="icon" disabled={i === 0} title="Öne taşı" aria-label={`${s.state.products[slug]?.info.name} öne taşı`} onClick={() => move(i, -1)}><ChevronUp /></Button>
          <Button variant="ghost" size="icon" disabled={i === selected.length - 1} title="Arkaya taşı" aria-label={`${s.state.products[slug]?.info.name} arkaya taşı`} onClick={() => move(i, 1)}><ChevronDown /></Button>
        </li>)}
      </ol>
    </section>
  );
}