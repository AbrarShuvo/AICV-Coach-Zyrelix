import { h } from "./dom";
import { icon } from "./icons";

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])';

export type Sheet = { el: HTMLElement; body: HTMLElement; foot: HTMLElement; open: () => void; close: () => void; isOpen: () => boolean };

/** Side sheet with a dimmed backdrop, a focus trap, Escape to close, and focus restored to the opener. */
export const createSheet = (title: string, options: { full?: boolean } = {}): Sheet => {
  const id = `sheet-${Math.random().toString(36).slice(2, 7)}`;
  const body = h("div", { class: "sheet-body" });
  const foot = h("div", { class: "sheet-foot" });
  const closeBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `Close ${title}`, onclick: () => close() }, icon("x"));
  const panel = h(
    "div",
    { class: options.full ? "sheet full" : "sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": id },
    h("div", { class: "sheet-head" }, h("h2", { id }, title), closeBtn),
    body,
    foot,
  );
  const scrim = h("div", { class: "scrim", onclick: () => close() });
  const el = h("div", { class: "sheet-root", hidden: true }, scrim, panel);
  let opener: Element | null = null;

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      last.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === last) {
      first.focus();
      e.preventDefault();
    }
  };

  function open(): void {
    if (!el.hidden) return;
    opener = document.activeElement;
    el.hidden = false;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey, true);
    closeBtn.focus();
  }
  function close(): void {
    if (el.hidden) return;
    el.hidden = true;
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onKey, true);
    if (opener instanceof HTMLElement) opener.focus();
    opener = null;
  }
  return { el, body, foot, open, close, isOpen: () => !el.hidden };
};
