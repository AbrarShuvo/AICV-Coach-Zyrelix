import { sanitizeCv } from "./storage";
import type { CvData } from "./types";

export const BACKUP_APP = "ai-cv-coach";
export const BACKUP_VERSION = 1;
/** Anything bigger than this is not a CV backup. */
export const MAX_IMPORT_BYTES = 1_000_000;

export type ImportResult = { ok: true; cv: CvData } | { ok: false; error: string };

/** The CV as a small JSON file. The privacy ledger is deliberately not included. */
export const exportCvJson = (cv: CvData, now: Date = new Date()): string =>
  JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), cv }, null, 2);

export const backupFileName = (cv: CvData, now: Date = new Date()): string => {
  const name = cv.profile.fullName
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return `${name || "cv"}-backup-${now.toISOString().slice(0, 10)}.json`;
};

const looksLikeCv = (o: object): boolean => ["profile", "experience", "education", "projects", "summary", "skills"].some((k) => k in o);

/** Reads a backup file's text. Accepts our wrapper or a bare CV object; everything is sanitised. */
export const parseCvJson = (text: string): ImportResult => {
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: "That file is too large to be a CV backup." };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, error: "That file does not look like a CV backup." };
  const obj = data as Record<string, unknown>;
  if (obj.app !== undefined && obj.app !== BACKUP_APP) return { ok: false, error: "That file was not made by AI CV Coach." };
  if (typeof obj.version === "number" && obj.version > BACKUP_VERSION) return { ok: false, error: "That backup is from a newer version of the app." };
  const candidate = obj.cv ?? obj;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate) || !looksLikeCv(candidate)) {
    return { ok: false, error: "That file does not look like a CV backup." };
  }
  return { ok: true, cv: sanitizeCv(candidate) };
};
