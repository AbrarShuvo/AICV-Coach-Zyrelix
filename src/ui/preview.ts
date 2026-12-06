import { h, clear } from "./dom";
import { DEFAULT_DESIGN, FONT_PAIRS, accentValue } from "../cv/design";
import type { DesignSettings } from "../cv/design";
import { templateSectionOrder } from "../cv/templates";
import { loadPhoto } from "../cv/photo";
import { isCvEmpty, SECTION_LABELS } from "../cv/types";
import type { CvData, SectionId } from "../cv/types";

const dates = (s: string, e: string): string => [s, e].filter(Boolean).join(" - ");
const join = (parts: string[], sep: string): string => parts.map((p) => p.trim()).filter(Boolean).join(sep);

const bullets = (items: string[]): HTMLElement | null => {
  const list = items.map((b) => b.trim()).filter(Boolean);
  return list.length ? h("ul", null, ...list.map((b) => h("li", null, b))) : null;
};

const initialsOf = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  return (words[0]?.[0] ?? "") + (words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "");
};

/** Initials block, or the stored photo when one exists. The photo never leaves the browser. */
const photoOrInitials = (name: string, cls: string): HTMLElement => {
  const photo = loadPhoto();
  if (photo) {
    const img = h("img", { class: cls, src: photo, alt: "" }) as HTMLImageElement;
    return img;
  }
  return h("div", { class: cls, "aria-hidden": "true" }, initialsOf(name).toUpperCase());
};

/** Applies the design to the paper element: data attributes for CSS plus the accent variable.
 *  Template owns the heading fonts (Classic/Academic serif, Modern/Compact sans) so the
 *  templates stay distinct at the default font pair; the pair drives the body font
 *  (--paper-body-font, from FONT_PAIRS) and the mono pair's contact accent in CSS. */
const applyDesign = (paper: HTMLElement, design: DesignSettings): void => {
  paper.dataset.template = design.template;
  paper.dataset.fontPair = design.fontPair;
  paper.dataset.fontSize = design.fontSize;
  paper.dataset.spacing = design.spacing;
  paper.dataset.pageSize = design.pageSize;
  paper.dataset.printFriendly = String(design.printFriendly);
  paper.style.setProperty("--accent", accentValue(design.accent));
  paper.style.setProperty("--paper-body-font", FONT_PAIRS[design.fontPair]?.body ?? "var(--font-sans)");
};

const CREATIVE = new Set(["mono-poster", "portrait-bold", "warm-editorial", "noir-accent", "pop-block"]);

/** One section of the CV, in the template's voice. Skills become pills on Creative templates. */
const renderSection = (cv: CvData, id: SectionId, creative: boolean): HTMLElement[] => {
  const label = (key: SectionId): string => {
    if (key.startsWith("custom:")) return cv.customSections.find((c) => `custom:${c.id}` === key)?.title.trim() || "Section";
    return SECTION_LABELS[key as keyof typeof SECTION_LABELS];
  };
  const head = (text: string): HTMLElement => h("h2", null, text);
  const entry = (text: string): HTMLElement => h("p", { class: "entry" }, text);

  switch (id) {
    case "summary":
      return cv.summary.trim() ? [head(label(id)), h("p", null, cv.summary.trim())] : [];
    case "experience": {
      if (!cv.experience.length) return [];
      const out: HTMLElement[] = [head(label(id))];
      for (const e of cv.experience) {
        const htxt = join([join([e.role, e.company, e.location], ", "), dates(e.start, e.end)], "  |  ");
        if (htxt) out.push(entry(htxt));
        const b = bullets(e.bullets);
        if (b) out.push(b);
      }
      return out;
    }
    case "education": {
      if (!cv.education.length) return [];
      const out: HTMLElement[] = [head(label(id))];
      for (const e of cv.education) {
        const htxt = join([join([e.degree, e.school], ", "), dates(e.start, e.end)], "  |  ");
        if (htxt) out.push(entry(htxt));
        if (e.details.trim()) out.push(h("p", null, e.details.trim()));
      }
      return out;
    }
    case "projects": {
      if (!cv.projects.length) return [];
      const out: HTMLElement[] = [head(label(id))];
      for (const pr of cv.projects) {
        const htxt = join([pr.name, pr.link], "  |  ");
        if (htxt) out.push(entry(htxt));
        const b = bullets(pr.bullets);
        if (b) out.push(b);
      }
      return out;
    }
    case "skills": {
      const skills = cv.skills.map((s) => s.trim()).filter(Boolean);
      if (!skills.length) return [];
      if (creative) {
        return [head(label(id)), h("ul", { class: "skill-pills" }, ...skills.map((s) => h("li", null, s)))];
      }
      return [head(label(id)), h("p", null, skills.join(", "))];
    }
    case "certifications": {
      if (!cv.certifications.length) return [];
      const out: HTMLElement[] = [head(label(id))];
      for (const c of cv.certifications) {
        const htxt = join([c.name, c.issuer, c.year], "  |  ");
        if (htxt) out.push(h("p", null, htxt));
      }
      return out;
    }
    case "languages": {
      const langs = cv.languages.map((l) => join([l.name, l.level], " - ")).filter(Boolean);
      return langs.length ? [head(label(id)), h("p", null, langs.join(", "))] : [];
    }
    case "volunteering": {
      if (!cv.volunteering.length) return [];
      const out: HTMLElement[] = [head(label(id))];
      for (const v of cv.volunteering) {
        const htxt = join([join([v.role, v.org], ", "), dates(v.start, v.end)], "  |  ");
        if (htxt) out.push(entry(htxt));
        const b = bullets(v.bullets);
        if (b) out.push(b);
      }
      return out;
    }
    case "awards": {
      if (!cv.awards.length) return [];
      const out: HTMLElement[] = [head(label(id))];
      for (const a of cv.awards) {
        const htxt = join([a.title, a.issuer, a.year], "  |  ");
        if (htxt) out.push(h("p", null, htxt));
      }
      return out;
    }
    default: {
      const custom = cv.customSections.find((c) => `custom:${c.id}` === id);
      if (!custom) return [];
      const lines = custom.lines.map((l) => l.trim()).filter(Boolean);
      if (!custom.title.trim() && lines.length === 0) return [];
      const b = bullets(lines);
      return b ? [head(label(id)), b] : [head(label(id))];
    }
  }
};

/** Renders the preview synchronously, with no view transition. The landing
 *  pages use this for their first paint, so the hero assembly (landing.ts)
 *  can find the rendered sections right away. */
export const renderPreviewInner = (paper: HTMLElement, cv: CvData, design: DesignSettings = DEFAULT_DESIGN): void => {
  clear(paper);
  applyDesign(paper, design);
  const p = cv.profile;
  const contact = join([p.email, p.phone, p.address, ...p.links], "  |  ");
  const template = design.template;
  const creative = CREATIVE.has(template);

  if (isCvEmpty(cv)) {
    paper.append(h("p", { class: "muted empty" }, "Your CV preview appears here as you type. Open the three-dot menu and choose Load sample CV to see an example."));
    return;
  }

  const name = p.fullName.trim();

  // Header, per template.
  if (template === "noir-accent") {
    const words = name.split(/\s+/).filter(Boolean);
    const first = words.slice(0, -1).join(" ");
    const last = words[words.length - 1] ?? "";
    const h1 = h("h1", null, first ? `${first} ` : "", last ? h("span", { class: "surname" }, last) : "");
    paper.append(h("header", { class: "cv-head" }, photoOrInitials(name, "initials-blob"), h1));
    if (contact) paper.append(h("div", { class: "contact-strip" }, contact));
  } else if (template === "pop-block") {
    const role = cv.experience[0]?.role.trim() ?? "";
    const head = h("header", { class: "cv-head" });
    if (name) head.append(h("h1", null, name));
    if (role) head.append(h("p", { class: "job-label" }, role));
    if (contact) head.append(h("div", { class: "contact-card" }, photoOrInitials(name, "initials-block"), h("p", null, contact)));
    paper.append(head);
    paper.append(h("div", { class: "shape shape-circle", "aria-hidden": "true" }), h("div", { class: "shape shape-arrow", "aria-hidden": "true" }, "\u2192"));
  } else if (template === "portrait-bold") {
    // The photo is the page background here (black-and-white, dark overlay),
    // per this template's style direction. Skipped when print-friendly is on,
    // so the printed page stays light.
    const photo = loadPhoto();
    if (photo && !design.printFriendly) {
      paper.append(
        h("img", { class: "photo-bg", src: photo, alt: "" }) as HTMLImageElement,
        h("div", { class: "photo-bg-shade", "aria-hidden": "true" }),
      );
    }
    const head = h("header", { class: "cv-head" });
    if (name) head.append(h("h1", null, name));
    if (contact) head.append(h("div", { class: "contact-card" }, contact));
    paper.append(head);
  } else if (template === "mono-poster") {
    const head = h("header", { class: "cv-head" });
    head.append(photoOrInitials(name, "initials-block"));
    if (name) head.append(h("h1", null, name));
    if (contact) head.append(h("p", { class: "contact" }, contact));
    paper.append(head);
  } else if (template === "warm-editorial") {
    const head = h("header", { class: "cv-head" });
    head.append(photoOrInitials(name, "initials-block"));
    const titles = h("div", { class: "cv-titles" });
    if (name) titles.append(h("h1", null, name));
    if (contact) titles.append(h("p", { class: "contact" }, contact));
    head.append(titles);
    paper.append(head);
  } else {
    const head = h("header", { class: "cv-head" });
    if (name) head.append(h("h1", null, name));
    if (contact) head.append(h("p", { class: "contact" }, contact));
    paper.append(head);
  }

  const body = h("div", { class: "cv-body" });
  for (const id of templateSectionOrder(cv, template)) {
    const nodes = renderSection(cv, id, creative);
    if (nodes.length) body.append(h("section", { class: `cv-section cv-${id.split(":")[0]}` }, ...nodes));
  }
  paper.append(body);
};

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { updateCallbackDone: Promise<void>; ready: Promise<void>; finished: Promise<void> };
};

const reducedMotion = (): boolean =>
  document.documentElement.getAttribute("data-motion") === "off" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Renders the preview. Template switches animate with a view transition when available. */
export const renderPreview = (paper: HTMLElement, cv: CvData, design: DesignSettings = DEFAULT_DESIGN): void => {
  const doc = document as ViewTransitionDoc;
  // Gallery thumbnails render instantly: nine simultaneous transitions would flicker.
  const inThumb = paper.closest?.(".template-thumb") !== null;
  if (typeof doc.startViewTransition === "function" && !reducedMotion() && !inThumb) {
    // A newer switch aborts the running transition; all three of its promises
    // reject then, so swallow all of them. Fast template clicks stay silent.
    const transition = doc.startViewTransition(() => renderPreviewInner(paper, cv, design));
    transition.updateCallbackDone.catch(() => undefined);
    transition.ready.catch(() => undefined);
    transition.finished.catch(() => undefined);
  } else {
    renderPreviewInner(paper, cv, design);
  }
};

/**
 * How many pages the rendered preview runs to, for the editor's
 * "fits on 1 page / runs to 2 pages" note. Measured from the rendered paper:
 * its scroll height against one page height at the paper's own width.
 */
export const pageBreakInfo = (paper: HTMLElement, design: DesignSettings = DEFAULT_DESIGN): { pages: number } => {
  const ratio = design.pageSize === "letter" ? 11 / 8.5 : 297 / 210;
  const pageHeight = paper.clientWidth * ratio;
  if (pageHeight <= 0) return { pages: 1 };
  return { pages: Math.max(1, Math.ceil(paper.scrollHeight / pageHeight)) };
};
