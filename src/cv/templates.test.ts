import { describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";

/**
 * Vitest's node environment resolves the pdf.js worker `?url` import to a
 * root-absolute "/node_modules/..." path that Node cannot import, so pdf.js's
 * fake-worker setup fails. Point it at the real file; the extraction logic
 * in pdf-text.ts is unchanged.
 */
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
  default: fileURLToPath(new URL("../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)),
}));

/** Node test env has no localStorage; the photo store is browser-only. */
const photoStore = new Map<string, string>();

/**
 * This VM's Node build lacks Uint8Array.prototype.toHex (ES2024), which
 * pdf.js calls. Browsers have it natively, so this is a test-only polyfill.
 */
const uint8Proto = Uint8Array.prototype as Uint8Array & { toHex?: () => string };
if (typeof uint8Proto.toHex !== "function") {
  Object.defineProperty(Uint8Array.prototype, "toHex", {
    value(this: Uint8Array): string {
      let out = "";
      for (const b of this) out += b.toString(16).padStart(2, "0");
      return out;
    },
    writable: true,
    configurable: true,
  });
}
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k: string) => photoStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      photoStore.set(k, v);
    },
    removeItem: (k: string) => {
      photoStore.delete(k);
    },
  },
  configurable: true,
});

import { buildCoverLetterPdf, buildCvPdf } from "./pdf";
import { extractPdfText } from "./pdf-text";
import { analyzeAts } from "./ats";
import { DEFAULT_DESIGN } from "./design";
import type { DesignSettings, TemplateId } from "./design";
import { ATS_TEMPLATES, CREATIVE_TEMPLATES, TEMPLATE_META, TEMPLATE_ORDER, templateSectionOrder } from "./templates";
import { clearPhoto, loadPhoto, savePhoto } from "./photo";
import { sampleCv } from "./sample";
import { sanitizeCv } from "./storage";

const designFor = (template: TemplateId) => ({ ...DEFAULT_DESIGN, template });

const pdfExtract = async (template: TemplateId, cv = sampleCv()) => {
  const doc = buildCvPdf(cv, designFor(template));
  return extractPdfText(doc.output("arraybuffer") as ArrayBuffer);
};

describe("templates registry", () => {
  it("lists ATS templates first, then Creative", () => {
    expect(TEMPLATE_ORDER).toEqual([...ATS_TEMPLATES, ...CREATIVE_TEMPLATES]);
    expect(ATS_TEMPLATES).toEqual(["classic", "modern", "compact", "academic"]);
    expect(CREATIVE_TEMPLATES).toEqual(["mono-poster", "portrait-bold", "warm-editorial", "noir-accent", "pop-block"]);
  });

  it("maps every Creative template to its documented ATS-safe copy", () => {
    expect(TEMPLATE_META["mono-poster"].atsCopy).toBe("compact");
    expect(TEMPLATE_META["portrait-bold"].atsCopy).toBe("modern");
    expect(TEMPLATE_META["warm-editorial"].atsCopy).toBe("classic");
    expect(TEMPLATE_META["noir-accent"].atsCopy).toBe("compact");
    expect(TEMPLATE_META["pop-block"].atsCopy).toBe("modern");
    for (const id of ATS_TEMPLATES) expect(TEMPLATE_META[id].atsCopy).toBeNull();
    for (const id of CREATIVE_TEMPLATES) expect(TEMPLATE_META[id].family).toBe("creative");
  });

  it("puts education first for Academic and keeps the user's order otherwise", () => {
    const cv = sampleCv();
    const academic = templateSectionOrder(cv, "academic");
    expect(academic[0]).toBe("summary");
    expect(academic[1]).toBe("education");
    expect(academic[2]).toBe("experience");
    const classic = templateSectionOrder(cv, "classic");
    expect(classic.indexOf("education")).toBeGreaterThan(classic.indexOf("experience"));
  });
});

describe("ATS templates produce a 9/9 PDF", () => {
  for (const template of ATS_TEMPLATES) {
    it(`${template} scores 9/9`, async () => {
      const extract = await pdfExtract(template);
      const report = analyzeAts(extract);
      expect(report.checks.filter((c) => c.status === "warn")).toEqual([]);
      expect(report.passed).toBe(9);
      expect(report.total).toBe(9);
      expect(extract.lines[0]?.text).toBe("Jordan Rivera");
    }, 30_000);
  }
});

describe("ATS templates are distinct in the PDF", () => {
  /**
   * Font used for each piece of text, as a real PDF reader sees it: pdf.js
   * reports each text item's font as an internal id, resolved to a family
   * through the text content's styles map. (The raw PDF bytes are useless
   * for this — jsPDF writes the whole standard-14 font table into every file.)
   */
  const pdfFonts = async (template: TemplateId, design: Partial<DesignSettings> = {}) => {
    const pdfjs = await import("pdfjs-dist");
    const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
    const doc = buildCvPdf(sampleCv(), { ...designFor(template), ...design });
    const task = pdfjs.getDocument({ data: new Uint8Array(doc.output("arraybuffer") as ArrayBuffer) });
    const pdf = await task.promise;
    try {
      const byText = new Map<string, string>();
      for (let n = 1; n <= pdf.numPages; n += 1) {
        const page = await pdf.getPage(n);
        const content = await page.getTextContent();
        const styles = content.styles as Record<string, { fontFamily?: string }>;
        for (const item of content.items) {
          if (!("str" in item) || !("fontName" in item)) continue;
          const it = item as { str: string; fontName: string };
          if (it.str.trim()) byText.set(it.str, styles[it.fontName]?.fontFamily ?? it.fontName);
        }
      }
      return byText;
    } finally {
      void task.destroy();
    }
  };

  it("classic and academic set headings in Times, modern and compact in Helvetica", async () => {
    for (const template of ["classic", "academic"] as const) {
      const fonts = await pdfFonts(template);
      expect(fonts.get("Jordan Rivera")).toBe("serif");
      expect(fonts.get("EXPERIENCE")).toBe("serif");
      // The font pair's body is sans, so body text is Helvetica even on serif templates.
      // (Bullets wrap, so match the first wrapped line by prefix.)
      const bodyFont = [...fonts.entries()].find(([text]) => text.startsWith("was responsible"))?.[1];
      expect(bodyFont).toBe("sans-serif");
    }
    for (const template of ["modern", "compact"] as const) {
      const fonts = await pdfFonts(template);
      expect(fonts.get("Jordan Rivera")).toBe("sans-serif");
      expect(fonts.get("EXPERIENCE")).toBe("sans-serif");
      const bodyFont = [...fonts.entries()].find(([text]) => text.startsWith("was responsible"))?.[1];
      expect(bodyFont).toBe("sans-serif");
    }
  }, 30_000);

  it("academic reads education before experience, classic the reverse, and both keep Projects", async () => {
    const lineIndex = (lines: Array<{ text: string }>, label: string) => lines.findIndex((l) => l.text === label);
    const academic = await pdfExtract("academic");
    expect(lineIndex(academic.lines, "EDUCATION")).toBeGreaterThan(-1);
    expect(lineIndex(academic.lines, "EDUCATION")).toBeLessThan(lineIndex(academic.lines, "EXPERIENCE"));
    expect(lineIndex(academic.lines, "PROJECTS")).toBeGreaterThan(lineIndex(academic.lines, "EXPERIENCE"));
    const classic = await pdfExtract("classic");
    expect(lineIndex(classic.lines, "EXPERIENCE")).toBeLessThan(lineIndex(classic.lines, "EDUCATION"));
    expect(lineIndex(classic.lines, "PROJECTS")).toBeGreaterThan(-1);
  }, 30_000);

  it("applies the design page size and the mono pair's Courier contact line", async () => {
    const letter = buildCvPdf(sampleCv(), { ...DEFAULT_DESIGN, pageSize: "letter" });
    expect(letter.internal.pageSize.getWidth()).toBeCloseTo(612, 0);
    expect(letter.internal.pageSize.getHeight()).toBeCloseTo(792, 0);
    const a4 = buildCvPdf(sampleCv(), { ...DEFAULT_DESIGN, pageSize: "a4" });
    expect(a4.internal.pageSize.getWidth()).toBeCloseTo(595.28, 0);
    expect(a4.internal.pageSize.getHeight()).toBeCloseTo(841.89, 0);
    const contactOf = (fonts: Map<string, string>) =>
      [...fonts.entries()].find(([text]) => text.includes("@"))?.[1];
    expect(contactOf(await pdfFonts("classic"))).toBe("sans-serif");
    expect(contactOf(await pdfFonts("classic", { fontPair: "mono" }))).toBe("monospace");
  }, 30_000);
});

describe("Creative templates keep a real text layer", () => {
  for (const template of CREATIVE_TEMPLATES) {
    it(`${template} has selectable text, the name first, and an honestly computed ATS score`, async () => {
      const extract = await pdfExtract(template);
      expect(extract.text.replace(/\s/g, "").length).toBeGreaterThanOrEqual(40);
      expect(extract.lines[0]?.text).toBe("Jordan Rivera");

      // Honest-score control: the same template with the email removed must score
      // lower by exactly the email check, and by nothing else.
      const full = analyzeAts(extract);
      const noEmail = sampleCv();
      noEmail.profile.email = "";
      const noEmailExtract = await pdfExtract(template, noEmail);
      const without = analyzeAts(noEmailExtract);
      expect(without.passed).toBe(full.passed - 1);
      const changed = full.checks.filter((c, i) => c.status !== without.checks[i]?.status).map((c) => c.id);
      expect(changed).toEqual(["email"]);
      expect(without.checks.find((c) => c.id === "email")?.status).toBe("warn");
    }, 30_000);
  }

  it("print-friendly keeps the same text layer on dark templates", async () => {
    for (const template of ["mono-poster", "portrait-bold", "noir-accent"] as const) {
      const dark = await pdfExtract(template);
      const doc = buildCvPdf(sampleCv(), { ...DEFAULT_DESIGN, template, printFriendly: true });
      const light = await extractPdfText(doc.output("arraybuffer") as ArrayBuffer);
      expect(light.lines.map((l) => l.text)).toEqual(dark.lines.map((l) => l.text));
      expect(light.lines[0]?.text).toBe("Jordan Rivera");
    }
  }, 30_000);
});

describe("cover letter PDF", () => {
  it("produces a text layer containing the letter text", async () => {
    const letter = "Dear Hiring Manager,\n\nI am writing to apply for the Data Analyst role.\n\nKind regards,\nJordan Rivera";
    const doc = buildCoverLetterPdf(letter, sampleCv(), DEFAULT_DESIGN);
    const extract = await extractPdfText(doc.output("arraybuffer") as ArrayBuffer);
    expect(extract.text).toContain("Dear Hiring Manager,");
    expect(extract.text).toContain("I am writing to apply for the Data Analyst role.");
    expect(extract.lines[0]?.text).toBe("Jordan Rivera");
  }, 30_000);
});

describe("photo store", () => {
  it("round-trips save/load/clear and rejects non-image data", () => {
    clearPhoto();
    expect(loadPhoto()).toBeNull();
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    expect(savePhoto(dataUrl)).toBe(true);
    expect(loadPhoto()).toBe(dataUrl);
    expect(savePhoto("data:text/plain;base64,aGk=")).toBe(false);
    expect(loadPhoto()).toBe(dataUrl);
    expect(savePhoto("not a data url")).toBe(false);
    clearPhoto();
    expect(loadPhoto()).toBeNull();
  });

  it("is never part of CvData", () => {
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    savePhoto(dataUrl);
    const json = JSON.stringify(sanitizeCv(sampleCv()));
    expect(json).not.toContain("ai-cv-coach.photo");
    expect(json).not.toContain(dataUrl);
    clearPhoto();
  });
});
