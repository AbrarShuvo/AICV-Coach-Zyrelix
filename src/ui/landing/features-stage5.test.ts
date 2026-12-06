import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

/** The landing.ts source between two markers, for asserting one section only. */
const block = (from: string, to: string): string => {
  const text = src("./landing.ts");
  return text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
};

describe("Pass 4 Stage 5: feature loops", () => {
  it("one shared frameLoop helper: 100ms ticks, pause on hover, static final frame under reduced motion", () => {
    const text = src("./landing.ts");
    expect(text).toContain("const frameLoop = (frame: HTMLElement, loopMs: number, render: (t: number) => void): FrameLoop => {");
    expect(text).toContain("clock += 100;");
    expect(text).toContain("done = true;");
    expect(text).toContain("window.clearInterval(timer);");
    expect(text).toContain('frame.addEventListener("mouseenter"');
    expect(text).toContain('frame.addEventListener("mouseleave"');
    expect(text).toContain("if (reducedMotion()) {");
    expect(text).toContain("render(loopMs - 1);");
    expect(text).toContain("onceVisible(frame, start, 0.2);");
    // Every feature demo plays once from the start when it scrolls into
    // view, then rests on its final frame.
    for (const call of ["frameLoop(frame, TAILOR_LOOP_MS,", "frameLoop(frame, ATS_LOOP_MS,", "frameLoop(frame, LEDGER_LOOP_MS,", "frameLoop(frame, COVER_LOOP_MS,"]) {
      expect(text, `missing loop ${call}`).toContain(call);
    }
  });

  it("Tailor: score in the job post, no gauge, no chip rows", () => {
    const tailor = block("const createTailor", "/* ---------------- Feature: ATS view");
    const text = src("./landing.ts");
    expect(tailor).toContain('h("p", { class: "job-score" }, "Match ", scoreNum, "%")');
    expect(tailor).toContain('const scoreNum = h("span", { class: "frame-score-num" }, "67");');
    expect(tailor).not.toContain("gauge");
    expect(tailor).not.toContain("chips");
    expect(tailor).not.toContain("chip");
    // The loop lights the keywords up in reading order and counts 0 → 67.
    expect(text).toContain("const TAILOR_LOOP_MS = 12000;");
    expect(tailor).toContain('class: "kw-found kw-step"');
    expect(tailor).toContain('class: "kw-missing kw-step"');
    expect(tailor).toContain("countBetween(scoreNum, 0, 67, 1200)");
    const css = src("../../styles/landing.css");
    expect(css).toContain(".tailor-loop .kw-step { opacity: 0.35; transition: opacity 300ms var(--ease); }");
    expect(css).toContain(".tailor-loop .kw-step.is-on { opacity: 1; }");
    // Judge fix: the Tailor frame's job post uses .job-post, not
    // .job-snippet. Its <mark> elements must be styled too, or they fall
    // back to the browser-default yellow background (not in the palette).
    expect(css).toContain(".job-snippet mark, .job-post mark { border-radius: 3px; padding: 0 0.2em; font-weight: 600; }");
    expect(css).toContain(".job-snippet mark.kw-found, .job-post mark.kw-found { background: var(--sunk); color: var(--ink); }");
    expect(css).toContain(".job-snippet mark.kw-missing, .job-post mark.kw-missing { background: var(--warn-bg); color: var(--warn-ink); }");
  });

  it("ATS: the real PDF run, nine checks as a clean list, staged reveal ending on the real result", () => {
    const ats = block("const createAts", "/* ---------------- Feature: privacy ledger");
    const text = src("./landing.ts");
    expect(text).toContain("const ATS_LOOP_MS = 9000;");
    expect(ats).toContain("analyzeAts({ text: extract.text, lines: extract.lines, pages: extract.pages })");
    expect(ats).toContain('h("li", { class: "ats-check" }');
    expect(ats).toContain("report.checks.map((c) =>");
    expect(ats).toContain("`${report.passed}/${total} checks passed`");
    expect(ats).toContain("`Checking… ${revealed}/${total}`");
    const css = src("../../styles/landing.css");
    expect(css).toContain(".ats-loop .ats-line, .ats-loop .ats-check { opacity: 0; transition: opacity 300ms var(--ease); }");
    expect(css).toContain(".ats-loop .ats-line.is-on, .ats-loop .ats-check.is-on { opacity: 1; }");
    // The landing row is one flex line (dot + label + Pass): scoped to the
    // shot so the editor's 2-column grid .ats-check (imported later, same
    // specificity) cannot push the status onto its own row; the label may
    // shrink, the status never wraps; the shot is one column on mobile so
    // the row has room for all three.
    expect(ats).toContain('class: "ats-check-label"');
    expect(css).toContain(".ats-shot .ats-check { display: flex;");
    expect(css).toContain(".ats-shot .ats-check-label { min-width: 0; }");
    expect(css).toContain(".ats-check-status { margin-left: auto; color: var(--muted); font-size: var(--fs-body); line-height: 1.333; letter-spacing: -0.005em; white-space: nowrap; flex: none; }");
    expect(css).toContain(".ats-shot { grid-template-columns: 1fr; }");
  });

  it("privacy ledger: real SAMPLE_LEDGER data, first payload open, redaction semantics intact", () => {
    const ledger = block("const createLedgerSection", "/* ---------------- Feature: cover letter");
    const text = src("./landing.ts");
    expect(ledger).toContain("for (const row of SAMPLE_LEDGER)");
    expect(ledger).toContain("payloadView(row.payload)");
    expect(ledger).toContain("`Exact text sent. Removed first: ${row.removed.join(\", \")}. Placeholders are shown in gold.`");
    // The first row with a payload starts expanded, so the redacted text
    // being sent is visible without a click.
    expect(ledger).toContain("let firstOpen = true;");
    expect(ledger).toContain('"aria-expanded": String(open)');
    expect(ledger).toContain('hidden: !open');
    // The play moves the highlight between rows and never resizes the
    // frame (no detail is opened or closed by the play); a click jumps
    // the play to that row and still toggles its detail.
    expect(text).toContain("const LEDGER_LOOP_MS = 8000;");
    expect(ledger).toContain('r.tr.classList.toggle("is-live", i === active)');
    expect(ledger).toContain("loop.jumpTo(i === 0 ? 0 : 3000)");
    const css = src("../../styles/landing.css");
    expect(css).toContain(".ledger-loop tr.is-live td { background: var(--sunk); }");
    expect(css).toContain(".ledger-loop tr.is-live td:first-child { box-shadow: inset 2px 0 0 var(--ink); }");
    // The placeholder pulse is JS-driven (opacity only), like the rest of
    // the play. No CSS infinite animations (see framer.test.ts).
    expect(ledger).toContain('const phMarks = [...frame.querySelectorAll<HTMLElement>(".payload mark.ph")];');
    expect(ledger).toContain("0.775 + 0.225 * Math.sin((t / 2400) * Math.PI * 2)");
    // Gold stays only where it means "sent to AI" (the payload marks).
    expect(css).not.toContain("#5b29fe");
  });

  it("cover letter: the letter types itself on a centred cream paper sheet, caret follows the typing", () => {
    const cover = block("const createCoverLetterSection", "/* ---------------- How it works");
    const text = src("./landing.ts");
    expect(text).toContain("const COVER_LOOP_MS = 12000;");
    expect(cover).toContain('h("span", { class: "cover-caret", "aria-hidden": "true" })');
    expect(cover).toContain('class: "cover-paper"');
    expect(text).toContain('"Dear hiring team,"');
    expect(text).toContain('"I spent the last two years turning messy sales data into weekly reports the team actually reads. I would like to do the same for Northwind Retail."');
    expect(text).toContain('"Jordan Rivera"');
    expect(cover).toContain("p.textContent = line.text.slice(0, typed);");
    expect(cover).toContain("(target ?? paras[0]!).append(caret);");
    // The caret blinks from the loop clock (opacity only), static under
    // reduced motion. No CSS infinite animation.
    expect(cover).toContain('caret.style.opacity = reducedMotion() || t % 1100 < 550 ? "1" : "0";');
    const css = src("../../styles/landing.css");
    expect(css).toContain(".cover-paper { width: 100%; max-width: 34rem; margin-inline: auto; background: #fffdf8; color: #141a16;");
    expect(css).toContain(".cover-paper p { color: #141a16; }");
    expect(css).toContain(".cover-caret { display: inline-block; width: 8px; height: 1.1em; margin-left: 2px; vertical-align: text-bottom; background: #141a16; }");
    expect(css).not.toContain("caret-blink");
  });

  it("feature frames use the Stage 2 hero treatment: dark canvas, paper smaller and centred", () => {
    const css = src("../../styles/landing.css");
    expect(css).toContain(':root[data-theme="dark"] .feature-shot { background: #050505; }');
    expect(css).toContain(".tailor-shot, .ats-shot { max-width: 56rem; margin-inline: auto; }");
    expect(css).toContain(".ledger-shot .table-wrap { max-width: 56rem; margin-inline: auto; }");
    // The ledger table is a panel on the canvas now, not a flush slab.
    expect(css).not.toContain(".feature-frame .table-wrap { border: 0; border-radius: 0; }");
  });
});

describe("Pass 4 Stage 5: How it works", () => {
  it("three numbered steps with small product visuals and no boxed cards", () => {
    const text = src("./landing.ts");
    expect(text).toContain('class: "how-step"');
    expect(text).toContain('step("01", "Paste a job post"');
    expect(text).toContain('step("02", "Rewrite your bullets"');
    expect(text).toContain('step("03", "Export an ATS-safe PDF"');
    const css = src("../../styles/landing.css");
    expect(css).toContain(".how-step { display: grid; gap: var(--s-2); align-content: start; padding: 0; background: none; border: 0; }");
    expect(css).not.toContain(".how-step { display: grid; gap: var(--s-2); align-content: start; padding: var(--s-5); background: var(--surface);");
    // The number is a tiny muted label, not a 40px emerald figure. Inter, not mono.
    expect(css).toContain(".step-n { font: 500 var(--fs-12)/1.2 var(--font-sans); font-variant-numeric: tabular-nums; letter-spacing: 0; color: var(--muted); }");
    expect(css).not.toContain(".step-n { font: 600 var(--fs-40)/1 var(--font-sans);");
    // The small product visuals stay.
    expect(css).toContain(".how-step .mini { margin-top: var(--s-2); }");
  });
});

describe("Pass 4 Stage 5: FAQ, closing CTA, footer", () => {
  it("FAQ accordion kept: five questions, hairline borders, muted chevron, muted eyebrow", () => {
    const text = src("./landing.ts");
    expect(text).toContain('h("details", { class: "faq-item" }');
    expect(text).toContain('h("p", { class: "eyebrow" }, "FAQ")');
    const css = src("../../styles/landing.css");
    expect(css).toContain(".faq { border-top: 1px solid var(--line); }");
    expect(css).toContain(".faq-item { border-bottom: 1px solid var(--line); }");
    expect(css).toContain(".faq-item summary .icon { transition: transform var(--dur) var(--ease); color: var(--muted); }");
    expect(css).toContain(".faq-item p { color: var(--muted); margin: 0 0 var(--s-4); max-width: 62ch; font-size: var(--fs-16); }");
  });

  it("closing CTA band kept with a muted eyebrow; footer is quiet, muted, hairline", () => {
    const text = src("./landing.ts");
    expect(text).toContain('h("p", { class: "eyebrow" }, "Get started")');
    expect(text).toContain('"Try it on your own bullets."');
    expect(text).toContain('"Start with a sample CV"');
    expect(text).toContain('class: "site-footer"');
    expect(text).toContain('class: "footer-col"');
    const css = src("../../styles/landing.css");
    expect(css).toContain(".site-footer { border-top: 1px solid var(--line);");
    expect(css).toContain(".footer-links a { color: var(--muted);");
    expect(css).toContain(".footer-links a:hover { color: var(--ink); }");
    expect(css).toContain(".footer-link { background: none; border: 0; padding: 0; min-height: var(--hit); display: inline-flex; align-items: center; font: inherit; color: var(--muted);");
    expect(css).toContain(".footer-link:hover { color: var(--ink); }");
    // Gold appears only on the redaction placeholder marks (mark.ph,
    // same tint as the "Sent to AI" tag).
    const goldLines = css.split("\n").filter((l) => l.includes("var(--gold)"));
    expect(goldLines.length).toBeGreaterThan(0);
    for (const line of goldLines) expect(line).toMatch(/mark\.ph/);
  });

  it("section spacing and button radius are untouched (120px, 8px, decided)", () => {
    expect(src("../../styles/tokens.css")).toContain("--section: 7.5rem;");
    expect(src("../../styles/tokens.css")).toContain("--r-input: 8px;");
    const css = src("../../styles/landing.css");
    expect(css).not.toContain("padding-block: 10rem");
    expect(css).not.toContain("padding-block: 12.5rem");
  });
});
