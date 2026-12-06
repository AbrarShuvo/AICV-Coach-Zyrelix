import { h, clear } from "./dom";
import { icon } from "./icons";
import { startBusy } from "./busy";
import { describeError } from "../ai/errors";
import { receiptFor } from "../ai/present";
import type { AskResult, TaskKind } from "../ai/types";
import { extractPdfText } from "../cv/pdf-text";
import { extractContacts, importJsonToCv, parseJsonResume, prepareImportText, summarizeImport } from "../cv/import";
import type { ExtractedContacts } from "../cv/import";
import type { CvData } from "../cv/types";

export type ImportRunResult = { result: AskResult; entryId: string };

export type ImportViewOpts = {
  /**
   * Runs an AI task through the redact + send + verify + ledger pipeline
   * (the same `runAsk` the editor passes to the tailor view). The import view
   * only ever calls it with task "import"; `runAsk` redacts with the current
   * CV profile before sending, so contacts never leave the browser.
   */
  run: (task: TaskKind, input: string) => Promise<ImportRunResult>;
  /** Called only after the user confirms on the review screen. */
  onReplace: (cv: CvData) => void;
  onCancel?: () => void;
};

type Stage = "input" | "contacts" | "review";

/**
 * Import an existing CV. Three ways in: drop a PDF file (its text is read in
 * the browser with pdf.js, the same helper the ATS view uses), paste plain
 * text, or import a JSON Resume file (mapped locally, no AI call).
 *
 * Contacts are extracted in the browser and shown for review. Only the
 * remaining text, with contact lines removed, is sent to the AI `import`
 * task. Nothing is replaced until the user confirms on the review screen.
 * No photo data is read or sent anywhere in this flow.
 */
export const mountImportView = (container: HTMLElement, opts: ImportViewOpts): { el: HTMLElement } => {
  let stage: Stage = "input";
  let rawText = "";
  let contacts: ExtractedContacts = { fullName: "", email: "", phone: "", links: [], address: "" };
  let pending: CvData | null = null;
  let lastReceipt: AskResult | null = null;
  let busy = false;

  const host = h("div", { class: "import-view" });
  const statusHost = h("div", { class: "import-status", "aria-live": "polite" });

  const showError = (e: unknown, retry?: () => void): void => {
    clear(statusHost);
    statusHost.append(
      h(
        "div",
        { class: "inline-error", role: "alert" },
        icon("circle-alert"),
        h("p", null, describeError(e)),
        retry ? h("button", { type: "button", class: "btn", onclick: retry }, icon("rotate-ccw"), "Retry") : null,
      ),
    );
  };

  const setRawText = (text: string): void => {
    rawText = text;
    contacts = extractContacts(text);
    stage = "contacts";
    render();
  };

  const handlePdfFile = async (file: File): Promise<void> => {
    try {
      const data = await file.arrayBuffer();
      const extracted = await extractPdfText(data);
      if (!extracted.text.trim()) {
        showError(new Error("no text"));
        statusHost.replaceChildren(
          h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, "That PDF has no readable text layer (it may be a scanned image). Paste the text instead.")),
        );
        return;
      }
      setRawText(extracted.text);
    } catch {
      showError(new Error("pdf failed"));
    }
  };

  const handleJsonFile = async (file: File): Promise<void> => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const cv = parseJsonResume(parsed);
      if (!cv) {
        statusHost.replaceChildren(
          h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, "That file is not a JSON Resume object. Check it has a \"basics\" section and try again.")),
        );
        return;
      }
      pending = cv;
      lastReceipt = null;
      stage = "review";
      render();
    } catch {
      statusHost.replaceChildren(
        h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, "That file is not valid JSON. Check the file and try again.")),
      );
    }
  };

  const runAiImport = (): void => {
    if (busy) return;
    const remaining = prepareImportText(rawText, contacts);
    if (!remaining.trim()) {
      statusHost.replaceChildren(
        h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, "There is no CV text left after removing the contact lines. Add more text and try again.")),
      );
      return;
    }
    busy = true;
    const finish = startBusy(structureBtn);
    clear(statusHost);
    statusHost.append(h("p", { class: "muted" }, "Structuring your CV… Your name and contact details were removed from the text first."));
    void opts
      .run("import", remaining)
      .then(({ result }) => {
        finish(true);
        const cv = importJsonToCv(result.text, contacts);
        if (!cv) {
          finish(false);
          statusHost.replaceChildren(
            h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, "The AI reply was not usable structured data. Try again."), h("button", { type: "button", class: "btn", onclick: runAiImport }, icon("rotate-ccw"), "Retry")),
          );
          return;
        }
        lastReceipt = result;
        pending = cv;
        stage = "review";
        render();
      })
      .catch((e: unknown) => {
        finish(false);
        showError(e, runAiImport);
      })
      .finally(() => {
        busy = false;
      });
  };

  // Buttons referenced by the handlers above; assigned in render().
  let structureBtn = h("button", { type: "button", class: "btn btn-primary" }, "Structure with AI") as HTMLButtonElement;

  const renderInput = (): HTMLElement => {
    const pasteArea = h("textarea", { id: "import-paste", rows: 10, placeholder: "Paste your CV as plain text…" }) as HTMLTextAreaElement;
    const pdfInput = h("input", { type: "file", accept: ".pdf,application/pdf", class: "sr-only", id: "import-pdf" }) as HTMLInputElement;
    const jsonInput = h("input", { type: "file", accept: ".json,application/json", class: "sr-only", id: "import-json" }) as HTMLInputElement;
    pdfInput.addEventListener("change", () => {
      const f = pdfInput.files?.[0];
      if (f) void handlePdfFile(f);
      pdfInput.value = "";
    });
    jsonInput.addEventListener("change", () => {
      const f = jsonInput.files?.[0];
      if (f) void handleJsonFile(f);
      jsonInput.value = "";
    });
    const dropZone = h(
      "div",
      { class: "import-drop", tabindex: "0", role: "button", "aria-label": "Drop a PDF CV file here, or press Enter to choose one" },
      icon("file-text"),
      h("p", null, "Drop a PDF of your CV here"),
      h("p", { class: "muted" }, "Its text is read in your browser. Photos are ignored."),
      h("button", { type: "button", class: "btn", onclick: () => pdfInput.click() }, "Choose a PDF"),
    );
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("is-over");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("is-over"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("is-over");
      const f = e.dataTransfer?.files?.[0];
      if (f) void handlePdfFile(f);
    });
    dropZone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pdfInput.click();
      }
    });
    return h(
      "div",
      null,
      h("p", { class: "note", role: "note" }, icon("shield-check"), "Your current CV is not changed until you confirm on the review screen."),
      dropZone,
      pdfInput,
      h("div", { class: "field" }, h("label", { for: "import-paste" }, "Or paste your CV as plain text"), pasteArea),
      h(
        "div",
        { class: "row" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary",
            onclick: () => {
              if (!pasteArea.value.trim()) {
                statusHost.replaceChildren(h("p", { class: "muted" }, "Paste some CV text first, or drop a PDF above."));
                return;
              }
              setRawText(pasteArea.value);
            },
          },
          "Continue with pasted text",
        ),
        h("button", { type: "button", class: "btn", onclick: () => jsonInput.click() }, "Import a JSON Resume file"),
        jsonInput,
      ),
      h("p", { class: "mono note-line" }, "Name, email, phone and links are pulled out in your browser and never sent to the AI. Only the remaining CV text is sent."),
    );
  };

  const renderContacts = (): HTMLElement => {
    const nameInput = h("input", { type: "text", id: "import-name", value: contacts.fullName, autocomplete: "name" }) as HTMLInputElement;
    const emailInput = h("input", { type: "email", id: "import-email", value: contacts.email, autocomplete: "email" }) as HTMLInputElement;
    const phoneInput = h("input", { type: "tel", id: "import-phone", value: contacts.phone, autocomplete: "tel" }) as HTMLInputElement;
    const addressInput = h("input", { type: "text", id: "import-address", value: contacts.address, autocomplete: "street-address" }) as HTMLInputElement;
    const linksInput = h("textarea", { id: "import-links", rows: 3 }, contacts.links.join("\n")) as HTMLTextAreaElement;
    const readContacts = (): void => {
      contacts = {
        fullName: nameInput.value.trim(),
        email: emailInput.value.trim(),
        phone: phoneInput.value.trim(),
        links: linksInput.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
        address: addressInput.value.trim(),
      };
    };
    structureBtn = h(
      "button",
      {
        type: "button",
        class: "btn btn-primary",
        onclick: () => {
          readContacts();
          runAiImport();
        },
      },
      icon("wand-sparkles"),
      "Structure with AI",
    ) as HTMLButtonElement;
    return h(
      "div",
      null,
      h("h3", null, "Check your contact details"),
      h("p", { class: "muted" }, "Found in your CV. Fix anything wrong. These stay on this device and are added back after the AI structures the rest."),
      h("div", { class: "field" }, h("label", { for: "import-name" }, "Full name"), nameInput),
      h("div", { class: "field" }, h("label", { for: "import-email" }, "Email"), emailInput),
      h("div", { class: "field" }, h("label", { for: "import-phone" }, "Phone"), phoneInput),
      h("div", { class: "field" }, h("label", { for: "import-address" }, "Location"), addressInput),
      h("div", { class: "field" }, h("label", { for: "import-links" }, "Links (one per line)"), linksInput),
      h(
        "div",
        { class: "row" },
        structureBtn,
        h(
          "button",
          {
            type: "button",
            class: "btn",
            onclick: () => {
              stage = "input";
              render();
            },
          },
          "Back",
        ),
      ),
    );
  };

  const renderReview = (): HTMLElement => {
    const cv = pending;
    if (!cv) return h("p", { class: "muted" }, "Nothing to review yet.");
    const rows = summarizeImport(cv);
    return h(
      "div",
      null,
      h("h3", null, "Review before replacing"),
      h("p", { class: "muted" }, "This will replace your current CV. Check the sections below. Fix anything wrong in the editor afterwards."),
      rows.length === 0
        ? h("p", { class: "muted" }, "Nothing was found to import. Try a fuller CV text.")
        : h(
            "ul",
            { class: "import-review" },
            ...rows.map((r) =>
              h(
                "li",
                null,
                h("strong", null, `${r.section} (${r.count})`),
                h("p", { class: "muted" }, r.preview),
              ),
            ),
          ),
      lastReceipt ? h("p", { class: "receipt mono" }, receiptFor(lastReceipt).text) : null,
      lastReceipt?.warnings.length
        ? h("ul", { class: "warnings", role: "alert" }, ...lastReceipt.warnings.map((w) => h("li", null, w)))
        : null,
      h(
        "div",
        { class: "row" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary",
            disabled: rows.length === 0,
            onclick: () => opts.onReplace(cv),
          },
          icon("circle-check"),
          "Replace my CV with this",
        ),
        h(
          "button",
          {
            type: "button",
            class: "btn",
            onclick: () => {
              pending = null;
              lastReceipt = null;
              stage = "input";
              render();
            },
          },
          "Start over",
        ),
        opts.onCancel ? h("button", { type: "button", class: "btn", onclick: () => opts.onCancel?.() }, "Cancel") : null,
      ),
    );
  };

  const render = (): void => {
    clear(host);
    clear(statusHost);
    host.append(
      h("h2", null, "Import an existing CV"),
      stage === "input" ? renderInput() : stage === "contacts" ? renderContacts() : renderReview(),
      statusHost,
    );
  };

  render();
  container.replaceChildren(host);
  return { el: host };
};
