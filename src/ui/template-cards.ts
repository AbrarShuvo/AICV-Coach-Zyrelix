import { h } from "./dom";
import { icon } from "./icons";
import { renderPreview } from "./preview";
import { fitThumbsFixed } from "./template-gallery";
import { TEMPLATE_META, TEMPLATE_ORDER } from "../cv/templates";
import type { TemplateId } from "../cv/design";
import { DEFAULT_DESIGN } from "../cv/design";
import { sampleCv } from "../cv/sample";
import { PORTFOLIO_TEMPLATES } from "../portfolio/types";
import type { PortfolioData, PortfolioTemplateId } from "../portfolio/types";
import { renderPortfolioHtml } from "../portfolio/render";
import { samplePortfolio } from "../portfolio/sample";

export type GalleryTab = "all" | "cv" | "portfolio";

/** The creative-template warning. On the landing cards it lives only in a
 *  tooltip (no orange note on the card); the full text shows in the preview
 *  modal and in the editor gallery. */
export const CREATIVE_WARNING = "Creative: looks great to people, may not parse well in job portals.";

/**
 * Landing gallery mix (Stage 4): 8 cards max: 4 CV + 4 portfolio.
 * CV: the three ATS-safe workhorses (Classic, Modern, Compact) + one
 * creative (Warm Editorial) so the range shows and the tooltip has a card
 * to live on. Portfolio: all four. Tab counts (All 8, CV 4, Portfolio 4)
 * divide evenly by the 4 / 2 / 1 column counts, so no tab ever ends with
 * an orphan card on the last row.
 */
export const LANDING_CV_IDS: TemplateId[] = ["classic", "modern", "compact", "warm-editorial"];
export const LANDING_PF_IDS: PortfolioTemplateId[] = PORTFOLIO_TEMPLATES.map((t) => t.id);

export type TemplateListItem = {
  kind: "cv" | "portfolio";
  /** CV TemplateId or portfolio template id. */
  id: string;
  name: string;
  /** "ATS-safe" | "Creative" | "Portfolio": the small tag on the card. */
  tag: string;
};

/** Every template in the product, in gallery order: all CV templates, then all portfolio templates. Pure data. */
export const ALL_TEMPLATE_ITEMS: TemplateListItem[] = [
  ...TEMPLATE_ORDER.map((id): TemplateListItem => ({ kind: "cv", id, name: TEMPLATE_META[id].name, tag: TEMPLATE_META[id].family === "creative" ? "Creative" : "ATS-safe" })),
  ...PORTFOLIO_TEMPLATES.map((t): TemplateListItem => ({ kind: "portfolio", id: t.id, name: t.name, tag: "Portfolio" })),
];

/** Filter the full template list by tab and search query (name or tag, case-insensitive). Pure. */
export const filterTemplateItems = (items: TemplateListItem[], tab: GalleryTab, query: string): TemplateListItem[] => {
  const q = query.trim().toLowerCase();
  return items.filter((it) => {
    if (tab !== "all" && it.kind !== tab) return false;
    if (!q) return true;
    return it.name.toLowerCase().includes(q) || it.tag.toLowerCase().includes(q);
  });
};

/** A grid ends cleanly at a column count when the card count divides evenly (no orphan on the last row). Pure. */
export const gridRowsComplete = (count: number, columns: number): boolean => count % columns === 0;

export type TemplateCardCallbacks = {
  onPreviewCv: (id: TemplateId) => void;
  onUseCv: (id: TemplateId) => void;
  /** Receives the sample portfolio for this template, so the landing Preview can open it in a new tab. */
  onPreviewPf: (id: PortfolioTemplateId, p: PortfolioData) => void;
  onUsePf: (id: PortfolioTemplateId) => void;
};

/**
 * Size one portfolio thumbnail to the FIXED grid aspect ratio: set the
 * frame scale only; the thumb's height comes from CSS aspect-ratio, so
 * every card in the row is the same height. (The start page keeps using
 * fitPfThumb from landing.ts, which sizes to the 700px slice instead.)
 */
export const fitPfThumbFixed = (thumb: HTMLElement, frame: HTMLIFrameElement): void => {
  const w = thumb.clientWidth;
  if (w <= 0) return;
  frame.style.setProperty("--pf-scale", String(w / 1200));
};

/**
 * Refit one card's thumbnails whenever they become visible or resize.
 * The grid-level observers (landing.ts, templates-page.ts) miss a thumb
 * that was hidden, by tab, by search filter, or because the page was
 * hidden at boot, or zero-width when the grid was first measured: the
 * grid's size never changes for that thumb, so no grid callback fires.
 * Per-thumb observers catch it the moment it gets a size: the
 * IntersectionObserver fires when it scrolls near the viewport and the
 * ResizeObserver fires when it goes from 0 to its real width. The fit
 * itself only writes a scale property, never the thumb's size, so the
 * ResizeObserver cannot run away.
 */
export const observeCardFit = (card: HTMLElement, fit: () => void): void => {
  const thumbs = [...card.querySelectorAll<HTMLElement>(".template-thumb, .pf-template-thumb")];
  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) fit();
      },
      { rootMargin: "200px" },
    );
    for (const thumb of thumbs) io.observe(thumb);
  }
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => fit());
    for (const thumb of thumbs) ro.observe(thumb);
  }
};

/** One template card, shared by the landing gallery and the full templates
 *  page: fixed-aspect real thumbnail, name + small tag only (no long
 *  description), hover lift + Preview / Use template buttons. Creative CV
 *  cards carry the warning as a tooltip on the tag icon, never as an
 *  orange note on the card. `selected` marks the template the user
 *  already uses (persisted design), so the card says "Using {name}"
 *  instead of "Use template", the landing gallery must never claim the
 *  default template is in use. Returns the card and a fit() that sizes
 *  its thumbnail once the card is laid out. */
export const buildCvCard = (id: TemplateId, cbs: TemplateCardCallbacks, selected = false): { card: HTMLElement; fit: () => void } => {
  const meta = TEMPLATE_META[id];
  const thumb = h("div", { class: "template-thumb" });
  const paper = h("div", { class: "paper", "aria-hidden": "true" });
  thumb.append(paper);
  renderPreview(paper, sampleCv(), { ...DEFAULT_DESIGN, template: id });

  const tagRow = h(
    "div",
    { class: "template-card-tagrow" },
    h("p", { class: "template-card-tag" }, meta.family === "creative" ? "Creative" : "ATS-safe"),
    meta.family === "creative"
      ? h("button", { type: "button", class: "template-card-warn", title: CREATIVE_WARNING, "aria-label": `Creative template warning: ${CREATIVE_WARNING}` }, icon("circle-alert"))
      : null,
  );
  const card = h(
    "article",
    { class: "template-card", "data-kind": "cv", "data-template": id },
    thumb,
    h("div", { class: "template-card-body" }, h("h4", null, meta.name), tagRow),
    h("div", { class: "template-card-actions" }, h("button", { type: "button", class: "btn", onclick: () => cbs.onPreviewCv(id) }, "Preview"), h("button", { type: "button", class: "btn btn-primary", "aria-pressed": String(selected), onclick: () => cbs.onUseCv(id) }, selected ? `Using ${meta.name}` : "Use template")),
  );
  return { card, fit: () => fitThumbsFixed(card) };
};

export const buildPfCard = (t: (typeof PORTFOLIO_TEMPLATES)[number], cbs: TemplateCardCallbacks, selected = false): { card: HTMLElement; fit: () => void } => {
  const p = { ...samplePortfolio(), template: t.id };
  const html = renderPortfolioHtml(p, { fontBase: "/fonts", assets: {}, splash: false });
  const thumb = h("div", { class: "pf-template-thumb" });
  const frame = h("iframe", { class: "pf-template-frame", title: `Sample portfolio website, ${t.name} template`, srcdoc: html, sandbox: "allow-same-origin", tabindex: "-1", "aria-hidden": "true" }) as HTMLIFrameElement;
  thumb.append(frame);
  const card = h(
    "article",
    { class: "template-card pf-template-card", "data-kind": "portfolio", "data-template": t.id },
    thumb,
    h("div", { class: "template-card-body" }, h("h4", null, t.name), h("div", { class: "template-card-tagrow" }, h("p", { class: "template-card-tag" }, "Portfolio"))),
    h("div", { class: "template-card-actions" }, h("button", { type: "button", class: "btn", onclick: () => cbs.onPreviewPf(t.id, p) }, "Preview"), h("button", { type: "button", class: "btn btn-primary", "aria-pressed": String(selected), onclick: () => cbs.onUsePf(t.id) }, selected ? `Using ${t.name}` : "Use template")),
  );
  const fit = (): void => fitPfThumbFixed(thumb, frame);
  frame.addEventListener("load", fit);
  return { card, fit };
};
