import { h } from "./dom";

/** Saves text as a file in the browser, without any server. */
export const downloadText = (filename: string, text: string, mime = "application/json"): void => {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = h("a", { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
