import type { MediaItem } from "../types";
import { uid } from "./design";

// Uploaded images live in IndexedDB as Blobs (localStorage is far too small for photos).
const DB = "forcoffee-studio";
const STORE = "media";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

type Row = MediaItem & { blob: Blob };

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
export const ACCEPT_ATTR = ".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml";

function measure(blob: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth || 512, height: img.naturalHeight || 512 });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

export function isAccepted(file: File) {
  return ACCEPTED.includes(file.type) || /\.(png|jpe?g|webp|svg)$/i.test(file.name);
}

export async function addMediaFile(file: Blob, name: string): Promise<{ item: MediaItem; url: string }> {
  const { width, height } = await measure(file);
  if (!width) throw new Error(`${name} okunamadı (bozuk veya desteklenmeyen dosya).`);
  const item: MediaItem = { id: uid(), name, type: file.type || "image/png", size: file.size, width, height, createdAt: Date.now() };
  await tx("readwrite", (s) => s.put({ ...item, blob: file } satisfies Row));
  return { item, url: URL.createObjectURL(file) };
}

export async function listMedia(): Promise<{ item: MediaItem; url: string }[]> {
  const rows = (await tx<Row[]>("readonly", (s) => s.getAll() as IDBRequest<Row[]>)) ?? [];
  return rows
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(({ blob, ...item }) => ({ item, url: URL.createObjectURL(blob) }));
}

export async function deleteMedia(id: string) {
  await tx("readwrite", (s) => s.delete(id));
}

export async function renameMedia(id: string, name: string) {
  const row = await tx<Row | undefined>("readonly", (s) => s.get(id) as IDBRequest<Row | undefined>);
  if (row) await tx("readwrite", (s) => s.put({ ...row, name }));
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export type RemoteMediaItem = MediaItem & { url: string };

export async function exportMediaFiles(): Promise<{ item: MediaItem; blob: Blob }[]> {
  const rows = (await tx<Row[]>("readonly", (s) => s.getAll() as IDBRequest<Row[]>)) ?? [];
  return rows.map(({ blob, ...item }) => ({ item, blob }));
}

export async function importRemoteMedia(items: RemoteMediaItem[]): Promise<void> {
  for (const item of items) {
    if (!item?.id || !item.url) continue;
    const response = await fetch(item.url);
    if (!response.ok) throw new Error(`Görsel indirilemedi: ${item.name}`);
    const blob = await response.blob();
    const record: Row = {
      id: item.id, name: item.name, type: item.type || blob.type || "image/png",
      size: blob.size, width: item.width || 0, height: item.height || 0,
      createdAt: item.createdAt || Date.now(), blob,
    };
    await tx("readwrite", (s) => s.put(record));
  }
}
