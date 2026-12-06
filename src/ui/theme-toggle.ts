import { h } from "./dom";
import { icon } from "./icons";
import { resolvedTheme, toggleTheme } from "./theme";

/** 44px sun/moon button. aria-pressed is true while dark mode is on. */
export const themeToggle = (): HTMLElement => {
  const btn = h("button", { type: "button", class: "btn btn-quiet btn-icon theme-toggle", "aria-label": "Dark mode", "aria-pressed": "false" });
  const paint = (): void => {
    const dark = resolvedTheme() === "dark";
    btn.setAttribute("aria-pressed", String(dark));
    btn.setAttribute("data-tip", dark ? "Switch to light" : "Switch to dark");
    btn.replaceChildren(icon(dark ? "sun" : "moon"));
  };
  btn.addEventListener("click", () => {
    toggleTheme();
  });
  window.addEventListener("themechange", paint);
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", paint);
  paint();
  return btn;
};
