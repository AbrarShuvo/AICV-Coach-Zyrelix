import { jsPDF } from "jspdf";
import { DEFAULT_DESIGN, accentValue } from "./design";
import type { DesignSettings, TemplateId } from "./design";
import { templateSectionOrder } from "./templates";
import type { CvData, SectionId } from "./types";

type Rgb = [number, number, number];
type PdfFont = "helvetica" | "times" | "courier";

const hexToRgb = (hex: string): Rgb => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m?.[1]) return [31, 41, 55];
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const INK: Rgb = [17, 17, 17];
const MUTED: Rgb = [51, 51, 51];
const WHITE: Rgb = [255, 255, 255];
const OFF_WHITE: Rgb = [245, 245, 240];
const CREAM: Rgb = [250, 243, 232];
const WARM_BROWN: Rgb = [107, 58, 31];
const PURPLE: Rgb = [109, 40, 217];
const LIME: Rgb = [163, 230, 53];
const NOIR_RED: Rgb = [185, 28, 28];

type Palette = {
  /** Page fill, or null for a white page. */
  page: Rgb | null;
  text: Rgb;
  muted: Rgb;
  heading: Rgb;
  rule: Rgb;
  headingFont: PdfFont;
  bodyFont: PdfFont;
  nameFont: PdfFont;
  /** Contact line font; Courier on ATS templates when the mono pair is chosen. */
  contactFont: PdfFont;
};

/**
 * Per-template palette for the PDF. The PDF text layer is always a single column of
 * real selectable text; only colour, font and heading style change. Creative dark
 * templates (Mono Poster, Portrait Bold, Noir Accent) use a dark page with light
 * text unless printFriendly is on, in which case they use a light page and dark text.
 */
const paletteFor = (template: TemplateId, design: DesignSettings): Palette => {
  const accent = hexToRgb(accentValue(design.accent));
  const dark = !design.printFriendly;
  // ATS templates: heading/name fonts are template-owned (Classic/Academic Times,
  // Modern/Compact Helvetica) so the PDF matches the on-screen template. The body
  // font follows the font pair — FONT_PAIRS bodies are all sans, so it is Helvetica
  // for every pair — and the mono pair puts the contact line in Courier, mirroring
  // the preview's mono contact accent. Creative templates ignore the pair entirely.
  const pairBody: PdfFont = "helvetica";
  const atsContact: PdfFont = design.fontPair === "mono" ? "courier" : pairBody;
  switch (template) {
    case "classic":
      return { page: null, text: INK, muted: MUTED, heading: INK, rule: INK, headingFont: "times", bodyFont: pairBody, nameFont: "times", contactFont: atsContact };
    case "modern":
      return { page: null, text: INK, muted: MUTED, heading: accent, rule: accent, headingFont: "helvetica", bodyFont: pairBody, nameFont: "helvetica", contactFont: atsContact };
    case "compact":
      return { page: null, text: INK, muted: MUTED, heading: INK, rule: MUTED, headingFont: "helvetica", bodyFont: pairBody, nameFont: "helvetica", contactFont: atsContact };
    case "academic":
      return { page: null, text: INK, muted: MUTED, heading: INK, rule: INK, headingFont: "times", bodyFont: pairBody, nameFont: "times", contactFont: atsContact };
    case "mono-poster":
      return dark
        ? { page: [24, 24, 24], text: OFF_WHITE, muted: [220, 220, 215], heading: WHITE, rule: OFF_WHITE, headingFont: "courier", bodyFont: "helvetica", nameFont: "courier", contactFont: "helvetica" }
        : { page: null, text: INK, muted: MUTED, heading: INK, rule: INK, headingFont: "courier", bodyFont: "helvetica", nameFont: "courier", contactFont: "helvetica" };
    case "portrait-bold":
      return dark
        ? { page: [10, 10, 10], text: OFF_WHITE, muted: [220, 220, 215], heading: accent, rule: accent, headingFont: "helvetica", bodyFont: "helvetica", nameFont: "helvetica", contactFont: "helvetica" }
        : { page: null, text: INK, muted: MUTED, heading: accent, rule: accent, headingFont: "helvetica", bodyFont: "helvetica", nameFont: "helvetica", contactFont: "helvetica" };
    case "warm-editorial":
      return { page: CREAM, text: [43, 32, 22], muted: [96, 74, 55], heading: WARM_BROWN, rule: WARM_BROWN, headingFont: "times", bodyFont: "times", nameFont: "times", contactFont: "times" };
    case "noir-accent":
      return dark
        ? { page: [12, 12, 12], text: OFF_WHITE, muted: [220, 220, 215], heading: NOIR_RED, rule: NOIR_RED, headingFont: "helvetica", bodyFont: "helvetica", nameFont: "times", contactFont: "helvetica" }
        : { page: null, text: INK, muted: MUTED, heading: NOIR_RED, rule: NOIR_RED, headingFont: "helvetica", bodyFont: "helvetica", nameFont: "times", contactFont: "helvetica" };
    case "pop-block":
      return { page: null, text: INK, muted: MUTED, heading: PURPLE, rule: LIME, headingFont: "helvetica", bodyFont: "helvetica", nameFont: "helvetica", contactFont: "helvetica" };
  }
};

const PAGE_SIZES = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
} as const;

const dates = (start: string, end: string): string => [start, end].filter(Boolean).join(" - ");
const joined = (parts: string[], sep: string): string => parts.map((p) => p.trim()).filter(Boolean).join(sep);

/**
 * Single-column PDF with a real selectable text layer: standard jsPDF fonts only,
 * no tables, icons, photos or columns. Per-template styling comes from colour and
 * heading style only, so the reading order an ATS sees never changes.
 */
export const buildCvPdf = (cv: CvData, design: DesignSettings = DEFAULT_DESIGN): jsPDF => {
  const page = PAGE_SIZES[design.pageSize];
  const doc = new jsPDF({ unit: "pt", format: design.pageSize });
  doc.setProperties({ title: cv.profile.fullName ? `${cv.profile.fullName} - CV` : "CV" });
  const pal = paletteFor(design.template, design);
  const compact = design.template === "compact";
  const marginX = compact ? 40 : 50;
  const marginTop = compact ? 40 : 54;
  const marginBottom = compact ? 40 : 54;
  const width = page.width - marginX * 2;
  const bodySize = design.fontSize === "s" ? 9.5 : design.fontSize === "l" ? 12 : 10.5;
  const spacingMult = design.spacing === "tight" ? 0.9 : design.spacing === "roomy" ? 1.15 : 1;
  const leadMult = (compact ? 0.9 : 1) * spacingMult;
  const lead = (size: number): number => size * 1.35 * leadMult;
  let y = marginTop;

  const fillPage = (): void => {
    if (!pal.page) return;
    doc.setFillColor(...pal.page);
    doc.rect(0, 0, page.width, page.height, "F");
  };
  fillPage();

  const ensure = (needed: number): void => {
    if (y + needed > page.height - marginBottom) {
      doc.addPage();
      fillPage();
      y = marginTop;
    }
  };

  const text = (value: string, opts: { size?: number; bold?: boolean; indent?: number; gap?: number; color?: Rgb; font?: PdfFont } = {}): void => {
    const { size = bodySize, bold = false, indent = 0, gap = 0, color = pal.text, font = pal.bodyFont } = opts;
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(value, width - indent) as string[];
    for (const l of lines) {
      ensure(lead(size));
      doc.text(l, marginX + indent, y + size * 0.8);
      y += lead(size);
    }
    y += gap;
  };

  const heading = (label: string): void => {
    ensure(40);
    y += 8;
    doc.setFont(pal.headingFont, "bold");
    doc.setFontSize(bodySize + 0.5);
    doc.setTextColor(...pal.heading);
    doc.text(label.toUpperCase(), marginX, y + (bodySize + 0.5) * 0.8);
    y += lead(bodySize + 0.5);
    doc.setDrawColor(...pal.rule);
    doc.setLineWidth(design.template === "pop-block" ? 2 : 0.6);
    doc.line(marginX, y, page.width - marginX, y);
    y += 6;
  };

  const bullets = (items: string[]): void => {
    for (const b of items.map((i) => i.trim()).filter(Boolean)) {
      doc.setFont(pal.bodyFont, "normal");
      doc.setFontSize(bodySize);
      doc.setTextColor(...pal.text);
      const lines = doc.splitTextToSize(b, width - 14) as string[];
      ensure(lead(bodySize));
      doc.text("\u2022", marginX + 2, y + bodySize * 0.8);
      lines.forEach((l, i) => {
        if (i > 0) ensure(lead(bodySize));
        doc.text(l, marginX + 14, y + bodySize * 0.8);
        y += lead(bodySize);
      });
    }
  };

  const section = (id: SectionId): void => {
    switch (id) {
      case "summary":
        if (cv.summary.trim()) {
          heading("Summary");
          text(cv.summary.trim());
        }
        break;
      case "experience":
        if (cv.experience.length) {
          heading("Experience");
          for (const e of cv.experience) {
            const head = joined([joined([e.role, e.company, e.location], ", "), dates(e.start, e.end)], "  |  ");
            if (head) text(head, { bold: true });
            bullets(e.bullets);
            y += 4;
          }
        }
        break;
      case "education":
        if (cv.education.length) {
          heading("Education");
          for (const e of cv.education) {
            const head = joined([joined([e.degree, e.school], ", "), dates(e.start, e.end)], "  |  ");
            if (head) text(head, { bold: true });
            if (e.details.trim()) text(e.details.trim());
            y += 4;
          }
        }
        break;
      case "projects":
        if (cv.projects.length) {
          heading("Projects");
          for (const pr of cv.projects) {
            const head = joined([pr.name, pr.link], "  |  ");
            if (head) text(head, { bold: true });
            bullets(pr.bullets);
            y += 4;
          }
        }
        break;
      case "skills": {
        const skills = cv.skills.map((s) => s.trim()).filter(Boolean);
        if (skills.length) {
          heading("Skills");
          text(skills.join(", "));
        }
        break;
      }
      case "certifications":
        if (cv.certifications.length) {
          heading("Certifications");
          for (const c of cv.certifications) {
            const head = joined([c.name, c.issuer, c.year], "  |  ");
            if (head) text(head);
          }
        }
        break;
      case "languages": {
        const langs = cv.languages.map((l) => joined([l.name, l.level], " - ")).filter(Boolean);
        if (langs.length) {
          heading("Languages");
          text(langs.join(", "));
        }
        break;
      }
      case "volunteering":
        if (cv.volunteering.length) {
          heading("Volunteering");
          for (const v of cv.volunteering) {
            const head = joined([joined([v.role, v.org], ", "), dates(v.start, v.end)], "  |  ");
            if (head) text(head, { bold: true });
            bullets(v.bullets);
            y += 4;
          }
        }
        break;
      case "awards":
        if (cv.awards.length) {
          heading("Awards");
          for (const a of cv.awards) {
            const head = joined([a.title, a.issuer, a.year], "  |  ");
            if (head) text(head);
          }
        }
        break;
      default: {
        // Custom section: `custom:<id>`.
        const custom = cv.customSections.find((c) => `custom:${c.id}` === id);
        if (!custom) break;
        const lines = custom.lines.map((l) => l.trim()).filter(Boolean);
        if (!custom.title.trim() && lines.length === 0) break;
        heading(custom.title.trim() || "Section");
        bullets(lines);
        break;
      }
    }
  };

  const p = cv.profile;
  if (p.fullName.trim()) text(p.fullName.trim(), { size: bodySize * 1.8, bold: true, gap: 2, font: pal.nameFont });
  const contact = joined([p.email, p.phone, p.address, ...p.links], "  |  ");
  if (contact) text(contact, { gap: 2, color: pal.muted, font: pal.contactFont });

  for (const id of templateSectionOrder(cv, design.template)) section(id);

  return doc;
};

/** Cover letter in the same template style: name/contact header, single column, real text. */
export const buildCoverLetterPdf = (letterText: string, cv: CvData, design: DesignSettings = DEFAULT_DESIGN): jsPDF => {
  const page = PAGE_SIZES[design.pageSize];
  const doc = new jsPDF({ unit: "pt", format: design.pageSize });
  doc.setProperties({ title: cv.profile.fullName ? `${cv.profile.fullName} - Cover Letter` : "Cover Letter" });
  const pal = paletteFor(design.template, design);
  const marginX = 50;
  const marginTop = 54;
  const marginBottom = 54;
  const width = page.width - marginX * 2;
  const bodySize = design.fontSize === "s" ? 9.5 : design.fontSize === "l" ? 12 : 10.5;
  const spacingMult = design.spacing === "tight" ? 0.9 : design.spacing === "roomy" ? 1.15 : 1;
  let y = marginTop;

  const fillPage = (): void => {
    if (!pal.page) return;
    doc.setFillColor(...pal.page);
    doc.rect(0, 0, page.width, page.height, "F");
  };
  fillPage();

  const ensure = (needed: number): void => {
    if (y + needed > page.height - marginBottom) {
      doc.addPage();
      fillPage();
      y = marginTop;
    }
  };

  const text = (value: string, opts: { size?: number; bold?: boolean; gap?: number; color?: Rgb; font?: PdfFont } = {}): void => {
    const { size = bodySize, bold = false, gap = 0, color = pal.text, font = pal.bodyFont } = opts;
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(value, width) as string[];
    for (const l of lines) {
      ensure(size * 1.35 * spacingMult);
      doc.text(l, marginX, y + size * 0.8);
      y += size * 1.35 * spacingMult;
    }
    y += gap;
  };

  const p = cv.profile;
  if (p.fullName.trim()) text(p.fullName.trim(), { size: bodySize * 1.8, bold: true, gap: 2, font: pal.nameFont });
  const contact = joined([p.email, p.phone, p.address, ...p.links], "  |  ");
  if (contact) text(contact, { gap: 10, color: pal.muted, font: pal.contactFont });

  for (const para of letterText.split(/\n\s*\n/)) {
    const trimmed = para.trim();
    if (trimmed) text(trimmed, { gap: 8 });
  }

  return doc;
};

export const pdfFileName = (cv: CvData): string => {
  const base = cv.profile.fullName.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${base || "CV"}-CV.pdf`;
};
