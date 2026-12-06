import { h, clear, switchControl } from "./dom";
import { ACCENT_PRESETS, FONT_PAIRS, accentValue, saveDesign } from "../cv/design";
import type { DesignSettings, FontPairId, FontSize, PageSize, Spacing } from "../cv/design";
import { CREATIVE_TEMPLATES, TEMPLATE_META, TEMPLATE_ORDER } from "../cv/templates";
import type { TemplateId } from "../cv/design";
import { clearPhoto, fileToPhotoDataUrl, loadPhoto, savePhoto } from "../cv/photo";
import { pageBreakInfo } from "./preview";

export type DesignPanelOpts = {
  design: DesignSettings;
  /** Called (and persisted) on every change. The coordinator applies it to preview/PDF. */
  onChange: (d: DesignSettings) => void;
  /**
   * Called instead of onChange when the template changes, so the coordinator
   * can refresh every surface that shows the template (gallery, ATS view,
   * creative warning). Defaults to onChange with the new template.
   */
  onTemplateChange?: (id: TemplateId) => void;
  /** Preview paper to measure for the page-fit note. May be set later via updatePageFit(paper). */
  paper?: HTMLElement;
  /** Called after the profile photo is added or removed, so the preview can re-render. */
  onPhotoChanged?: () => void;
};

export type DesignPanel = {
  el: HTMLElement;
  /** Re-measure the preview paper and update the page-fit note. Pass the paper when it is (re-)rendered. */
  updatePageFit: (paper?: HTMLElement) => void;
  /** Sync the panel controls to an externally changed design (e.g. loaded from storage). */
  setDesign: (d: DesignSettings) => void;
};

/** Plain-language page-fit note for a measured page count. Pure, so it is unit-testable. */
export const pageFitNote = (pages: number): string =>
  pages <= 1 ? "Fits on 1 page" : `Runs to ${pages} pages`;

const FONT_SIZES: Array<{ id: FontSize; label: string; hint: string }> = [
  { id: "s", label: "S", hint: "Small" },
  { id: "m", label: "M", hint: "Medium" },
  { id: "l", label: "L", hint: "Large" },
];

const SPACINGS: Array<{ id: Spacing; label: string }> = [
  { id: "tight", label: "Tight" },
  { id: "normal", label: "Normal" },
  { id: "roomy", label: "Roomy" },
];

const PAGE_SIZES: Array<{ id: PageSize; label: string; hint: string }> = [
  { id: "a4", label: "A4", hint: "210 × 297 mm" },
  { id: "letter", label: "Letter", hint: "8.5 × 11 in" },
];

/**
 * Design panel: accent, font pair, font size, spacing, page size, plus a
 * page-fit note measured from the rendered preview paper. It owns persistence
 * (saveDesign) and notifies via onChange; applying the design to the preview
 * and the PDF is the coordinator's job.
 */
export const mountDesignPanel = (container: HTMLElement, opts: DesignPanelOpts): DesignPanel => {
  let design: DesignSettings = { ...opts.design };
  let paper: HTMLElement | undefined = opts.paper;

  const el = h("section", { class: "design-panel card", "aria-label": "Design" });
  const fitNote = h("p", { class: "design-fit mono", role: "status" }, "Open the preview to check page fit.");
  const fitMeter = h("div", { class: "design-fit-meter", "aria-hidden": "true" });

  /** Segmented (single-choice) control. Returns the group; `paint` refreshes pressed states. */
  const segGroup = <T extends string>(
    legend: string,
    options: Array<{ id: T; label: string; hint?: string }>,
    current: () => T,
    onPick: (v: T) => void,
  ): { group: HTMLElement; paint: () => void } => {
    const buttons = options.map((o) => {
      const btn = h(
        "button",
        {
          type: "button",
          class: "design-seg-btn",
          "aria-pressed": String(current() === o.id),
          title: o.hint ?? o.label,
          onclick: () => onPick(o.id),
        },
        o.label,
      );
      return btn;
    });
    const paint = (): void => {
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(current() === options[i]?.id)));
    };
    const group = h(
      "fieldset",
      { class: "design-field" },
      h("legend", null, legend),
      h("div", { class: "design-seg", role: "group", "aria-label": legend }, ...buttons),
    );
    return { group, paint };
  };

  const paints: Array<() => void> = [];

  const commit = (next: DesignSettings): void => {
    design = { ...next };
    saveDesign(design);
    paints.forEach((p) => p());
    opts.onChange(design);
    updatePageFit();
  };

  // Template: the same nine templates as the gallery below the workspace,
  // as one select (a segmented row of nine would not fit the panel).
  const templateSelect = h("select", { class: "ui-select", "aria-label": "Template" }) as HTMLSelectElement;
  for (const [label, ids] of [["ATS-safe", TEMPLATE_ORDER.filter((id) => TEMPLATE_META[id]?.family === "ats")], ["Creative", TEMPLATE_ORDER.filter((id) => TEMPLATE_META[id]?.family === "creative")]] as Array<[string, TemplateId[]]>) {
    templateSelect.append(h("optgroup", { label }, ...ids.map((id) => h("option", { value: id }, TEMPLATE_META[id]?.name ?? id))));
  }
  templateSelect.value = design.template;
  templateSelect.addEventListener("change", () => {
    const id = templateSelect.value as TemplateId;
    if (id === design.template) return;
    if (opts.onTemplateChange) {
      opts.onTemplateChange(id);
    } else {
      commit({ ...design, template: id });
    }
  });
  const paintTemplate = (): void => {
    templateSelect.value = design.template;
  };
  paints.push(paintTemplate);
  const templateGroup = h(
    "fieldset",
    { class: "design-field" },
    h("legend", null, "Template"),
    templateSelect,
    h("p", { class: "muted design-note" }, "The same templates as the gallery below. Creative templates look great to people but may not parse well in job portals."),
  );

  // Accent swatches.
  const accentButtons = ACCENT_PRESETS.map((preset) => {
    const swatch = h("span", { class: "design-swatch", "aria-hidden": "true" });
    swatch.style.backgroundColor = accentValue(preset.id);
    const btn = h(
      "button",
      {
        type: "button",
        class: "design-accent-btn",
        "aria-pressed": String(design.accent === preset.id),
        title: preset.name,
        onclick: () => commit({ ...design, accent: preset.id }),
      },
      swatch,
      h("span", { class: "design-accent-name" }, preset.name),
    );
    return btn;
  });
  const paintAccents = (): void => {
    accentButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(design.accent === ACCENT_PRESETS[i]?.id)));
  };
  paints.push(paintAccents);
  const accentGroup = h(
    "fieldset",
    { class: "design-field" },
    h("legend", null, "Accent colour"),
    h("div", { class: "design-accents" }, ...accentButtons),
    h("p", { class: "muted design-note" }, "All six accents pass WCAG AA (4.5:1) on white, so headings stay readable."),
  );

  const fontPair = segGroup<FontPairId>(
    "Font pair",
    (Object.keys(FONT_PAIRS) as FontPairId[]).map((id) => ({ id, label: FONT_PAIRS[id]?.name ?? id })),
    () => design.fontPair,
    (v) => commit({ ...design, fontPair: v }),
  );
  paints.push(fontPair.paint);
  const fontPairGroup = h("div", null, fontPair.group, h("p", { class: "muted design-note" }, "Body text uses the pair's body font. Headings stay with the template, so each template keeps its look."));

  const fontSize = segGroup<FontSize>("Font size", FONT_SIZES, () => design.fontSize, (v) => commit({ ...design, fontSize: v }));
  paints.push(fontSize.paint);

  const spacing = segGroup<Spacing>("Spacing", SPACINGS, () => design.spacing, (v) => commit({ ...design, spacing: v }));
  paints.push(spacing.paint);

  const pageSize = segGroup<PageSize>("Page size", PAGE_SIZES, () => design.pageSize, (v) => commit({ ...design, pageSize: v }));
  paints.push(pageSize.paint);
  const pageSizeGroup = h("div", null, pageSize.group, h("p", { class: "muted design-note" }, "A4 is 297 mm tall; Letter is 279 mm tall. The page-fit note below re-measures when this changes."));

  /** Print-friendly toggle: only the dark Creative templates have a dark page
   * to swap (Mono Poster, Portrait Bold, Noir Accent). Warm Editorial and
   * Pop Block are already light, so the toggle stays hidden for them. */
  const DARK_CREATIVE = new Set(["mono-poster", "portrait-bold", "noir-accent"]);
  const printSwitch = switchControl("Print-friendly", design.printFriendly, (v) => commit({ ...design, printFriendly: v }));
  const printGroup = h(
    "fieldset",
    { class: "design-field" },
    h("legend", null, "Print-friendly"),
    printSwitch.el,
    h("p", { class: "muted design-note" }, "Swaps the dark page for a light one, for printing or emailing."),
  );
  printGroup.hidden = !DARK_CREATIVE.has(design.template);
  const paintPrint = (): void => {
    printSwitch.set(design.printFriendly);
    printGroup.hidden = !DARK_CREATIVE.has(design.template);
  };
  paints.push(paintPrint);

  const fitGroup = h(
    "div",
    { class: "design-field" },
    h("h3", { class: "design-field-title" }, "Page fit"),
    fitMeter,
    fitNote,
  );

  /** Profile photo: only Creative templates have a photo slot (the ATS-safe
   * templates never show a photo). The photo is stored only in this browser
   * and is never sent to the AI or any server; see src/cv/photo.ts. */
  const photoThumb = h("img", { class: "design-photo-thumb", alt: "" }) as HTMLImageElement;
  const photoEmpty = h("p", { class: "muted design-note" }, "No photo yet.");
  const photoStatus = h("p", { class: "muted design-note", role: "status" }, "");
  const photoInput = h("input", {
    type: "file",
    accept: "image/*",
    class: "design-photo-input",
    "aria-label": "Choose a profile photo",
    onchange: () => {
      const file = (photoInput as HTMLInputElement).files?.[0];
      if (!file) return;
      void (async () => {
        photoStatus.textContent = "Reading photo…";
        const dataUrl = await fileToPhotoDataUrl(file);
        if (!dataUrl || !savePhoto(dataUrl)) {
          photoStatus.textContent = "That photo could not be used. Try a smaller image file.";
          (photoInput as HTMLInputElement).value = "";
          return;
        }
        photoStatus.textContent = "Photo saved in this browser.";
        (photoInput as HTMLInputElement).value = "";
        paintPhoto();
        opts.onPhotoChanged?.();
      })();
    },
  }) as HTMLInputElement;
  const photoRemove = h(
    "button",
    {
      type: "button",
      class: "btn",
      onclick: () => {
        clearPhoto();
        photoStatus.textContent = "Photo removed.";
        paintPhoto();
        opts.onPhotoChanged?.();
      },
    },
    "Remove photo",
  );
  const photoGroup = h(
    "fieldset",
    { class: "design-field" },
    h("legend", null, "Profile photo"),
    h("div", { class: "design-photo" }, photoThumb, photoEmpty),
    photoInput,
    h("div", { class: "row" }, photoRemove),
    photoStatus,
    h("p", { class: "muted design-note" }, "Stored only in this browser. Never sent to the AI or any server. The ledger notes this too."),
  );
  const paintPhoto = (): void => {
    const creative = (CREATIVE_TEMPLATES as readonly string[]).includes(design.template);
    photoGroup.hidden = !creative;
    const photo = loadPhoto();
    photoThumb.hidden = !photo;
    if (photo) photoThumb.src = photo;
    photoEmpty.hidden = Boolean(photo);
    photoRemove.hidden = !photo;
  };
  paints.push(paintPhoto);

  el.append(
    h("h2", { class: "panel-title" }, "Design"),
    templateGroup,
    accentGroup,
    fontPairGroup,
    fontSize.group,
    spacing.group,
    pageSizeGroup,
    printGroup,
    photoGroup,
    fitGroup,
  );

  const updatePageFit = (nextPaper?: HTMLElement): void => {
    if (nextPaper) paper = nextPaper;
    if (!paper) {
      fitNote.textContent = "Open the preview to check page fit.";
      clear(fitMeter);
      return;
    }
    const { pages } = pageBreakInfo(paper, design);
    fitNote.textContent = `${pageFitNote(pages)} on ${design.pageSize === "letter" ? "Letter" : "A4"}.`;
    clear(fitMeter);
    for (let i = 0; i < pages; i += 1) {
      fitMeter.append(h("span", { class: `design-fit-page${i === 0 ? " is-first" : ""}`, title: `Page ${i + 1}` }));
    }
  };

  const setDesign = (d: DesignSettings): void => {
    design = { ...d };
    paints.forEach((p) => p());
    updatePageFit();
  };

  clear(container);
  container.append(el);
  updatePageFit();

  return { el, updatePageFit, setDesign };
};
