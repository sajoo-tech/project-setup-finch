import type { PrintSettings, ProductInfo, ProductState, StudioState, Template } from "../types";
import { addMonths, todayIso } from "./dates";
import { backLabelDesign, BUILTIN_TEMPLATES, cloneDesign, levelLayers, PRODUCT_NAME_STYLE, TASTE_VALUE_STYLE, TASTE_VALUE_TOKENS, tasteValueHeight } from "./design";
import { randomLevels } from "./levels";
import { BASE_PRODUCTS } from "../data/products";
import productSheet from "../data/productSheet.json";

export type ProductPatch = Partial<Omit<ProductState, "info">> & { info?: Partial<ProductInfo> };

/** T.E.T.T. = roast date + shelf life, unless the user typed it manually. */
export function applyProductPatch(p: ProductState, patch: ProductPatch): ProductState {
  const next: ProductState = { ...p, ...patch, info: { ...p.info, ...(patch.info ?? {}) }, updatedAt: Date.now() };
  if ("tett" in patch && patch.tett !== undefined) next.tettManual = true;
  if ("roast" in patch || "shelfLifeMonths" in patch) {
    if (!("tett" in patch)) next.tettManual = patch.tettManual ?? false;
  }
  if (!next.tettManual) next.tett = next.shelfLifeMonths != null ? addMonths(next.roast, next.shelfLifeMonths) : next.tett;
  return next;
}

export function newProductState(info: ProductInfo, shelfLife: number | null = 12): ProductState {
  const row = productSheet[info.slug as keyof typeof productSheet];
  const roast = row ? "" : todayIso();
  return {
    info,
    levels: row ? { ...row.levels, roast: row.levels.roast === 4 ? 4 : 3 } : randomLevels(),
    frontOverride: "",
    roast,
    tett: addMonths(roast, shelfLife),
    tettManual: false,
    shelfLifeMonths: shelfLife,
    lot: row?.lot ?? "",
    cert: row?.cert ?? "",
    grinds: [],
    templateId: "tpl-back",
    design: cloneDesign((BUILTIN_TEMPLATES[0] ?? { make: () => ({ aspect: 1, layers: [] }) }).make()),
    updatedAt: Date.now(),
  };
}

export const defaultPrint = (main: string): PrintSettings => ({
  layout: "4",
  customW: 70,
  customH: 105,
  customOrientation: "portrait",
  margin: 0,
  gap: 0,
  dpi: 300,
  mode: "same",
  batch: [],
  main,
  slots: Array.from({ length: 24 }, () => main),
  guides: false,
  cropMarks: false,
});

export function builtInTemplates(): Template[] {
  return BUILTIN_TEMPLATES.map((t) => ({ id: t.id, name: t.name, builtIn: true, design: t.make(), updatedAt: 0 }));
}

export function initialState(): StudioState {
  const products: Record<string, ProductState> = {};
  for (const info of BASE_PRODUCTS) products[info.slug] = newProductState(info);
  const first = BASE_PRODUCTS[0]?.slug ?? "";
  return {
    version: 2,
    products,
    order: BASE_PRODUCTS.map((p) => p.slug),
    templates: builtInTemplates(),
    print: defaultPrint(first),
    target: { kind: "product", id: first },
  };
}

/** Merges saved state over defaults so new products/templates/fields appear without losing user data. */
export function mergeSaved(saved: unknown): StudioState {
  const base = initialState();
  if (!saved || typeof saved !== "object" || (saved as { version?: unknown }).version !== 2) return base;
  const s = saved as Partial<StudioState>;
  const products = { ...base.products };
  for (const [slug, p] of Object.entries(s.products ?? {})) {
    const def = products[slug];
    products[slug] = def ? { ...def, ...p, info: { ...def.info, ...p.info } } : p;
  }
  const order = [...(s.order ?? []).filter((k) => products[k]), ...base.order.filter((k) => !(s.order ?? []).includes(k))];
  const userTemplates = (s.templates ?? []).filter((t) => !t.builtIn);
  const builtIns = base.templates.map((b) => (s.templates ?? []).find((t) => t.id === b.id) ?? b);
  const print = { ...base.print, ...(s.print ?? {}) };
  if (!products[print.main]) print.main = base.print.main;
  const target = s.target && (s.target.kind === "product" ? products[s.target.id] : [...builtIns, ...userTemplates].some((t) => t.id === s.target?.id)) ? s.target : base.target;
  return { version: 2, products, order, templates: [...builtIns, ...userTemplates], print, target };
}

/**
 * Moves the old "{category} · {origin}" subtitle text to the {subtitle} field and fills
 * product fields that are blank in saved data with the current defaults.
 */
export function upgradeSubtitle(s: StudioState, defaults: ProductInfo[]): StudioState {
  const fixDesign = <T extends { design: StudioState["products"][string]["design"] }>(x: T): T => ({
    ...x,
    design: { ...x.design, layers: x.design.layers.map((l) => (l.type === "text" && l.text === "{category} · {origin}" ? { ...l, text: "{subtitle}" } : l)) },
  });
  const bySlug = new Map(defaults.map((d) => [d.slug, d]));
  const products = Object.fromEntries(
    Object.entries(s.products).map(([k, p]) => {
      const def = bySlug.get(k);
      const info = { ...p.info, subtitle: p.info.subtitle ?? "" };
      if (def) for (const key of Object.keys(def) as (keyof ProductInfo)[]) if (!String(info[key] ?? "").trim() && def[key]) info[key] = def[key];
      return [k, fixDesign({ ...p, info })];
    }),
  );
  return { ...s, products, templates: s.templates.map(fixDesign) };
}

/** Apply the user's new sheet once; preserve artwork and manually entered production data. */
export function upgradeProductSheet(s: StudioState): StudioState {
  const products = Object.fromEntries(Object.entries(s.products).map(([slug, p]) => {
    const row = productSheet[slug as keyof typeof productSheet];
    if (!row) return [slug, p];
    const { lot, cert, levels, ...info } = row;
    return [slug, { ...p, info: { ...p.info, ...info }, lot, cert }];
  }));
  return { ...s, products };
}

/** Latest workbook updates characteristics and marks only; production data and artwork stay intact. */
export function upgradeLabelInformation(s: StudioState): StudioState {
  const products = Object.fromEntries(Object.entries(s.products).map(([slug, p]) => {
    const row = productSheet[slug as keyof typeof productSheet];
    if (!row) return [slug, p];
    const { lot: _lot, cert: _cert, levels, ...info } = row;
    return [slug, { ...p, info: { ...p.info, ...info }, levels: { ...levels, roast: levels.roast === 4 ? 4 : 3 } }];
  }));
  return { ...s, products };
}

/** Fill only legacy "Belirtilmemiş" fields; later user edits and all artwork stay untouched. */
export function upgradeMissingInformation(s: StudioState): StudioState {
  const products = Object.fromEntries(Object.entries(s.products).map(([slug, p]) => {
    const row = productSheet[slug as keyof typeof productSheet];
    if (!row) return [slug, p];
    const info = { ...p.info };
    for (const key of ["origin", "region", "altitude", "process"] as const) {
      if (info[key].startsWith("Belirtilmemiş")) info[key] = row[key];
    }
    return [slug, { ...p, info }];
  }));
  return { ...s, products };
}

/** Taste-value typography + new blank back template; keeps x/width, re-centres height, touches nothing else. */
export function upgradeTasteValues(s: StudioState, templateUrl: string): StudioState {
  const fix = (design: ProductState["design"]): ProductState["design"] => ({
    ...design,
    layers: design.layers.map((l) => {
      if (l.type === "image" && l.name === "Arka etiket şablonu" && l.src.includes("/tpl.png")) return { ...l, src: templateUrl };
      if (l.type !== "text" || !TASTE_VALUE_TOKENS.includes(l.text)) return l;
      const h = Math.max(l.h, tasteValueHeight(l.text));
      return { ...l, ...TASTE_VALUE_STYLE, y: l.y + l.h / 2 - h / 2, h };
    }),
  });
  return {
    ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}

/** Typography-only upgrade: keep saved geometry, content, artwork and product edits. */
export function upgradeProductNames(s: StudioState): StudioState {
  const fix = (design: ProductState["design"]): ProductState["design"] => ({
    ...design,
    layers: design.layers.map((l) => l.type === "text" && l.text === "{name}" ? { ...l, ...PRODUCT_NAME_STYLE } : l),
  });
  return {
    ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}

/** Adds the ordered print selection without changing artwork or prior print settings. */
export function upgradeBatchPrint(s: StudioState): StudioState {
  const batch = Array.isArray(s.print.batch) ? [...new Set(s.print.batch)].filter((slug) => !!s.products[slug]) : [];
  return { ...s, print: { ...s.print, batch } };
}

/** Replace the fixed artwork and its recognized fields; custom artwork and product data stay intact. */
export function upgradeFixedTemplate(s: StudioState): StudioState {
  const defaults = backLabelDesign();
  const byName = new Map(defaults.layers.map((l) => [l.name, l]));
  const taste = byName.get("Tat profili");
  const fix = (design: ProductState["design"]): ProductState["design"] => {
    if (!design.layers.some((l) => l.type === "image" && l.name === "Arka etiket şablonu")) return design;
    let tasteInserted = false;
    const layers = design.layers.flatMap((l): ProductState["design"]["layers"] => {
      if (l.name.startsWith("Tat · ")) {
        if (tasteInserted || taste?.type !== "text") return [];
        tasteInserted = true;
        return [{ ...structuredClone(taste), id: l.id }];
      }
      if (l.name === "Alt başlık" || (l.type === "image" && l.name === "Bayrak" && l.src === "flag:auto")) return [{ ...l, visible: false }];
      const target = byName.get(l.name);
      if (!target || target.type !== l.type) return [l];
      if (l.type === "image" && target.type === "image") {
        return [{ ...l, src: target.src, x: target.x, y: target.y, w: target.w, h: target.h, fit: target.fit, locked: target.locked }];
      }
      if (l.type === "text" && target.type === "text") {
        const { id: _id, name: _name, text: _text, ...style } = target;
        return [{ ...l, ...style, text: l.text }];
      }
      return [l];
    });
    return { ...design, aspect: defaults.aspect, layers };
  };
  return {
    ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}

export function upgradeLevels(s: StudioState): StudioState {
  const fix = (design: ProductState["design"]): ProductState["design"] => {
    if (!design.layers.some((l) => l.type === "image" && l.name === "Arka etiket şablonu")) return design;
    const defaults = levelLayers();
    const layers = design.layers.map((l) => {
      const target = l.type === "image" ? defaults.find((added) => added.src === l.src) : undefined;
      return target ? { ...l, x: target.x, y: target.y, w: target.w, h: target.h } : l;
    });
    const missing = defaults.filter((added) => !layers.some((l) => l.type === "image" && l.src === added.src));
    return { ...design, layers: [...layers, ...missing] };
  };
  return { ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, levels: p.levels ?? randomLevels(), design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}
