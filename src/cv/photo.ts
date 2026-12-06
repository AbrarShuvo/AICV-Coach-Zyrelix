/** Browser-only photo store. The photo is NEVER part of CvData and is NEVER sent anywhere. */

export const PHOTO_KEY = "ai-cv-coach.photo.v1";

/** Roughly 1.5 MB of base64 data. A headshot that big is already far larger than a CV needs. */
const MAX_LENGTH = 2_000_000;

const store = (): Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

/** The stored photo as a data URL, or null when none is stored. Never throws. */
export const loadPhoto = (): string | null => {
  try {
    const raw = store()?.getItem(PHOTO_KEY);
    return typeof raw === "string" && raw.startsWith("data:image/") ? raw : null;
  } catch {
    return null;
  }
};

/** Stores a photo data URL. Accepts only data:image/* under the size cap. Never throws. */
export const savePhoto = (dataUrl: string): boolean => {
  try {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/") || dataUrl.length > MAX_LENGTH) return false;
    const s = store();
    if (!s) return false;
    s.setItem(PHOTO_KEY, dataUrl);
    return true;
  } catch {
    return false;
  }
};

export const clearPhoto = (): void => {
  try {
    store()?.removeItem(PHOTO_KEY);
  } catch {
    // Clearing is best-effort; a stale photo is harmless.
  }
};

/** Largest side of a stored photo, in pixels. Keeps a phone photo far under the size cap. */
const MAX_SIDE = 512;

/** Reads a File as a data URL. Never throws; null when the file cannot be read. */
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

/**
 * Turns an uploaded image file into a storable photo data URL. Large images are
 * downscaled to 512px on the longest side (a CV headshot needs no more) so the
 * stored photo stays far under the size cap; when the browser cannot downscale,
 * the original data URL is used as-is and savePhoto's cap still applies.
 * Returns null for non-image files or unreadable files. Never throws.
 */
export const fileToPhotoDataUrl = async (file: File): Promise<string | null> => {
  try {
    if (!file || typeof file.type !== "string" || !file.type.startsWith("image/")) return null;
    const raw = await readAsDataUrl(file);
    if (!raw) return null;
    if (raw.length <= MAX_LENGTH) return raw;
    // Too big to store raw: try to downscale, otherwise let savePhoto refuse it.
    try {
      const img = new Image();
      const loaded = new Promise<boolean>((resolve) => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
      });
      img.src = raw;
      if (!(await loaded) || !img.naturalWidth) return raw;
      const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return raw;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.85);
    } catch {
      return raw;
    }
  } catch {
    return null;
  }
};
