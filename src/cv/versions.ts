import { loadCv, sanitizeCv } from "./storage";
import { emptyCv, newId } from "./types";
import type { CvData } from "./types";

/**
 * Multiple named CV versions, stored only in localStorage. Nothing leaves the
 * browser. The old single-CV key is migrated non-destructively on first use
 * (copied into a "General" version; the old key is left in place).
 */

export const VERSIONS_KEY = "ai-cv-coach.versions.v1";
export const ACTIVE_VERSION_KEY = "ai-cv-coach.versions.active.v1";
export const VERSIONS_APP = "ai-cv-coach";
export const VERSIONS_FILE_VERSION = 1;
/** More than 20 versions is a mistake, not a workflow. */
export const MAX_VERSIONS = 20;
/** Anything bigger than this is not a versions file. */
export const MAX_VERSIONS_IMPORT_BYTES = 1_000_000;
const MAX_NAME = 80;

export type VersionMeta = { id: string; name: string; updatedAt: number };
export type VersionRecord = VersionMeta & { cv: CvData };

export type VersionsImportResult = { ok: boolean; imported: number; errors: string[] };

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const defaultStore = (): Store | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

const cleanName = (name: string): string => {
  const trimmed = name.trim().slice(0, MAX_NAME);
  return trimmed || "Untitled";
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);

const readRecords = (store: Store | undefined = defaultStore()): VersionRecord[] => {
  try {
    const raw = store?.getItem(VERSIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: VersionRecord[] = [];
    for (const entry of parsed) {
      if (!isRecord(entry) || typeof entry.id !== "string" || !entry.id || typeof entry.name !== "string") continue;
      if (!isRecord(entry.cv)) continue;
      out.push({
        id: entry.id.slice(0, 40),
        name: cleanName(entry.name),
        updatedAt: typeof entry.updatedAt === "number" ? entry.updatedAt : Date.now(),
        cv: sanitizeCv(entry.cv),
      });
    }
    return out;
  } catch {
    return [];
  }
};

const writeRecords = (records: VersionRecord[], store: Store | undefined = defaultStore()): boolean => {
  try {
    store?.setItem(VERSIONS_KEY, JSON.stringify(records));
    return Boolean(store);
  } catch {
    return false;
  }
};

const toMeta = (r: VersionRecord): VersionMeta => ({ id: r.id, name: r.name, updatedAt: r.updatedAt });

/** Newest first. */
export const listVersions = (store?: Store): VersionMeta[] =>
  readRecords(store)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(toMeta);

/**
 * Seeds the versions store on first use. If the user already has a CV under
 * the old single-CV key it becomes the "General" version (copied, never
 * deleted); otherwise "General" starts from the supplied CV or an empty one.
 */
export const ensureVersionsSeeded = (cv?: CvData, store?: Store): VersionMeta[] => {
  const existing = readRecords(store);
  if (existing.length > 0) return existing.map(toMeta);
  const migrated = loadCv(store) ?? cv ?? emptyCv();
  const record: VersionRecord = { id: newId(), name: "General", updatedAt: Date.now(), cv: sanitizeCv(migrated) };
  writeRecords([record], store);
  setActiveVersionId(record.id, store);
  return [toMeta(record)];
};

export const createVersion = (name: string, cv: CvData, store?: Store): VersionMeta | null => {
  const records = readRecords(store);
  if (records.length >= MAX_VERSIONS) return null;
  const record: VersionRecord = { id: newId(), name: cleanName(name), updatedAt: Date.now(), cv: sanitizeCv(cv) };
  records.push(record);
  if (!writeRecords(records, store)) return null;
  return toMeta(record);
};

export const duplicateVersion = (id: string, newName: string, store?: Store): VersionMeta | null => {
  const records = readRecords(store);
  if (records.length >= MAX_VERSIONS) return null;
  const src = records.find((r) => r.id === id);
  if (!src) return null;
  const copy: VersionRecord = { id: newId(), name: cleanName(newName), updatedAt: Date.now(), cv: sanitizeCv(src.cv) };
  records.push(copy);
  if (!writeRecords(records, store)) return null;
  return toMeta(copy);
};

export const renameVersion = (id: string, name: string, store?: Store): boolean => {
  const records = readRecords(store);
  const rec = records.find((r) => r.id === id);
  if (!rec) return false;
  rec.name = cleanName(name);
  rec.updatedAt = Date.now();
  return writeRecords(records, store);
};

export const deleteVersion = (id: string, store?: Store): boolean => {
  const records = readRecords(store);
  const next = records.filter((r) => r.id !== id);
  if (next.length === records.length) return false;
  // Read before writing: once the record is gone, getActiveVersionId no longer recognises it.
  const wasActive = getActiveVersionId(store) === id;
  if (!writeRecords(next, store)) return false;
  if (wasActive) setActiveVersionId(next[0]?.id ?? null, store);
  return true;
};

/** Returns a sanitised copy of the version's CV, or null when it does not exist. */
export const loadVersion = (id: string, store?: Store): CvData | null => {
  const rec = readRecords(store).find((r) => r.id === id);
  return rec ? sanitizeCv(rec.cv) : null;
};

/** Overwrites a version's CV and bumps its timestamp. Returns false when the version does not exist. */
export const saveVersion = (id: string, cv: CvData, store?: Store): boolean => {
  const records = readRecords(store);
  const rec = records.find((r) => r.id === id);
  if (!rec) return false;
  rec.cv = sanitizeCv(cv);
  rec.updatedAt = Date.now();
  return writeRecords(records, store);
};

export const getActiveVersionId = (store?: Store): string | null => {
  try {
    const id = (store ?? defaultStore())?.getItem(ACTIVE_VERSION_KEY);
    if (!id) return null;
    return readRecords(store).some((r) => r.id === id) ? id : null;
  } catch {
    return null;
  }
};

/** Sets the active version; unknown ids and null clear it. */
export const setActiveVersionId = (id: string | null, store?: Store): void => {
  const s = store ?? defaultStore();
  try {
    if (id === null || !readRecords(store).some((r) => r.id === id)) {
      if (id === null) s?.removeItem(ACTIVE_VERSION_KEY);
      return;
    }
    s?.setItem(ACTIVE_VERSION_KEY, id);
  } catch {
    // Storage blocked: versions still work in memory for this session.
  }
};

/** All versions as one JSON file. */
export const exportVersionsJson = (store?: Store): string =>
  JSON.stringify(
    {
      app: VERSIONS_APP,
      version: VERSIONS_FILE_VERSION,
      exportedAt: new Date().toISOString(),
      versions: readRecords(store),
    },
    null,
    2,
  );

const looksLikeCv = (o: object): boolean =>
  ["profile", "experience", "education", "projects", "summary", "skills"].some((k) => k in o);

/**
 * Imports a file produced by exportVersionsJson. Replaces the stored set
 * with the valid versions from the file; bad entries are skipped and listed
 * in `errors`. Malformed JSON, wrong shape, or an oversize file import
 * nothing and return ok: false.
 */
export const importVersionsJson = (json: string, store?: Store): VersionsImportResult => {
  if (json.length > MAX_VERSIONS_IMPORT_BYTES) {
    return { ok: false, imported: 0, errors: ["That file is too large to be a versions file."] };
  }
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, imported: 0, errors: ["That file is not valid JSON."] };
  }
  if (!isRecord(data)) return { ok: false, imported: 0, errors: ["That file does not look like a versions file."] };
  if (data.app !== undefined && data.app !== VERSIONS_APP) {
    return { ok: false, imported: 0, errors: ["That file was not made by AI CV Coach."] };
  }
  if (typeof data.version === "number" && data.version > VERSIONS_FILE_VERSION) {
    return { ok: false, imported: 0, errors: ["That file is from a newer version of the app."] };
  }
  const list = data.versions;
  if (!Array.isArray(list)) return { ok: false, imported: 0, errors: ["That file has no versions in it."] };

  const imported: VersionRecord[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  list.slice(0, MAX_VERSIONS).forEach((entry, i) => {
    if (!isRecord(entry) || typeof entry.id !== "string" || !entry.id || typeof entry.name !== "string") {
      errors.push(`Version ${i + 1}: missing id or name.`);
      return;
    }
    if (seen.has(entry.id)) {
      errors.push(`Version ${i + 1}: duplicate id, skipped.`);
      return;
    }
    if (!isRecord(entry.cv) || !looksLikeCv(entry.cv)) {
      errors.push(`Version ${i + 1} ("${entry.name}"): no CV data, skipped.`);
      return;
    }
    seen.add(entry.id);
    imported.push({
      id: entry.id.slice(0, 40),
      name: cleanName(entry.name),
      updatedAt: typeof entry.updatedAt === "number" ? entry.updatedAt : Date.now(),
      cv: sanitizeCv(entry.cv),
    });
  });
  if (imported.length === 0) return { ok: false, imported: 0, errors: errors.length ? errors : ["That file has no usable versions."] };
  // Read before writing: once the set is replaced, the old active id may no longer resolve.
  const prevActive = getActiveVersionId(store);
  if (!writeRecords(imported, store)) {
    return { ok: false, imported: 0, errors: ["Could not save the imported versions (storage is full or blocked)."] };
  }
  if (prevActive === null || !imported.some((r) => r.id === prevActive)) setActiveVersionId(imported[0]?.id ?? null, store);
  return { ok: true, imported: imported.length, errors };
};
