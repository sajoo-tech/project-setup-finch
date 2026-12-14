import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Design, EditTarget, MediaItem, PrintSettings, ProductState, StudioState, Template } from "./types";
import { applyProductPatch, initialState, mergeSaved, upgradeSubtitle, upgradeProductSheet, upgradeProductNames, upgradeTasteValues, upgradeBatchPrint, upgradeFixedTemplate, upgradeLevels, upgradeLabelInformation, upgradeMissingInformation, upgradeDateFieldSize, upgradeBackTemplateSrc, upgradeTasteLines, repairTasteBox, upgradeSingleFixedTemplate, upgradeProductFrontImages, upgradeAfricanGold, upgradeOriginReadability, upgradeProductBackLabels, upgradeToOnlyTemplate, type ProductPatch } from "./lib/productState";
import { BACK_TEMPLATE_URL, BASE_PRODUCTS } from "./data/products";
import { addMediaFile, dataUrlToBlob, deleteMedia, isAccepted, listMedia, renameMedia, exportMediaFiles, importRemoteMedia } from "./lib/media";
import type { MediaUrls } from "./lib/images";
import { cloneDesign, uid } from "./lib/design";

const KEY = "forcoffee.studio.v2";

const PARENT_ORIGIN = "https://for-coffee-trendyol-studio-seckinyalcings-9111s-projects.vercel.app";
const BRIDGE_CHANNEL = "FORCOFFEE_LABEL_STUDIO";
function sendToTrendyol(type: string, payload?: unknown) {
  if (typeof window !== "undefined" && window.parent !== window) {
    window.parent.postMessage({ channel: BRIDGE_CHANNEL, type, payload }, PARENT_ORIGIN);
  }
}
function normalizedProductName(value: string) {
  return value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
}
function mergeStudioStates(local: StudioState, remote: StudioState): StudioState {
  const products = { ...remote.products };
  for (const [slug, item] of Object.entries(local.products)) {
    const current = products[slug];
    if (!current || (item.updatedAt || 0) > (current.updatedAt || 0)) products[slug] = item;
  }
  const templates = [...remote.templates];
  for (const item of local.templates) {
    const index = templates.findIndex((x) => x.id === item.id);
    if (index < 0) templates.push(item);
    else if ((item.updatedAt || 0) > (templates[index].updatedAt || 0)) templates[index] = item;
  }
  const order = [...remote.order, ...local.order.filter((slug) => !remote.order.includes(slug))];
  const localIsNewer = (local.updatedAt || 0) > (remote.updatedAt || 0);
  return {
    ...remote,
    ...(localIsNewer ? { print: local.print, target: local.target } : {}),
    products, templates, order,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  };
}
function applyTrendyolContext(state: StudioState, payload: any): StudioState {
  const incoming = payload?.selectedProduct;
  const trendyolProducts = Array.isArray(payload?.products) ? payload.products : [];
  const products = { ...state.products };
  const match = (name: string) => Object.keys(products).find((slug) => {
    const info = products[slug]?.info;
    const existing = normalizedProductName(info?.name || ""); const incomingName = normalizedProductName(name); return !!existing && !!incomingName && (existing === incomingName || existing.includes(incomingName) || incomingName.includes(existing));
  });
  for (const item of trendyolProducts) {
    const slug = match(String(item.title || ""));
    if (!slug) continue;
    const current = products[slug];
    products[slug] = { ...current, trendyol: { groupId: item.groupId, variantCount: item.variantCount, totalStock: item.totalStock, minPrice: item.minPrice ?? null, maxPrice: item.maxPrice ?? null, variants: Array.isArray(item.variants) ? item.variants : [] }, updatedAt: Date.now() };
  }
  if (incoming?.title) {
    const slug = match(String(incoming.title));
    if (slug) {
      const current = products[slug];
      const info = { ...current.info };
      for (const [source, target] of [["code","code"],["origin","origin"],["region","region"],["altitude","altitude"],["variety","variety"],["process","process"],["body","body"],["acidity","acidity"],["roast","roastLevel"]] as const) {
        if (incoming[source]) (info as any)[target] = String(incoming[source]);
      }
      if (incoming.tasting) info.notes = String(incoming.tasting);
      products[slug] = {
        ...current, info, roast: incoming.roastDate || current.roast,
        tett: incoming.bestBefore || current.tett, lot: incoming.lot ?? current.lot,
        cert: incoming.certificate ?? current.cert, updatedAt: Date.now(),
      };
    }
  }
  return { ...state, products };
}

const HISTORY_LIMIT = 80;

interface Ctx {
  ready: boolean;
  state: StudioState;
  savedAt: number | null;
  dirty: boolean;
  saveNow: () => void;
  media: MediaItem[];
  mediaUrls: MediaUrls;
  addFiles: (files: FileList | File[]) => Promise<MediaItem[]>;
  removeMedia: (id: string) => Promise<void>;
  renameMediaItem: (id: string, name: string) => Promise<void>;
  updateProduct: (slug: string, patch: ProductPatch) => void;
  updatePrint: (patch: Partial<PrintSettings>) => void;
  setTarget: (t: EditTarget) => void;
  getDesign: (t: EditTarget) => Design | undefined;
  /** history=false while dragging; call beginChange() once before. */
  setDesign: (t: EditTarget, d: Design, opts?: { history?: boolean }) => void;
  beginChange: (t: EditTarget) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  saveAsTemplate: (name: string, design: Design) => Template;
  duplicateTemplate: (id: string) => void;
  renameTemplate: (id: string, name: string) => void;
  deleteTemplate: (id: string) => void;
  applyTemplate: (templateId: string, slugs: string[]) => void;
}

const StudioCtx = createContext<Ctx | null>(null);
const tkey = (t: EditTarget) => `${t.kind}:${t.id}`;

/** Moves data from the previous version of the app (localStorage data-URLs) into the new studio. */
async function migrateLegacy(state: StudioState): Promise<StudioState> {
  try {
    const old = JSON.parse(localStorage.getItem("forcoffee.etiket.v1") || "null") as { layout?: number; margin?: number; gap?: number; dpi?: number; mode?: string; main?: { slug?: string; roast?: string; tett?: string; tettManual?: boolean } } | null;
    const ovs = JSON.parse(localStorage.getItem("forcoffee.etiket.overrides.v1") || "{}") as Record<string, { shelfLifeMonths?: number | null }>;
    const imgs = JSON.parse(localStorage.getItem("forcoffee.product-images.v1") || "{}") as Record<string, string>;
    const lib = JSON.parse(localStorage.getItem("forcoffee.media.v1") || "[]") as { name?: string; src?: string }[];
    let next = state;
    if (old) {
      next = {
        ...next,
        print: {
          ...next.print,
          layout: old.layout === 8 ? "8" : "4",
          margin: Number(old.margin) || 0,
          gap: Number(old.gap) || 0,
          dpi: [150, 300, 600].includes(Number(old.dpi)) ? Number(old.dpi) : 300,
          mode: old.mode === "each" ? "each" : "same",
          main: old.main?.slug && next.products[old.main.slug] ? old.main.slug : next.print.main,
        },
      };
      const m = old.main;
      const p = m?.slug ? next.products[m.slug] : undefined;
      if (m && p && m.roast) next.products[p.info.slug] = { ...p, roast: m.roast, tett: m.tett ?? p.tett, tettManual: !!m.tettManual };
    }
    for (const [slug, ov] of Object.entries(ovs)) {
      const p = next.products[slug];
      if (p && ov && "shelfLifeMonths" in ov) next.products[slug] = { ...p, shelfLifeMonths: ov.shelfLifeMonths ?? null };
    }
    for (const item of lib) {
      if (item.src?.startsWith("data:image/")) await addMediaFile(await dataUrlToBlob(item.src), item.name || "görsel");
    }
    for (const [slug, src] of Object.entries(imgs)) {
      const p = next.products[slug];
      if (!p || !src.startsWith("data:image/")) continue;
      const { item } = await addMediaFile(await dataUrlToBlob(src), `${p.info.name} (eski).png`);
      next.products[slug] = { ...p, frontOverride: `media:${item.id}` };
    }
    ["forcoffee.etiket.v1", "forcoffee.etiket.overrides.v1", "forcoffee.product-images.v1", "forcoffee.media.v1"].forEach((k) => localStorage.removeItem(k));
    return next;
  } catch {
    return state;
  }
}

const UPGRADE_KEY = "forcoffee.upgrade.grinds-name.v1";
/** One-time: empty grind checkboxes and enlarge the product-name text in saved designs. */
function upgradeV3(s: StudioState): StudioState {
  if (localStorage.getItem(UPGRADE_KEY)) return s;
  localStorage.setItem(UPGRADE_KEY, "1");
  const fix = (d: Design): Design => ({
    ...d,
    layers: d.layers.map((l) =>
      l.type === "text" && l.text === "{name}" && l.fontSize < 0.058 ? { ...l, x: 0.04, y: 0.1, w: 0.92, h: 0.085, fontFamily: "Montserrat", weight: "700", fontSize: 0.058 } : l,
    ),
  });
  const products = Object.fromEntries(Object.entries(s.products).map(([k, p]) => [k, { ...p, grinds: [], design: fix(p.design) }]));
  return { ...s, products, templates: s.templates.map((t) => ({ ...t, design: fix(t.design) })) };
}

const UPGRADE_V4_KEY = "forcoffee.upgrade.subtitle-fill.v1";
/** One-time: subtitle gets its own field, and blank product fields get the newly completed defaults. */
function upgradeV4(s: StudioState): StudioState {
  if (localStorage.getItem(UPGRADE_V4_KEY)) return s;
  localStorage.setItem(UPGRADE_V4_KEY, "1");
  return upgradeSubtitle(s, BASE_PRODUCTS);
}

const PRODUCT_SHEET_UPGRADE_KEY = "forcoffee.upgrade.product-sheet.2026-11-08.v1";
function upgradeSheet(s: StudioState): StudioState {
  if (localStorage.getItem(PRODUCT_SHEET_UPGRADE_KEY)) return s;
  const next = upgradeProductSheet(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(PRODUCT_SHEET_UPGRADE_KEY, "1");
  return next;
}

const PRODUCT_NAME_UPGRADE_KEY = "forcoffee.upgrade.product-name-calistoga.v1";
function upgradeNameTypography(s: StudioState): StudioState {
  if (localStorage.getItem(PRODUCT_NAME_UPGRADE_KEY)) return s;
  const next = upgradeProductNames(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(PRODUCT_NAME_UPGRADE_KEY, "1");
  return next;
}

const TASTE_UPGRADE_KEY = "forcoffee.upgrade.taste-values-blank-template.v1";
function upgradeTaste(s: StudioState): StudioState {
  if (localStorage.getItem(TASTE_UPGRADE_KEY)) return s;
  const next = upgradeTasteValues(s, BACK_TEMPLATE_URL);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(TASTE_UPGRADE_KEY, "1");
  return next;
}

const BATCH_UPGRADE_KEY = "forcoffee.upgrade.batch-print.v1";
function upgradeBatch(s: StudioState): StudioState {
  if (localStorage.getItem(BATCH_UPGRADE_KEY)) return s;
  const next = upgradeBatchPrint(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(BATCH_UPGRADE_KEY, "1");
  return next;
}

const FIXED_TEMPLATE_UPGRADE_KEY = "forcoffee.upgrade.fixed-template.2026-11-23.v6";
const LEVELS_UPGRADE_KEY = "forcoffee.upgrade.levels.v3";
function upgradeLevelMarks(s: StudioState): StudioState {
  if (localStorage.getItem(LEVELS_UPGRADE_KEY)) return s;
  const next = upgradeLevels(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(LEVELS_UPGRADE_KEY, "1");
  return next;
}
function upgradeFixed(s: StudioState): StudioState {
  if (localStorage.getItem(FIXED_TEMPLATE_UPGRADE_KEY)) return s;
  const next = upgradeFixedTemplate(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(FIXED_TEMPLATE_UPGRADE_KEY, "1");
  return next;
}

const LABEL_INFORMATION_UPGRADE_KEY = "forcoffee.upgrade.label-information.2026-11-17.v1";
function upgradeInformation(s: StudioState): StudioState {
  if (localStorage.getItem(LABEL_INFORMATION_UPGRADE_KEY)) return s;
  const next = upgradeLabelInformation(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(LABEL_INFORMATION_UPGRADE_KEY, "1");
  return next;
}

const MISSING_INFORMATION_UPGRADE_KEY = "forcoffee.upgrade.missing-information.2026-11-19.v1";
function upgradeMissing(s: StudioState): StudioState {
  if (localStorage.getItem(MISSING_INFORMATION_UPGRADE_KEY)) return s;
  const next = upgradeMissingInformation(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(MISSING_INFORMATION_UPGRADE_KEY, "1");
  return next;
}

const DATE_FIELD_SIZE_UPGRADE_KEY = "forcoffee.upgrade.date-field-size-24.v1";
function upgradeDateSize(s: StudioState): StudioState {
  if (localStorage.getItem(DATE_FIELD_SIZE_UPGRADE_KEY)) return s;
  const next = upgradeDateFieldSize(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(DATE_FIELD_SIZE_UPGRADE_KEY, "1");
  return next;
}

const BACK_SRC_UPGRADE_KEY = "forcoffee.upgrade.back-template-src.2026-11-24.v1";
function upgradeBackSrc(s: StudioState): StudioState {
  if (localStorage.getItem(BACK_SRC_UPGRADE_KEY)) return s;
  const next = upgradeBackTemplateSrc(s, BACK_TEMPLATE_URL);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(BACK_SRC_UPGRADE_KEY, "1");
  return next;
}

const TASTE_LINES_UPGRADE_KEY = "forcoffee.upgrade.taste-lines.2026-11-24.v1";
function upgradeTaste4(s: StudioState): StudioState {
  if (localStorage.getItem(TASTE_LINES_UPGRADE_KEY)) return s;
  const next = upgradeTasteLines(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(TASTE_LINES_UPGRADE_KEY, "1");
  return next;
}

const TASTE_BOX_REPAIR_KEY = "forcoffee.upgrade.taste-box-repair.2026-11-24.v1";
function repairTaste(s: StudioState): StudioState {
  if (localStorage.getItem(TASTE_BOX_REPAIR_KEY)) return s;
  const next = repairTasteBox(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(TASTE_BOX_REPAIR_KEY, "1");
  return next;
}

const PRODUCT_FRONT_IMAGES_KEY = "forcoffee.upgrade.product-front-images.2026-11-26.v1";
function upgradeFrontImages(s: StudioState): StudioState {
  if (localStorage.getItem(PRODUCT_FRONT_IMAGES_KEY)) return s;
  const next = upgradeProductFrontImages(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(PRODUCT_FRONT_IMAGES_KEY, "1");
  return next;
}

const SINGLE_FIXED_TEMPLATE_KEY = "forcoffee.upgrade.single-fixed-template.2026-11-30.v1";
function upgradeToSingleFixedTemplate(s: StudioState): StudioState {
  if (localStorage.getItem(SINGLE_FIXED_TEMPLATE_KEY)) return s;
  const next = upgradeSingleFixedTemplate(s, BACK_TEMPLATE_URL);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(SINGLE_FIXED_TEMPLATE_KEY, "1");
  return next;
}

const AFRICAN_GOLD_UPGRADE_KEY = "forcoffee.upgrade.african-gold.2026-12-04.v1";
function upgradeAfricanGoldInformation(s: StudioState): StudioState {
  if (localStorage.getItem(AFRICAN_GOLD_UPGRADE_KEY)) return s;
  const next = upgradeAfricanGold(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(AFRICAN_GOLD_UPGRADE_KEY, "1");
  return next;
}

const ORIGIN_READABILITY_UPGRADE_KEY = "forcoffee.upgrade.origin-readability.2026-12-04.v2";
function upgradeOriginTypography(s: StudioState): StudioState {
  if (localStorage.getItem(ORIGIN_READABILITY_UPGRADE_KEY)) return s;
  const next = upgradeOriginReadability(upgradeBackTemplateSrc(s, BACK_TEMPLATE_URL));
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(ORIGIN_READABILITY_UPGRADE_KEY, "1");
  return next;
}

const PRODUCT_BACK_UPGRADE_KEY = "forcoffee.upgrade.product-back-labels.2026-12-12.v5";
function upgradeProductBacks(s: StudioState): StudioState {
  if (localStorage.getItem(PRODUCT_BACK_UPGRADE_KEY)) return s;
  const next = upgradeProductBackLabels(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(PRODUCT_BACK_UPGRADE_KEY, "1");
  return next;
}

const ONLY_TEMPLATE_KEY = "forcoffee.upgrade.only-template.2026-12-14.v1";
function upgradeOnlyTemplate(s: StudioState): StudioState {
  if (localStorage.getItem(ONLY_TEMPLATE_KEY)) return s;
  const next = upgradeToOnlyTemplate(s);
  localStorage.setItem(KEY, JSON.stringify(next));
  localStorage.setItem(ONLY_TEMPLATE_KEY, "1");
  return next;
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StudioState>(initialState);
  const [ready, setReady] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  /** The exact state object last written to storage (drives the "unsaved" dot). */
  const [savedState, setSavedState] = useState<StudioState | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [mediaUrls, setMediaUrls] = useState<MediaUrls>({});
  const past = useRef<Record<string, Design[]>>({});
  const future = useRef<Record<string, Design[]>>({});
  const [histTick, setHistTick] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const cloudSyncReady = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      let s: StudioState;
      try {
        const raw = localStorage.getItem(KEY);
        s = raw ? mergeSaved(JSON.parse(raw)) : await migrateLegacy(initialState());
        s = upgradeToSingleFixedTemplate(upgradeFrontImages(repairTaste(upgradeTaste4(upgradeBackSrc(upgradeDateSize(upgradeMissing(upgradeInformation(upgradeLevelMarks(upgradeFixed(upgradeBatch(upgradeTaste(upgradeNameTypography(upgradeSheet(upgradeV4(upgradeV3(s))))))))))))))));
        s = upgradeAfricanGoldInformation(s);
        s = upgradeOriginTypography(s);
        s = upgradeProductBacks(s);
        s = upgradeOnlyTemplate(s);
      } catch {
        s = initialState();
      }
      let list: { item: MediaItem; url: string }[] = [];
      try {
        list = await listMedia();
      } catch {
        toast.error("Görsel kütüphanesi açılamadı (tarayıcı depolaması kapalı olabilir).");
      }
      if (!alive) return;
      setMedia(list.map((m) => m.item));
      setMediaUrls(Object.fromEntries(list.map((m) => [m.item.id, m.url])));
      setState(s);
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);


  // Parent bridge: hydrate from the shared Trendyol workspace, then keep state and media in sync.
  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window) return;
    const receive = async (event: MessageEvent) => {
      if (event.origin !== PARENT_ORIGIN || event.source !== window.parent) return;
      const message = event.data;
      if (!message || message.channel !== BRIDGE_CHANNEL) return;
      if (message.type === "PRODUCT_CONTEXT_UPDATED") {
        const updated = applyTrendyolContext(stateRef.current, message.payload || {});
        setState(updated);
        localStorage.setItem(KEY, JSON.stringify(updated));
        sendToTrendyol("STUDIO_STATE_UPDATED", { state: updated });
        return;
      }
      if (message.type !== "SYNC_INIT") return;
      try {
        const payload = message.payload || {};
        const remote = payload.cloudState?.state;
        if (remote && typeof remote === "object") {
          const migrated = mergeSaved(remote);
          const merged = mergeStudioStates(stateRef.current, migrated);
          const contextual = applyTrendyolContext(merged, payload);
          setState(contextual);
          localStorage.setItem(KEY, JSON.stringify(contextual));
        } else {
          const contextual = applyTrendyolContext(stateRef.current, payload);
          setState(contextual);
          localStorage.setItem(KEY, JSON.stringify(contextual));
        }
        if (Array.isArray(payload.media) && payload.media.length) await importRemoteMedia(payload.media);
        const list = await listMedia();
        setMedia(list.map((m) => m.item));
        setMediaUrls(Object.fromEntries(list.map((m) => [m.item.id, m.url])));
        cloudSyncReady.current = true;
        sendToTrendyol("SYNC_ACK", { hasCloudState: !!remote, mediaCount: list.length, schemaVersion: 1 });
        sendToTrendyol("STUDIO_STATE_UPDATED", { state: stateRef.current });
        const remoteIds = new Set((payload.media || []).map((item: any) => item.id));
        const localFiles = await exportMediaFiles();
        for (const file of localFiles) {
          if (!remoteIds.has(file.item.id)) sendToTrendyol("MEDIA_FILE_UPSERT", file);
        }
      } catch (error) {
        sendToTrendyol("SYNC_ERROR", { message: error instanceof Error ? error.message : "Senkronizasyon tamamlanamadı." });
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  useEffect(() => {
    if (ready && typeof window !== "undefined" && window.parent !== window) {
      sendToTrendyol("STUDIO_READY", { schemaVersion: 1 });
    }
  }, [ready]);

  // Autosave (debounced).
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      try {
        const persistedState = { ...state, updatedAt: Date.now() };
        stateRef.current = persistedState;
        localStorage.setItem(KEY, JSON.stringify(persistedState));
        setSavedAt(persistedState.updatedAt);
        setSavedState(persistedState);
        if (cloudSyncReady.current) {
          sendToTrendyol("STUDIO_STATE_UPDATED", { state: persistedState });
          Object.values(state.products).forEach((product) => {
            if (product.trendyol?.groupId) {
              sendToTrendyol("PRODUCT_META_UPDATED", {
                groupId: product.trendyol.groupId,
                roastDate: product.roast || "",
                lot: product.lot || "",
                certificate: product.cert || "",
              });
            }
          });
        }
      } catch {
        toast.error("Otomatik kayıt başarısız: tarayıcı depolama alanı dolu.");
      }
    }, 400);
    return () => clearTimeout(t);
  }, [state, ready]);

  const getDesignFrom = (s: StudioState, t: EditTarget) => (t.kind === "product" ? s.products[t.id]?.design : s.templates.find((x) => x.id === t.id)?.design);

  const writeDesign = useCallback((t: EditTarget, d: Design) => {
    setState((s) => {
      if (t.kind === "product") {
        const p = s.products[t.id];
        return p ? { ...s, products: { ...s.products, [t.id]: { ...p, design: d, updatedAt: Date.now() } } } : s;
      }
      return { ...s, templates: s.templates.map((x) => (x.id === t.id ? { ...x, design: d, updatedAt: Date.now() } : x)) };
    });
  }, []);

  const pushHistory = useCallback((t: EditTarget) => {
    const cur = getDesignFrom(stateRef.current, t);
    if (!cur) return;
    const k = tkey(t);
    past.current[k] = [...(past.current[k] ?? []), cur].slice(-HISTORY_LIMIT);
    future.current[k] = [];
    setHistTick((n) => n + 1);
  }, []);

  const setDesign = useCallback<Ctx["setDesign"]>(
    (t, d, opts) => {
      if (opts?.history !== false) pushHistory(t);
      writeDesign(t, d);
    },
    [pushHistory, writeDesign],
  );

  const undo = useCallback(() => {
    const t = stateRef.current.target;
    const k = tkey(t);
    const stack = past.current[k] ?? [];
    const prev = stack[stack.length - 1];
    const cur = getDesignFrom(stateRef.current, t);
    if (!prev || !cur) return;
    past.current[k] = stack.slice(0, -1);
    future.current[k] = [...(future.current[k] ?? []), cur];
    writeDesign(t, prev);
    setHistTick((n) => n + 1);
  }, [writeDesign]);

  const redo = useCallback(() => {
    const t = stateRef.current.target;
    const k = tkey(t);
    const stack = future.current[k] ?? [];
    const nxt = stack[stack.length - 1];
    const cur = getDesignFrom(stateRef.current, t);
    if (!nxt || !cur) return;
    future.current[k] = stack.slice(0, -1);
    past.current[k] = [...(past.current[k] ?? []), cur];
    writeDesign(t, nxt);
    setHistTick((n) => n + 1);
  }, [writeDesign]);

  const addFiles = useCallback(async (files: FileList | File[]) => {
    const arr = Array.from(files);
    const added: MediaItem[] = [];
    const rejected: string[] = [];
    for (const f of arr) {
      if (!isAccepted(f)) {
        rejected.push(f.name);
        continue;
      }
      try {
        const { item, url } = await addMediaFile(f, f.name);
        added.push(item);
        setMedia((m) => [item, ...m]);
        if (cloudSyncReady.current) sendToTrendyol("MEDIA_FILE_UPSERT", { item, blob: f });
        setMediaUrls((u) => ({ ...u, [item.id]: url }));
      } catch (e) {
        rejected.push(f.name);
        console.warn(e);
      }
    }
    if (added.length) toast.success(`${added.length} görsel kütüphaneye eklendi.`);
    if (rejected.length) toast.error(`Eklenemedi (yalnızca PNG, JPG, WEBP, SVG): ${rejected.join(", ")}`);
    return added;
  }, []);

  const removeMedia = useCallback(async (id: string) => {
    await deleteMedia(id);
    setMedia((m) => m.filter((x) => x.id !== id));
    if (cloudSyncReady.current) sendToTrendyol("MEDIA_FILE_DELETE", { id });
    setMediaUrls((u) => {
      const n = { ...u };
      delete n[id];
      return n;
    });
  }, []);

  const renameMediaItem = useCallback(async (id: string, name: string) => {
    await renameMedia(id, name);
    setMedia((m) => m.map((x) => (x.id === id ? { ...x, name } : x)));
    if (cloudSyncReady.current) sendToTrendyol("MEDIA_META_UPDATE", { id, name });
  }, []);

  const saveNow = useCallback(() => {
    try {
      const cur = stateRef.current;
      localStorage.setItem(KEY, JSON.stringify(cur));
      setSavedAt(Date.now());
      setSavedState(cur);
      toast.success("Değişiklikler kaydedildi.");
    } catch {
      toast.error("Kayıt başarısız: tarayıcı depolama alanı dolu.");
    }
  }, []);
  const dirty = ready && savedState !== state;

  const value = useMemo<Ctx>(() => {
    const k = tkey(state.target);
    void histTick;
    return {
      ready,
      state,
      savedAt,
      dirty,
      saveNow,
      media,
      mediaUrls,
      addFiles,
      removeMedia,
      renameMediaItem,
      updateProduct: (slug, patch) =>
        setState((s) => {
          const p = s.products[slug];
          return p ? { ...s, products: { ...s.products, [slug]: applyProductPatch(p, patch) } } : s;
        }),
      updatePrint: (patch) => setState((s) => ({ ...s, print: { ...s.print, ...patch } })),
      setTarget: (t) => setState((s) => ({ ...s, target: t })),
      getDesign: (t) => getDesignFrom(state, t),
      setDesign,
      beginChange: pushHistory,
      undo,
      redo,
      canUndo: (past.current[k]?.length ?? 0) > 0,
      canRedo: (future.current[k]?.length ?? 0) > 0,
      saveAsTemplate: (name, design) => {
        const t: Template = { id: `tpl-${uid()}`, name, builtIn: false, design: cloneDesign(design), updatedAt: Date.now() };
        setState((s) => ({ ...s, templates: [...s.templates, t] }));
        return t;
      },
      duplicateTemplate: (id) =>
        setState((s) => {
          const src = s.templates.find((t) => t.id === id);
          if (!src) return s;
          const copy: Template = { id: `tpl-${uid()}`, name: `${src.name} (kopya)`, builtIn: false, design: cloneDesign(src.design), updatedAt: Date.now() };
          return { ...s, templates: [...s.templates, copy] };
        }),
      renameTemplate: (id, name) => setState((s) => ({ ...s, templates: s.templates.map((t) => (t.id === id ? { ...t, name } : t)) })),
      deleteTemplate: (id) =>
        setState((s) => ({
          ...s,
          templates: s.templates.filter((t) => t.id !== id || t.builtIn),
          target: s.target.kind === "template" && s.target.id === id ? { kind: "product", id: s.print.main } : s.target,
        })),
      applyTemplate: (templateId, slugs) => {
        slugs.forEach((slug) => pushHistory({ kind: "product", id: slug }));
        setState((s) => {
          const t = s.templates.find((x) => x.id === templateId);
          if (!t) return s;
          const products = { ...s.products };
          for (const slug of slugs) {
            const p = products[slug];
            if (p) products[slug] = { ...p, templateId, design: cloneDesign(t.design), updatedAt: Date.now() };
          }
          return { ...s, products };
        });
      },
    };
  }, [state, ready, savedAt, dirty, saveNow, media, mediaUrls, addFiles, removeMedia, renameMediaItem, setDesign, pushHistory, undo, redo, histTick]);

  return <StudioCtx.Provider value={value}>{children}</StudioCtx.Provider>;
}

export function useStudio() {
  const c = useContext(StudioCtx);
  if (!c) throw new Error("useStudio must be used inside StudioProvider");
  return c;
}

export function useProducts(): ProductState[] {
  const { state } = useStudio();
  return state.order.map((k) => state.products[k]).filter((p): p is ProductState => !!p);
}

/** Re-render when any image finishes loading or fonts become ready. */
export function useImageTick() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const bump = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setN((x) => x + 1));
    };
    let off = () => {};
    void import("./lib/images").then((m) => {
      off = m.onImagesChanged(bump);
    });
    void import("./lib/render").then((m) => m.ensureFonts().then(bump));
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);
  return n;
}
