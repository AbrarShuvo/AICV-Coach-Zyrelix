import { h, clear, skeleton, emptyState } from "./dom";
import { icon } from "./icons";
import { renderSection } from "./forms";
import { renderPreview } from "./preview";
import { suggestionCard } from "./suggestion";
import { createTailorView } from "./tailor";
import { createAtsView } from "./ats-view";
import { openPopover } from "./popover";
import { toast } from "./toast";
import { getPref, setPref } from "./prefs";
import { attachSlider } from "./slider";
import { startBusy } from "./busy";
import { describeError } from "../ai/errors";
import { sectionComplete } from "../cv/progress";
import { isCvEmpty, SECTION_LABELS, resolveOrder } from "../cv/types";
import { createAppBar, parseZoom, zoomScaleFor } from "./shell";
import { toggleTheme } from "./theme";
import type { ZoomLevel } from "./shell";
import type { CvData, SectionId, SectionKey } from "../cv/types";
import { loadDesign, saveDesign } from "../cv/design";
import type { DesignSettings, TemplateId } from "../cv/design";
import { TEMPLATE_META } from "../cv/templates";
import { mountDesignPanel } from "./design-panel";
import { mountSectionList, moveSectionInOrder, sectionLabel } from "./section-list";
import { createTemplateGallery } from "./template-gallery";
import { mountCoverLetter } from "./cover-letter";
import { mountImportView } from "./import-view";
import type { Ledger } from "../ai/ledger";
import type { AskResult, TaskKind } from "../ai/types";
import type { RunResult } from "./tailor";

type View = "edit" | "tailor" | "ats" | "cover" | "import";
type RightTab = "preview" | "ats";

export type EditorDeps = {
  getCv: () => CvData;
  /** Called when the editor changes the CV in place (typing). Handles autosave. */
  onChanged: () => void;
  /** Replace the whole CV (sample, undo). */
  replaceCv: (cv: CvData) => void;
  ledger: Ledger;
  run: (task: TaskKind, input: string) => Promise<RunResult>;
  openLedger: (entryId?: string) => void;
  openData: () => void;
  goLanding: () => void;
  goPortfolio: () => void;
  loadSample: () => void;
  savedLabel: HTMLElement;
  offline: HTMLElement;
  /** Undo/redo over the CV history (owned by the coordinator in app.ts). */
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
};

export type Editor = {
  el: HTMLElement;
  /** Re-render everything from the current CV (after sample, import, wipe). */
  renderAll: () => void;
  /** Refresh derived UI (preview, checklist, dots) after the CV changed. */
  afterChange: () => void;
  /** Open the first experience card (used after loading the sample). */
  expandFirst: () => void;
  /** Jump to a section's form (used by the section list and the command menu). */
  jumpToSection: (id: SectionId) => void;
  /** Switch the template, persist it, and refresh preview, gallery and panel. */
  applyTemplate: (id: TemplateId) => void;
  /** Download the CV PDF in the current template and design. */
  downloadPdf: () => Promise<void>;
};

const tabButton = (label: string, selected: boolean, onClick: () => void, id: string, controls?: string): HTMLElement =>
  h("button", { type: "button", role: "tab", id, class: "seg-btn", "aria-selected": String(selected), tabindex: selected ? 0 : -1, "aria-controls": controls, onclick: onClick }, label);

/** Roving-tabindex arrow-key support for a tablist. */
const arrowNav = (list: HTMLElement): void => {
  list.addEventListener("keydown", (e) => {
    const k = (e as KeyboardEvent).key;
    if (k !== "ArrowRight" && k !== "ArrowLeft") return;
    const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    const at = tabs.indexOf(document.activeElement as HTMLElement);
    const next = tabs[(at + (k === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    next?.focus();
    next?.click();
    e.preventDefault();
  });
};

export const createEditor = (deps: EditorDeps): Editor => {
  let section: SectionId = "profile";
  let view: View = "edit";
  let rightTab: RightTab = "preview";
  let design: DesignSettings = loadDesign();
  let zoom: ZoomLevel = parseZoom(getPref("zoom"));
  let designOpen = false;
  const open = new Set<string>();

  const paper = h("div", { class: "paper paper-main", "aria-label": "CV preview" });
  const formHost = h("div", { class: "form-host" });
  const checklistHost = h("section", { class: "checklist", "aria-label": "Getting started" });
  const designDrawer = h("div", { class: "design-drawer", hidden: true, role: "dialog", "aria-label": "Design" });
  const previewScroll = h("div", { class: "preview-scroll" });
  const segmented = h("div", { class: "segmented", role: "group", "aria-label": "Workspace" });
  const rightTabs = h("div", { class: "right-tabs", role: "tablist", "aria-label": "Right panel" });
  const layout = h("div", { class: "workspace" });

  const ats = createAtsView({ getCv: deps.getCv, getDesign: () => design });

  const tailor = createTailorView({
    getCv: deps.getCv,
    run: (input) => deps.run("tailor", input),
    openLedger: deps.openLedger,
    onCvChanged: () => afterChange(),
  });

  const coverLetter = mountCoverLetter(h("div"), {
    getCv: deps.getCv,
    run: (input) => deps.run("cover_letter", input),
    openLedger: deps.openLedger,
  });

  const importView = mountImportView(h("div"), {
    run: (task, input) => deps.run(task, input),
    onReplace: (cv) => deps.replaceCv(cv),
    onCancel: () => setView("edit"),
  });

  // Design panel + section list + template gallery. They live in the left
  // column (panel/list) and below the workspace (gallery); the coordinator
  // wires them here because they need the live paper element.
  const designHost = h("div", { class: "design-panel-host" });
  const listHost = h("div", { class: "section-list-host" });
  const designPanel = mountDesignPanel(designHost, {
    design,
    paper,
    onChange: (d) => {
      design = d;
      renderPreview(paper, deps.getCv(), design);
      designPanel.updatePageFit(paper);
    },
    onTemplateChange: (id) => applyTemplate(id),
    onPhotoChanged: () => {
      renderPreview(paper, deps.getCv(), design);
      gallery.refresh();
    },
  });
  const sectionList = mountSectionList(listHost, {
    getCv: deps.getCv,
    onChanged: () => {
      afterChange();
      sectionList.refresh();
    },
    onEdit: (id) => jumpToSection(id),
    getActive: () => section,
  });
  const gallery = createTemplateGallery({
    getCv: deps.getCv,
    getDesign: () => design,
    onSelect: (id) => applyTemplate(id),
  });

  // Design lives in a drawer over the preview, not in the main scroll.
  const designCloseBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "Close design panel", onclick: () => setDesignOpen(false) }, icon("x"));
  designDrawer.append(
    h("div", { class: "design-drawer-head" }, h("h2", { class: "panel-title-sm" }, "Design"), designCloseBtn),
    designHost,
  );
  designDrawer.id = "design-drawer";

  const ai = (task: TaskKind, input: string, slot: HTMLElement, onAccept: (text: string) => void, button?: HTMLElement): void => {
    clear(slot);
    slot.append(skeleton("Thinking"));
    const finish = button ? startBusy(button) : undefined;
    void (async () => {
      try {
        const { result, entryId } = await deps.run(task, input);
        finish?.(true);
        clear(slot);
        slot.append(
          suggestionCard({
            before: input,
            result: result as AskResult,
            entryId,
            onAccept: (text) => {
              clear(slot);
              onAccept(text);
            },
            onReject: () => clear(slot),
            onOpenLedger: deps.openLedger,
          }),
        );
      } catch (e) {
        finish?.(false);
        clear(slot);
        slot.append(
          h(
            "div",
            { class: "inline-error", role: "alert" },
            icon("circle-alert"),
            h("p", null, describeError(e)),
            h("button", { type: "button", class: "btn", onclick: () => ai(task, input, slot, onAccept, button) }, icon("rotate-ccw"), "Retry"),
          ),
        );
      }
    })();
  };

  const renderChecklist = (): void => {
    clear(checklistHost);
    const cv = deps.getCv();
    const improved = deps.ledger.list().some((e) => e.task === "improve");
    const items: Array<[string, boolean, string]> = [
      ["Add your details", sectionComplete(cv, "profile"), "Name and email in Profile"],
      ["Improve a bullet", improved, "Use Improve on any bullet"],
      ["Download your PDF", getPref("pdf") === "done", "Top right"],
    ];
    const done = items.every((i) => i[1]);
    checklistHost.hidden = getPref("checklist") === "hidden" || (done && getPref("checklist-seen") === "done");
    if (checklistHost.hidden) return;
    if (done) setPref("checklist-seen", "done");
    checklistHost.append(
      h("div", { class: "checklist-head" }, h("h3", null, done ? "You are set" : "Getting started"), h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "Hide checklist", onclick: () => { setPref("checklist", "hidden"); renderChecklist(); } }, icon("x"))),
      h("ol", { class: "checklist-items" }, ...items.map(([label, ok, hint]) => h("li", { class: ok ? "is-done" : "" }, h("span", { class: ok ? "dot local" : "dot hollow", "aria-hidden": "true" }), h("span", null, label, h("span", { class: "sr-only" }, ok ? ": done" : ": not done yet")), h("span", { class: "muted" }, ok ? "done" : hint)))),
    );
  };

  const renderForm = (): void => {
    clear(formHost);
    // Section switch cross-fade (motion.css): restart the animation each time.
    formHost.style.animation = "none";
    void formHost.offsetWidth;
    formHost.style.animation = "";
    if (view === "tailor") {
      tailor.refresh();
      formHost.append(h("h2", { class: "panel-title" }, "Tailor to job"), tailor.el);
      return;
    }
    if (view === "cover") {
      coverLetter.refresh();
      formHost.append(h("h2", { class: "panel-title" }, "Cover letter"), coverLetter.el);
      return;
    }
    if (view === "import") {
      formHost.append(importView.el);
      return;
    }
    const title = section.startsWith("custom:") ? sectionLabel(deps.getCv(), section) : SECTION_LABELS[section as SectionKey];
    // Reorder buttons live here, next to the form title: the 240px rail is
    // too narrow for label + up + down + eye, and this keeps keyboard
    // reorder working (the rail keeps drag + the eye toggle).
    const order = resolveOrder(deps.getCv());
    const at = order.indexOf(section as SectionId);
    const move = (dir: -1 | 1): void => {
      const cv = deps.getCv();
      const current = resolveOrder(cv);
      const next = moveSectionInOrder(current, section as SectionId, dir);
      if (next.join() === current.join()) return;
      cv.order = next;
      afterChange();
      sectionList.refresh();
      renderForm();
    };
    const formHead = h(
      "div",
      { class: "form-head" },
      h("h2", { class: "panel-title" }, title),
      ...(section === "profile"
        ? []
        : [
            h("button", { type: "button", class: "btn btn-quiet btn-icon form-move is-up", "aria-label": `Move ${title} up`, disabled: at <= 0, onclick: () => move(-1) }, icon("chevron-down")),
            h("button", { type: "button", class: "btn btn-quiet btn-icon form-move", "aria-label": `Move ${title} down`, disabled: at === order.length - 1, onclick: () => move(1) }, icon("chevron-down")),
          ]),
    );
    formHost.append(formHead);
    if (isCvEmpty(deps.getCv())) {
      formHost.append(
        emptyState("Start with a blank CV", "Add your details below, or load the sample CV to see a finished example you can edit.", { label: "Load the sample CV", run: () => deps.loadSample() }),
      );
    }
    formHost.append(renderSection(section, { cv: deps.getCv(), changed: afterChange, rerender: renderForm, open, ai, loadSample: deps.loadSample }));
  };

  const segSlider = attachSlider(segmented);
  const segButtons = new Map<View, HTMLElement>();
  for (const [v, label] of [["edit", "Edit CV"], ["tailor", "Tailor to job"], ["cover", "Cover letter"], ["ats", "ATS view"], ["import", "Import"]] as Array<[View, string]>) {
    const btn = h("button", { type: "button", class: "seg-btn", "aria-pressed": "false", onclick: () => setView(v) }, label);
    segButtons.set(v, btn);
    segmented.append(btn);
  }

  const renderSegmented = (): void => {
    segButtons.forEach((btn, v) => btn.setAttribute("aria-pressed", String(view === v)));
    segSlider.move(segButtons.get(view));
  };

  const rtSlider = attachSlider(rightTabs);
  const rtButtons = new Map<RightTab, HTMLElement>();
  for (const [t, label, id, panel] of [["preview", "Preview", "rt-preview", "panel-preview"], ["ats", "ATS view", "rt-ats", "panel-ats"]] as Array<[RightTab, string, string, string]>) {
    const btn = tabButton(label, false, () => setRightTab(t), id, panel);
    rtButtons.set(t, btn);
    rightTabs.append(btn);
  }

  const renderRightTabs = (): void => {
    rtButtons.forEach((btn, t) => {
      btn.setAttribute("aria-selected", String(rightTab === t));
      btn.setAttribute("tabindex", rightTab === t ? "0" : "-1");
    });
    rtSlider.move(rtButtons.get(rightTab));
  };

  /* Mobile bottom tab bar (Edit / Preview / Design). Only visible under 900px
     (see components.css); on wide screens the rail, form and preview show together. */
  type MobilePanel = "edit" | "preview";
  let mobilePanel: MobilePanel = "edit";
  const mobileTabs = h("div", { class: "segmented bottom-tabs", role: "group", "aria-label": "Editor panels" });
  const mobileSlider = attachSlider(mobileTabs);
  const mobileTabBtns = new Map<MobilePanel, HTMLElement>();
  // preventDefault on mousedown: a mouse tap must not move focus to the tab
  // When the tall centre column hides, the browser's focus scroll-into-view
  // drags the page to the bottom. Keyboard Tab still reaches the buttons.
  const noFocusOnTap = (e: Event): void => e.preventDefault();
  for (const [p, label] of [["edit", "Edit"], ["preview", "Preview"]] as Array<[MobilePanel, string]>) {
    const btn = h("button", { type: "button", class: "seg-btn", "aria-pressed": String(mobilePanel === p), onmousedown: noFocusOnTap, onclick: () => setMobilePanel(p) }, label);
    mobileTabBtns.set(p, btn);
    mobileTabs.append(btn);
  }
  mobileTabs.append(h("button", { type: "button", class: "seg-btn", onmousedown: noFocusOnTap, onclick: () => { setMobilePanel("preview"); setDesignOpen(true); } }, "Design"));
  const paintMobileTabs = (): void => {
    mobileTabBtns.forEach((btn, p) => btn.setAttribute("aria-pressed", String(mobilePanel === p)));
    layout.classList.toggle("mobile-show-edit", mobilePanel === "edit");
    layout.classList.toggle("mobile-show-preview", mobilePanel === "preview");
    mobileSlider.move(mobileTabBtns.get(mobilePanel));
  };
  const setMobilePanel = (p: MobilePanel): void => {
    mobilePanel = p;
    if (p === "edit") setDesignOpen(false);
    paintMobileTabs();
    // Hiding the tall centre column makes the browser's scroll anchoring
    // jump the page to the bottom (templates section). Scroll after the next
    // frame's layout, so the anchoring adjustment does not override it.
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, 0)));
  };

  /** Page title follows the editor tab, so the tab and the browser tab agree. */
  const syncTitle = (): void => {
    document.title =
      view === "tailor"
        ? "Tailor to job · AI CV Coach"
        : view === "ats"
          ? "ATS view · AI CV Coach"
          : view === "cover"
            ? "Cover letter · AI CV Coach"
            : view === "import"
              ? "Import CV · AI CV Coach"
              : "Edit CV · AI CV Coach";
  };

  const paintRight = (): void => {
    previewPanel.hidden = rightTab !== "preview";
    atsPanel.hidden = rightTab !== "ats";
    ats.setActive(rightTab === "ats");
  };

  const setRightTab = (t: RightTab): void => {
    rightTab = t;
    if (t === "ats" && view === "edit") view = "ats";
    if (t === "preview" && view === "ats") view = "edit";
    renderSegmented();
    renderRightTabs();
    paintRight();
  };

  const setView = (v: View): void => {
    const was = view;
    view = v;
    if (v === "ats") rightTab = "ats";
    else if (was === "ats") rightTab = "preview";
    layout.classList.toggle("is-tailor", v === "tailor");
    renderSegmented();
    renderRightTabs();
    paintRight();
    renderForm();
    paintMobileTabs();
    syncTitle();
  };

  /** Page zoom for the preview: 75%, 100%, or fit to the column. Stored per device. */
  const zoomControl = h("div", { class: "zoom-control", role: "group", "aria-label": "Preview zoom" });
  const zoomBtns = new Map<ZoomLevel, HTMLElement>();
  const paintZoom = (): void => {
    zoomBtns.forEach((btn, z) => btn.setAttribute("aria-pressed", String(zoom === z)));
  };
  const applyZoom = (): void => {
    // Measure at 100% first: the paper is fluid, so its width is the column width.
    paper.style.setProperty("zoom", "1");
    requestAnimationFrame(() => {
      paper.style.setProperty("zoom", String(zoomScaleFor(zoom, previewScroll.clientWidth, paper.offsetWidth)));
    });
  };
  const setZoom = (z: ZoomLevel): void => {
    zoom = z;
    setPref("zoom", z);
    paintZoom();
    applyZoom();
  };
  for (const z of ["75", "100", "fit"] as ZoomLevel[]) {
    const btn = h("button", { type: "button", class: "seg-btn", "aria-pressed": String(zoom === z), onclick: () => setZoom(z) }, z === "fit" ? "Fit" : `${z}%`);
    zoomBtns.set(z, btn);
    zoomControl.append(btn);
  }
  window.addEventListener("resize", () => applyZoom());

  const designBtn = h("button", { type: "button", class: "btn btn-sm", "aria-expanded": "false", "aria-controls": "design-drawer", onclick: () => setDesignOpen(!designOpen) }, icon("sliders-horizontal"), "Design");
  const setDesignOpen = (openIt: boolean): void => {
    designOpen = openIt;
    designDrawer.hidden = !openIt;
    designBtn.setAttribute("aria-expanded", String(openIt));
    // Docked properties panel on very wide screens: the grid gains a 4th
    // column (see components.css); below that it slides over the canvas.
    layout.classList.toggle("has-props", openIt);
    if (openIt) {
      designPanel.updatePageFit(paper);
      // preventScroll: the drawer is a fixed overlay on mobile, so the
      // default focus scroll would drag the page behind it to the bottom.
      designCloseBtn.focus({ preventScroll: true });
    }
  };

  const previewPanel = h("div", { id: "panel-preview", role: "tabpanel", "aria-labelledby": "rt-preview" }, paper);
  const atsPanel = h("div", { id: "panel-ats", role: "tabpanel", "aria-labelledby": "rt-ats", hidden: true }, ats.el);

  /** Creative warning above the preview, with the one-click ATS-safe copy.
   * The same warning lives on the gallery cards; the editor shows it where
   * the template is actually being used. */
  const creativeNote = h("p", { class: "creative-note", hidden: true }, "Creative: looks great to people, may not parse well in job portals.");
  const atsCopyBtn = h(
    "button",
    {
      type: "button",
      class: "btn ats-copy-btn",
      hidden: true,
      onclick: () => {
        const target = TEMPLATE_META[design.template].atsCopy;
        if (target) applyTemplate(target);
      },
    },
    "Make an ATS-safe copy",
  );
  const creativeNoteWrap = h("div", { class: "creative-note-wrap", hidden: true }, creativeNote, atsCopyBtn);
  const paintCreativeNote = (): void => {
    const meta = TEMPLATE_META[design.template];
    const show = meta.family === "creative" && meta.atsCopy !== null;
    creativeNoteWrap.hidden = !show;
    creativeNote.hidden = !show;
    atsCopyBtn.hidden = !show;
    if (show && meta.atsCopy) atsCopyBtn.textContent = `Make an ATS-safe copy (${TEMPLATE_META[meta.atsCopy].name})`;
  };

  const afterChange = (): void => {
    renderPreview(paper, deps.getCv(), design);
    ats.update();
    sectionList.refresh();
    renderChecklist();
    designPanel.updatePageFit(paper);
    deps.onChanged();
    applyZoom();
  };

  const renderAll = (): void => {
    // Single source of truth for the design is the persisted copy: re-read
    // it on every full render, so the editor can never show a template that
    // differs from what is stored (regression guard for the Prompt 6
    // template-flip report: a mode switch must never change the template).
    design = loadDesign();
    sectionList.refresh();
    syncDocName();
    renderSectionSelect();
    renderSegmented();
    renderRightTabs();
    renderForm();
    renderPreview(paper, deps.getCv(), design);
    renderChecklist();
    ats.update();
    designPanel.setDesign(design);
    sectionList.refresh();
    gallery.refresh();
    paintCreativeNote();
    paintMobileTabs();
    syncTitle();
  };

  /** Switch template, persist it, and refresh every surface that shows it. */
  const applyTemplate = (id: TemplateId): void => {
    design = { ...design, template: id };
    saveDesign(design);
    designPanel.setDesign(design);
    renderPreview(paper, deps.getCv(), design);
    gallery.refresh();
    designPanel.updatePageFit(paper);
    paintCreativeNote();
    ats.update();
  };

  /** Jump to a section's form from the section list or the command menu. */
  const jumpToSection = (id: SectionId): void => {
    if (view !== "edit") setView("edit");
    section = id;
    sectionList.refresh();
    renderSectionSelect();
    renderForm();
    formHost.scrollIntoView({ block: "nearest" });
  };

  /** On mobile the rail becomes this dropdown (see components.css). */
  const sectionSelect = h("select", {
    class: "ui-select section-select",
    "aria-label": "Section",
    onchange: () => jumpToSection(sectionSelect.value as SectionId),
  }) as HTMLSelectElement;
  const renderSectionSelect = (): void => {
    const cv = deps.getCv();
    const ids: SectionId[] = ["profile", ...resolveOrder(cv)];
    sectionSelect.replaceChildren(...ids.map((id) => h("option", { value: id }, id === "profile" ? "Profile" : sectionLabel(cv, id))));
    sectionSelect.value = ids.includes(section) ? section : "profile";
  };

  const downloadPdf = async (): Promise<void> => {
    try {
      const cv = deps.getCv();
      const { buildCvPdf, pdfFileName } = await import("../cv/pdf");
      buildCvPdf(cv, design).save(pdfFileName(cv));
      setPref("pdf", "done");
      renderChecklist();
      toast("PDF downloaded");
    } catch {
      toast("Could not create the PDF. Check for unusual characters, then try again.");
    }
  };

  const menu = (trigger: HTMLElement, focus: boolean): void => {
    let pop: { close: () => void } | undefined;
    const item = (label: string, ic: Parameters<typeof icon>[0], run: () => void, disabled = false): HTMLElement =>
      h("button", { type: "button", role: "menuitem", class: "menu-item", disabled, onclick: () => { pop?.close(); run(); } }, icon(ic), label);
    pop = openPopover(trigger, h("div", null, item("Undo", "undo-2", deps.undo, !deps.canUndo()), item("Redo", "redo-2", deps.redo, !deps.canRedo()), item("Load sample CV", "file-text", deps.loadSample), item("My data", "upload", deps.openData), item("How it works", "info", deps.goLanding), item("Toggle theme", "sun", () => toggleTheme()), item("Privacy ledger", "list", () => deps.openLedger())), { menu: true, focus });
  };

  const moreBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "More actions", "aria-haspopup": "menu", "aria-expanded": "false", onclick: (e: Event) => menu(moreBtn, (e as MouseEvent).detail === 0) }, icon("ellipsis"));
  const pdfBtn = h("button", { type: "button", class: "btn btn-primary pdf-btn", onclick: () => void downloadPdf() }, icon("download"), h("span", { class: "pdf-label" }, "Download PDF"));

  // One shared top bar for both editors (shell.ts): logo · name · mode ·
  // save status · theme toggle · ⋯ · primary. Undo/redo live on
  // Ctrl/Cmd+Z and in the ⋯ menu; the ledger lives in the ⋯ menu too.
  const appBar = createAppBar({
    mode: "cv",
    onSwitchMode: () => deps.goPortfolio(),
    onGoLanding: deps.goLanding,
    docName: {
      get: () => deps.getCv().profile.fullName,
      set: (v) => {
        deps.getCv().profile.fullName = v;
        afterChange();
      },
      label: "Document name",
      placeholder: "Untitled CV",
    },
    savedLabel: deps.savedLabel,
    moreBtn,
    primaryBtn: pdfBtn,
    offline: deps.offline,
  });
  const syncDocName = appBar.syncDocName;
  // The checklist's "Improve a bullet" item follows the ledger.
  deps.ledger.subscribe(() => renderChecklist());

  previewScroll.append(previewPanel, atsPanel);
  layout.append(
    h("section", { class: "app-rail", "aria-label": "Sections and getting started" }, listHost, checklistHost),
    h(
      "section",
      { class: "workspace-centre", id: "mobile-panel-edit", "aria-label": "Editor" },
      h("div", { class: "section-select-wrap" }, sectionSelect),
      segmented,
      h("div", { class: "card editor-card" }, formHost),
    ),
    h(
      "section",
      { class: "workspace-right", id: "mobile-panel-preview", "aria-label": "Preview and ATS view" },
      h("div", { class: "preview-head" }, rightTabs, zoomControl, designBtn),
      h("p", { class: "stays-note" }, "Your CV stays in this browser."),
      creativeNoteWrap,
      previewScroll,
    ),
    // Properties panel: a 4th grid column when docked (≥1680px), an overlay
    // over the canvas below that, a bottom sheet on mobile (components.css).
    designDrawer,
  );

  const gallerySection = h("section", { class: "gallery-section", "aria-label": "Templates" }, h("h2", { class: "panel-title" }, "Templates"), gallery.el);

  const main = h("main", { id: "main", class: "editor-main wrap", tabindex: -1 }, layout, gallerySection, mobileTabs);
  arrowNav(rightTabs);
  const el = h("div", { class: "editor-view", hidden: true }, appBar.el, main);

  renderSegmented();
  renderRightTabs();
  paintZoom();
  renderAll();
  applyZoom();

  const expandFirst = (): void => {
    const first = deps.getCv().experience[0];
    if (first) open.add(first.id);
    renderForm();
  };

  return { el, renderAll, afterChange, expandFirst, jumpToSection, applyTemplate, downloadPdf };
};
