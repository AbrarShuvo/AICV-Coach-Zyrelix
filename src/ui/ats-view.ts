import { h, clear, skeleton, emptyState } from "./dom";
import { icon } from "./icons";
import { analyzeAts, markOddChars } from "../cv/ats";
import { extractPdfText } from "../cv/pdf-text";
import { isCvEmpty } from "../cv/types";
import type { DesignSettings } from "../cv/design";
import type { AtsReport } from "../cv/ats";
import type { CvData } from "../cv/types";

export const checklist = (report: AtsReport): HTMLElement =>
  h(
    "div",
    null,
    h("p", { class: "ats-score mono" }, `${report.passed} of ${report.total} checks passed. Read in your browser from the PDF you would download.`),
    h(
      "ul",
      { class: "ats-checks" },
      ...report.checks.map((c) =>
        h(
          "li",
          { class: `ats-check ${c.status}` },
          h("span", { class: "ats-icon" }, icon(c.status === "pass" ? "circle-check" : "triangle-alert")),
          h("div", null, h("strong", null, c.label, h("span", { class: "sr-only" }, c.status === "pass" ? ": passed" : ": needs attention")), h("p", { class: "muted" }, c.detail)),
        ),
      ),
    ),
  );

const extractedText = (text: string): HTMLElement => {
  const pre = h("pre", { class: "ats-text", tabindex: 0, "aria-label": "Text extracted from your PDF" });
  for (const seg of markOddChars(text)) pre.append(seg.odd ? h("mark", { class: "odd", title: "Odd character" }, seg.text) : seg.text);
  return pre;
};

/** Builds the same PDF the user would download, reads it back with pdf.js, and shows what an ATS would get. */
export const createAtsView = ({ getCv, getDesign }: { getCv: () => CvData; getDesign: () => DesignSettings }): { el: HTMLElement; setActive: (on: boolean) => void; update: () => void } => {
  let active = false;
  let timer: number | undefined;
  let token = 0;

  const body = h("div", { "aria-live": "polite" });
  const el = h(
    "section",
    { class: "ats", "aria-label": "What an ATS reads" },
    h("p", { class: "muted" }, "This is the text pdf.js pulls out of the same PDF you would download, in reading order. If something looks wrong here, an ATS will see it wrong too."),
    body,
  );

  const run = async (): Promise<void> => {
    const mine = ++token;
    const cv = getCv();
    if (isCvEmpty(cv)) {
      body.replaceChildren(emptyState("Nothing to read yet", "Add some CV content, or load the sample, to see how an ATS reads it."));
      return;
    }
    body.replaceChildren(skeleton("Reading your PDF"));
    try {
      const { buildCvPdf } = await import("../cv/pdf");
      // The active design: a Creative template's PDF is what the user would
      // download, so its text layer is what the ATS check must read. Using
      // the default design here would silently score the Classic template.
      const buffer = buildCvPdf(cv, getDesign()).output("arraybuffer");
      const extract = await extractPdfText(buffer);
      if (mine !== token) return;
      const report = analyzeAts({ text: extract.text, lines: extract.lines, pages: extract.pages });
      clear(body);
      body.append(checklist(report), h("h3", { class: "ats-h" }, "Extracted text"), extractedText(extract.text));
    } catch {
      if (mine !== token) return;
      body.replaceChildren(
        h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, "Could not read the PDF text just now. Your CV is fine."), h("button", { type: "button", class: "btn", onclick: () => void run() }, icon("rotate-ccw"), "Retry")),
      );
    }
  };

  const update = (): void => {
    if (!active) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void run(), 600);
  };

  const setActive = (on: boolean): void => {
    active = on;
    if (on) void run();
  };

  return { el, setActive, update };
};
