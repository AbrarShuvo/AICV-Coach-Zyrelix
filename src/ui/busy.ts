import { h } from "./dom";
import { icon } from "./icons";
import { reducedMotion } from "./motion";

/**
 * Swaps a button's label for three dots while work runs, keeping its width stable, then shows a brief
 * check on success. Returns a function to call with the outcome.
 */
export const startBusy = (btn: HTMLElement): ((ok: boolean) => void) => {
  const original = [...btn.childNodes];
  btn.style.minWidth = `${btn.offsetWidth}px`;
  btn.classList.add("is-busy");
  btn.setAttribute("aria-busy", "true");
  btn.setAttribute("disabled", "");
  btn.replaceChildren(h("span", { class: "dots", "aria-hidden": "true" }, h("i"), h("i"), h("i")), h("span", { class: "sr-only" }, "Working"));

  return (ok: boolean): void => {
    const restore = (): void => {
      btn.replaceChildren(...original);
      btn.classList.remove("is-busy", "is-done");
      btn.removeAttribute("aria-busy");
      btn.removeAttribute("disabled");
      btn.style.minWidth = "";
    };
    if (!ok || reducedMotion()) {
      restore();
      return;
    }
    btn.classList.remove("is-busy");
    btn.classList.add("is-done");
    btn.replaceChildren(icon("check"), h("span", { class: "sr-only" }, "Done"));
    window.setTimeout(restore, 900);
  };
};
