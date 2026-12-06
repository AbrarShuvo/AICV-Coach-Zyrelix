import "../styles/cover-letter.css";
import { h, clear, skeleton } from "./dom";
import { icon } from "./icons";
import { sourceTag } from "./suggestion";
import { startBusy } from "./busy";
import { receiptFor } from "../ai/present";
import { cvToPlainText } from "../cv/text";
import { loadDesign } from "../cv/design";
import { describeError } from "../ai/errors";
import { toast } from "./toast";
import type { RunResult } from "./tailor";
import type { CvData } from "../cv/types";

export const COVER_LETTER_NOTE = "A cover letter only uses what your CV and the job post say. Anything else is flagged, not quietly added.";

export type CoverTone = "plain" | "warm" | "formal";
export type CoverLength = "short" | "standard";

const MIN_JOB_CHARS = 40;

/**
 * Input for the cover_letter task, in the exact contract the server implements:
 * tone and length lines, then the redacted CV, then the job post.
 * getAsk() redacts the CV before anything is sent.
 */
export const buildCoverLetterInput = (tone: CoverTone, length: CoverLength, cvText: string, jobPost: string): string =>
  `TONE: ${tone}\nLENGTH: ${length}\n--- CV ---\n${cvText}\n--- JOB ---\n${jobPost}`;

type Deps = {
  getCv: () => CvData;
  /** Runs the cover_letter task through the redact, send and verify pipeline and records it in the ledger. */
  run: (input: string) => Promise<RunResult>;
  openLedger: (entryId?: string) => void;
};

/** Cover letter tool: redacted CV + job post in, editable letter out, PDF in the CV template style. */
export const mountCoverLetter = (container: HTMLElement, { getCv, run, openLedger }: Deps): { el: HTMLElement; refresh: () => void } => {
  let tone: CoverTone = "plain";
  let length: CoverLength = "standard";
  let busy = false;

  const job = h("textarea", { id: "cover-job", rows: 8, placeholder: "Paste the job post here" }) as HTMLTextAreaElement;
  const toneSelect = h(
    "select",
    { id: "cover-tone", "aria-label": "Tone" },
    h("option", { value: "plain" }, "Plain"),
    h("option", { value: "warm" }, "Warm"),
    h("option", { value: "formal" }, "Formal"),
  ) as HTMLSelectElement;
  const lengthSelect = h(
    "select",
    { id: "cover-length", "aria-label": "Length" },
    h("option", { value: "short" }, "Short"),
    h("option", { value: "standard" }, "Standard"),
  ) as HTMLSelectElement;
  const resultHost = h("div", { class: "slot", "aria-live": "polite" });
  const generate = h("button", { type: "button", class: "btn btn-primary" }, icon("wand-sparkles"), "Generate cover letter") as HTMLButtonElement;

  toneSelect.addEventListener("change", () => {
    tone = (toneSelect.value as CoverTone) || "plain";
  });
  lengthSelect.addEventListener("change", () => {
    length = (lengthSelect.value as CoverLength) || "standard";
  });

  const downloadPdf = (letter: HTMLTextAreaElement): void => {
    void (async () => {
      try {
        const { buildCoverLetterPdf, coverPdfFileName } = await import("../cv/cover-pdf");
        const cv = getCv();
        buildCoverLetterPdf(letter.value, cv, loadDesign()).save(coverPdfFileName(cv));
        toast("Cover letter PDF downloaded");
      } catch {
        toast("Could not create the PDF. Check for unusual characters, then try again.");
      }
    })();
  };

  const renderResult = ({ result, entryId }: RunResult): void => {
    clear(resultHost);
    const letter = h("textarea", { class: "cover-text", rows: 14, value: result.text, "aria-label": "Cover letter, editable" }) as HTMLTextAreaElement;
    const flagged = result.warnings.length > 0;
    resultHost.append(
      h(
        "div",
        { class: "suggestion", role: "group", "aria-label": "Cover letter" },
        h("div", { class: "suggestion-head" }, sourceTag(result), h("span", { class: "muted" }, result.reason)),
        flagged
          ? h(
              "div",
              null,
              h("p", { class: "fit-nofit" }, "Needs review. This letter was not shown as clean."),
              h("ul", { class: "warnings", role: "alert" }, ...result.warnings.map((w) => h("li", null, w))),
            )
          : null,
        letter,
        h("p", { class: "receipt mono" }, receiptFor(result).text),
        h("p", { class: "muted" }, COVER_LETTER_NOTE),
        h(
          "div",
          { class: "cover-actions" },
          h("button", { type: "button", class: "btn", onclick: () => downloadPdf(letter) }, icon("download"), "Download PDF"),
          h("button", { type: "button", class: "link-btn", onclick: () => openLedger(entryId) }, "See what was sent"),
        ),
      ),
    );
  };

  const start = (): void => {
    if (busy) return;
    const cvText = cvToPlainText(getCv());
    if (!cvText.trim()) {
      resultHost.replaceChildren(h("p", { class: "muted" }, "Add some CV content first, so there is something to write about."));
      return;
    }
    if (job.value.trim().length < MIN_JOB_CHARS) {
      resultHost.replaceChildren(h("p", { class: "muted" }, "Paste a job post first (at least a couple of sentences)."));
      return;
    }
    busy = true;
    const finish = startBusy(generate);
    resultHost.replaceChildren(skeleton("Thinking"));
    void run(buildCoverLetterInput(tone, length, cvText, job.value.trim()))
      .then((r) => {
        finish(true);
        renderResult(r);
      })
      .catch((e: unknown) => {
        finish(false);
        resultHost.replaceChildren(
          h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, describeError(e)), h("button", { type: "button", class: "btn", onclick: start }, icon("rotate-ccw"), "Retry")),
        );
      })
      .finally(() => {
        busy = false;
      });
  };
  generate.addEventListener("click", start);

  const el = h(
    "div",
    { class: "cover-letter" },
    h("p", { class: "note", role: "note" }, icon("info"), COVER_LETTER_NOTE),
    h("div", { class: "field" }, h("label", { for: "cover-job" }, "Job post"), job),
    h(
      "div",
      { class: "cover-row" },
      h("div", { class: "field" }, h("label", { for: "cover-tone" }, "Tone"), toneSelect),
      h("div", { class: "field" }, h("label", { for: "cover-length" }, "Length"), lengthSelect),
    ),
    h("p", { class: "mono note-line" }, "Name, email, phone and links are removed before anything goes to the cloud. The job post is sent as pasted."),
    h("div", { class: "row" }, generate),
    resultHost,
  );

  container.append(el);
  // Nothing live to refresh: the letter is generated on demand from the current CV.
  return { el, refresh: () => undefined };
};
