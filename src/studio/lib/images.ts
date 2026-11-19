import type { Design, ImageLayer, ProductState } from "../types";
import { flagUrl, iconUrl } from "./graphics";
import { levelImage } from "./levels";

// Shared image cache used by preview, editor and exports.
type Entry = { img?: HTMLImageElement; error?: boolean; promise: Promise<HTMLImageElement | null> };
const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
export const onImagesChanged = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const emit = () => listeners.forEach((cb) => cb());

export function loadImage(url: string): Promise<HTMLImageElement | null> {
  const hit = cache.get(url);
  if (hit) return hit.promise;
  const entry: Entry = {
    promise: new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        entry.img = img;
        emit();
        resolve(img);
      };
      img.onerror = () => {
        entry.error = true;
        emit();
        resolve(null);
      };
      img.src = url;
    }),
  };
  cache.set(url, entry);
  return entry.promise;
}

export function imageState(url: string): "ready" | "loading" | "error" | "none" {
  if (!url) return "none";
  const e = cache.get(url);
  if (!e) {
    void loadImage(url);
    return "loading";
  }
  return e.img ? "ready" : e.error ? "error" : "loading";
}
export const getImage = (url: string) => (url ? cache.get(url)?.img : undefined);

export type MediaUrls = Record<string, string>;

/** Turns a layer src into a loadable URL ("" when it cannot be resolved = missing). */
export function resolveSrc(layer: Pick<ImageLayer, "src" | "tint">, product: ProductState | undefined, media: MediaUrls): string {
  const src = layer.src;
  if (src.startsWith("level:")) return levelImage(src.slice(6), product);
  if (src.startsWith("media:")) return media[src.slice(6)] ?? "";
  if (src === "product:front") {
    if (!product) return "";
    if (product.frontOverride) return resolveSrc({ src: product.frontOverride }, product, media);
    return product.info.front;
  }
  if (src === "flag:auto") return product?.info.flag ? flagUrl(product.info.flag) : "";
  if (src.startsWith("flag:")) return flagUrl(src.slice(5));
  if (src.startsWith("icon:")) return iconUrl(src.slice(5), layer.tint ?? "#9a7322");
  return src;
}

/** Image layers whose source is missing or failed to load. */
export function missingImages(design: Design, product: ProductState | undefined, media: MediaUrls) {
  return design.layers.filter((l): l is ImageLayer => {
    if (l.type !== "image" || !l.visible) return false;
    // A product without a flag simply shows no flag; that is not an error.
    if (l.src === "flag:auto" && !product?.info.flag) return false;
    const url = resolveSrc(l, product, media);
    const s = imageState(url);
    return s === "none" || s === "error";
  });
}

export async function preloadDesign(design: Design, product: ProductState | undefined, media: MediaUrls) {
  await Promise.all(
    design.layers.filter((l): l is ImageLayer => l.type === "image" && l.visible).map((l) => {
      const url = resolveSrc(l, product, media);
      return url ? loadImage(url) : null;
    }),
  );
}
