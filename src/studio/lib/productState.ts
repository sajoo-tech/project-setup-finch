import type { PrintSettings, ProductInfo, ProductState, StudioState, Template } from "../types";
import { addMonths, todayIso } from "./dates";
import { originCaptionLayers, originInfoLayers, tasteProfileLayers, backLabelDesign, BUILTIN_TEMPLATES, DATE_FIELD_FONT_SIZE, cloneDesign, levelLayers, PRODUCT_NAME_STYLE, TASTE_VALUE_STYLE, TASTE_VALUE_TOKENS, tasteValueHeight, productBackDesign } from "./design";
import { randomLevels } from "./levels";
import { BACK_TEMPLATE_URL, BASE_PRODUCTS, PRODUCT_BACK_URLS } from "../data/products";
import productSheet from "../data/productSheet.json";
import { tasteLines } from "./tokens";

const AFRICAN_GOLD_SLUG = "espresso-african-gold";
// User-provided production dates; lot and certificate in the sheet are example references.
const AFRICAN_GOLD_DATES = { roast: "2026-12-03", tett: "2027-12-03" };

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
  const roast = info.slug === AFRICAN_GOLD_SLUG ? AFRICAN_GOLD_DATES.roast : row ? "" : todayIso();
  return {
    info,
    levels: row ? { ...row.levels, roast: row.levels.roast === 4 ? 4 : 3 } : randomLevels(),
    frontOverride: "",
    roast,
    tett: info.slug === AFRICAN_GOLD_SLUG ? AFRICAN_GOLD_DATES.tett : addMonths(roast, shelfLife),
    tettManual: info.slug === AFRICAN_GOLD_SLUG,
    shelfLifeMonths: shelfLife,
    lot: row?.lot ?? "",
    cert: row?.cert ?? "",
    grinds: [],
    ...productBackFor(info.slug),
    updatedAt: Date.now(),
  };
}

export const PRODUCT_BACK_TEMPLATE_ID = "tpl-product-back";

function productBackFor(slug: string): Pick<ProductState, "templateId" | "design"> {
  const url = PRODUCT_BACK_URLS[slug];
  return url ? { templateId: PRODUCT_BACK_TEMPLATE_ID, design: productBackDesign(url) } : { templateId: "tpl-back", design: cloneDesign(backLabelDesign(BACK_TEMPLATE_URL)) };
}

/** One-time: every product and saved template moves to the single back template; product data, dates and grinds are kept. */
export function upgradeToOnlyTemplate(s: StudioState): StudioState {
  const products = Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, templateId: "tpl-back", design: cloneDesign(backLabelDesign(BACK_TEMPLATE_URL)) }]));
  const templates = builtInTemplates();
  const target = s.target.kind === "template" ? { kind: "template" as const, id: "tpl-back" } : s.target;
  return { ...s, products, templates, target };
}

/** Switches products that have a finished back label to it; product data and dates are kept. */
export function upgradeProductBackLabels(s: StudioState): StudioState {
  const products = { ...s.products };
  for (const [slug, p] of Object.entries(products)) {
    const hasGeneratedBack = p.design.layers.some((l) => l.type === "image" && l.src === `/labels/back/${slug}.svg`);
    if (PRODUCT_BACK_URLS[slug] || hasGeneratedBack) products[slug] = { ...p, ...productBackFor(slug) };
  }
  return { ...s, products };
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
    const kind = byName.get("Ürün türü");
    if (kind && !layers.some((l) => l.name === "Ürün türü")) {
      const at = layers.findIndex((l) => l.name === "Ürün adı");
      layers.splice(at + 1, 0, structuredClone(kind));
    }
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

/** One-time: roast date, T.E.T.T., lot and certificate fields to the shared print size. */
export function upgradeDateFieldSize(s: StudioState): StudioState {
  const roles = new Set(["roast", "tett", "lot", "cert"]);
  const fix = (design: ProductState["design"]): ProductState["design"] => ({ ...design,
    layers: design.layers.map((l) => (l.type === "text" && l.role && roles.has(l.role) ? { ...l, fontSize: DATE_FIELD_FONT_SIZE } : l)),
  });
  return { ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}

/** One-time: point saved fixed-template layers at the current shared back-template asset. */
export function upgradeBackTemplateSrc(s: StudioState, url: string): StudioState {
  const fix = (design: ProductState["design"]): ProductState["design"] => ({ ...design,
    layers: design.layers.map((l) => (l.type === "image" && l.name === "Arka etiket şablonu" ? { ...l, src: url } : l)),
  });
  return { ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}

/** One-time: replace all removed fixed back-template variants with the single fixed template, preserving fields and custom layers. */
export function upgradeSingleFixedTemplate(s: StudioState, templateUrl = BACK_TEMPLATE_URL): StudioState {
  const products = Object.fromEntries(Object.entries(s.products).map(([slug, p]) => {
    const hasFixedBack = p.design.layers.some((l) => l.type === "image" && l.name === "Arka etiket şablonu");
    const design = hasFixedBack ? {
      ...p.design,
      layers: p.design.layers.map((l) => l.type === "image" && l.name === "Arka etiket şablonu" ? { ...l, src: templateUrl } : l),
    } : p.design;
    const templateId = hasFixedBack || p.templateId.startsWith("tpl-back-") ? "tpl-back" : p.templateId;
    return [slug, { ...p, templateId, design }];
  }));
  const templates = s.templates
    .filter((template) => !template.builtIn || template.id === "tpl-back" || template.id === "tpl-front")
    .map((template) => {
      if (template.id !== "tpl-back") return template;
      return {
        ...template,
        name: "Arka Etiket — Sabit Şablon",
        design: {
          ...template.design,
          layers: template.design.layers.map((layer) =>
            layer.type === "image" && layer.name === "Arka etiket şablonu" ? { ...layer, src: templateUrl } : layer,
          ),
        },
      };
    });
  const target = s.target.kind === "template" && !templates.some((t) => t.id === s.target.id)
    ? { kind: "template" as const, id: "tpl-back" }
    : s.target;
  return { ...s, products, templates, target };
}

/** One-time: replace the single "{notes}" taste block on the fixed template with four left-aligned lines. */
export function upgradeTasteLines(s: StudioState): StudioState {
  const fix = (design: ProductState["design"]): ProductState["design"] => {
    if (!design.layers.some((l) => l.type === "image" && l.name === "Arka etiket şablonu")) return design;
    if (design.layers.some((l) => l.type === "text" && l.text === "{taste1}")) return design;
    const i = design.layers.findIndex((l) => l.type === "text" && l.text === "{notes}");
    const layers = design.layers.filter((l) => !(l.type === "text" && l.text === "{notes}"));
    layers.splice(i < 0 ? layers.length : i, 0, ...tasteProfileLayers());
    return { ...design, layers };
  };
  return { ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}

/** One-time repair: the taste box holds exactly the four left-aligned line layers; stray older text layers there are removed. */
export function repairTasteBox(s: StudioState): StudioState {
  const lines = tasteProfileLayers();
  const recognized = (l: { name: string; text: string }) => /^\{taste[1-4]\}$/.test(l.text) || l.name.startsWith("Tat · ") || l.name === "Tat profili" || l.text === "{aroma}{balance}{finish}";
  const fix = (design: ProductState["design"]): ProductState["design"] => {
    if (!design.layers.some((l) => l.type === "image" && l.name === "Arka etiket şablonu")) return design;
    const at = design.layers.findIndex((l) => l.type === "text" && recognized(l));
    const kept = design.layers.filter((l) => !(l.type === "text" && recognized(l)));
    kept.splice(at < 0 ? kept.length : Math.min(at, kept.length), 0, ...lines);
    return { ...design, layers: kept };
  };
  const cleanInfo = (info: ProductState["info"]): ProductState["info"] => {
    const next = { ...info };
    return next;
  };
  return { ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, p]) => [slug, { ...p, info: cleanInfo(p.info), design: fix(p.design) }])),
    templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })),
  };
}

/** One-time upgrade: refreshes default front-label artwork URLs without touching user overrides or designs. */
export function upgradeProductFrontImages(s: StudioState): StudioState {
  const fronts = new Map(BASE_PRODUCTS.filter((p) => p.front).map((p) => [p.slug, p.front]));
  const products = Object.fromEntries(
    Object.entries(s.products).map(([slug, p]) => {
      const front = fronts.get(slug);
      return front && p.info.front !== front ? [slug, { ...p, info: { ...p.info, front } }] : [slug, p];
    }),
  );
  return { ...s, products };
}

/** Apply this product revision once, preserving all artwork, other products and print settings. */
export function upgradeAfricanGold(s: StudioState): StudioState {
  const product = s.products[AFRICAN_GOLD_SLUG];
  if (!product) return s;
  const { lot, cert, levels, ...info } = productSheet[AFRICAN_GOLD_SLUG];
  const [taste1 = "", taste2 = "", taste3 = "", taste4 = ""] = tasteLines(info);
  const updated: ProductState = {
    ...product,
    info: { ...product.info, ...info, taste1, taste2, taste3, taste4 },
    levels: { body: levels.body, acidity: levels.acidity, roast: 4 },
    ...AFRICAN_GOLD_DATES,
    tettManual: true,
    shelfLifeMonths: 12,
    lot,
    cert,
    grinds: [],
    updatedAt: Date.now(),
  };
  return { ...s, products: { ...s.products, [AFRICAN_GOLD_SLUG]: updated } };
}

/** Upgrade only recognized origin fields on fixed back labels; never overwrite product data or custom artwork. */
export function upgradeOriginReadability(s: StudioState): StudioState {
  const defaults = originInfoLayers();
  const fix = (design: ProductState["design"]): ProductState["design"] => {
    if (!design.layers.some((l) => l.type === "image" && l.name === "Arka etiket şablonu")) return design;
    const layers = design.layers.map((layer) => {
      if (layer.type !== "text") return layer;
      const target = defaults.find((field) => field.name === layer.name && field.text === layer.text);
      return target ? { ...layer, x: target.x, y: target.y, w: target.w, h: target.h,
        fontFamily: target.fontFamily, fontSize: target.fontSize, lineHeight: target.lineHeight,
        weight: target.weight, align: target.align, color: target.color } : layer;
    });
    const captions = originCaptionLayers();
    for (const caption of captions) if (!layers.some((layer) => layer.name === caption.name)) layers.push(caption);
    return { ...design, layers };
  };
  return { ...s,
    products: Object.fromEntries(Object.entries(s.products).map(([slug, product]) => [slug, { ...product, design: fix(product.design) }])),
    templates: s.templates.map((template) => ({ ...template, design: fix(template.design) })),
  };
}
