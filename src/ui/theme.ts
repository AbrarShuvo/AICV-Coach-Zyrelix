import { getPref, setPref } from "./prefs";

export type Theme = "light" | "dark";

/** Dark-first: with no saved choice the app opens dark, whatever the OS says. */
const systemTheme = (): Theme => "dark";

/** The theme in effect right now: an explicit choice if one was made, otherwise the OS setting. */
export const resolvedTheme = (): Theme => {
  const attr = document.documentElement.getAttribute("data-theme");
  return attr === "light" || attr === "dark" ? attr : systemTheme();
};

export const applyTheme = (theme: Theme | undefined): void => {
  const root = document.documentElement;
  if (theme) root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
  window.dispatchEvent(new CustomEvent("themechange"));
};

/** Applies a saved choice (public/theme-init.js already did this before first paint). */
export const initTheme = (): void => {
  const saved = getPref("theme");
  applyTheme(saved === "light" || saved === "dark" ? saved : undefined);
};

/** Light and dark only. Returns the new theme. Colours cross-fade for 150ms unless motion is reduced. */
export const toggleTheme = (): Theme => {
  const next: Theme = resolvedTheme() === "dark" ? "light" : "dark";
  const root = document.documentElement;
  root.classList.add("theme-anim");
  window.setTimeout(() => root.classList.remove("theme-anim"), 220);
  setPref("theme", next);
  applyTheme(next);
  return next;
};
