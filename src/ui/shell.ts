import { h } from "./dom";
import { brandMark } from "./icons";
import { themeToggle } from "./theme-toggle";

/**
 * Shared app-shell pieces for the CV and Portfolio editors (one shell, §1).
 * Pure helpers live here so they are unit-testable; the DOM builders only
 * run in the browser.
 */

export type ZoomLevel = "75" | "100" | "fit";

/** Scale for a preview zoom level. "fit" scales the paper to the container width, never above 100%. Pure. */
export const zoomScaleFor = (zoom: ZoomLevel, containerWidth: number, paperWidth: number): number => {
  if (zoom === "75") return 0.75;
  if (zoom === "100") return 1;
  if (containerWidth <= 0 || paperWidth <= 0) return 1;
  return Math.min(1, containerWidth / paperWidth);
};

/** The command-menu shortcut as the user's platform shows it: ⌘K on Mac, Ctrl+K elsewhere. Pure. */
export const shortcutLabel = (platform = ""): string => (/mac/i.test(platform) ? "⌘K" : "Ctrl+K");

export type ShellMode = "cv" | "portfolio";

/**
 * The CV | Portfolio mode switch in the top bar. One segmented control,
 * aria-pressed on the active mode; switching calls onSwitch and never
 * reloads the page.
 */
export const modeSwitch = (current: ShellMode, onSwitch: (mode: ShellMode) => void): HTMLElement => {
  const el = h("div", { class: "segmented mode-switch", role: "group", "aria-label": "Editor" });
  const cvBtn = h(
    "button",
    { type: "button", class: "seg-btn", "aria-pressed": String(current === "cv"), onclick: () => { if (current !== "cv") onSwitch("cv"); } },
    "CV",
  );
  const pfBtn = h(
    "button",
    { type: "button", class: "seg-btn", "aria-pressed": String(current === "portfolio"), onclick: () => { if (current !== "portfolio") onSwitch("portfolio"); } },
    "Portfolio",
  );
  el.append(cvBtn, pfBtn);
  return el;
};

/** Parses a stored zoom preference; anything unknown falls back to 100%. Pure. */
export const parseZoom = (value: string | undefined): ZoomLevel =>
  value === "75" || value === "fit" ? value : "100";

export type AppBarOpts = {
  mode: ShellMode;
  onSwitchMode: (mode: ShellMode) => void;
  onGoLanding: () => void;
  /** Document name: read on sync, written on input. */
  docName: { get: () => string; set: (v: string) => void; label: string; placeholder: string };
  savedLabel: HTMLElement;
  moreBtn: HTMLElement;
  primaryBtn: HTMLElement;
  /** Optional extra action between ⋯ and the primary (Portfolio: "Preview in new tab"). */
  secondaryBtn?: HTMLElement;
  offline?: HTMLElement;
};

export type AppBar = {
  el: HTMLElement;
  /** Sync the name input from the document, unless the user is typing in it. */
  syncDocName: () => void;
};

/**
 * The ONE top bar both editors share (56px, §1): logo · document name ·
 * CV | Portfolio · save status · theme toggle · ⋯ menu · primary button.
 * Identical in both modes. Undo/redo live on keyboard shortcuts and in the
 * ⋯ menu; the privacy ledger lives in the ⋯ menu too. The bar carries
 * nothing else, so it fits at 390px without hiding controls.
 */
export const createAppBar = (opts: AppBarOpts): AppBar => {
  const docNameInput = h("input", {
    type: "text",
    class: "doc-name",
    "aria-label": opts.docName.label,
    placeholder: opts.docName.placeholder,
    autocomplete: "off",
    oninput: () => opts.docName.set((docNameInput as HTMLInputElement).value),
  }) as HTMLInputElement;
  const syncDocName = (): void => {
    if (document.activeElement !== docNameInput) docNameInput.value = opts.docName.get();
  };

  const el = h(
    "header",
    { class: "app-bar" },
    h(
      "div",
      { class: "app-bar-inner" },
      h("button", { type: "button", class: "brand-btn", onclick: opts.onGoLanding, "aria-label": "AI CV Coach, back to the intro" }, brandMark(), h("span", { class: "wordmark" }, "AI CV Coach")),
      docNameInput,
      modeSwitch(opts.mode, opts.onSwitchMode),
      h("div", { class: "app-bar-actions" }, opts.offline ?? null, opts.savedLabel, themeToggle(), opts.moreBtn, opts.secondaryBtn ?? null, opts.primaryBtn),
    ),
  );
  syncDocName();
  return { el, syncDocName };
};
