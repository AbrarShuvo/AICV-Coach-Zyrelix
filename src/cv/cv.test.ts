import { describe, expect, it } from "vitest";
import { sampleCv } from "./sample";
import { cvToPlainText } from "./text";
import { buildCvPdf, pdfFileName } from "./pdf";
import { loadCv, saveCv } from "./storage";
import { emptyCv } from "./types";

const memoryStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("cvToPlainText", () => {
  it("lists sections in reading order with plain headings", () => {
    const t = cvToPlainText(sampleCv());
    expect(t.indexOf("EXPERIENCE")).toBeLessThan(t.indexOf("EDUCATION"));
    expect(t.indexOf("EDUCATION")).toBeLessThan(t.indexOf("PROJECTS"));
    expect(t.indexOf("PROJECTS")).toBeLessThan(t.indexOf("SKILLS"));
    expect(t).toContain("Jordan Rivera");
    expect(t).toContain("- helped with customer questions on the helpdesk");
  });

  it("returns an empty string for an empty CV", () => {
    expect(cvToPlainText(emptyCv())).toBe("");
  });
});

describe("buildCvPdf", () => {
  it("produces a real text PDF containing the CV text, not an image", () => {
    const raw = buildCvPdf(sampleCv()).output();
    expect(raw.startsWith("%PDF")).toBe(true);
    expect(raw).toContain("Jordan Rivera");
    expect(raw).toContain("Sales Support Assistant");
    expect(raw).not.toContain("/Subtype /Image");
  });

  it("adds pages instead of overflowing", () => {
    const cv = sampleCv();
    cv.experience = Array.from({ length: 12 }, (_, i) => ({
      ...cv.experience[0]!,
      id: `x${i}`,
      bullets: Array.from({ length: 6 }, () => "Produced weekly sales reports for the regional sales team"),
    }));
    expect(buildCvPdf(cv).getNumberOfPages()).toBeGreaterThan(1);
  });

  it("builds a safe file name", () => {
    expect(pdfFileName(sampleCv())).toBe("Jordan-Rivera-CV.pdf");
    expect(pdfFileName(emptyCv())).toBe("CV-CV.pdf");
  });
});

describe("storage", () => {
  it("round-trips a CV", () => {
    const store = memoryStore();
    expect(saveCv(sampleCv(), store)).toBe(true);
    expect(loadCv(store)?.profile.fullName).toBe("Jordan Rivera");
  });

  it("survives corrupt data", () => {
    const store = memoryStore();
    store.setItem("ai-cv-coach.cv.v1", "{not json");
    expect(loadCv(store)).toBeUndefined();
  });

  it("fills missing fields from older saves", () => {
    const store = memoryStore();
    store.setItem("ai-cv-coach.cv.v1", JSON.stringify({ summary: "Hello" }));
    const cv = loadCv(store);
    expect(cv?.summary).toBe("Hello");
    expect(cv?.experience).toEqual([]);
  });
});
