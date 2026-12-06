import { h } from "./dom";
import { openPopover } from "./popover";
import { isMock } from "../ai/mock";

export type PillState = { dot: "cloud" | "idle"; label: string; heading: string; body: string };

/** Honest status copy: AI actions always go to an AI model via OpenRouter, with personal details removed first. */
export const pillState = (mock: boolean): PillState =>
  mock
    ? { dot: "idle", label: "Demo mode", heading: "Demo mode", body: "A fake AI answers instantly and nothing is sent anywhere. Unset VITE_USE_MOCK to use the real AI." }
    : {
        dot: "cloud",
        label: "AI sends redacted text",
        heading: "How AI actions work",
        body: "Improve, Summary and Tailor send your text to an AI model through OpenRouter, via this site's server. Your name, email, phone, links and address are replaced with placeholders in your browser first. That removal is best-effort, so the privacy ledger shows the exact text sent. Keyword scores, the ATS check and PDF export run in your browser and send nothing.",
      };

/** One status pill in the top bar. The details live in its popover, not on the page. */
export const createStatusPill = (): { el: HTMLElement } => {
  const st = pillState(isMock());
  const dot = h("span", { class: `dot ${st.dot === "idle" ? "" : st.dot}`.trim(), "aria-hidden": "true" });
  const el = h("button", { type: "button", class: "status-pill", "aria-haspopup": "dialog", "aria-expanded": "false" }, dot, h("span", { class: "pill-label" }, st.label));
  el.addEventListener("click", (e) => {
    openPopover(el, h("div", { class: "status-pop" }, h("h3", null, st.heading), h("p", { class: "muted" }, st.body)), { focus: (e as MouseEvent).detail === 0 });
  });
  return { el };
};
