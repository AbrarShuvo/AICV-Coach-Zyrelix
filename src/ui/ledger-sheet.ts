import { h, clear } from "./dom";
import { createSheet } from "./sheet";
import { highlightPlaceholders } from "../ai/present";
import { loadPhoto } from "../cv/photo";
import type { Ledger } from "../ai/ledger";
import type { LedgerEntry, TaskKind } from "../ai/types";

const TASK_LABEL: Record<TaskKind, string> = {
  improve: "Improve bullet",
  summary: "Write summary",
  tailor: "Tailor to job",
  import: "Import CV",
  cover_letter: "Cover letter",
  portfolio_hero: "Portfolio hero line",
  portfolio_bio: "Portfolio bio",
  portfolio_case_study: "Portfolio case study",
  portfolio_order: "Portfolio project order",
};

/** Payload text with redaction placeholders marked in gold. Shared with the landing-page sample. */
export const payloadView = (text: string): HTMLElement => {
  const pre = h("pre", { class: "payload" });
  for (const seg of highlightPlaceholders(text)) pre.append(seg.placeholder ? h("mark", { class: "ph" }, seg.text) : seg.text);
  return pre;
};

const labelFor = (e: Pick<LedgerEntry, "demo">): { cls: string; dot: string; text: string } =>
  e.demo ? { cls: "tag", dot: "dot", text: "Demo AI" } : { cls: "tag cloud", dot: "dot cloud", text: "Sent to AI" };

const bytes = (s: string): number => new TextEncoder().encode(s).length;

const entryView = (e: LedgerEntry): HTMLElement => {
  const label = labelFor(e);
  return h(
    "li",
    { class: "timeline-item is-cloud", id: `ledger-${e.id}` },
    h("span", { class: `${label.dot} timeline-dot`, "aria-hidden": "true" }),
    h(
      "div",
      { class: "timeline-card" },
      h("div", { class: "timeline-head" }, h("span", { class: label.cls }, h("span", { class: label.dot, "aria-hidden": "true" }), label.text), h("span", { class: "mono" }, `${new Date(e.at).toLocaleTimeString()}, ${TASK_LABEL[e.task] ?? e.task}`)),
      h("p", { class: "muted" }, e.reason),
      e.sentToCloud && !e.demo
        ? h(
            "div",
            null,
            h("p", { class: "mono" }, `${bytes(e.sentToCloud)} bytes sent, removed: ${e.removed.join(", ") || "nothing found"}. Best-effort, so check the text.`),
            payloadView(e.sentToCloud),
          )
        : h("p", { class: e.demo ? "mono" : "mono local-note" }, e.demo ? "Demo mode: a fake AI answered. Nothing was sent anywhere." : "Nothing was sent."),
    ),
  );
};

/** Side sheet with a dimmed backdrop, focus trap and a timeline of every AI action. */
export const createLedgerSheet = (ledger: Ledger): { el: HTMLElement; open: () => void; openAt: (id?: string) => void } => {
  const sheet = createSheet("Privacy ledger");
  const list = h("ol", { class: "timeline" });
  const confirmHost = h("div");
  /** The photo is not an AI action, so it has no ledger entry. But the ledger
   * is where the user checks what left the browser, so it notes the photo here. */
  const photoNote = h("p", { class: "mono local-note", hidden: true }, "Profile photo: stays in your browser. Never sent to the AI.");
  const refreshPhotoNote = (): void => {
    photoNote.hidden = loadPhoto() === null;
  };

  const render = (entries: LedgerEntry[]): void => {
    clear(list);
    if (entries.length === 0) {
      list.append(h("li", { class: "empty-state" }, h("p", null, "No AI actions yet."), h("p", { class: "muted" }, "Every Improve, Summary, Tailor, Import and Cover letter action is listed here with and exactly what was sent to the AI.")));
      return;
    }
    entries.forEach((e) => list.append(entryView(e)));
  };

  sheet.body.append(h("p", { class: "muted" }, "Every AI action, with the exact text that was sent to an AI model via OpenRouter (after your details were removed). Rewrites go to the AI; keyword scores, the ATS check and PDF export never do."), photoNote, list);

  const clearBtn = h("button", { type: "button", class: "btn", onclick: () => {
    confirmHost.replaceChildren(
      h("div", { class: "confirm-box", role: "alertdialog", "aria-label": "Confirm clearing the ledger" },
        h("p", null, "Clear the whole ledger? This cannot be undone."),
        h("div", { class: "row" },
          h("button", { type: "button", class: "btn btn-warn", onclick: () => { ledger.clear(); confirmHost.replaceChildren(); } }, "Yes, clear it"),
          h("button", { type: "button", class: "btn", onclick: () => confirmHost.replaceChildren() }, "Cancel"))),
    );
  } }, "Clear ledger");
  sheet.foot.append(clearBtn, confirmHost);

  ledger.subscribe(render);
  render(ledger.list());

  const openAt = (id?: string): void => {
    refreshPhotoNote();
    sheet.open();
    if (!id) return;
    const target = list.querySelector<HTMLElement>(`#ledger-${CSS.escape(id)}`);
    if (!target) return;
    target.scrollIntoView({ block: "center" });
  };

  return { el: sheet.el, open: () => { refreshPhotoNote(); sheet.open(); }, openAt };
};
