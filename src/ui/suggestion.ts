import { h } from "./dom";
import { icon } from "./icons";
import { openPopover } from "./popover";
import { diffChips, receiptFor } from "../ai/present";
import type { AskResult } from "../ai/types";

/** Where it ran, in its semantic colour and always with a text label. */
export const sourceTag = (r: Pick<AskResult, "sentToCloud" | "removed"> & { demo?: boolean }): HTMLElement => {
  const receipt = receiptFor(r);
  if (receipt.tone === "neutral") return h("span", { class: "tag" }, h("span", { class: "dot", "aria-hidden": "true" }), receipt.label);
  return h("span", { class: "tag cloud" }, h("span", { class: "dot cloud", "aria-hidden": "true" }), receipt.label);
};

const WHY = {
  demo: "Demo mode is on, so a built-in fake AI answered. Nothing was sent anywhere.",
  cloud: "Before sending, your name, email, phone, links and address were replaced with placeholders in your browser, then restored in the reply. Removal is best-effort, so the ledger shows the exact text sent. A plain-code check then looked for new numbers, tools or names in the rewrite.",
} as const;

const infoButton = (result: AskResult): HTMLElement => {
  const btn = h("button", { type: "button", class: "btn btn-quiet btn-icon info-btn", "aria-label": "What was sent?", "aria-expanded": "false" }, icon("info"));
  btn.addEventListener("click", (e) => {
    const key = receiptFor(result).tone === "neutral" ? "demo" : "cloud";
    openPopover(btn, h("div", null, h("h3", null, "What was sent"), h("p", null, result.reason), h("p", { class: "muted" }, WHY[key])), { focus: (e as MouseEvent).detail === 0 });
  });
  return btn;
};

type Options = {
  before: string;
  result: AskResult;
  entryId?: string;
  onAccept: (text: string) => void;
  onReject: () => void;
  onOpenLedger: (entryId?: string) => void;
};

/** Before/after card: semantic badge, privacy explanation, diff chips, honest receipt, Accept and Reject. */
export const suggestionCard = ({ before, result, entryId, onAccept, onReject, onOpenLedger }: Options): HTMLElement => {
  const receipt = receiptFor(result);
  const chips = diffChips(before, result.text);
  return h(
    "div",
    { class: "suggestion", role: "group", "aria-label": "AI suggestion" },
    h("div", { class: "suggestion-head" }, sourceTag(result), infoButton(result)),
    h(
      "div",
      { class: "diff" },
      h("div", null, h("h4", null, "Before"), h("p", { class: "old" }, before)),
      h("div", null, h("h4", null, "After"), h("p", { class: "new" }, result.text)),
    ),
    chips.length ? h("ul", { class: "chips", "aria-label": "What changed" }, ...chips.map((c, i) => h("li", { class: c.tone === "warn" ? "tag warn" : "tag local", style: `--i:${i}` }, c.label))) : null,
    chips.some((c) => c.label === "+ metric placeholder") ? h("p", { class: "muted" }, "Replace [metric] with a real number, or delete it. The coach will not invent one for you.") : null,
    result.warnings.length ? h("ul", { class: "warnings", role: "alert" }, ...result.warnings.map((w) => h("li", null, w))) : null,
    h("p", { class: "receipt mono" }, receipt.text),
    h(
      "div",
      { class: "suggestion-actions" },
      h("button", { type: "button", class: "btn btn-primary", onclick: () => onAccept(result.text) }, icon("check"), "Accept"),
      h("button", { type: "button", class: "btn", onclick: onReject }, "Reject"),
      h("button", { type: "button", class: "link-btn", onclick: () => onOpenLedger(entryId) }, "See what was sent"),
    ),
  );
};
