import { describe, expect, it } from "vitest";
import { ACCENT_PRESETS, DEFAULT_DESIGN, sanitizeDesign, saveDesign, loadDesign } from "./design";
import { sanitizeCv } from "./storage";
import { cvToPlainText } from "./text";
import { customSectionComplete, sectionComplete } from "./progress";
import { DEFAULT_ORDER, emptyAward, emptyCertification, emptyCustomSection, emptyCv, emptyLanguage, emptyVolunteering, resolveOrder, visibleSections } from "./types";
import type { SectionId } from "./types";
import { moveSectionInOrder, sectionLabel, toggleHidden } from "../ui/section-list";
import { pageFitNote } from "../ui/design-panel";

const memoryStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

/** WCAG relative luminance / contrast ratio, same maths as scripts/contrast.mjs. */
const luminance = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
};
const ratio = (a: string, b: string): number => {
  const sorted = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return ((sorted[0] ?? 0) + 0.05) / ((sorted[1] ?? 0) + 0.05);
};

describe("resolveOrder / Profile pinning", () => {
  it("never includes profile, drops unknown ids, appends new custom sections at the end", () => {
    const cv = emptyCv();
    cv.order = ["profile", "experience", "bogus", "summary"] as SectionId[];
    const custom = emptyCustomSection();
    cv.customSections.push(custom);
    const order = resolveOrder(cv);
    expect(order[0]).toBe("experience");
    expect(order).not.toContain("profile");
    expect(order).not.toContain("bogus");
    expect(order[order.length - 1]).toBe(`custom:${custom.id}`);
    expect(order).toHaveLength(DEFAULT_ORDER.length + 1);
  });

  it("keeps the default order for a fresh CV", () => {
    expect(resolveOrder(emptyCv())).toEqual(DEFAULT_ORDER);
  });
});

describe("moveSectionInOrder", () => {
  it("moves one step up and down", () => {
    expect(moveSectionInOrder(["summary", "experience", "education"], "experience", -1)).toEqual(["experience", "summary", "education"]);
    expect(moveSectionInOrder(["summary", "experience", "education"], "experience", 1)).toEqual(["summary", "education", "experience"]);
  });

  it("is a no-op at the ends and for unknown ids, and never moves profile", () => {
    const order: SectionId[] = ["summary", "experience"];
    expect(moveSectionInOrder(order, "summary", -1)).toEqual(order);
    expect(moveSectionInOrder(order, "experience", 1)).toEqual(order);
    expect(moveSectionInOrder(order, "bogus" as SectionId, 1)).toEqual(order);
    expect(moveSectionInOrder(order, "profile", 1)).toEqual(order);
    expect(moveSectionInOrder(order, "profile", -1)).toEqual(order);
  });

  it("reorder persists through storage and changes the text order", () => {
    const cv = emptyCv();
    cv.experience.push({ id: "e1", role: "Analyst", company: "", location: "", start: "", end: "", bullets: ["did analysis"] });
    cv.education.push({ id: "ed1", school: "State Uni", degree: "BSc", start: "", end: "", details: "" });
    cv.order = moveSectionInOrder(resolveOrder(cv), "education", -1);
    // Education was after experience; moving it up past summary/experience puts it first among the two.
    const reloaded = sanitizeCv(JSON.parse(JSON.stringify(cv)));
    expect(resolveOrder(reloaded).indexOf("education")).toBeLessThan(resolveOrder(reloaded).indexOf("experience"));
    const text = cvToPlainText(reloaded);
    expect(text.indexOf("EDUCATION")).toBeLessThan(text.indexOf("EXPERIENCE"));
  });
});

describe("hide / show", () => {
  it("toggleHidden adds and removes", () => {
    expect(toggleHidden([], "skills")).toEqual(["skills"]);
    expect(toggleHidden(["skills"], "skills")).toEqual([]);
  });

  it("hidden sections are excluded from visibleSections and from plain text", () => {
    const cv = emptyCv();
    const cert = emptyCertification();
    cert.name = "AWS Certified";
    cert.issuer = "Amazon";
    cv.certifications.push(cert);
    expect(cvToPlainText(cv)).toContain("AWS Certified");
    cv.hidden = toggleHidden(cv.hidden, "certifications");
    expect(visibleSections(cv)).not.toContain("certifications");
    expect(cvToPlainText(cv)).not.toContain("AWS Certified");
    expect(cvToPlainText(cv)).not.toContain("CERTIFICATIONS");
    cv.hidden = toggleHidden(cv.hidden, "certifications");
    expect(visibleSections(cv)).toContain("certifications");
    expect(cvToPlainText(cv)).toContain("AWS Certified");
  });

  it("hiding a custom section hides its lines from text", () => {
    const cv = emptyCv();
    const custom = emptyCustomSection();
    custom.title = "Publications";
    custom.lines = ["A paper about dashboards"];
    cv.customSections.push(custom);
    const id = `custom:${custom.id}` as SectionId;
    expect(cvToPlainText(cv)).toContain("A paper about dashboards");
    cv.hidden = [id];
    expect(cvToPlainText(cv)).not.toContain("A paper about dashboards");
  });
});

describe("new sections round-trip through storage sanitize", () => {
  it("keeps certifications, languages, volunteering, awards and custom sections, and drops junk order/hidden ids", () => {
    const cv = emptyCv();
    const cert = emptyCertification();
    cert.name = "C1";
    cv.certifications.push(cert);
    const lang = emptyLanguage();
    lang.name = "Bangla";
    lang.level = "Native";
    cv.languages.push(lang);
    const vol = emptyVolunteering();
    vol.role = "Tutor";
    vol.org = "Library";
    vol.bullets = ["taught kids"];
    cv.volunteering.push(vol);
    const award = emptyAward();
    award.title = "Best Poster";
    cv.awards.push(award);
    const custom = emptyCustomSection();
    custom.title = "Courses";
    custom.lines = ["Intro to SQL"];
    cv.customSections.push(custom);
    cv.order = ["profile", "awards", "bogus", `custom:${custom.id}`] as SectionId[];
    cv.hidden = ["bogus", "skills"] as SectionId[];
    const reloaded = sanitizeCv(JSON.parse(JSON.stringify(cv)));
    expect(reloaded.certifications[0]?.name).toBe("C1");
    expect(reloaded.languages[0]?.level).toBe("Native");
    expect(reloaded.volunteering[0]?.bullets).toEqual(["taught kids"]);
    expect(reloaded.awards[0]?.title).toBe("Best Poster");
    expect(reloaded.customSections[0]?.lines).toEqual(["Intro to SQL"]);
    expect(reloaded.order).not.toContain("profile");
    expect(reloaded.order).not.toContain("bogus");
    expect(reloaded.hidden).toEqual(["skills"]);
  });

  it("sectionComplete covers the new sections and customSectionComplete checks title + lines", () => {
    const cv = emptyCv();
    expect(sectionComplete(cv, "certifications")).toBe(false);
    const cert = emptyCertification();
    cert.name = "C1";
    cv.certifications.push(cert);
    expect(sectionComplete(cv, "certifications")).toBe(true);
    const lang = emptyLanguage();
    lang.name = "French";
    cv.languages.push(lang);
    expect(sectionComplete(cv, "languages")).toBe(true);
    const custom = emptyCustomSection();
    cv.customSections.push(custom);
    expect(customSectionComplete(cv, custom.id)).toBe(false);
    custom.title = "Courses";
    custom.lines = ["SQL"];
    expect(customSectionComplete(cv, custom.id)).toBe(true);
  });
});

describe("sectionLabel", () => {
  it("returns built-in names, custom titles, and a fallback for untitled customs", () => {
    const cv = emptyCv();
    expect(sectionLabel(cv, "certifications")).toBe("Certifications");
    const custom = emptyCustomSection();
    custom.title = "Publications";
    cv.customSections.push(custom);
    expect(sectionLabel(cv, `custom:${custom.id}` as SectionId)).toBe("Publications");
    const blank = emptyCustomSection();
    cv.customSections.push(blank);
    expect(sectionLabel(cv, `custom:${blank.id}` as SectionId)).toBe("Custom section");
  });
});

describe("sanitizeDesign", () => {
  it("keeps valid values", () => {
    expect(sanitizeDesign({ ...DEFAULT_DESIGN, accent: "teal", fontPair: "mono", fontSize: "l", spacing: "roomy", pageSize: "letter", template: "compact" })).toEqual({
      template: "compact", accent: "teal", fontPair: "mono", fontSize: "l", spacing: "roomy", pageSize: "letter", printFriendly: false,
    });
  });

  it("rejects bad values back to the defaults and never throws", () => {
    const d = sanitizeDesign({ template: "nope", accent: "#ff0000", fontPair: "comic", fontSize: "xl", spacing: "huge", pageSize: "legal", printFriendly: "yes" });
    expect(d).toEqual(DEFAULT_DESIGN);
    expect(sanitizeDesign(null)).toEqual(DEFAULT_DESIGN);
    expect(sanitizeDesign("junk")).toEqual(DEFAULT_DESIGN);
    expect(sanitizeDesign(undefined)).toEqual(DEFAULT_DESIGN);
  });

  it("round-trips through save/load with an in-memory store", () => {
    const store = memoryStore();
    const design = { ...DEFAULT_DESIGN, accent: "plum", pageSize: "letter" as const };
    expect(saveDesign(design, store)).toBe(true);
    expect(loadDesign(store)).toEqual(design);
    expect(loadDesign(memoryStore())).toEqual(DEFAULT_DESIGN);
  });
});

describe("accent presets", () => {
  it("has exactly the six documented presets", () => {
    expect(ACCENT_PRESETS.map((a) => a.id)).toEqual(["ink", "cobalt", "teal", "plum", "crimson", "forest"]);
  });

  it("every preset passes WCAG AA (4.5:1) on white", () => {
    for (const preset of ACCENT_PRESETS) {
      expect(ratio(preset.value, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("pageFitNote", () => {
  it("says fits on 1 page, otherwise runs to N pages", () => {
    expect(pageFitNote(1)).toBe("Fits on 1 page");
    expect(pageFitNote(2)).toBe("Runs to 2 pages");
    expect(pageFitNote(3)).toBe("Runs to 3 pages");
  });
});
