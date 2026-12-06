export type View = "landing" | "editor" | "portfolio" | "templates";

/**
 * A returning visitor with a saved CV skips the landing page and lands in the editor.
 * An explicit hash always wins, so the landing page stays reachable via "How it works".
 */
export const chooseInitialView = (hash: string, hasSavedCv: boolean): View => {
  if (hash === "#/portfolio") return "portfolio";
  if (hash === "#/templates") return "templates";
  if (hash === "#/editor") return "editor";
  if (hash === "#/") return "landing";
  return hasSavedCv ? "editor" : "landing";
};

export const hashFor = (view: View): string => (view === "editor" ? "#/editor" : view === "portfolio" ? "#/portfolio" : view === "templates" ? "#/templates" : "#/");
