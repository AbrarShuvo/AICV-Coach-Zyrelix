import { h } from "./dom";

let host: HTMLElement | undefined;

type ToastOptions = { action?: { label: string; run: () => void }; ms?: number };

/** Short confirmation message, announced politely. An optional action (such as Undo) keeps it up a little longer. */
export const toast = (message: string, options: ToastOptions = {}): void => {
  if (!host) {
    host = h("div", { class: "toasts", role: "status", "aria-live": "polite" });
    document.body.append(host);
  }
  const el = h("div", { class: "toast" }, h("span", null, message));
  const remove = (): void => el.remove();
  if (options.action) {
    const { label, run } = options.action;
    el.append(h("button", { type: "button", class: "toast-action", onclick: () => { run(); remove(); } }, label));
  }
  host.append(el);
  window.setTimeout(remove, options.ms ?? (options.action ? 7000 : 3500));
};

/**
 * Remove every toast currently on screen. Call it when the data a toast was
 * describing is replaced (load sample/minimal, JSON import, undo/redo), so a
 * point-in-time hint such as a validation warning never outlives the state it
 * was computed from.
 */
export const dismissToasts = (): void => {
  host?.replaceChildren();
};
