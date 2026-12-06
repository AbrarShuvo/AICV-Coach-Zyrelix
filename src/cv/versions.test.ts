import { describe, expect, it } from "vitest";
import {
  createVersion,
  deleteVersion,
  duplicateVersion,
  ensureVersionsSeeded,
  exportVersionsJson,
  getActiveVersionId,
  importVersionsJson,
  listVersions,
  loadVersion,
  renameVersion,
  saveVersion,
  setActiveVersionId,
  VERSIONS_KEY,
} from "./versions";
import { emptyCv } from "./types";
import { sampleCv } from "./sample";
import type { CvData } from "./types";

/** In-memory stand-in for localStorage (vitest runs in node here). */
const memStore = (): Pick<Storage, "getItem" | "setItem" | "removeItem"> => {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
};

const cvNamed = (name: string): CvData => ({ ...emptyCv(), profile: { ...emptyCv().profile, fullName: name } });

describe("versions", () => {
  it("seeds a General version from the existing single CV without deleting it", () => {
    const store = memStore();
    // The old single-CV key, as storage.ts writes it.
    store.setItem("ai-cv-coach.cv.v1", JSON.stringify(sampleCv()));
    const seeded = ensureVersionsSeeded(undefined, store);
    expect(seeded).toHaveLength(1);
    expect(seeded[0]?.name).toBe("General");
    const loaded = loadVersion(seeded[0]?.id ?? "", store);
    expect(loaded?.profile.fullName).toBe(sampleCv().profile.fullName);
    // Non-destructive: the old key is still there.
    expect(store.getItem("ai-cv-coach.cv.v1")).not.toBeNull();
    expect(getActiveVersionId(store)).toBe(seeded[0]?.id);
  });

  it("seeds an empty General version when there is no CV at all", () => {
    const store = memStore();
    const seeded = ensureVersionsSeeded(undefined, store);
    expect(seeded).toHaveLength(1);
    expect(loadVersion(seeded[0]?.id ?? "", store)?.profile.fullName).toBe("");
    // Second call does not re-seed.
    expect(ensureVersionsSeeded(undefined, store)).toHaveLength(1);
  });

  it("creates, lists newest-first, renames, duplicates and deletes", () => {
    const store = memStore();
    ensureVersionsSeeded(cvNamed("Base"), store);
    const created = createVersion("Data Analyst – Acme", cvNamed("Acme"), store);
    expect(created?.name).toBe("Data Analyst – Acme");
    expect(listVersions(store)).toHaveLength(2);

    expect(renameVersion(created?.id ?? "", "Data Analyst – Globex", store)).toBe(true);
    expect(listVersions(store).find((v) => v.id === created?.id)?.name).toBe("Data Analyst – Globex");
    expect(renameVersion("nope", "X", store)).toBe(false);

    const dup = duplicateVersion(created?.id ?? "", "Data Analyst – Copy", store);
    expect(dup).not.toBeNull();
    expect(dup?.id).not.toBe(created?.id);
    expect(loadVersion(dup?.id ?? "", store)?.profile.fullName).toBe("Acme");
    expect(listVersions(store)).toHaveLength(3);

    expect(deleteVersion(dup?.id ?? "", store)).toBe(true);
    expect(deleteVersion(dup?.id ?? "", store)).toBe(false);
    expect(listVersions(store)).toHaveLength(2);
  });

  it("saves and loads a version's CV", () => {
    const store = memStore();
    const [general] = ensureVersionsSeeded(undefined, store);
    const updated = cvNamed("Edited");
    expect(saveVersion(general?.id ?? "", updated, store)).toBe(true);
    expect(loadVersion(general?.id ?? "", store)?.profile.fullName).toBe("Edited");
    expect(saveVersion("nope", updated, store)).toBe(false);
    expect(loadVersion("nope", store)).toBeNull();
  });

  it("tracks the active version and moves it when the active one is deleted", () => {
    const store = memStore();
    const [general] = ensureVersionsSeeded(undefined, store);
    const other = createVersion("Second", emptyCv(), store);
    setActiveVersionId(other?.id ?? null, store);
    expect(getActiveVersionId(store)).toBe(other?.id);
    // Unknown ids are ignored, not stored.
    setActiveVersionId("nope", store);
    expect(getActiveVersionId(store)).toBe(other?.id);
    deleteVersion(other?.id ?? "", store);
    expect(getActiveVersionId(store)).toBe(general?.id);
  });

  it("falls back to Untitled for a blank name", () => {
    const store = memStore();
    expect(createVersion("   ", emptyCv(), store)?.name).toBe("Untitled");
  });

  it("caps at 20 versions", () => {
    const store = memStore();
    ensureVersionsSeeded(undefined, store);
    for (let i = 0; i < 19; i++) expect(createVersion(`V${i}`, emptyCv(), store)).not.toBeNull();
    expect(createVersion("One too many", emptyCv(), store)).toBeNull();
    expect(listVersions(store)).toHaveLength(20);
  });

  it("ignores corrupt stored data instead of throwing", () => {
    const store = memStore();
    store.setItem(VERSIONS_KEY, "{not json");
    expect(listVersions(store)).toEqual([]);
    expect(ensureVersionsSeeded(undefined, store)).toHaveLength(1);
  });
});

describe("versions export/import", () => {
  it("round-trips all versions as one JSON file", () => {
    const store = memStore();
    ensureVersionsSeeded(cvNamed("Base"), store);
    createVersion("Data Analyst – Acme", cvNamed("Acme"), store);
    const json = exportVersionsJson(store);
    expect(JSON.parse(json).versions).toHaveLength(2);

    const other = memStore();
    const res = importVersionsJson(json, other);
    expect(res).toEqual({ ok: true, imported: 2, errors: [] });
    expect(listVersions(other).map((v) => v.name).sort()).toEqual(["Data Analyst – Acme", "General"]);
    const acme = listVersions(other).find((v) => v.name === "Data Analyst – Acme");
    expect(loadVersion(acme?.id ?? "", other)?.profile.fullName).toBe("Acme");
  });

  it("rejects malformed JSON and wrong shapes without touching storage", () => {
    const store = memStore();
    ensureVersionsSeeded(undefined, store);
    expect(importVersionsJson("{oops", store)).toEqual({ ok: false, imported: 0, errors: ["That file is not valid JSON."] });
    expect(importVersionsJson(JSON.stringify({ app: "other-app", versions: [] }), store).ok).toBe(false);
    expect(importVersionsJson(JSON.stringify({ versions: "nope" }), store).ok).toBe(false);
    expect(listVersions(store)).toHaveLength(1);
  });

  it("imports the good versions and reports the bad ones", () => {
    const store = memStore();
    const json = JSON.stringify({
      app: "ai-cv-coach",
      version: 1,
      versions: [
        { id: "good-1", name: "Good", updatedAt: 1, cv: sampleCv() },
        { id: "bad-1", name: "Bad", updatedAt: 1, cv: { nope: true } },
        { id: "bad-2", updatedAt: 1, cv: sampleCv() },
      ],
    });
    const res = importVersionsJson(json, store);
    expect(res.ok).toBe(true);
    expect(res.imported).toBe(1);
    expect(res.errors).toHaveLength(2);
    expect(listVersions(store)).toHaveLength(1);
  });

  it("rejects oversize files", () => {
    const store = memStore();
    const res = importVersionsJson(" ".repeat(1_000_001), store);
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toMatch(/too large/);
  });
});
