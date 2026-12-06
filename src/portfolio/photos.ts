/**
 * Browser-only photo store. Profile photos and project images live in
 * IndexedDB as Blobs and are NEVER part of PortfolioData (which only holds
 * storage keys) and are NEVER sent to the AI or the server.
 *
 * The store is split in two so the logic is testable in Node: `KvStore` is
 * the tiny key/value interface, `createIndexedDbStore` is the real browser
 * implementation, and tests pass an in-memory store.
 */

export type KvStore = {
  put: (key: string, value: Blob) => Promise<void>;
  get: (key: string) => Promise<Blob | undefined>;
  delete: (key: string) => Promise<void>;
  keys: () => Promise<string[]>;
};

const DB_NAME = "ai-cv-coach-portfolio";
const STORE_NAME = "photos";

export const createIndexedDbStore = (): KvStore => {
  const open = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(STORE_NAME)) req.result.createObjectStore(STORE_NAME);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
      } catch (e) {
        reject(e instanceof Error ? e : new Error("IndexedDB unavailable"));
      }
    });
  const run = async <T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const req = fn(tx.objectStore(STORE_NAME));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
        tx.oncomplete = () => db.close();
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
      });
    } catch (e) {
      try {
        db.close();
      } catch {
        // Best effort.
      }
      throw e;
    }
  };
  return {
    put: (key, value) => run("readwrite", (s) => s.put(value, key)).then(() => undefined),
    get: (key) => run("readonly", (s) => s.get(key)).then((v) => (v instanceof Blob ? v : undefined)),
    delete: (key) => run("readwrite", (s) => s.delete(key)).then(() => undefined),
    keys: () => run("readonly", (s) => s.getAllKeys()).then((ks) => ks.map((k) => String(k))),
  };
};

export const createMemoryStore = (): KvStore => {
  const map = new Map<string, Blob>();
  return {
    put: async (key, value) => {
      map.set(key, value);
    },
    get: async (key) => map.get(key),
    delete: async (key) => {
      map.delete(key);
    },
    keys: async () => [...map.keys()],
  };
};

export type PhotoKind = "profile" | "cover" | "screenshot";

export const photoKeyFor = (kind: PhotoKind, id: string): string => `photo:${kind}:${id}`;

/** Max side for a stored image, in pixels. Photos are WebP-compressed. */
export const MAX_PHOTO_SIDE = 1600;

export type PhotoStore = {
  save: (key: string, blob: Blob) => Promise<void>;
  load: (key: string) => Promise<Blob | undefined>;
  remove: (key: string) => Promise<void>;
  /** Object URL for previewing a stored photo. The caller must revoke it. */
  urlFor: (key: string) => Promise<string | undefined>;
  keys: () => Promise<string[]>;
};

export const createPhotoStore = (kv: KvStore = createIndexedDbStore()): PhotoStore => ({
  save: (key, blob) => kv.put(key, blob),
  load: (key) => kv.get(key),
  remove: (key) => kv.delete(key),
  urlFor: async (key) => {
    const blob = await kv.get(key);
    return blob ? URL.createObjectURL(blob) : undefined;
  },
  keys: () => kv.keys(),
});

const readAsDataUrl = (file: Blob): Promise<string | null> =>
  new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    } catch {
      resolve(null);
    }
  });

const loadImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/**
 * Turns an uploaded image into a WebP Blob, downscaled to at most 1600px on
 * the longest side. `crop` optionally takes a square crop (fractions of the
 * image: x, y, size) for the profile-photo circle/square crop tool. Returns
 * null for non-image files or unreadable files. Never throws.
 */
export const fileToPhotoBlob = async (
  file: File,
  crop?: { x: number; y: number; size: number },
): Promise<Blob | null> => {
  try {
    if (!file || typeof file.type !== "string" || !file.type.startsWith("image/")) return null;
    const raw = await readAsDataUrl(file);
    if (!raw) return null;
    const img = await loadImage(raw);
    if (!img || !img.naturalWidth) return null;
    const sx = crop ? Math.max(0, crop.x * img.naturalWidth) : 0;
    const sy = crop ? Math.max(0, crop.y * img.naturalHeight) : 0;
    const sw = crop ? Math.min(img.naturalWidth - sx, crop.size * img.naturalWidth) : img.naturalWidth;
    const sh = crop ? Math.min(img.naturalHeight - sy, crop.size * img.naturalHeight) : img.naturalHeight;
    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    return blob;
  } catch {
    return null;
  }
};
