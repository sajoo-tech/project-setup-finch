// All layer geometry is relative to the label: x/y/w/h are 0–1 fractions of label width/height.
// Size-like values (fontSize, border, radius, shadow) are fractions of label HEIGHT.

export type LayerRole = "roast" | "tett" | "lot" | "cert";

export interface LayerBase {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  role?: LayerRole;
}

export interface ImageLayer extends LayerBase {
  type: "image";
  /** URL, "media:<id>", "product:front", "icon:<name>", "flag:<country>" */
  src: string;
  /** colour for icon:* sources */
  tint?: string;
  fit: "cover" | "contain" | "fill";
  crop: { l: number; t: number; r: number; b: number };
  zoom: number;
  panX: number;
  panY: number;
  flipX: boolean;
  flipY: boolean;
  brightness: number;
  contrast: number;
  radius: number;
  borderWidth: number;
  borderColor: string;
  shadow: number;
  shadowColor: string;
}

export interface TextLayer extends LayerBase {
  type: "text";
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  align: "left" | "center" | "right";
  weight: "400" | "700";
  italic: boolean;
  lineHeight: number;
}

export type Layer = ImageLayer | TextLayer;

export interface Design {
  /** width / height of the label artwork */
  aspect: number;
  layers: Layer[];
}

export interface ProductInfo {
  slug: string;
  name: string;
  /** Alt başlık; empty = automatic "Kategori · Menşei". */
  subtitle: string;
  code: string;
  category: string;
  origin: string;
  region: string;
  altitude: string;
  variety: string;
  process: string;
  roastLevel: string;
  body: string;
  acidity: string;
  aroma: string;
  balance: string;
  finish: string;
  notes: string;
  /** Tat profili satırları (1–4); undefined = notes'tan otomatik. */
  taste1?: string;
  taste2?: string;
  taste3?: string;
  taste4?: string;
  weight: string;
  flag: string;
  /** default front label URL shipped with the app (may be empty) */
  front: string;
}

export interface ProductState {
  info: ProductInfo;
  /** Saved once per product; never re-randomized during rendering or export. */
  levels?: { body: number; acidity: number; roast: 3 | 4 };
  /** "media:<id>" overriding the default front image */
  frontOverride: string;
  roast: string;
  tett: string;
  tettManual: boolean;
  shelfLifeMonths: number | null;
  lot: string;
  cert: string;
  grinds: string[];
  templateId: string;
  design: Design;
  updatedAt: number;
  /** Optional Trendyol product linkage and stock summary. */
  trendyol?: { groupId: string; variantCount?: number; totalStock?: number; minPrice?: number | null; maxPrice?: number | null; variants?: Record<string, unknown>[] };
}

export interface Template {
  id: string;
  name: string;
  builtIn: boolean;
  design: Design;
  updatedAt: number;
}

export type LayoutKey = "4" | "8" | "custom";

export interface PrintSettings {
  layout: LayoutKey;
  customW: number;
  customH: number;
  customOrientation: "portrait" | "landscape";
  margin: number;
  gap: number;
  dpi: number;
  mode: "same" | "each" | "batch";
  /** Selected products in print order; one complete label per entry. */
  batch: string[];
  main: string;
  slots: string[];
  guides: boolean;
  cropMarks: boolean;
}

export interface MediaItem {
  id: string;
  name: string;
  type: string;
  size: number;
  width: number;
  height: number;
  createdAt: number;
}

export type EditTarget = { kind: "product"; id: string } | { kind: "template"; id: string };

export interface StudioState {
  version: 2;
  products: Record<string, ProductState>;
  order: string[];
  templates: Template[];
  print: PrintSettings;
  target: EditTarget;
  updatedAt?: number;
}
