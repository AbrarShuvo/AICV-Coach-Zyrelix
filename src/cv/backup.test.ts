import { describe, expect, it } from "vitest";
import { backupFileName, exportCvJson, MAX_IMPORT_BYTES, parseCvJson } from "./backup";
import { sanitizeCv } from "./storage";
import { wipeLocalData } from "./privacy";
import { sampleCv } from "./sample";
import { emptyCv } from "./types";

describe("backup", () => {
  it("round-trips the sample CV", () => {
    const cv = sampleCv();
    const r = parseCvJson(exportCvJson(cv));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.cv).toEqual(cv);
  });

  it("accepts a bare CV object too", () => {
    const r = parseCvJson(JSON.stringify({ summary: "Hello", skills: ["SQL"] }));
    expect(r.ok && r.cv.summary).toBe("Hello");
  });

  it.each([
    ["not json", "{oops"],
    ["an array", "[1,2]"],
    ["a number", "5"],
    ["unrelated object", JSON.stringify({ hello: "world" })],
    ["another app", JSON.stringify({ app: "other", cv: {} })],
    ["a newer version", JSON.stringify({ app: "ai-cv-coach", version: 99, cv: { summary: "x" } })],
  ])("rejects %s with a friendly error", (_n, text) => {
    const r = parseCvJson(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.length).toBeGreaterThan(10);
  });

  it("rejects oversized files", () => {
    expect(parseCvJson("x".repeat(MAX_IMPORT_BYTES + 1)).ok).toBe(false);
  });

  it("does not include the ledger and names the file sensibly", () => {
    const cv = sampleCv();
    expect(exportCvJson(cv)).not.toMatch(/ledger|sentToCloud/);
    expect(backupFileName(cv, new Date("2026-11-20T10:00:00Z"))).toBe("Jordan-Rivera-backup-2026-11-20.json");
    expect(backupFileName(emptyCv(), new Date("2026-11-20T10:00:00Z"))).toBe("cv-backup-2026-11-20.json");
  });
});

describe("sanitizeCv", () => {
  it("drops unknown keys and fixes wrong types", () => {
    const cv = sanitizeCv({
      profile: { fullName: 5, email: "a@b.co", links: ["x", 3] },
      summary: { evil: true },
      experience: [{ role: "R", bullets: ["ok", 7, null], extra: "no" }, "not an object", null],
      skills: ["SQL", 9],
    });
    expect(cv.profile.fullName).toBe("");
    expect(cv.profile.links).toEqual(["x"]);
    expect(cv.summary).toBe("");
    expect(cv.experience).toHaveLength(1);
    expect(cv.experience[0]?.bullets).toEqual(["ok"]);
    expect(cv.experience[0]).not.toHaveProperty("extra");
    expect(cv.skills).toEqual(["SQL"]);
  });

  it("caps sizes and never throws on junk", () => {
    const big = sanitizeCv({ summary: "a".repeat(50000), experience: Array.from({ length: 80 }, () => ({ role: "r" })) });
    expect(big.summary).toHaveLength(20000);
    expect(big.experience).toHaveLength(50);
    expect(sanitizeCv(null)).toEqual(emptyCv());
    expect(sanitizeCv("text")).toEqual(emptyCv());
  });
});

describe("wipeLocalData", () => {
  it("removes only this app's keys", () => {
    const data = new Map([
      ["ai-cv-coach.cv.v1", "1"],
      ["ai-cv-coach.ledger.v1", "2"],
      ["ai-cv-coach.pref.intro", "x"],
      ["other", "keep"],
    ]);
    const store = {
      get length() {
        return data.size;
      },
      key: (i: number) => [...data.keys()][i] ?? null,
      removeItem: (k: string) => {
        data.delete(k);
      },
    };
    expect(wipeLocalData(store)).toBe(3);
    expect([...data.keys()]).toEqual(["other"]);
    expect(wipeLocalData(undefined)).toBe(0);
  });
});
