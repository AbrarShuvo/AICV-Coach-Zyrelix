import { h, clear } from "./dom";
import { renderPreview } from "./preview";
import { ATS_TEMPLATES, CREATIVE_TEMPLATES, TEMPLATE_META } from "../cv/templates";
import type { TemplateId } from "../cv/design";
import type { DesignSettings } from "../cv/design";
import { sampleCv } from "../cv/sample";
import { isCvEmpty } from "../cv/types";
import type { CvData } from "../cv/types";

export type TemplateGalleryDeps = {
  getCv: () => CvData;
  getDesign: () => DesignSettings;
  onSelect: (id: TemplateId) => void;
};

/** A4 width in CSS pixels; thumbnails render the real preview at this width, then scale down. */
const THUMB_WIDTH = 595;

/** Size one thumbnail: scale the 595px paper to the thumb's width and set the
 *  thumb's height from the paper's laid-out height. Skips thumbs with no
 *  width yet (not attached). The observers below retry them. */
const fitThumb = (thumb: HTMLElement): void => {
  const paper = thumb.querySelector<HTMLElement>(".paper");
  if (!paper) return;
  const w = thumb.clientWidth;
  if (w <= 0) return;
  const scale = w / THUMB_WIDTH;
  paper.style.setProperty("--thumb-scale", String(scale));
  thumb.style.height = `${paper.scrollHeight * scale}px`;
};

const fitThumbs = (el: HTMLElement): void => {
  for (const thumb of el.querySelectorAll<HTMLElement>(".template-thumb")) fitThumb(thumb);
};

/** Shared by the landing grid: size every .template-thumb inside el. */
export { fitThumbs };

/**
 * Size one thumbnail to a FIXED aspect ratio (landing gallery + full
 * templates page): set the paper scale only; the thumb's height comes from
 * CSS aspect-ratio, so every card in the row is the same height. Unlike
 * fitThumb, this never writes an inline height, which would override the
 * aspect-ratio rule.
 */
const fitThumbFixed = (thumb: HTMLElement): void => {
  const paper = thumb.querySelector<HTMLElement>(".paper");
  if (!paper) return;
  const w = thumb.clientWidth;
  if (w <= 0) return;
  paper.style.setProperty("--thumb-scale", String(w / THUMB_WIDTH));
};

/** Shared by the fixed-aspect grids: scale every .template-thumb inside el, height from CSS. */
export const fitThumbsFixed = (el: HTMLElement): void => {
  for (const thumb of el.querySelectorAll<HTMLElement>(".template-thumb")) fitThumbFixed(thumb);
};

/**
 * Gallery of large live thumbnails rendered from the user's own CV with the real
 * preview renderer. Empty CVs fall back to the sample CV so every template shows
 * something. Creative cards carry a warning and a one-click ATS-safe copy.
 */
export const createTemplateGallery = ({ getCv, getDesign, onSelect }: TemplateGalleryDeps): { el: HTMLElement; refresh: () => void } => {
  const el = h("div", { class: "template-gallery" });
  // Observers are rebuilt on every refresh (the cards are re-created) and
  // disconnected first, so no observer survives on a removed node.
  let ro: ResizeObserver | null = null;
  let io: IntersectionObserver | null = null;

  const observeThumbs = (): void => {
    const thumbs = [...el.querySelectorAll<HTMLElement>(".template-thumb")];
    // Cards off-screen in the landing strip (or below the fold) get sized
    // when they approach the viewport. Measuring only on mount left them
    // blank, because their width was 0 or stale at that point.
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) if (e.isIntersecting) fitThumb(e.target as HTMLElement);
        },
        { rootMargin: "200px" },
      );
      for (const thumb of thumbs) io.observe(thumb);
    }
    // Grid reflow (resize, theme change, drawer opening) changes thumb
    // widths; the scale must follow, or the miniature clips at the card edge.
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        for (const e of entries) fitThumb(e.target as HTMLElement);
      });
      for (const thumb of thumbs) ro.observe(thumb);
    }
  };

  const refresh = (): void => {
    ro?.disconnect();
    io?.disconnect();
    ro = null;
    io = null;
    clear(el);
    const cv = getCv();
    const shown = isCvEmpty(cv) ? sampleCv() : cv;
    const design = getDesign();

    const families: Array<{ heading: string; ids: TemplateId[] }> = [
      { heading: "ATS-safe", ids: ATS_TEMPLATES },
      { heading: "Creative", ids: CREATIVE_TEMPLATES },
    ];

    for (const { heading, ids } of families) {
      const grid = h("div", { class: "gallery-grid" });
      for (const id of ids) {
        const meta = TEMPLATE_META[id];
        const selected = design.template === id;

        const thumb = h("div", { class: "template-thumb" });
        const paper = h("div", { class: "paper", "aria-hidden": "true" });
        thumb.append(paper);
        renderPreview(paper, shown, { ...design, template: id });

        const card = h("div", { class: "template-card" }, thumb, h("h4", null, meta.name), h("p", { class: "muted" }, meta.blurb));
        if (meta.family === "creative") {
          card.append(h("p", { class: "creative-note" }, "Creative: looks great to people, may not parse well in job portals."));
          if (meta.atsCopy) {
            card.append(
              h("button", { type: "button", class: "btn ats-copy-btn", onclick: () => onSelect(meta.atsCopy as TemplateId) }, `Make an ATS-safe copy (${TEMPLATE_META[meta.atsCopy].name})`),
            );
          }
        }
        card.append(
          h("button", { type: "button", class: "btn", "aria-pressed": String(selected), onclick: () => onSelect(id) }, selected ? `Using ${meta.name}` : `Use ${meta.name}`),
        );
        grid.append(card);
      }
      el.append(h("section", { class: "gallery-family" }, h("h3", null, heading), grid));
    }

    fitThumbs(el);
    // Thumbnails may be measured before the gallery is attached; fit again on the next frame.
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => fitThumbs(el));
    // Webfonts change the paper's laid-out height: refit once they settle.
    if (typeof document !== "undefined" && document.fonts) {
      void document.fonts.ready.then(() => fitThumbs(el));
    }
    observeThumbs();
  };

  refresh();
  return { el, refresh };
};
